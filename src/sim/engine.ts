/**
 * 模擬引擎：三種策略在「同一組真實天氣」下同步推進，每步 1 分鐘（Euler 法）
 */
import { CONTROL, LIGHT, MPC, POND, SIM, Tier } from '../config';
import { fixedSchedule, traditional } from '../control/baseline';
import { EnvState, PondParams, photosynthesis, respiration, stepDO } from '../model/dynamics';
import { doSat } from '../model/oxygen';
import { waterTemp } from '../model/environment';
import { MpcProblem } from '../control/mpc';
import { SmartController, SmartDecision, SmartMode } from '../control/smart';
import { Settings, mpcTarget, pondParamsFrom } from './settings';
import { energyKWh, rateTable, tierAt } from './tariff';
import { Weather, actualLight, predictedLight, wIndex } from './weather';


export type StrategyId = 'A' | 'B' | 'C';
export const STRATEGY_IDS: StrategyId[] = ['A', 'B', 'C'];
export const STRATEGY_LABEL: Record<StrategyId, string> = { A: '傳統全開', B: '固定定時', C: '智慧排程' };

export interface StrategyRun {
  id: StrategyId;
  do: number;
  n: number;
  kWh: number;
  cost: number;
  co2: number;
  minDO: number;
  /** DO 低於安全閾值的累計分鐘數 */
  belowMin: number;
  /** 逐分鐘 DO（index = 分鐘，長度 days×1440+1） */
  doSeries: Float32Array;
  /** 逐分鐘運轉台數 */
  nSeries: Int8Array;
}

/** 智慧模式逐分鐘控制來源：0 = MPC、1 = 安全層、2 = 硬體接管 */
export const MODE_CODE: Record<SmartMode, number> = { mpc: 0, safety: 1, failsafe: 2 };

export interface SimOptions {
  weather: Weather;
  settings: Settings;
  days?: number;
  outages?: [number, number][];
  initialDO?: number;
  /** MPC DO 網格間距（月報可放寬以加速） */
  gridStep?: number;
  /** 第 0 天的星期（0 = 週一 … 6 = 週日），預設週一 */
  startDow?: number;
}

export interface StepInfo {
  minute: number;
  smart: SmartDecision;
  prevTier: Tier;
  tier: Tier;
}

function newRun(id: StrategyId, len: number, do0: number): StrategyRun {
  const doSeries = new Float32Array(len + 1).fill(NaN);
  doSeries[0] = do0;
  return { id, do: do0, n: 0, kWh: 0, cost: 0, co2: 0, minDO: do0, belowMin: 0, doSeries, nSeries: new Int8Array(len) };
}

export class Simulation {
  weather: Weather;
  readonly days: number;
  readonly totalMin: number;
  settings!: Settings;
  params!: PondParams;
  rates!: Float64Array;
  startDow = 0;
  minute = 0;
  runs: Record<StrategyId, StrategyRun>;
  smart = new SmartController();
  outages: [number, number][];
  /** 自由模式手動斷網 */
  manualOutage = false;
  /** 智慧模式每次規劃的歷史（給圖表畫計畫台數用） */
  lastPlanMinute = -1;
  gridStep: number;
  /** 智慧模式逐分鐘控制來源（見 MODE_CODE） */
  modeSeries: Int8Array;
  /** 硬體接管期間，相對「斷網前最後一次計畫」多花的電費（元） */
  takeoverExtraCost = 0;
  /** 接管額外電費（元，四捨五入）：橫幅、儀表、事件日誌共用這一個數值 */
  get takeoverExtraYuan(): number {
    return Math.round(this.takeoverExtraCost);
  }
  /** 硬體接管累計分鐘 */
  takeoverMin = 0;

  constructor(opts: SimOptions) {
    this.weather = opts.weather;
    this.days = opts.days ?? 1;
    this.totalMin = this.days * SIM.dayMin;
    this.outages = opts.outages ?? [];
    this.gridStep = opts.gridStep ?? MPC.gridStep;
    this.startDow = opts.startDow ?? 0;
    const do0 = opts.initialDO ?? POND.initialDO;
    this.modeSeries = new Int8Array(this.totalMin);
    this.runs = { A: newRun('A', this.totalMin, do0), B: newRun('B', this.totalMin, do0), C: newRun('C', this.totalMin, do0) };
    this.setSettings(opts.settings);
  }

  setSettings(s: Settings) {
    this.settings = s;
    this.params = pondParamsFrom(s);
    // 多留一天給 MPC 預測視窗跨到下一天
    this.rates = rateTable(s.season, s.tariffScheme, this.startDow, this.totalMin + 1440);
  }

  get done() {
    return this.minute >= this.totalMin;
  }

  /** 該絕對分鐘的電價時段（含星期別） */
  tierAt(m: number): Tier {
    return tierAt(m, this.settings.season, this.settings.tariffScheme, this.startDow);
  }

  commLost(m = this.minute): boolean {
    return this.manualOutage || this.outages.some(([a, b]) => m >= a && m < b);
  }

  tempAt(m: number) {
    return waterTemp(m % 1440, this.settings.meanTempC, POND.tempAmplitudeC, POND.tempPeakHour);
  }

  envAt(m: number): EnvState {
    return { tempC: this.tempAt(m), light: actualLight(this.weather, m) };
  }

  /** 以「預報 + 持續性修正」建立 MPC 問題（控制器看不到真實天氣） */
  buildProblem = (now: number, do0: number, nPrev: number, lock: number): MpcProblem => {
    const s = this.settings;
    const slots = Math.round((MPC.horizonH * 60) / MPC.slotMin);
    const len = slots * MPC.slotMin;
    const P = new Float64Array(len), R = new Float64Array(len), sat = new Float64Array(len), price = new Float64Array(len);
    const carbon = s.lambda * s.carbonFactor;
    for (let j = 0; j < len; j++) {
      const m = now + j;
      const env: EnvState = { tempC: this.tempAt(m), light: predictedLight(this.weather, now, m) };
      P[j] = photosynthesis(this.params, env);
      R[j] = respiration(this.params, env);
      sat[j] = doSat(env.tempC, s.salinity);
      price[j] = this.rates[m] + carbon;
    }
    return {
      do0, nPrev, lock, nMax: s.aeratorCount, slots, slotMin: MPC.slotMin,
      P, R, sat, price, kNat: this.params.kNat, kAer: this.params.kAer, kW: s.aeratorKW,
      target: mpcTarget(s),
      lockUp: Math.ceil(MPC.minOnMin / MPC.slotMin) - 1,
      lockDown: Math.ceil(MPC.minOffMin / MPC.slotMin) - 1,
      gridStep: this.gridStep, gridMax: MPC.gridMax,
    };
  };

  /** 不推進時間，先做目前分鐘的決策（讓 UI 一開始就有預測線與台數） */
  prime() {
    const s = this.settings;
    const d = this.smart.decide({
      minute: this.minute, measuredDO: this.runs.C.do, commLost: this.commLost(), nMax: s.aeratorCount,
      threshold: s.threshold, buildProblem: this.buildProblem,
    });
    this.runs.A.n = traditional(s.aeratorCount);
    this.runs.B.n = fixedSchedule(this.minute, s.aeratorCount, CONTROL.fixedOnHour, CONTROL.fixedOffHour);
    this.runs.C.n = d.n;
    this.lastPlanMinute = this.minute;
  }

  /** 推進 1 分鐘 */
  step(): StepInfo | null {
    if (this.done) return null;
    const m = this.minute;
    const s = this.settings;
    const N = s.aeratorCount;
    const env = this.envAt(m);
    const rate = this.rates[m];
    const prevTier = this.tierAt(m - 1);
    const tier = this.tierAt(m);

    const runs = this.runs;
    runs.A.n = traditional(N);
    runs.B.n = fixedSchedule(m, N, CONTROL.fixedOnHour, CONTROL.fixedOffHour);
    const smart = this.smart.decide({
      minute: m, measuredDO: runs.C.do, commLost: this.commLost(m), nMax: N,
      threshold: s.threshold, buildProblem: this.buildProblem,
    });
    if (smart.replanned) this.lastPlanMinute = m;
    runs.C.n = smart.n;
    this.modeSeries[m] = MODE_CODE[smart.mode];
    if (smart.mode === 'failsafe') {
      // 控制器斷線時沿用的計畫 = 斷網前最後一次規劃的結果
      const planned = this.smart.plan ? Math.min(this.smart.plannedN(m), N) : 0;
      this.takeoverExtraCost += energyKWh(smart.n - planned, s.aeratorKW, SIM.dtMin) * rate;
      this.takeoverMin += SIM.dtMin;
    }

    for (const id of STRATEGY_IDS) {
      const r = runs[id];
      const kwh = energyKWh(r.n, s.aeratorKW, SIM.dtMin);
      r.kWh += kwh;
      r.cost += kwh * rate;
      r.co2 += kwh * s.carbonFactor;
      r.nSeries[m] = r.n;
      if (r.do < s.threshold) r.belowMin += SIM.dtMin;
      r.do = stepDO(this.params, env, r.do, r.n, SIM.dtMin / 60);
      r.doSeries[m + 1] = r.do;
      if (r.do < r.minDO) r.minDO = r.do;
    }
    this.minute = m + 1;
    return { minute: m, smart, prevTier, tier };
  }

  /** 智慧模式相對傳統模式的節省比例（由累計值計算） */
  savings(): { cost: number; kWh: number; co2: number } {
    const a = this.runs.A, c = this.runs.C;
    const pct = (x: number, y: number) => (x > 0 ? (x - y) / x : 0);
    return { cost: pct(a.cost, c.cost), kWh: pct(a.kWh, c.kWh), co2: pct(a.co2, c.co2) };
  }

  /**
   * 智慧模式相對固定定時的比較
   * costDiff：(C − B) / B，正值表示智慧排程較貴；riskB / riskC：低於閾值的累計分鐘
   */
  versusFixed(): { costDiff: number; riskB: number; riskC: number } {
    const b = this.runs.B, c = this.runs.C;
    return { costDiff: b.cost > 0 ? (c.cost - b.cost) / b.cost : 0, riskB: b.belowMin, riskC: c.belowMin };
  }

  get smartMode(): SmartMode {
    return this.smart.mode;
  }

  /** 目前的真實雲量係數與天氣預報 */
  cloudNow() {
    const i = wIndex(this.weather, this.minute);
    return { actual: this.weather.actualCloud[i], forecast: this.weather.forecastCloud[i] };
  }

  lightNow() {
    return actualLight(this.weather, this.minute) / (LIGHT.cloudFactor.sunny || 1);
  }

  runToEnd() {
    while (!this.done) this.step();
  }
}
