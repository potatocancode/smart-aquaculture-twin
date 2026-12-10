/**
 * 智慧模式控制器：MPC 滾動規劃 + 安全層 + Fail-safe
 * 每 replanMin 分鐘以「實際量測 DO」為起點重新規劃（滾動修正），只執行第一個時段的決策。
 */
import { MPC } from '../config';
import { MpcProblem, MpcResult, solveMpc } from './mpc';
import { failSafe, safetyLayer } from './safety';

export type SmartMode = 'mpc' | 'safety' | 'failsafe';

export interface SmartContext {
  minute: number;
  measuredDO: number;
  commLost: boolean;
  nMax: number;
  threshold: number;
  /** 由模擬引擎提供：以預報天氣建立 MPC 問題 */
  buildProblem: (now: number, do0: number, nPrev: number, lock: number) => MpcProblem;
}

export interface SmartDecision {
  n: number;
  mode: SmartMode;
  replanned: boolean;
  safetyTriggered: boolean;
  safetyReleased: boolean;
  failsafeStarted: boolean;
  failsafeEnded: boolean;
}

export class SmartController {
  n = 0;
  plan: MpcResult | null = null;
  planStart = 0;
  lastProblem: MpcProblem | null = null;
  forced = false;
  commLost = false;
  lastChangeMin = -1e9;
  lastChangeDir = 0;
  mode: SmartMode = 'mpc';

  /** 依最近一次啟停推算 MPC 的鎖定狀態 */
  lockAt(minute: number): number {
    const elapsed = minute - this.lastChangeMin;
    if (this.lastChangeDir > 0 && elapsed < MPC.minOnMin) return Math.ceil((MPC.minOnMin - elapsed) / MPC.slotMin);
    if (this.lastChangeDir < 0 && elapsed < MPC.minOffMin) return -Math.ceil((MPC.minOffMin - elapsed) / MPC.slotMin);
    return 0;
  }

  replan(ctx: SmartContext) {
    const pr = ctx.buildProblem(ctx.minute, ctx.measuredDO, this.n, this.lockAt(ctx.minute));
    this.lastProblem = pr;
    this.plan = solveMpc(pr);
    this.planStart = ctx.minute;
  }

  plannedN(minute: number): number {
    if (!this.plan) return this.n;
    const k = Math.floor((minute - this.planStart) / MPC.slotMin);
    return this.plan.slots[Math.min(k, this.plan.slots.length - 1)];
  }

  decide(ctx: SmartContext): SmartDecision {
    const out: SmartDecision = {
      n: this.n, mode: 'mpc', replanned: false,
      safetyTriggered: false, safetyReleased: false, failsafeStarted: false, failsafeEnded: false,
    };
    // 1) Fail-safe：失去訊號 → 硬體接管全開（控制器無法規劃）
    if (ctx.commLost) {
      out.failsafeStarted = !this.commLost;
      this.commLost = true;
      this.forced = false;
      out.n = failSafe(true, this.n, ctx.nMax);
      out.mode = 'failsafe';
      return this.commit(out, ctx.minute);
    }
    let mustReplan = !this.plan || ctx.minute % MPC.replanMin === 0;
    if (this.commLost) {
      out.failsafeEnded = true;
      this.commLost = false;
      mustReplan = true;
    }
    // 2) 安全層（以實際量測 DO 判斷）
    const s = safetyLayer(this.forced, ctx.measuredDO, ctx.threshold);
    this.forced = s.forced;
    out.safetyTriggered = s.triggered;
    out.safetyReleased = s.released;
    if (s.released) mustReplan = true;
    // 3) MPC 規劃
    if (mustReplan) {
      this.replan(ctx);
      out.replanned = true;
    }
    if (this.forced) {
      out.n = ctx.nMax;
      out.mode = 'safety';
    } else {
      out.n = Math.min(this.plannedN(ctx.minute), ctx.nMax);
      out.mode = 'mpc';
    }
    return this.commit(out, ctx.minute);
  }

  private commit(out: SmartDecision, minute: number): SmartDecision {
    if (out.n !== this.n) {
      this.lastChangeDir = out.n > this.n ? 1 : -1;
      this.lastChangeMin = minute;
      this.n = out.n;
    }
    this.mode = out.mode;
    return out;
  }
}
