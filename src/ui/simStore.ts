/**
 * UI 與模擬引擎之間的橋接（非 React）：
 * - rAF 迴圈推進模擬（1x 倍速 = 24 小時 / 60 秒）
 * - 畫布類元件訂閱「每幀」回呼，不經過 React 重繪
 * - 數字類元件以 ~10 Hz 頻率透過 useSyncExternalStore 更新
 */
import { useSyncExternalStore } from 'react';
import { SIM } from '../config';
import { Simulation, StrategyId } from '../sim/engine';
import { EventDetector, SimEvent } from '../sim/events';
import { ScenarioId, scenarioById } from '../sim/scenarios';
import { Settings, defaultSettings } from '../sim/settings';

export interface Toast extends SimEvent {
  born: number;
}

/** 提示卡顯示 4 秒後淡出（淡出動畫在 CSS，與此時間對齊） */
const TOAST_MS = 4000;
const MAX_TOASTS = 2;
const EMIT_MS = 100;

export class SimStore {
  scenarioId: ScenarioId = 'sunny';
  settings: Settings = defaultSettings();
  sim!: Simulation;
  detector!: EventDetector;
  playing = false;
  speedIdx = 1;
  events: SimEvent[] = [];
  toasts: Toast[] = [];
  version = 0;
  /** 是否顯示快捷鍵提示 */
  hint = true;
  /** 左側水池顯示的策略（豪雨情境預設固定定時，其他預設傳統全開） */
  leftPond: Exclude<StrategyId, 'C'> = 'A';
  /** 投影舞台目前的縮放比例（給圖表換算滑鼠座標） */
  stageScale = 1;
  /** 每次重設時遞增，讓圖表等元件知道要清空 */
  epoch = 0;

  private acc = 0;
  private lastT = 0;
  private lastEmit = 0;
  private dirty = true;
  private listeners = new Set<() => void>();
  private frameListeners = new Set<(dtSec: number) => void>();
  private raf = 0;

  constructor() {
    this.reset();
  }

  get speed() {
    return SIM.speeds[this.speedIdx];
  }
  get scenario() {
    return scenarioById(this.scenarioId);
  }

  reset() {
    const sc = this.scenario;
    this.sim = new Simulation({ weather: sc.weather(this.settings), settings: this.settings, outages: sc.outages });
    this.detector = new EventDetector(this.sim);
    this.events = [];
    this.toasts = [];
    this.acc = 0;
    this.epoch++;
    // 先做第 0 分鐘的決策（不前進時間），讓畫面一開始就有計畫與預測線
    this.sim.prime();
    this.markDirty();
  }

  setScenario(id: ScenarioId) {
    this.scenarioId = id;
    this.leftPond = id === 'cloudBurst' ? 'B' : 'A';
    this.reset();
  }

  togglePlay() {
    if (this.sim.done) this.reset();
    this.playing = !this.playing;
    this.markDirty();
  }

  setPlaying(p: boolean) {
    this.playing = p;
    this.markDirty();
  }

  setSpeedIdx(i: number) {
    this.speedIdx = Math.max(0, Math.min(SIM.speeds.length - 1, i));
    this.markDirty();
  }

  updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    this.sim.setSettings(this.settings);
    if (patch.sky && this.scenario.free) this.sim.weather = this.scenario.weather(this.settings);
    this.markDirty();
  }

  resetSettings() {
    this.settings = defaultSettings();
    this.reset();
  }

  setLeftPond(id: Exclude<StrategyId, 'C'>) {
    this.leftPond = id;
    this.markDirty();
  }

  toggleHint() {
    this.hint = !this.hint;
    this.markDirty();
  }

  toggleOutage() {
    this.sim.manualOutage = !this.sim.manualOutage;
    this.markDirty();
  }

  private stepOnce() {
    const info = this.sim.step();
    if (!info) return;
    const evs = this.detector.detect(info);
    if (evs.length) {
      const now = performance.now();
      for (const e of evs) {
        this.events.push(e);
        if (e.toast) this.toasts.push({ ...e, born: now });
      }
      if (this.events.length > 300) this.events.splice(0, this.events.length - 300);
      if (this.toasts.length > MAX_TOASTS) this.toasts.splice(0, this.toasts.length - MAX_TOASTS);
      this.dirty = true;
    }
  }

  private loop = (t: number) => {
    const dt = this.lastT ? Math.min(0.1, (t - this.lastT) / 1000) : 0;
    this.lastT = t;
    if (this.playing && !this.sim.done) {
      this.acc += dt * (SIM.dayMin / SIM.secondsPerDayAt1x) * this.speed;
      let guard = 0;
      while (this.acc >= 1 && !this.sim.done && guard++ < 60) {
        this.stepOnce();
        this.acc -= 1;
      }
      this.dirty = true;
      if (this.sim.done) this.playing = false;
    }
    if (this.toasts.length && t - this.toasts[0].born > TOAST_MS) {
      this.toasts = this.toasts.filter((x) => t - x.born <= TOAST_MS);
      this.dirty = true;
    }
    for (const f of this.frameListeners) f(dt);
    if (this.dirty && t - this.lastEmit > EMIT_MS) this.emit(t);
    this.raf = requestAnimationFrame(this.loop);
  };

  start() {
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  dismissToast(id: number) {
    this.toasts = this.toasts.filter((x) => x.id !== id);
    this.markDirty();
  }

  private markDirty() {
    this.dirty = true;
    this.emit(performance.now());
  }

  private emit(t: number) {
    this.dirty = false;
    this.lastEmit = t;
    this.version++;
    this.toasts = [...this.toasts];
    for (const l of this.listeners) l();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getVersion = () => this.version;

  onFrame(f: (dtSec: number) => void) {
    this.frameListeners.add(f);
    return () => {
      this.frameListeners.delete(f);
    };
  }
}

export const store = new SimStore();

/** 在 React 元件中訂閱（~10 Hz） */
export function useStore() {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
