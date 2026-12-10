/**
 * ESG 月報的背景計算與快取
 * 網頁載入後即在 Web Worker 計算預設天氣比例的 30 天結果；
 * 相同輸入直接回傳快取，只有輸入改變（滑桿、重新模擬）才重算。
 */
import { useSyncExternalStore } from 'react';
import { MonthlyInput, MonthlyResult } from '../sim/monthly';

class EsgCache {
  result: MonthlyResult | null = null;
  /** 0–1；null 表示沒有在計算 */
  progress: number | null = null;
  private cache = new Map<string, MonthlyResult>();
  private worker: Worker | null = null;
  private listeners = new Set<() => void>();
  private version = 0;

  request(input: MonthlyInput, force = false) {
    const key = JSON.stringify(input);
    const hit = this.cache.get(key);
    if (hit && !force) {
      this.worker?.terminate();
      this.worker = null;
      this.result = hit;
      this.progress = null;
      return this.emit();
    }
    this.worker?.terminate();
    const w = new Worker(new URL('../sim/monthly.worker.ts', import.meta.url), { type: 'module' });
    this.worker = w;
    this.progress = 0;
    this.emit();
    w.onmessage = (e) => {
      if (e.data.type === 'progress') {
        this.progress = e.data.done / e.data.total;
      } else {
        this.cache.set(key, e.data.result);
        this.result = e.data.result;
        this.progress = null;
        w.terminate();
        if (this.worker === w) this.worker = null;
      }
      this.emit();
    };
    w.postMessage(input);
  }

  private emit() {
    this.version++;
    for (const l of this.listeners) l();
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getVersion = () => this.version;
}

export const esgCache = new EsgCache();

export function useEsg() {
  useSyncExternalStore(esgCache.subscribe, esgCache.getVersion);
  return esgCache;
}
