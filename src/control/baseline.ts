/**
 * 基準策略
 * A. 傳統模式：24 小時 N 台全開
 * B. 固定定時：fixedOnHour 到隔日 fixedOffHour 全開，其他時段關閉（預設 18:00–09:00）
 */
export function traditional(nMax: number): number {
  return nMax;
}

export function fixedSchedule(minute: number, nMax: number, onHour: number, offHour: number): number {
  const h = (minute % 1440) / 60;
  const on = onHour > offHour ? h >= onHour || h < offHour : h >= onHour && h < offHour;
  return on ? nMax : 0;
}
