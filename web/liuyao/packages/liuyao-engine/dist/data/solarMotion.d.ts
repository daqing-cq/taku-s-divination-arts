/**
 * 太阳视运动系数表 —— 生成物，请勿手改（回归测试会校验 SOLAR_MOTION_CHECKSUM）。
 *
 * 生成：scripts/build-solar-motion.mjs（原始数据、下载地址与算法说明见该脚本头部）。
 * 覆盖范围：公元 1000–3000 年（|τ| ≤ 1.05）。
 *
 * 1. VSOP87D 地球星历（Bretagnon & Francou 1987）
 *      VSOP87D_L：地球日心黄经 L（rad）的完整级数 L0..L5，共 1080 项；
 *      VSOP87D_R：地球日心向径 R（AU）的主要项（舍弃项合计 < 1e-4 AU），仅用于光行差。
 *      每个.Flat64Array 为 [A, B, C, A, B, C, ...]，L(τ) = Σ_k τ^k · Σ A·cos(B + C·τ)，
 *      τ = (JDE − 2451545) / 365250，JDE 为力学时（TT）儒略日。
 * 2. NUTATION_2000B：IAU 2000B 黄经章动（McCarthy & Luzum 2003，77 项）。
 *      每项 8 个数 [nl, nl', nF, nD, nΩ, ps, pst, pc]，单位 0.1 微角秒（及每儒略世纪）：
 *      Δψ = Σ (ps + pst·T)·sin(arg) + pc·cos(arg)，arg = nl·l + nl'·l' + nF·F + nD·D + nΩ·Ω。
 * 3. DELTA_T_OBSERVED：ΔT = TT − UT1（秒）的实测节点 [十进制年, 秒]，每年 1 月 1 日与
 *      7 月 1 日各一个（IERS 20C04 + 闰秒表），2005 年起。之前用 Espenak & Meeus (2006)
 *      多项式；最后一个节点之后按「实测值 + 多项式增量」外推。
 */
export declare const SOLAR_MOTION_CHECKSUM = "2c336454";
export declare const VSOP87D_L: readonly Float64Array[];
export declare const VSOP87D_R: readonly Float64Array[];
export declare const NUTATION_2000B: Float64Array;
export declare const DELTA_T_OBSERVED: ReadonlyArray<readonly [number, number]>;
