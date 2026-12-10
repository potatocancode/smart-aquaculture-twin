/**
 * Demo 情境：每個情境都是從 00:00 開始的 24 小時
 */
import { LIGHT, SIM, Sky } from '../config';
import { mulberry32 } from './rng';
import { Weather, buildWeather } from './weather';
import { Settings } from './settings';

export type ScenarioId = 'sunny' | 'cloudBurst' | 'outage' | 'free';

export interface Scenario {
  id: ScenarioId;
  key: string;
  name: string;
  description: string;
  /** 斷網時段（絕對分鐘，[start, end)） */
  outages: [number, number][];
  /** 是否開放所有參數手動調整 */
  free: boolean;
  weather: (s: Settings, seed?: number) => Weather;
}

const cf = LIGHT.cloudFactor;
const constant = (sky: Sky) => () => cf[sky];

export const SCENARIOS: Scenario[] = [
  {
    id: 'sunny', key: '1', name: '晴天',
    description: '白天光合作用使 DO 過飽和，智慧排程在白天與尖峰電價時段關閉水車，省電主要來源。',
    outages: [], free: false,
    weather: (_s, seed = SIM.seed) =>
      buildWeather(mulberry32(seed), 1, constant('sunny'), constant('sunny'), ['sunny'], ['sunny']),
  },
  {
    id: 'cloudBurst', key: '2', name: '陰天突襲',
    description: `預報晴天，實際 ${SIM.cloudBurstHour}:00 後轉陰雨。智慧排程透過滾動修正發現 DO 走低，提前在較便宜時段加開水車存氧。`,
    outages: [], free: false,
    weather: (_s, seed = SIM.seed) => {
      const t0 = SIM.cloudBurstHour * 60;
      const actual = (m: number) => {
        const x = Math.min(1, Math.max(0, (m - t0) / 30)); // 30 分鐘內由晴轉陰
        return cf.sunny + (cf.rainy - cf.sunny) * x;
      };
      return buildWeather(mulberry32(seed), 1, actual, constant('sunny'), ['rainy'], ['sunny']);
    },
  },
  {
    id: 'outage', key: '3', name: '斷網故障',
    description: `晴天，但 0${SIM.outageStartHour}:00–0${SIM.outageEndHour}:00 斷網，觸發 Fail-safe：硬體自動接管、水車強制全開。`,
    outages: [[SIM.outageStartHour * 60, SIM.outageEndHour * 60]], free: false,
    weather: (_s, seed = SIM.seed) =>
      buildWeather(mulberry32(seed), 1, constant('sunny'), constant('sunny'), ['sunny'], ['sunny']),
  },
  {
    id: 'free', key: '4', name: '自由模式',
    description: '所有參數可在側邊面板手動調整；可手動觸發斷網。',
    outages: [], free: true,
    weather: (s, seed = SIM.seed) =>
      buildWeather(mulberry32(seed), 1, constant(s.sky), constant(s.sky), [s.sky], [s.sky]),
  },
];

export const scenarioById = (id: ScenarioId) => SCENARIOS.find((x) => x.id === id)!;
