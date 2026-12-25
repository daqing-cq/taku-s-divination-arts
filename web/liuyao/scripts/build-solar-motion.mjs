/**
 * 太阳视运动系数表生成器
 *
 * 取代原 build-solar-terms.mjs「预生成 1900–2100 节气表」的方案：现在节气由引擎
 * 内置的完整天文算法实时求解（覆盖公元 1000–3000 年），本脚本只负责把三份公开的
 * 权威原始数据压缩成紧凑系数表，写入
 *   packages/liuyao-engine/src/data/solarMotion.ts（生成物，附 FNV-1a 校验和）
 *
 *   1. VSOP87D 地球星历（Bretagnon & Francou 1987，CDS VI/81）
 *        → 地球日心黄经 L 全部 1080 项（L0..L5，不截断）+ 向径 R 的主要项（用于光行差）
 *   2. IAU 2000B 章动模型（McCarthy & Luzum 2003，77 项，J2000 附近精度 1 mas）
 *        → 黄经章动 Δψ 系数
 *   3. IERS 20C04 地球定向参数（UT1−UTC 实测）+ 闰秒表
 *        → 2005 年起 ΔT（TT−UT1）的实测节点；更早年代沿用 Espenak & Meeus (2006) 多项式
 *          （1973–2005 与实测吻合在 ±0.1 秒内；2006 年起多项式逐渐偏离实测，故改用节点）
 *
 * 原始数据不随仓库分发，请自行下载后传入路径：
 *   VSOP87D.ear  https://cdsarc.cds.unistra.fr/ftp/VI/81/VSOP87D.ear
 *   nut00b.c     https://github.com/liberfa/erfa/blob/master/src/nut00b.c
 *   eopc04       https://hpiers.obspm.fr/iers/eop/eopc04/eopc04_IAU2000.62-now
 *
 * 用法：
 *   node scripts/build-solar-motion.mjs --vsop <VSOP87D.ear> --nut <nut00b.c> --eop <eopc04>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  const v = i > 0 ? process.argv[i + 1] : undefined;
  if (!v) {
    console.error("用法: node scripts/build-solar-motion.mjs --vsop <VSOP87D.ear> --nut <nut00b.c> --eop <eopc04>");
    process.exit(1);
  }
  return v;
}

const MAX_TAU = 1.05; // τ = (JDE − 2451545) / 365250；|τ| ≤ 1.05 覆盖公元 1000–3000 年

/* ------------------------------------------------------------------ */
/* 1. VSOP87D                                                          */
/* ------------------------------------------------------------------ */
function parseVsop(text) {
  const series = [[], [], []]; // [L, B, R][power] -> [A, B, C][]
  let variable = 0;
  let power = 0;
  for (const ln of text.split(/\r?\n/)) {
    if (ln.trim().startsWith("VSOP87")) {
      const m = ln.match(/VARIABLE\s+(\d)\s+\(LBR\)\s+\*T\*\*(\d)/);
      if (!m) throw new Error(`无法解析星历分段头: ${ln}`);
      variable = +m[1];
      power = +m[2];
      series[variable - 1][power] = [];
      continue;
    }
    if (!/^\s*\d{4}\s/.test(ln)) continue;
    // 前 48 列是定宽整数区（I4, I7, 12×I3；负数会与前一个数连写成如 "8-13"，不能按空格切分），
    // 其后是 5 个实数：前两个为原始文件的辅助列（本引擎不使用），末三个为周期项 A·cos(B + C·τ)
    const nums = ln.slice(48).match(/-?\d+\.\d+/g);
    if (!nums || nums.length !== 5) throw new Error(`无法解析星历行: ${ln}`);
    series[variable - 1][power].push([+nums[2], +nums[3], +nums[4]]);
  }
  return series;
}

/** 按权重 |A|·τ^k 从大到小保留，直到被舍弃项的幅度之和不超过 maxOmitted */
function selectTerms(series, maxOmitted) {
  const all = [];
  series.forEach((terms, k) => terms.forEach((t, i) => all.push({ k, i, w: Math.abs(t[0]) * Math.pow(MAX_TAU, k) })));
  all.sort((a, b) => b.w - a.w);
  let omitted = all.reduce((s, t) => s + t.w, 0);
  const keep = new Set();
  for (const t of all) {
    if (omitted <= maxOmitted) break;
    omitted -= t.w;
    keep.add(t.k * 1e6 + t.i);
  }
  return series.map((terms, k) => terms.filter((_, i) => keep.has(k * 1e6 + i)));
}

/* ------------------------------------------------------------------ */
/* 2. IAU 2000B 黄经章动                                               */
/* ------------------------------------------------------------------ */
function parseNutation(text) {
  const head = text.indexOf("nl,nlp,nf,nd,nom");
  const body = text.slice(head, text.indexOf("};", head));
  const re = /\{\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\}/g;
  const rows = [];
  let m;
  while ((m = re.exec(body))) rows.push(m.slice(1, 9).map(Number));
  if (rows.length !== 77) throw new Error(`章动项数异常: ${rows.length}（应为 77）`);
  return rows.flat();
}

/* ------------------------------------------------------------------ */
/* 3. ΔT 实测节点                                                      */
/* ------------------------------------------------------------------ */
const LEAP_SECONDS = [ // [生效日期（UTC 0 时）, TAI−UTC]
  ["1972-01-01", 10], ["1972-07-01", 11], ["1973-01-01", 12], ["1974-01-01", 13], ["1975-01-01", 14],
  ["1976-01-01", 15], ["1977-01-01", 16], ["1978-01-01", 17], ["1979-01-01", 18], ["1980-01-01", 19],
  ["1981-07-01", 20], ["1982-07-01", 21], ["1983-07-01", 22], ["1985-07-01", 23], ["1988-01-01", 24],
  ["1990-01-01", 25], ["1991-01-01", 26], ["1992-07-01", 27], ["1993-07-01", 28], ["1994-07-01", 29],
  ["1996-01-01", 30], ["1997-07-01", 31], ["1999-01-01", 32], ["2006-01-01", 33], ["2009-01-01", 34],
  ["2012-07-01", 35], ["2015-07-01", 36], ["2017-01-01", 37],
];
const MJD_EPOCH_MS = Date.UTC(1858, 10, 17);
const toMjd = (ms) => Math.floor((ms - MJD_EPOCH_MS) / 86400000);
const leapTable = LEAP_SECONDS.map(([d, s]) => [toMjd(Date.parse(`${d}T00:00:00Z`)), s]);

function parseEop(text) {
  const byMjd = new Map();
  for (const ln of text.split(/\r?\n/)) {
    const t = ln.trim().split(/\s+/);
    if (t.length < 8 || !/^\d{4}$/.test(t[0])) continue;
    const mjd = +t[3];
    const dut1 = +t[6]; // UT1−UTC（秒）
    if (Number.isFinite(mjd) && Number.isFinite(dut1)) byMjd.set(mjd, dut1);
  }
  return byMjd;
}

function deltaTKnots(eop) {
  const taiUtc = (mjd) => {
    let v = null;
    for (const [start, s] of leapTable) if (mjd >= start) v = s;
    return v;
  };
  // ΔT = 32.184s + (TAI−UTC) − (UT1−UTC)，取不超过该日的最近实测日
  const at = (mjd) => {
    const v = taiUtc(mjd);
    if (v == null) return null;
    for (let d = 0; d <= 4; d++) {
      if (eop.has(mjd - d)) return 32.184 + v - eop.get(mjd - d);
    }
    return null;
  };
  const decYear = (mjd) => 2000 + (mjd + 2400000.5 - 2451545) / 365.25;
  const lastMjd = Math.max(...eop.keys());
  const knots = [];
  // 每年 1 月 1 日、7 月 1 日各取一个节点，最后补上数据末日
  for (let y = 2005; ; y++) {
    for (const md of [[0, 1], [6, 1]]) {
      const mjd = toMjd(Date.UTC(y, md[0], md[1]));
      const v = at(mjd);
      if (v == null) continue;
      if (mjd > lastMjd) break;
      knots.push([decYear(mjd), v]);
    }
    if (Date.UTC(y + 1, 0, 1) > lastMjd * 86400000 + MJD_EPOCH_MS) break;
  }
  const vLast = at(lastMjd);
  knots.push([decYear(lastMjd), vLast]);
  return knots.map(([y, v]) => [+y.toFixed(5), +v.toFixed(3)]);
}

/* ------------------------------------------------------------------ */
/* 输出                                                                */
/* ------------------------------------------------------------------ */
const vsop = parseVsop(readFileSync(arg("vsop"), "latin1"));
// 只用黄经 L 与向径 R；二者都必须含 T**0..T**5 全部六段
for (const v of [0, 2]) {
  for (let k = 0; k < 6; k++) {
    if (!Array.isArray(vsop[v][k])) throw new Error(`星历缺段 variable=${v + 1} T**${k}`);
  }
}
const lCount = vsop[0].reduce((s, a) => s + a.length, 0);
if (lCount !== 1080) throw new Error(`地球黄经项数异常: ${lCount}（应为 1080）`);
for (const v of [0, 2]) {
  for (const terms of vsop[v]) {
    for (const t of terms) {
      if (t.some((x) => !Number.isFinite(x))) throw new Error("星历数据含非有限数");
    }
  }
}
const L_SERIES = vsop[0];
const R_SERIES = selectTerms(vsop[2], 1e-4); // 舍弃项合计 < 1e-4 AU → 光行差误差 < 0.002″
const NUT = parseNutation(readFileSync(arg("nut"), "latin1"));
const DT_KNOTS = deltaTKnots(parseEop(readFileSync(arg("eop"), "latin1")));

/** 紧凑数字：小项少给几位有效数字（累计舍入误差 < 0.0001″） */
function num(x, sig) {
  return String(Number(x.toPrecision(sig)));
}
function termText([A, B, C]) {
  const big = Math.abs(A) >= 1e-6;
  return `${num(A, big ? 12 : 5)},${num(B, big ? 9 : 5)},${num(C, big ? 13 : 8)}`;
}
function seriesText(series) {
  return series.map((terms) => `  new Float64Array([${terms.map(termText).join(",")}]),`).join("\n");
}
const lText = seriesText(L_SERIES);
const rText = seriesText(R_SERIES);
const nutText = `new Float64Array([${NUT.join(",")}])`;
const dtText = DT_KNOTS.map(([y, v]) => `  [${y}, ${v}],`).join("\n");

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
const checksum = fnv1a([lText, rText, nutText, dtText].join("\n"));

const content = `/**
 * 太阳视运动系数表 —— 生成物，请勿手改（回归测试会校验 SOLAR_MOTION_CHECKSUM）。
 *
 * 生成：scripts/build-solar-motion.mjs（原始数据、下载地址与算法说明见该脚本头部）。
 * 覆盖范围：公元 1000–3000 年（|τ| ≤ ${MAX_TAU}）。
 *
 * 1. VSOP87D 地球星历（Bretagnon & Francou 1987）
 *      VSOP87D_L：地球日心黄经 L（rad）的完整级数 L0..L5，共 ${lCount} 项；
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
export const SOLAR_MOTION_CHECKSUM = "${checksum}";

export const VSOP87D_L: readonly Float64Array[] = [
${lText}
];

export const VSOP87D_R: readonly Float64Array[] = [
${rText}
];

export const NUTATION_2000B: Float64Array = ${nutText}

export const DELTA_T_OBSERVED: ReadonlyArray<readonly [number, number]> = [
${dtText}
];
`;
 
const outPath = join(__dirname, "..", "packages", "liuyao-engine", "src", "data", "solarMotion.ts");
writeFileSync(outPath, content, "utf8");
console.log(`written ${outPath}`);
console.log(`L terms: ${L_SERIES.map((a) => a.length).join("/")}  R terms: ${R_SERIES.map((a) => a.length).join("/")}  ΔT knots: ${DT_KNOTS.length} (last ${DT_KNOTS.at(-1)[0]})`);
console.log(`size: ${content.length} bytes, checksum = ${checksum}`);
