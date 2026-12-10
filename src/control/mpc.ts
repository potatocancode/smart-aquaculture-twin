/**
 * 智慧排程：滾動式最佳化（MPC）— 動態規劃求解
 * ---------------------------------------------------------------------------
 * 原始問題（混合整數規劃）：
 *   min  Σ_k  n_k · kW · Δt · (c_k + λ·EF)
 *   s.t. DO_{t+1} = DO_t + Δt·[P_t − R_t + (K_nat + n_k·K_aer)(DO_sat,t − DO_t)]
 *        DO_t ≥ DO_min + 裕度                （每一分鐘）
 *        n_k ∈ {0,…,N}                        （整數）
 *        最少運轉 30 分 / 最少停機 15 分
 *
 * 因為增氧項 n_k·(DO_sat − DO) 是「決策變數 × 狀態」的雙線性形式，無法直接用線性規劃求解。
 * 這裡把 DO 離散成網格（預設 0.05 mg/L），在 (DO, 上一時段台數, 啟停鎖定) 狀態空間上做
 * 逆向動態規劃（Bellman 遞迴），再從實際量測 DO 做連續值的前向展開得到排程。
 * 這是線性規劃公式化後的近似求解：網格插值帶來 ~0.05 mg/L 等級誤差，由安全裕度吸收。
 *
 * DO 限制採「軟約束」：低於目標每 mg/L·h 罰 PENALTY 元（大 M 法），
 * 確保即使初始 DO 已低於目標（例如突然轉陰）也一定有解，此時解會趨近全開。
 *
 * 啟停限制以「機群層級」處理：加開後 minOn 時段內不得減少台數、減少後 minOff 時段內不得加開。
 * 這比逐台限制更嚴格（保守），所以解一定滿足逐台限制。預設 minOff = 15 分 = 1 時段，
 * 在 15 分鐘決策粒度下已自動滿足。
 */

export interface MpcProblem {
  /** 目前量測 DO (mg/L) */
  do0: number;
  /** 目前運轉台數 */
  nPrev: number;
  /** 啟停鎖定：>0 表示接下來 lock 個時段不得減少；<0 表示 −lock 個時段不得增加 */
  lock: number;
  nMax: number;
  slots: number;
  slotMin: number;
  /** 以下為逐分鐘陣列，長度 = slots × slotMin（已含溫度修正） */
  P: Float64Array;
  R: Float64Array;
  sat: Float64Array;
  /** 每分鐘「有效價格」 = 電價 + λ × 排碳係數 (元/kWh) */
  price: Float64Array;
  kNat: number;
  kAer: number;
  kW: number;
  /** DO 目標下限 (mg/L) = 閾值 + 裕度 */
  target: number;
  /** 加開後不得減少的時段數 = ceil(minOn/slot) − 1 */
  lockUp: number;
  /** 減少後不得加開的時段數 = ceil(minOff/slot) − 1 */
  lockDown: number;
  gridStep: number;
  gridMax: number;
}

export interface MpcResult {
  /** 每個時段的台數 */
  slots: number[];
  /** 逐分鐘預測 DO（長度 slots × slotMin + 1，含起點） */
  predicted: Float32Array;
  /** 目標函數值（元，不含罰項） */
  cost: number;
  /** 預測期間低於目標的累計量 (mg/L·h)，0 表示可行 */
  violation: number;
  solveMs: number;
}

/** 低於目標的罰金 (元 / (mg/L·h))，大 M */
export const PENALTY = 1e4;

/** 從 do0 用固定台數 a 走完一個時段，回傳末端 DO、罰項量 */
function simulateSlot(pr: MpcProblem, k: number, a: number, do0: number, out?: Float32Array, outOffset = 0) {
  const dt = 1 / 60;
  const base = k * pr.slotMin;
  const kTot = pr.kNat + a * pr.kAer;
  let d = do0;
  let viol = 0;
  for (let j = 0; j < pr.slotMin; j++) {
    const m = base + j;
    d = d + dt * (pr.P[m] - pr.R[m] + kTot * (pr.sat[m] - d));
    if (d < 0) d = 0;
    if (d < pr.target) viol += (pr.target - d) * dt;
    if (out) out[outOffset + j + 1] = d;
  }
  return { d, viol };
}

function slotEnergyCost(pr: MpcProblem, k: number): number {
  let s = 0;
  const base = k * pr.slotMin;
  for (let j = 0; j < pr.slotMin; j++) s += pr.price[base + j];
  return (pr.kW * s) / 60; // 單台一個時段的成本
}

export function solveMpc(pr: MpcProblem): MpcResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { nMax, slots: K, gridStep } = pr;
  const G = Math.floor(pr.gridMax / gridStep) + 1;
  const nN = nMax + 1;
  const L = pr.lockUp + pr.lockDown + 1; // lock ∈ [−lockDown, lockUp]
  const lockIdx = (l: number) => l + pr.lockDown;
  const stateSize = nN * L * G;

  const nextLock = (l: number, prev: number, a: number) =>
    a > prev ? pr.lockUp : a < prev ? -pr.lockDown : l > 0 ? l - 1 : l < 0 ? l + 1 : 0;
  const allowed = (l: number, prev: number, a: number) => !((l > 0 && a < prev) || (l < 0 && a > prev));

  const unitCost = new Float64Array(K);
  for (let k = 0; k < K; k++) unitCost[k] = slotEnergyCost(pr, k);

  // V[k] : 第 k 時段開始前的價值函數，V[K] = 0
  const V: Float64Array[] = new Array(K + 1);
  V[K] = new Float64Array(stateSize);

  const interp = (v: Float64Array, off: number, d: number) => {
    let x = d / gridStep;
    if (x <= 0) return v[off];
    if (x >= G - 1) return v[off + G - 1];
    const i = Math.floor(x);
    const f = x - i;
    return v[off + i] * (1 - f) + v[off + i + 1] * f;
  };

  const nextD = new Float64Array(nN * G);
  const pen = new Float64Array(nN * G);
  const dt = 1 / 60;
  for (let k = K - 1; k >= 0; k--) {
    // 預先計算：每個網格點 × 每種台數 的時段轉移（與上一時段台數、鎖定無關）
    // 加速：台數固定時 Euler 遞推是 DO 的仿射函數 d_j = α_j·d0 + β_j（α_j > 0，對 d0 單調）。
    // 若 d0 ≥ d0* = max_j (target − β_j)/α_j，整個時段都不低於目標 → 罰項為 0、末端 = α·d0 + β，O(1)。
    // 只有低於 d0* 的網格點才逐分鐘模擬（含 DO ≥ 0 截斷），結果與逐分鐘模擬完全相同。
    for (let a = 0; a < nN; a++) {
      const kTot = pr.kNat + a * pr.kAer;
      const decay = 1 - kTot * dt;
      let alpha = 1, beta = 0, d0star = -Infinity;
      const base = k * pr.slotMin;
      for (let j = 0; j < pr.slotMin; j++) {
        const m = base + j;
        alpha *= decay;
        beta = beta * decay + dt * (pr.P[m] - pr.R[m] + kTot * pr.sat[m]);
        const need = (pr.target - beta) / alpha;
        if (need > d0star) d0star = need;
      }
      for (let i = 0; i < G; i++) {
        const d0 = i * gridStep;
        if (d0 >= d0star) {
          nextD[a * G + i] = alpha * d0 + beta;
          pen[a * G + i] = 0;
        } else {
          const r = simulateSlot(pr, k, a, d0);
          nextD[a * G + i] = r.d;
          pen[a * G + i] = r.viol * PENALTY;
        }
      }
    }
    const Vk = new Float64Array(stateSize);
    const Vn = V[k + 1];
    for (let prev = 0; prev < nN; prev++) {
      for (let l = -pr.lockDown; l <= pr.lockUp; l++) {
        const sOff = (prev * L + lockIdx(l)) * G;
        for (let i = 0; i < G; i++) {
          let best = Infinity;
          for (let a = 0; a < nN; a++) {
            if (!allowed(l, prev, a)) continue;
            const nl = nextLock(l, prev, a);
            const c = a * unitCost[k] + pen[a * G + i] + interp(Vn, (a * L + lockIdx(nl)) * G, nextD[a * G + i]);
            if (c < best) best = c;
          }
          Vk[sOff + i] = best;
        }
      }
    }
    V[k] = Vk;
  }

  // 前向展開：從實際（連續）DO 出發
  const predicted = new Float32Array(K * pr.slotMin + 1);
  predicted[0] = pr.do0;
  const plan: number[] = [];
  let d = pr.do0;
  let prev = Math.min(pr.nPrev, nMax);
  let l = Math.max(-pr.lockDown, Math.min(pr.lockUp, pr.lock));
  let cost = 0;
  let violation = 0;
  for (let k = 0; k < K; k++) {
    let best = Infinity;
    let bestA = nMax;
    for (let a = 0; a < nN; a++) {
      if (!allowed(l, prev, a)) continue;
      const r = simulateSlot(pr, k, a, d);
      const nl = nextLock(l, prev, a);
      const c = a * unitCost[k] + r.viol * PENALTY + interp(V[k + 1], (a * L + lockIdx(nl)) * G, r.d);
      if (c < best - 1e-9) {
        best = c;
        bestA = a;
      }
    }
    const r = simulateSlot(pr, k, bestA, d, predicted, k * pr.slotMin);
    cost += bestA * unitCost[k];
    violation += r.viol;
    l = nextLock(l, prev, bestA);
    prev = bestA;
    d = r.d;
    plan.push(bestA);
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { slots: plan, predicted, cost, violation, solveMs: t1 - t0 };
}
