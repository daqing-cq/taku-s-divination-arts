export declare const JD_J2000 = 2451545;
/** Unix 纪元（1970-01-01T00:00:00Z）的儒略日 */
export declare const JD_UNIX_EPOCH = 2440587.5;
/** τ 的绝对值上限：|τ| ≤ 1.05 ↔ 公元约 949–3051 年 */
export declare const MAX_TAU = 1.05;
/**
 * ΔT = TT − UT1（秒）。jdUt 为 UT 儒略日。
 * 2005.0 以前：Espenak & Meeus 多项式（1973–2005 与实测吻合 ±0.1 秒）；
 * 2005.0 至最后一个实测节点：IERS 实测值线性内插（多项式自 2006 年起逐年偏离实测）；
 * 之后：实测末值 + 多项式增量（外推，远期不确定度随年限增大）。
 */
export declare function deltaTSeconds(jdUt: number): number;
/** 地球日心黄经（rad，未归一化） */
export declare function earthHelioLongitude(tau: number): number;
/** 地球日心向径（AU） */
export declare function earthRadiusVector(tau: number): number;
/** 黄经章动 Δψ（rad），T 为自 J2000 起的儒略世纪数 */
export declare function nutationInLongitude(T: number): number;
/** 太阳视黄经（rad，0 ≤ λ < 2π），jde 为力学时（TT）儒略日 */
export declare function sunApparentLongitude(jde: number): number;
/** 节气（力学时 TT 儒略日）：太阳视黄经达到 targetLonDeg 的时刻，落在公历 year 年内 */
export declare function solarTermJde(targetLonDeg: number, year: number): number;
/**
 * 节气时刻（UTC 毫秒）：太阳视黄经达到 targetLonDeg 的时刻，落在公历 year 年内。
 * 每个黄经值在公历一年内恰好出现一次，故 (黄经, 年份) 唯一确定一个时刻。
 */
export declare function solarTermUtcMs(targetLonDeg: number, year: number): number;
/**
 * 二十四节气（按黄经每 15° 一个，自立春起）。isJie 为 true 的是「十二节」——月柱以其交节时刻换月。
 */
export declare const SOLAR_TERMS: ReadonlyArray<{
    name: string;
    lon: number;
    isJie: boolean;
}>;
/** 十二节按公历年内的先后顺序（小寒 1 月 → 大雪 12 月），对应月支子 → 亥的前一个节… */
export declare const JIE_CHRONOLOGICAL: ReadonlyArray<{
    name: string;
    lon: number;
}>;
