/**
 * 天氣：「真實天氣」（驅動模擬）與「天氣預報」（給控制器用）
 * 雲量以「雲量係數」表示（晴 1.0、多雲 0.5、陰雨 0.2），逐分鐘一個值，可跨多天。
 */
import { LIGHT, Sky } from '../config';
import { clearSkyIrradiance } from '../model/environment';
import { Rng, gaussian } from './rng';

export interface Weather {
  /** 真實雲量係數（逐分鐘） */
  actualCloud: Float32Array;
  /** 預報雲量係數（逐分鐘，含預報誤差） */
  forecastCloud: Float32Array;
  /** 日照隨機擾動（相對值，逐分鐘） */
  noise: Float32Array;
  /** 每天的天氣標籤（真實 / 預報），給 UI 顯示 */
  daySky: Sky[];
  forecastSky: Sky[];
}

/** 一階自迴歸 (AR(1)) 平滑雜訊 */
function arNoise(rng: Rng, len: number, std: number, rho: number): Float32Array {
  const out = new Float32Array(len);
  let x = 0;
  const s = Math.sqrt(1 - rho * rho) * std;
  for (let i = 0; i < len; i++) {
    x = rho * x + s * gaussian(rng);
    out[i] = x;
  }
  return out;
}

/**
 * 建立天氣
 * @param actualFn  每分鐘的真實雲量係數
 * @param forecastFn 每分鐘的「預報基準」雲量係數（之後再疊加預報誤差）
 */
export function buildWeather(
  rng: Rng, days: number,
  actualFn: (m: number) => number,
  forecastFn: (m: number) => number,
  daySky: Sky[], forecastSky: Sky[],
): Weather {
  const len = days * 1440;
  const noise = arNoise(rng, len, LIGHT.noiseStd, 0.97);
  const fErr = arNoise(rng, len, LIGHT.forecastErrorStd, 0.995);
  const actualCloud = new Float32Array(len);
  const forecastCloud = new Float32Array(len);
  for (let m = 0; m < len; m++) {
    actualCloud[m] = actualFn(m);
    forecastCloud[m] = Math.max(0.05, Math.min(1.1, forecastFn(m) * (1 + fErr[m])));
  }
  return { actualCloud, forecastCloud, noise, daySky, forecastSky };
}

/** 超出天氣資料範圍時，沿用前一天同時刻（MPC 預測視窗可能跨過午夜） */
export const wIndex = (w: Weather, m: number) => {
  const len = w.actualCloud.length;
  let i = m;
  while (i >= len) i -= 1440;
  return Math.max(0, i);
};

/** 真實相對日照 I/I_max（含雲量與隨機擾動） */
export function actualLight(w: Weather, m: number): number {
  const i = wIndex(w, m);
  const clear = clearSkyIrradiance(m % 1440, LIGHT.sunriseH, LIGHT.sunsetH);
  return Math.max(0, clear * w.actualCloud[i] * (1 + w.noise[i]));
}

/**
 * 控制器使用的「預測日照」：預報 + 持續性修正（persistence nowcast）
 * 在 now 時刻觀測到的雲量偏差 (觀測 − 預報)，對未來 τ 分鐘以 exp(−τ/τc) 衰減疊加，
 * 這就是「滾動修正」的來源：每次重新規劃都用最新觀測校正預報。
 */
export const NOWCAST_TAU_MIN = 180;
export function predictedLight(w: Weather, now: number, m: number): number {
  const iNow = wIndex(w, now);
  const bias = w.actualCloud[iNow] - w.forecastCloud[iNow];
  const cloud = w.forecastCloud[wIndex(w, m)] + bias * Math.exp(-(m - now) / NOWCAST_TAU_MIN);
  const clear = clearSkyIrradiance(m % 1440, LIGHT.sunriseH, LIGHT.sunsetH);
  return Math.max(0, clear * Math.max(0.05, cloud));
}

/** 雲量係數 → 天氣標籤 */
export function skyOf(cloud: number): Sky {
  return cloud > 0.75 ? 'sunny' : cloud > 0.35 ? 'cloudy' : 'rainy';
}
export const SKY_LABEL: Record<Sky, string> = { sunny: '晴', cloudy: '多雲', rainy: '陰雨' };
