/**
 * 參數表（附錄）：數值一律從 src/config.ts 讀取；「來源」欄依 config.ts 註解分類。
 * 〔待查證〕＝需外部來源核對（佔位值、文獻值或法規值）。輸出 ../assets/params.json
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AERATOR, BIO, CARBON_FACTOR, CONTROL, LIGHT, MPC, POND, SAFETY, TARIFF_RATES, pondVolume } from '../../src/config';
import { kAerFromSpec } from '../../src/model/dynamics';

const V = '〔待查證〕';
const kAer = kAerFromSpec(AERATOR.powerKW, AERATOR.sae, pondVolume());
const rows: [string, string, string, string][] = [
  ['池面積', `${POND.areaM2.toLocaleString()}`, 'm²', '假設值'],
  ['平均水深', `${POND.depthM}`, 'm', '假設值'],
  ['鹽度', `${POND.salinity}`, 'ppt', '假設值'],
  ['日均水溫', `${POND.meanTempC}`, '°C', '假設值'],
  ['水溫日夜振幅', `${POND.tempAmplitudeC}`, '°C', '需求規格'],
  ['水車台數', `${AERATOR.count}`, '台', '需求規格'],
  ['單台功率', `${AERATOR.powerKW}`, 'kW', `假設值，核對銘牌${V}`],
  ['標準曝氣效率 SAE', `${AERATOR.sae}`, 'kg O₂/kWh', 'Boyd (1998) 平均 2.2、範圍 1.1–3.0，取偏保守值'],
  ['單台增氧係數 K_aer', kAer.toFixed(4), '1/h', '由規格推算'],
  ['最大產氧速率 P_max', `${BIO.pMax}`, 'mg/L/h', '校正值'],
  ['生物呼吸速率 r_bio', `${BIO.rBio}`, 'g O₂/kg/h', '校正假設值'],
  ['生物量密度', `${BIO.biomass}`, 'kg/m³', '假設值'],
  ['底泥與水體耗氧 r_sed', `${BIO.rSed}`, 'mg/L/h', '校正值'],
  ['溫度修正係數 θ', `${BIO.theta}`, '—', '假設值（文獻 1.024 修正增氧傳輸係數；套用於生物反應為簡化）'],
  ['自然復氧係數 K_nat', `${BIO.kNat}`, '1/h', '假設值'],
  ['雲量係數 晴/多雲/陰雨', `${LIGHT.cloudFactor.sunny} / ${LIGHT.cloudFactor.cloudy} / ${LIGHT.cloudFactor.rainy}`, '—', '需求規格'],
  ['DO 安全閾值', CONTROL.threshold.toFixed(1), 'mg/L', '本研究設計值'],
  ['MPC 安全裕度', `${CONTROL.margin}`, 'mg/L', '需求規格'],
  ['碳排權重 λ', `${CONTROL.lambda}`, '元/kgCO₂e', '影子碳價，參考碳費一般費率 300 元/公噸'],
  ['固定定時 開／關', `${CONTROL.fixedOnHour}:00／${String(CONTROL.fixedOffHour).padStart(2, '0')}:00`, '—', '需求規格'],
  ['重新規劃／預測視窗', `${MPC.replanMin} 分／${MPC.horizonH} 小時`, '—', '需求規格'],
  ['最少運轉／停機', `${MPC.minOnMin}／${MPC.minOffMin}`, '分', '需求規格'],
  ['安全層 強制全開／解除', `+${SAFETY.forceOnOffset}／+${SAFETY.releaseOffset}`, 'mg/L', '需求規格（閾值之上）'],
  ['夏月平日電價 尖/半尖/離峰', `${TARIFF_RATES.summer.weekday.peak} / ${TARIFF_RATES.summer.weekday.semi} / ${TARIFF_RATES.summer.weekday.off}`, '元/kWh', '台電低壓電力三段式（農漁業適用），電價表頁72'],
  ['週六半尖峰／週日全天', `${TARIFF_RATES.summer.saturday.semi}／${TARIFF_RATES.summer.sunday.off}`, '元/kWh', '同上（夏月）'],
  ['非夏月平日 半尖/離峰', `${TARIFF_RATES.nonSummer.weekday.semi} / ${TARIFF_RATES.nonSummer.weekday.off}`, '元/kWh', '同上（無尖峰）'],
  ['電力排碳係數 EF', `${CARBON_FACTOR}`, 'kgCO₂e/kWh', '能源署 114 年度公告'],
];
writeFileSync(resolve(__dirname, '../assets/params.json'), JSON.stringify({
  rows,
  aerator: { count: AERATOR.count, kW: AERATOR.powerKW, sae: AERATOR.sae, kAer, volume: pondVolume(), areaM2: POND.areaM2, depthM: POND.depthM },
  control: { threshold: CONTROL.threshold, margin: CONTROL.margin, lambda: CONTROL.lambda, replanMin: MPC.replanMin, horizonH: MPC.horizonH, minOn: MPC.minOnMin, minOff: MPC.minOffMin, forceOn: SAFETY.forceOnOffset, release: SAFETY.releaseOffset },
  tariff: TARIFF_RATES.summer.weekday, carbonFactor: CARBON_FACTOR,
}, null, 2));
console.log(rows.length, 'rows; K_aer', kAer.toFixed(4));
