/**
 * 事件旁白：依實際模擬數值動態產生提示文字（不寫死）
 */
import { SIM, TIER_LABEL, Tier } from '../config';
import { Simulation, StepInfo } from './engine';
import { mpcTarget } from './settings';
import { tierAt } from './tariff';

export type EventKind = 'tariff' | 'smart' | 'warn' | 'danger' | 'ok' | 'info';

export interface SimEvent {
  id: number;
  minute: number;
  kind: EventKind;
  text: string;
  /** 是否跳出提示卡 */
  toast: boolean;
}

export const fmtTime = (minute: number) => {
  const m = ((Math.round(minute) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const f1 = (x: number) => x.toFixed(1);

let seq = 0;

/** 用 MPC 問題的預測輸入，模擬「維持 nHold 台」時首次低於目標的分鐘數（相對 now） */
function breachMinutes(sim: Simulation, nHold: number): number | null {
  const pr = sim.smart.lastProblem;
  if (!pr) return null;
  let d = pr.do0;
  const k = pr.kNat + nHold * pr.kAer;
  for (let j = 0; j < pr.P.length; j++) {
    d = Math.max(0, d + (pr.P[j] - pr.R[j] + k * (pr.sat[j] - d)) / 60);
    if (d < pr.target) return j + 1;
  }
  return null;
}

/** 預測視窗內是否會進入更貴的時段 */
function pricierAhead(sim: Simulation, m: number): Tier | null {
  const s = sim.settings;
  const now = sim.rates[m % 1440];
  for (let j = 15; j <= 360; j += 15) {
    if (sim.rates[(m + j) % 1440] > now + 1e-9) return tierAt(m + j, s.season, s.tariffScheme);
  }
  return null;
}

export class EventDetector {
  private belowFlag = { A: false, B: false, C: false };
  private distressFlag = { A: false, B: false, C: false };
  private cloudFlagged = new Set<number>();
  private ended = false;

  constructor(private sim: Simulation) {}

  private ev(minute: number, kind: EventKind, text: string, toast: boolean): SimEvent {
    return { id: ++seq, minute, kind, text, toast };
  }

  detect(info: StepInfo): SimEvent[] {
    const sim = this.sim;
    const s = sim.settings;
    const m = info.minute;
    const t = fmtTime(m);
    const out: SimEvent[] = [];
    const C = sim.runs.C;
    const prevN = m > 0 ? C.nSeries[m - 1] : 0;
    const n = info.smart.n;
    const doC = C.doSeries[m]; // 本步開始時量測值

    if (m === 0) {
      out.push(this.ev(m, 'info', `${t} 模擬開始｜${TIER_LABEL[info.tier]}電價｜初始 DO ${f1(doC)} mg/L｜智慧排程開啟 ${n} 台`, true));
    } else if (info.tier !== info.prevTier) {
      out.push(this.ev(m, 'tariff',
        `${t} ${TIER_LABEL[info.tier]}電價開始（${sim.rates[m % 1440].toFixed(2)} 元/度）｜DO ${f1(doC)} mg/L｜智慧排程運轉 ${n} 台`,
        info.tier === 'peak' || info.prevTier === 'peak'));
    }

    // Fail-safe
    if (info.smart.failsafeStarted) {
      out.push(this.ev(m, 'danger', `${t} 網路中斷｜硬體自動接管｜水車強制全開（${n} 台）`, true));
    }
    if (info.smart.failsafeEnded) {
      out.push(this.ev(m, 'ok',
        `${t} 網路恢復｜控制器以實測 DO ${f1(doC)} mg/L 重新規劃｜開啟 ${n} 台｜本次接管額外電費 ${Math.round(sim.takeoverExtraCost)} 元`, true));
    }
    // 安全層
    if (info.smart.safetyTriggered) {
      out.push(this.ev(m, 'danger', `${t} 實測 DO 降至 ${f1(doC)} mg/L｜安全層強制全開 ${n} 台`, true));
    }
    if (info.smart.safetyReleased) {
      out.push(this.ev(m, 'ok', `${t} DO 回升至 ${f1(doC)} mg/L｜安全層解除，回到智慧排程`, true));
    }

    // 智慧排程台數變化（僅 MPC 模式下）
    if (info.smart.mode === 'mpc' && !info.smart.failsafeEnded && !info.smart.safetyReleased && n !== prevN && m > 0) {
      const dn = n - prevN;
      const tierName = TIER_LABEL[info.tier];
      if (dn < 0) {
        const hour = (m % 1440) / 60;
        const target = mpcTarget(s);
        let text: string;
        if (info.tier !== 'off' && doC > target + 1) {
          text = `${t} ${tierName}電價｜DO 已達 ${f1(doC)} mg/L｜智慧排程關閉 ${-dn} 台（運轉 ${n} 台）`;
        } else if (hour >= 6 && hour < 12) {
          text = `${t} 日照回升、光合作用開始產氧｜DO ${f1(doC)} mg/L｜關閉 ${-dn} 台（運轉 ${n} 台）`;
        } else {
          text = `${t} 預測 DO 可維持在 ${f1(target)} 以上｜DO ${f1(doC)} mg/L｜關閉 ${-dn} 台（運轉 ${n} 台）`;
        }
        out.push(this.ev(m, 'smart', text, -dn >= 2 || n === 0));
      } else {
        const breach = breachMinutes(sim, prevN);
        const target = mpcTarget(s);
        let text: string;
        if (breach !== null && breach > 20) {
          const ahead = breach >= 60 ? `${f1(breach / 60)} 小時` : `${breach} 分鐘`;
          text = `${t} 預測 ${ahead}後 DO 將低於 ${f1(target)}｜提前開啟 ${dn} 台（運轉 ${n} 台）`;
          const pricier = pricierAhead(sim, m);
          if (pricier) text += `｜趁${tierName}電價存氧，避開${TIER_LABEL[pricier]}`;
        } else if (breach !== null) {
          text = `${t} DO ${f1(doC)} mg/L 接近目標 ${f1(target)}｜開啟 ${dn} 台（運轉 ${n} 台）`;
        } else {
          text = `${t} 依最佳化排程加開 ${dn} 台（運轉 ${n} 台）｜DO ${f1(doC)} mg/L`;
        }
        out.push(this.ev(m, 'smart', text, dn >= 2 || breach !== null));
      }
    }

    // 預報與實況偏差（滾動修正）
    const day = Math.floor(m / 1440);
    const cl = sim.cloudNow();
    const sun = (m % 1440) / 60;
    if (!this.cloudFlagged.has(day) && sun > 7 && sun < 17 && cl.forecast - cl.actual > 0.3) {
      this.cloudFlagged.add(day);
      out.push(this.ev(m, 'warn',
        `${t} 實測日照僅預報的 ${Math.round((cl.actual / cl.forecast) * 100)}%｜光合作用不足｜下一次滾動規劃將修正預測`, true));
    }

    // 各策略 DO 低於閾值 / 浮頭
    for (const id of ['A', 'B', 'C'] as const) {
      const r = sim.runs[id];
      const label = id === 'A' ? '傳統全開' : id === 'B' ? '固定定時' : '智慧排程';
      if (!this.belowFlag[id] && r.do < s.threshold) {
        this.belowFlag[id] = true;
        out.push(this.ev(m, 'warn', `${t} ${label} DO 跌破 ${f1(s.threshold)}（${r.do.toFixed(2)} mg/L）｜低於安全閾值，白蝦開始緊迫`, true));
      }
      if (!this.distressFlag[id] && r.do < SIM.shrimpDistressDO) {
        this.distressFlag[id] = true;
        out.push(this.ev(m, 'danger', `${t} ${label} DO 降至 ${f1(r.do)} mg/L｜白蝦浮頭缺氧！`, true));
      }
      if (r.do >= s.threshold + 0.5) this.belowFlag[id] = false;
      if (r.do >= SIM.shrimpDistressDO + 0.5) this.distressFlag[id] = false;
    }

    if (sim.done && !this.ended) {
      this.ended = true;
      out.push(this.ev(sim.minute, 'ok',
        `24:00 模擬結束｜${endSummary(sim)}`, true));
    }
    return out;
  }
}

/** 單日結束摘要：同時比較「24 小時全開」與「固定定時」（全部由模擬數值產生） */
export function endSummary(sim: Simulation): string {
  const sv = sim.savings();
  const vb = sim.versusFixed();
  const a = sim.runs.A, c = sim.runs.C;
  const sign = vb.costDiff >= 0 ? '+' : '−';
  let text =
    `比 24 小時全開省下電費 ${(sv.cost * 100).toFixed(1)}%（${Math.round(a.cost - c.cost)} 元、${(a.co2 - c.co2).toFixed(1)} kgCO₂e）` +
    `｜比固定定時：電費 ${sign}${Math.abs(vb.costDiff * 100).toFixed(1)}%，缺氧風險 ${vb.riskB} → ${vb.riskC} 分鐘`;
  if (sim.takeoverMin > 0) text += `｜硬體接管額外電費 ${Math.round(sim.takeoverExtraCost)} 元`;
  return text;
}
