/**
 * 環境驅動函式：日照與水溫（純函式，不含隨機性；隨機擾動由 sim/weather.ts 加上）
 * 時間單位：當日分鐘數 minute ∈ [0, 1440)
 */

/**
 * 晴空相對日照 I/I_max ∈ [0, 1]
 * 日出到日落之間為半週期正弦，其他時段為 0。
 */
export function clearSkyIrradiance(minute: number, sunriseH: number, sunsetH: number): number {
  const h = (((minute / 60) % 24) + 24) % 24;
  if (h <= sunriseH || h >= sunsetH) return 0;
  return Math.sin((Math.PI * (h - sunriseH)) / (sunsetH - sunriseH));
}

/**
 * 水溫 T(t) (°C)：以日均溫為中心的餘弦日變化，最高溫出現在 peakHour。
 */
export function waterTemp(minute: number, meanC: number, amplitudeC: number, peakHour: number): number {
  const h = minute / 60;
  return meanC + amplitudeC * Math.cos((2 * Math.PI * (h - peakHour)) / 24);
}
