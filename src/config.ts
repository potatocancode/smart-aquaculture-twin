/**
 * ============================================================================
 *  全域參數設定
 *  所有物理參數、電價、碳排係數都集中於此。
 *  每個參數註明「單位」與「來源 / 假設值」。標示 TODO 者需由組員查證後替換。
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 1. 養殖池
// ---------------------------------------------------------------------------
export const POND = {
  /** 池面積 (m²)。0.5 公頃。假設值（台灣常見白蝦養殖池規模 0.3–1 公頃）。 */
  areaM2: 5000,
  /** 平均水深 (m)。假設值。 */
  depthM: 1.5,
  /** 鹽度 (ppt)。假設值：半鹹水白蝦養殖常見 10–25 ppt。 */
  salinity: 15,
  /** 日均水溫 (°C)。假設值：夏季南部魚塭。 */
  meanTempC: 28,
  /** 水溫日夜振幅 (°C)。假設值（需求規格約 1.5 °C）。 */
  tempAmplitudeC: 1.5,
  /** 日最高水溫出現時刻 (時)。假設值（需求規格 15:00）。 */
  tempPeakHour: 15,
  /** 午夜 00:00 的初始 DO (mg/L)。假設值，接近 4 台全開時的週期穩態。 */
  initialDO: 6.0,
};

/** 池水體積 (m³) */
export const pondVolume = (areaM2 = POND.areaM2, depthM = POND.depthM) => areaM2 * depthM;

// ---------------------------------------------------------------------------
// 2. 水車（葉輪式增氧機）
// ---------------------------------------------------------------------------
export const AERATOR = {
  /**
   * 單台馬達功率 (kW)。2 HP ≈ 1.5 kW。
   * 註：需求原訂 1 HP × 4 台，但經校正後 4 HP/0.5 ha 的增氧能力（等效 KLa ≈ 0.08 /h）
   * 無法同時滿足「不開水車凌晨 DO < 3」與「全開夜間 DO ≥ 4.5」，故改為 2 HP × 4 台
   * （16 HP/ha，屬集約式白蝦池常見配置）。
   * TODO: 組員需依實際水車銘牌規格核對。
   */
  powerKW: 1.5,
  /**
   * 標準曝氣效率 SAE (kg O₂/kWh)。
   * 來源：Boyd (1998) Aquacultural Engineering 18:9–40, Table 3：槳葉式水車平均 2.2、
   * 範圍 1.1–3.0 kg O₂/kWh；1.8 為範圍內偏保守的取值。
   * TODO: 組員可依廠商型錄替換。
   */
  sae: 1.8,
  /** 每池水車台數 (台)。需求規格。 */
  count: 4,
};

// ---------------------------------------------------------------------------
// 3. 生物 / 水質動力學（已校正，見 src/model/calibration.test.ts）
// ---------------------------------------------------------------------------
export const BIO = {
  /**
   * 20 °C 時最大光合作用產氧速率 P_max (mg/L/h)。
   * 校正值：讓晴天不開水車時下午 DO 約 9–10 mg/L（過飽和）。
   */
  pMax: 1.4,
  /**
   * 白蝦單位生物量呼吸速率 r_bio (g O₂ / kg 蝦 / h)，20 °C。
   * 校正假設值：取 0.5，讓夜間耗氧符合校正目標（見 calibration.test.ts）；白蝦文獻值〔待查證〕。
   */
  rBio: 0.5,
  /** 生物量密度 (kg/m³)。假設值：0.3 kg/m³ × 1.5 m ≈ 4.5 t/ha 在池量。 */
  biomass: 0.3,
  /**
   * 底泥 + 水體（浮游生物、細菌）耗氧 r_sed (mg/L/h)，20 °C。
   * 校正值：讓晴天不開水車時 DO 在 04:00–06:00 跌破 3 mg/L。
   */
  rSed: 0.33,
  /**
   * 溫度修正係數 θ（無因次），用於 P 與 R 的 θ^(T−20) 修正。
   * 假設值：文獻中 1.024 用於修正增氧傳輸係數 K_La（Boyd 1998, Eq. 8）；
   * 套用於光合作用與呼吸等生物反應為本模型的簡化。
   */
  theta: 1.024,
  /**
   * 自然表面再曝氣係數 K_nat (1/h)。
   * 假設值：風驅動傳氧約 0.5–1 m/d ÷ 水深 1.5 m ≈ 0.3–0.7 /d ≈ 0.02 /h。
   */
  kNat: 0.02,
};

// ---------------------------------------------------------------------------
// 4. 日照與天氣
// ---------------------------------------------------------------------------
export type Sky = 'sunny' | 'cloudy' | 'rainy';

export const LIGHT = {
  /** 日出 (時)。需求規格。 */
  sunriseH: 6,
  /** 日落 (時)。需求規格。 */
  sunsetH: 18,
  /** 雲量係數（相對日照乘數，無因次）。需求規格：晴 1.0、多雲 0.5、陰雨 0.2。 */
  cloudFactor: { sunny: 1.0, cloudy: 0.5, rainy: 0.2 } as Record<Sky, number>,
  /** 日照隨機擾動標準差（相對值）。假設值。 */
  noiseStd: 0.05,
  /** 預報雲量誤差標準差（相對值）。假設值。 */
  forecastErrorStd: 0.05,
};

// ---------------------------------------------------------------------------
// 5. 控制策略
// ---------------------------------------------------------------------------
export const CONTROL = {
  /**
   * DO 安全閾值 (mg/L)。本研究設計值。
   * 參考：Poonkodi et al. (2016) J. Exp. Zool. India 19(1):195–200 引用的建議值，
   * 原文單位為 ml/L，與本研究閾值的關係〔待查證〕。
   */
  threshold: 4.0,
  /** MPC 預測 DO 的安全裕度 (mg/L)。需求規格。 */
  margin: 0.5,
  /**
   * 碳排權重 λ (元 / kgCO₂e)。
   * 影子碳價：參考台灣碳費一般費率 300 元/公噸（環境部碳費費率審議會 2024-10-07 決議）。
   * 養殖場排放規模不在碳費徵收範圍內，此權重只用來把碳排放進最佳化目標；UI 可調整。
   */
  lambda: 0.3,
  /** 策略 B 固定定時：開啟時刻 (時)。需求規格。 */
  fixedOnHour: 18,
  /** 策略 B 固定定時：關閉時刻 (時)。需求規格。 */
  fixedOffHour: 9,
};

export const MPC = {
  /** 重新規劃間隔 (分)。需求規格。 */
  replanMin: 15,
  /** 預測視窗 (時)。需求規格。 */
  horizonH: 6,
  /** 決策時段長度 (分)。需求規格。 */
  slotMin: 15,
  /** 水車開機後最少運轉 (分)。需求規格。 */
  minOnMin: 30,
  /** 水車關機後最少停機 (分)。需求規格。 */
  minOffMin: 15,
  /** DP 的 DO 網格間距 (mg/L)。 */
  gridStep: 0.05,
  /** DP 的 DO 網格上限 (mg/L)。 */
  gridMax: 16,
};

export const SAFETY = {
  /** 量測 DO < 閾值 + 此值 → 立即強制全開 (mg/L)。需求規格。 */
  forceOnOffset: 0.3,
  /** 強制全開直到 DO ≥ 閾值 + 此值才解除 (mg/L)。需求規格。 */
  releaseOffset: 1.0,
};

// ---------------------------------------------------------------------------
// 6. 時間電價（三段式）
// ---------------------------------------------------------------------------
export type Tier = 'peak' | 'semi' | 'off';
export type Season = 'summer' | 'nonSummer';
export type TariffScheme = 'new2024' | 'legacy';

export interface TariffPeriod {
  /** 起始 (時，含) */ start: number;
  /** 結束 (時，不含) */ end: number;
  tier: Tier;
}

export const TIER_LABEL: Record<Tier, string> = { peak: '尖峰', semi: '半尖峰', off: '離峰' };

/** 星期別：週一至週五為平日；週日與離峰日（國定假日）全天離峰 */
export type DayType = 'weekday' | 'saturday' | 'sunday';
export const DAY_TYPE_LABEL: Record<DayType, string> = { weekday: '平日', saturday: '週六', sunday: '週日' };

// 台電「農漁業適用低壓電力三段式時間電價」
// 來源：台灣電力公司〈詳細電價表〉（114/11/17 經濟部經授能字第11400334600號函同意備查），
//   附錄二 經濟部111年12月28日經能字第11120080290號函核定電價表，二、低壓電力電價，頁72。
// 夏月 = 6/1–9/30；非夏月 = 其餘月份。下表為週一至週五（平日）時段。
export const TARIFF_PERIODS: Record<TariffScheme, Record<Season, TariffPeriod[]>> = {
  new2024: {
    summer: [
      { start: 0, end: 9, tier: 'off' },
      { start: 9, end: 16, tier: 'semi' },
      { start: 16, end: 22, tier: 'peak' },
      { start: 22, end: 24, tier: 'semi' },
    ],
    nonSummer: [
      { start: 0, end: 6, tier: 'off' },
      { start: 6, end: 11, tier: 'semi' },
      { start: 11, end: 14, tier: 'off' },
      { start: 14, end: 24, tier: 'semi' },
    ],
  },
  // 舊制（2024 年以前）三段式：夏月尖峰 10–12、13–17 時。以整點近似（舊制部分時段為 07:30、22:30）。
  legacy: {
    summer: [
      { start: 0, end: 7, tier: 'off' },
      { start: 7, end: 10, tier: 'semi' },
      { start: 10, end: 12, tier: 'peak' },
      { start: 12, end: 13, tier: 'semi' },
      { start: 13, end: 17, tier: 'peak' },
      { start: 17, end: 22, tier: 'semi' },
      { start: 22, end: 24, tier: 'off' },
    ],
    nonSummer: [
      { start: 0, end: 7, tier: 'off' },
      { start: 7, end: 22, tier: 'semi' },
      { start: 22, end: 24, tier: 'off' },
    ],
  },
};

// 週六時段（同上來源頁72）：夏月 09:00–24:00 半尖峰、其餘離峰；非夏月 06:00–11:00、14:00–24:00 半尖峰、其餘離峰。
// 週日及離峰日：全天離峰。舊制只用於比較平日時段，週末沿用同一套規定。
export const WEEKEND_PERIODS: Record<'saturday' | 'sunday', Record<Season, TariffPeriod[]>> = {
  saturday: {
    summer: [
      { start: 0, end: 9, tier: 'off' },
      { start: 9, end: 24, tier: 'semi' },
    ],
    nonSummer: [
      { start: 0, end: 6, tier: 'off' },
      { start: 6, end: 11, tier: 'semi' },
      { start: 11, end: 14, tier: 'off' },
      { start: 14, end: 24, tier: 'semi' },
    ],
  },
  sunday: {
    summer: [{ start: 0, end: 24, tier: 'off' }],
    nonSummer: [{ start: 0, end: 24, tier: 'off' }],
  },
};

// 每度流動電費 (元/kWh)，同上來源頁72。非夏月平日與週六無尖峰時段；peak 欄只在有尖峰時段時用到。
export const TARIFF_RATES: Record<Season, Record<DayType, Record<Tier, number>>> = {
  summer: {
    weekday: { peak: 5.19, semi: 3.22, off: 1.44 },
    saturday: { peak: 5.19, semi: 1.94, off: 1.44 },
    sunday: { peak: 5.19, semi: 1.44, off: 1.44 },
  },
  nonSummer: {
    weekday: { peak: 3.13, semi: 3.13, off: 1.37 },
    saturday: { peak: 1.86, semi: 1.86, off: 1.37 },
    sunday: { peak: 1.37, semi: 1.37, off: 1.37 },
  },
};

// ---------------------------------------------------------------------------
// 7. 碳排係數
// ---------------------------------------------------------------------------
/**
 * 電力排碳係數 (kgCO₂e/kWh)。
 * 來源：經濟部能源署 2026-06-02 公布之 114 年度公用售電業電力排碳係數 0.467
 * （https://www.moeaea.gov.tw/ecw/populace/content/wHandMenuFile.ashx?file_id=17083）。
 * 同次公告另有產業別 0.466、住宅 0.471；本專案採公用售電業係數。
 */
export const CARBON_FACTOR = 0.467;

// ---------------------------------------------------------------------------
// 8. 模擬 / Demo
// ---------------------------------------------------------------------------
export const SIM = {
  /** Euler 積分步長 (分)。需求規格。 */
  dtMin: 1,
  /** 一天分鐘數 */
  dayMin: 1440,
  /** 1x 倍速下 24 小時播放秒數 (s)。需求規格：約 60 秒。 */
  secondsPerDayAt1x: 60,
  /** 可選倍速 */
  speeds: [0.5, 1, 2, 4] as const,
  /** 「豪雨」情境：實際轉為豪雨的時刻 (時)。 */
  cloudBurstHour: 10,
  /**
   * 「豪雨」情境的實際雲量係數（無因次）。假設值：濃厚雨雲，比一般陰雨 (0.2) 更暗。
   * 選 0.1 使固定定時（09:00–18:00 關閉）在傍晚跌破安全閾值。
   */
  cloudBurstFactor: 0.1,
  /** 「斷網故障」情境：斷網時段 (時)。需求規格。 */
  outageStartHour: 16,
  outageEndHour: 18,
  /** 白蝦浮頭（缺氧行為）DO 門檻 (mg/L)。需求規格。DO 介於此值與安全閾值之間為「緊迫」。 */
  shrimpDistressDO: 3,
  /** 每池白蝦點數。需求規格 30–50。 */
  shrimpCount: 40,
  /** 隨機種子（固定以確保每次 Demo 相同）。 */
  seed: 20261210,
};

// ---------------------------------------------------------------------------
// 9. ESG 月報
// ---------------------------------------------------------------------------
export const MONTHLY = {
  /** 模擬天數 */
  days: 30,
  /** 隨機天氣比例預設（晴 / 多雲 / 陰雨），需加總為 1。假設值。 */
  skyMix: { sunny: 0.5, cloudy: 0.3, rainy: 0.2 } as Record<Sky, number>,
};
