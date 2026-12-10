/**
 * 安全層（優先權最高，套用於智慧模式）
 *
 * 1. 遲滯式強制全開：量測 DO < 閾值 + forceOnOffset 時立即全開，
 *    直到 DO ≥ 閾值 + releaseOffset 才解除（避免在閾值附近反覆切換）。
 * 2. Fail-safe：控制器失去訊號（斷網 / AI 失效）時，硬體端（PLC 看門狗）自動接管，水車強制全開。
 */
import { SAFETY } from '../config';

export interface SafetyOutput {
  forced: boolean;
  triggered: boolean;
  released: boolean;
}

export function safetyLayer(
  wasForced: boolean, measuredDO: number, threshold: number,
  forceOnOffset = SAFETY.forceOnOffset, releaseOffset = SAFETY.releaseOffset,
): SafetyOutput {
  if (!wasForced && measuredDO < threshold + forceOnOffset) return { forced: true, triggered: true, released: false };
  if (wasForced && measuredDO >= threshold + releaseOffset) return { forced: false, triggered: false, released: true };
  return { forced: wasForced, triggered: false, released: false };
}

/** 硬體看門狗：失去控制訊號時回傳全開 */
export function failSafe(commLost: boolean, nPlanned: number, nMax: number): number {
  return commLost ? nMax : nPlanned;
}
