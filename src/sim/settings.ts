/**
 * 可由 UI 調整的參數（預設值全部來自 config.ts）
 */
import {
  AERATOR, BIO, CARBON_FACTOR, CONTROL, MPC, POND, Season, Sky, TariffScheme, pondVolume,
} from '../config';
import { PondParams, kAerFromSpec } from '../model/dynamics';

export interface Settings {
  biomass: number;
  meanTempC: number;
  salinity: number;
  aeratorCount: number;
  aeratorKW: number;
  lambda: number;
  threshold: number;
  margin: number;
  season: Season;
  tariffScheme: TariffScheme;
  /** 自由模式的天氣（晴 / 多雲 / 陰雨） */
  sky: Sky;
  pMax: number;
  rSed: number;
  carbonFactor: number;
}

export function defaultSettings(): Settings {
  return {
    biomass: BIO.biomass,
    meanTempC: POND.meanTempC,
    salinity: POND.salinity,
    aeratorCount: AERATOR.count,
    aeratorKW: AERATOR.powerKW,
    lambda: CONTROL.lambda,
    threshold: CONTROL.threshold,
    margin: CONTROL.margin,
    season: 'summer',
    tariffScheme: 'new2024',
    sky: 'sunny',
    pMax: BIO.pMax,
    rSed: BIO.rSed,
    carbonFactor: CARBON_FACTOR,
  };
}

export function pondParamsFrom(s: Settings): PondParams {
  return {
    pMax: s.pMax,
    rBio: BIO.rBio,
    biomass: s.biomass,
    rSed: s.rSed,
    theta: BIO.theta,
    kNat: BIO.kNat,
    kAer: kAerFromSpec(s.aeratorKW, AERATOR.sae, pondVolume()),
    salinity: s.salinity,
  };
}

/** MPC 規劃時要維持的 DO 下限 = 閾值 + 裕度 */
export const mpcTarget = (s: Settings) => s.threshold + s.margin;
export { MPC };
