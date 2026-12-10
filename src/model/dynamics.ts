/**
 * 溶氧 (DO) 動態模型（純函式）
 *
 *   dDO/dt = P(t) − R(t) + K_nat·(DO_sat − DO) + n(t)·K_aer·(DO_sat − DO)
 *
 *   P(t) = P_max · (I/I_max) · θ^(T−20)                光合作用產氧
 *   R(t) = (r_bio · B + r_sed) · θ^(T−20)              呼吸耗氧（生物 + 底泥/水體）
 *
 * 所有速率單位為 mg/L/h，時間步長單位為小時。
 */
import { doSat } from './oxygen';

export interface PondParams {
  /** 最大光合作用產氧速率 (mg/L/h) */
  pMax: number;
  /** 單位生物量呼吸速率 (g O₂ / kg 生物 / h) */
  rBio: number;
  /** 生物量密度 (kg/m³) */
  biomass: number;
  /** 底泥與水體（浮游生物、細菌）耗氧 (mg/L/h) */
  rSed: number;
  /** 溫度修正係數 θ（無因次） */
  theta: number;
  /** 自然表面再曝氣係數 (1/h) */
  kNat: number;
  /** 單台水車等效 KLa (1/h) */
  kAer: number;
  /** 鹽度 (ppt) */
  salinity: number;
}

/** 單一時刻的環境條件 */
export interface EnvState {
  /** 水溫 (°C) */
  tempC: number;
  /** 相對日照 I/I_max（已含雲量），0–1 */
  light: number;
}

/**
 * 由水車規格推算單台等效 KLa (1/h)
 *   K_aer = 馬達功率(kW) × SAE(kg O₂/kWh) ÷ (池水體積(m³) × DO_sat,20(mg/L = g/m³))
 * 分子換算成 g O₂/h（×1000）。DO_sat,20 採 20 °C 清水（SAE 的標準測試條件）。
 */
export function kAerFromSpec(powerKW: number, saeKgPerKWh: number, volumeM3: number): number {
  const sotrGPerH = powerKW * saeKgPerKWh * 1000;
  return sotrGPerH / (volumeM3 * doSat(20, 0));
}

export function tempFactor(theta: number, tempC: number): number {
  return Math.pow(theta, tempC - 20);
}

export function photosynthesis(p: PondParams, env: EnvState): number {
  return p.pMax * env.light * tempFactor(p.theta, env.tempC);
}

export function respiration(p: PondParams, env: EnvState): number {
  return (p.rBio * p.biomass + p.rSed) * tempFactor(p.theta, env.tempC);
}

/** dDO/dt (mg/L/h) */
export function doDerivative(p: PondParams, env: EnvState, dO: number, nOn: number): number {
  const sat = doSat(env.tempC, p.salinity);
  return photosynthesis(p, env) - respiration(p, env) + (p.kNat + nOn * p.kAer) * (sat - dO);
}

/** Euler 法積分一步；DO 下限截斷為 0 */
export function stepDO(p: PondParams, env: EnvState, dO: number, nOn: number, dtH: number): number {
  return Math.max(0, dO + doDerivative(p, env, dO, nOn) * dtH);
}
