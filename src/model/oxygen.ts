/**
 * 飽和溶氧濃度 DO_sat(T, S)
 *
 * 採用 Benson & Krause (1984) 方程式（APHA Standard Methods 4500-O 及 USGS
 * 與 Garcia & Gordon 1992 文獻中常用的形式），適用 0–40 °C、鹽度 0–40 ppt。
 *
 *   ln C = −139.34411 + 1.575701e5/T − 6.642308e7/T² + 1.243800e10/T³ − 8.621949e11/T⁴
 *          − S · (0.017674 − 10.754/T + 2140.7/T²)
 *
 * 其中 T 為絕對溫度 (K)，S 為鹽度 (ppt)，C 單位 mg/L（1 atm 下）。
 */
export function doSat(tempC: number, salinity: number): number {
  const T = tempC + 273.15;
  const lnC =
    -139.34411 +
    1.575701e5 / T -
    6.642308e7 / T ** 2 +
    1.2438e10 / T ** 3 -
    8.621949e11 / T ** 4 -
    salinity * (0.017674 - 10.754 / T + 2140.7 / T ** 2);
  return Math.exp(lnC);
}
