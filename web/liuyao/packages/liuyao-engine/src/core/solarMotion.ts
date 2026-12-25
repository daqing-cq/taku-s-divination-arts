/**
 * 太阳视运动 · 本地天文算法（取代原「预生成节气表」）
 *
 * 节气 = 太阳视黄经达到 15° 整倍数的时刻。本模块用三段公开模型实时求解，
 * 全部为纯函数、无 I/O、不依赖 Intl，覆盖公元 1000–3000 年（|τ| ≤ 1.05）：
 *
 *   1. 地球日心黄经 / 向径：VSOP87D（Bretagnon & Francou 1987）完整级数
 *      L = Σ_k τ^k Σ A·cos(B + C·τ)，τ = (JDE − 2451545) / 365250（JDE 为力学时 TT）
 *   2. 黄经章动 Δψ：IAU 2000B（77 项，J2000 附近 1 mas）
 *   3. ΔT = TT − UT1：Espenak & Meeus (2006) 多项式 + 2005 年起的 IERS 实测节点
 *
 * 太阳视黄经（Meeus《Astronomical Algorithms》第 25 章）：
 *   λ = Θ + 180° − 1.397″T − 0.00031″T²（FK5 修正）+ Δψ − 20.4898″/R（光行差）
 *
 * 精度说明（详见 scripts/build-solar-motion.mjs 与 tests/time.test.ts）：
 *   黄经模型本身误差 < 0.05″（约 1 秒）；节气时刻的误差主要来自 ΔT——
 *   1970 年以后为实测（亚秒级），1600–1970 年数秒，1000–1600 年为历史推算（分钟级），
 *   二十一世纪之后为外推（越远越不确定）。这是所有历法工具共有的物理极限。
 */
import {
  DELTA_T_OBSERVED, NUTATION_2000B, VSOP87D_L, VSOP87D_R,
} from "../data/solarMotion.js";

const DEG = Math.PI / 180;
const ARCSEC = DEG / 3600;
const TWO_PI = 2 * Math.PI;

export const JD_J2000 = 2451545.0;
/** Unix 纪元（1970-01-01T00:00:00Z）的儒略日 */
export const JD_UNIX_EPOCH = 2440587.5;
/** τ 的绝对值上限：|τ| ≤ 1.05 ↔ 公元约 949–3051 年 */
export const MAX_TAU = 1.05;
/** 太阳黄经平均运动（rad / 天），仅用于牛顿迭代的初值步长 */
const MEAN_MOTION = TWO_PI / 365.2422;

/* ------------------------------------------------------------------ */
/* ΔT（秒）                                                            */
/* ------------------------------------------------------------------ */
const LAST_OBSERVED = DELTA_T_OBSERVED[DELTA_T_OBSERVED.length - 1] as readonly [number, number];

/** Espenak & Meeus (2006) 多项式，y 为十进制年（2000.5 = 2000 年 7 月初） */
function espenakMeeusDeltaT(y: number): number {
  const u = y - 2000;
  if (y < 1600) {
    // 官方适用 1000–1600；1000 年 1 月需回溯到 999 年大雪，同一多项式可下延至 500 年
    const v = (y - 1000) / 100;
    return 1574.2 - 556.01 * v + 71.23472 * v * v + 0.319781 * v ** 3
      - 0.8503463 * v ** 4 - 0.005050998 * v ** 5 + 0.0083572073 * v ** 6;
  }
  if (y < 1700) {
    const v = y - 1600;
    return 120 - 0.9808 * v - 0.01532 * v * v + v ** 3 / 7129;
  }
  if (y < 1800) {
    const v = y - 1700;
    return 8.83 + 0.1603 * v - 0.0059285 * v * v + 0.00013336 * v ** 3 - v ** 4 / 1174000;
  }
  if (y < 1860) {
    const v = y - 1800;
    return 13.72 - 0.332447 * v + 0.0068612 * v * v + 0.0041116 * v ** 3
      - 0.00037436 * v ** 4 + 0.0000121272 * v ** 5 - 0.0000001699 * v ** 6
      + 0.000000000875 * v ** 7;
  }
  if (y < 1900) {
    const v = y - 1860;
    return 7.62 + 0.5737 * v - 0.251754 * v * v + 0.01680668 * v ** 3
      - 0.0004473624 * v ** 4 + v ** 5 / 233174;
  }
  if (y < 1920) {
    // 注意：本段自变量以 1900 为起点（其余近代段为 1920 / 1950 / 1975 / 2000）
    const v = y - 1900;
    return -2.79 + 1.494119 * v - 0.0598939 * v * v + 0.0061966 * v ** 3 - 0.000197 * v ** 4;
  }
  if (y < 1941) {
    const v = y - 1920;
    return 21.2 + 0.84493 * v - 0.0761 * v * v + 0.0020936 * v ** 3;
  }
  if (y < 1961) {
    const v = y - 1950;
    return 29.07 + 0.407 * v - v * v / 233 + v ** 3 / 2547;
  }
  if (y < 1986) {
    const v = y - 1975;
    return 45.45 + 1.067 * v - v * v / 260 - v ** 3 / 718;
  }
  if (y < 2005) {
    return 63.86 + 0.3345 * u - 0.060374 * u * u + 0.0017275 * u ** 3
      + 0.000651814 * u ** 4 + 0.00002373599 * u ** 5;
  }
  if (y < 2050) return 62.92 + 0.32217 * u + 0.005589 * u * u;
  const w = (y - 1820) / 100;
  return -20 + 32 * w * w - (y < 2150 ? 0.5628 * (2150 - y) : 0);
}

/**
 * ΔT = TT − UT1（秒）。jdUt 为 UT 儒略日。
 * 2005.0 以前：Espenak & Meeus 多项式（1973–2005 与实测吻合 ±0.1 秒）；
 * 2005.0 至最后一个实测节点：IERS 实测值线性内插（多项式自 2006 年起逐年偏离实测）；
 * 之后：实测末值 + 多项式增量（外推，远期不确定度随年限增大）。
 */
export function deltaTSeconds(jdUt: number): number {
  const y = 2000 + (jdUt - JD_J2000) / 365.25;
  const first = DELTA_T_OBSERVED[0] as readonly [number, number];
  if (y <= first[0]) return espenakMeeusDeltaT(y);
  if (y >= LAST_OBSERVED[0]) {
    return LAST_OBSERVED[1] + espenakMeeusDeltaT(y) - espenakMeeusDeltaT(LAST_OBSERVED[0]);
  }
  let lo = 0;
  let hi = DELTA_T_OBSERVED.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((DELTA_T_OBSERVED[mid] as readonly [number, number])[0] <= y) lo = mid;
    else hi = mid;
  }
  const a = DELTA_T_OBSERVED[lo] as readonly [number, number];
  const b = DELTA_T_OBSERVED[hi] as readonly [number, number];
  return a[1] + (b[1] - a[1]) * ((y - a[0]) / (b[0] - a[0]));
}

/* ------------------------------------------------------------------ */
/* VSOP87D：地球日心黄经 / 向径                                        */
/* ------------------------------------------------------------------ */
function vsopSum(series: readonly Float64Array[], tau: number): number {
  // Horner：((((S5·τ + S4)·τ + S3)·τ + S2)·τ + S1)·τ + S0
  let total = 0;
  for (let k = series.length - 1; k >= 0; k--) {
    const arr = series[k] as Float64Array;
    let s = 0;
    for (let i = 0; i < arr.length; i += 3) {
      s += arr[i] * Math.cos(arr[i + 1] + arr[i + 2] * tau);
    }
    total = total * tau + s;
  }
  return total;
}

/** 地球日心黄经（rad，未归一化） */
export function earthHelioLongitude(tau: number): number {
  return vsopSum(VSOP87D_L, tau);
}

/** 地球日心向径（AU） */
export function earthRadiusVector(tau: number): number {
  return vsopSum(VSOP87D_R, tau);
}

/* ------------------------------------------------------------------ */
/* IAU 2000B 黄经章动                                                  */
/* ------------------------------------------------------------------ */
/** 黄经章动 Δψ（rad），T 为自 J2000 起的儒略世纪数 */
export function nutationInLongitude(T: number): number {
  const TURN = 1296000; // 角秒
  const l = ((485868.249036 + 1717915923.2178 * T) % TURN) * ARCSEC; // 月球平近点角
  const lp = ((1287104.79305 + 129596581.0481 * T) % TURN) * ARCSEC; // 太阳平近点角
  const f = ((335779.526232 + 1739527262.8478 * T) % TURN) * ARCSEC; // 月球升交点角距
  const d = ((1072260.70369 + 1602961601.209 * T) % TURN) * ARCSEC; // 日月平距角
  const om = ((450160.398036 - 6962890.5431 * T) % TURN) * ARCSEC; // 月球升交点平黄经
  const a = NUTATION_2000B;
  let dp = 0;
  for (let i = 0; i < a.length; i += 8) {
    const arg = a[i] * l + a[i + 1] * lp + a[i + 2] * f + a[i + 3] * d + a[i + 4] * om;
    dp += (a[i + 5] + a[i + 6] * T) * Math.sin(arg) + a[i + 7] * Math.cos(arg);
  }
  // 单位 0.1 微角秒 → 角秒；−0.135 mas 为代替行星章动的固定改正
  return (dp * 1e-7 - 0.000135) * ARCSEC;
}

/* ------------------------------------------------------------------ */
/* 太阳视黄经与节气时刻                                                */
/* ------------------------------------------------------------------ */
function checkTau(jde: number): number {
  const tau = (jde - JD_J2000) / 365250;
  if (!Number.isFinite(tau) || Math.abs(tau) > MAX_TAU) {
    throw new Error(`儒略日超出星历适用范围（公元约 950–3050 年）：JDE=${jde}`);
  }
  return tau;
}

/** 太阳视黄经（rad，0 ≤ λ < 2π），jde 为力学时（TT）儒略日 */
export function sunApparentLongitude(jde: number): number {
  const tau = checkTau(jde);
  const theta = earthHelioLongitude(tau) + Math.PI; // 地球日心黄经 + 180° = 太阳地心黄经
  // VSOP87「动力学黄道与春分点」→ FK5 黄道与春分点（τ 为儒略千年数）。
  // 注：Meeus《Astronomical Algorithms》(25.9) 给出的 −1.397″T − 0.00031″T² 只是 2000 年前后的
  // 线性近似，离 J2000 越远偏差越大（每百年约 1.1″）。此处采用与寿星万年历、Moshier/Swiss
  // Ephemeris 一致的修正式，三方黄经在 1000–3000 年吻合在 0.1″ 内（见 tests/time.test.ts）。
  const lambdaPrime = theta
    - (0.0728 + 2.7702 * tau + 1.1019 * tau * tau + 0.0996 * tau ** 3) * ARCSEC;
  const r = earthRadiusVector(tau);
  const lambda = lambdaPrime + nutationInLongitude(10 * tau) - (20.4898 / r) * ARCSEC;
  return ((lambda % TWO_PI) + TWO_PI) % TWO_PI;
}

function wrapToPi(x: number): number {
  return ((((x + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
}

/** 节气（力学时 TT 儒略日）：太阳视黄经达到 targetLonDeg 的时刻，落在公历 year 年内 */
export function solarTermJde(targetLonDeg: number, year: number): number {
  const target = ((((targetLonDeg % 360) + 360) % 360) * DEG);
  // 初值：太阳视黄经 280.46° 约在 1 月 1 日，此后每天 0.98565°（误差 ±2 天内，牛顿迭代收敛）
  const dayOfYear = ((((targetLonDeg - 280.46) % 360) + 360) % 360) / 0.98565;
  let jde = Date.UTC(year, 0, 1) / 86400000 + JD_UNIX_EPOCH + 0.5 + dayOfYear;
  for (let i = 0; i < 12; i++) {
    const f = wrapToPi(sunApparentLongitude(jde) - target);
    if (Math.abs(f) < 1e-11) break;
    jde -= f / MEAN_MOTION;
  }
  return jde;
}

const termCache = new Map<string, number>();

/**
 * 节气时刻（UTC 毫秒）：太阳视黄经达到 targetLonDeg 的时刻，落在公历 year 年内。
 * 每个黄经值在公历一年内恰好出现一次，故 (黄经, 年份) 唯一确定一个时刻。
 */
export function solarTermUtcMs(targetLonDeg: number, year: number): number {
  const key = `${targetLonDeg % 360}|${year}`;
  const hit = termCache.get(key);
  if (hit !== undefined) return hit;
  const jde = solarTermJde(targetLonDeg, year);
  // TT → UT：ΔT 随时刻缓变，迭代两次即可
  let jdUt = jde;
  for (let i = 0; i < 2; i++) jdUt = jde - deltaTSeconds(jdUt) / 86400;
  const ms = (jdUt - JD_UNIX_EPOCH) * 86400000;
  if (termCache.size > 4096) termCache.clear();
  termCache.set(key, ms);
  return ms;
}

/**
 * 二十四节气（按黄经每 15° 一个，自立春起）。isJie 为 true 的是「十二节」——月柱以其交节时刻换月。
 */
export const SOLAR_TERMS: ReadonlyArray<{ name: string; lon: number; isJie: boolean }> = [
  { name: "立春", lon: 315, isJie: true },
  { name: "雨水", lon: 330, isJie: false },
  { name: "惊蛰", lon: 345, isJie: true },
  { name: "春分", lon: 0, isJie: false },
  { name: "清明", lon: 15, isJie: true },
  { name: "谷雨", lon: 30, isJie: false },
  { name: "立夏", lon: 45, isJie: true },
  { name: "小满", lon: 60, isJie: false },
  { name: "芒种", lon: 75, isJie: true },
  { name: "夏至", lon: 90, isJie: false },
  { name: "小暑", lon: 105, isJie: true },
  { name: "大暑", lon: 120, isJie: false },
  { name: "立秋", lon: 135, isJie: true },
  { name: "处暑", lon: 150, isJie: false },
  { name: "白露", lon: 165, isJie: true },
  { name: "秋分", lon: 180, isJie: false },
  { name: "寒露", lon: 195, isJie: true },
  { name: "霜降", lon: 210, isJie: false },
  { name: "立冬", lon: 225, isJie: true },
  { name: "小雪", lon: 240, isJie: false },
  { name: "大雪", lon: 255, isJie: true },
  { name: "冬至", lon: 270, isJie: false },
  { name: "小寒", lon: 285, isJie: true },
  { name: "大寒", lon: 300, isJie: false },
];

/** 十二节按公历年内的先后顺序（小寒 1 月 → 大雪 12 月），对应月支子 → 亥的前一个节… */
export const JIE_CHRONOLOGICAL: ReadonlyArray<{ name: string; lon: number }> = [
  { name: "小寒", lon: 285 },
  { name: "立春", lon: 315 },
  { name: "惊蛰", lon: 345 },
  { name: "清明", lon: 15 },
  { name: "立夏", lon: 45 },
  { name: "芒种", lon: 75 },
  { name: "小暑", lon: 105 },
  { name: "立秋", lon: 135 },
  { name: "白露", lon: 165 },
  { name: "寒露", lon: 195 },
  { name: "立冬", lon: 225 },
  { name: "大雪", lon: 255 },
];
