/**
 * 时间引擎（§16）：北京时间 → 年月日时四柱（干支）+ 旬空 + 月破
 *
 * 规则：
 *   1. 强制北京时间 Asia/Shanghai；不使用运行环境的本地时区作为六爻时间（见 core/beijingTime.ts）。
 *   2. 年柱以立春换年；月柱以十二节交节时刻换月（按时刻，非交节日 0 点，§16.3），
 *      月干由年干五虎遁推出；节气由 core/solarMotion.ts 本地实时求解。
 *   3. 日柱以北京时间 23:00 换日；23:00–23:59 归入次日子时（§16.5）。
 *   4. 月柱、年柱不因 23:00 换日而改变，仍按节气（§16.4）。
 *   5. 时柱：时支按「子 23–01、丑 01–03 …」划分，时干由日干五鼠遁推出（日上起时法）；
 *      23:00 之后与日柱同步按次日日干起时。
 *   6. 支持公元 1000–3000 年（前后各约一千年）；超出范围禁止排盘并明确提示，不得外推。
 *   7. 旬空：日柱所在旬的空亡二支（甲子旬空戌亥……，六十甲子表）。
 *
 * 另支持「干支直接输入」（书籍卦例常只记年月日干支）：直接给出年柱、月支、日柱、时支。
 */
import type { Branch, GanZhiInput, Stem, TimeContext } from "../types.js";
import { BRANCH_ELEMENTS, BRANCHES, GAN_ZHI_60, STEMS, chongOf } from "../data/branches.js";
import { beijingParts, beijingWallToUtc, formatBeijing, DAY_MS } from "../core/beijingTime.js";
import type { BeijingWall } from "../core/beijingTime.js";
import { JIE_CHRONOLOGICAL, solarTermUtcMs } from "../core/solarMotion.js";

export { beijingParts };

export const MIN_YEAR = 1000;
export const MAX_YEAR = 3000;

/** 旬空正式表（§17） */
export const XUN_VOID_TABLE: Array<{
  xun: string;
  startIdx: number;
  voids: [Branch, Branch];
}> = [
  { xun: "甲子", startIdx: 0, voids: ["戌", "亥"] },
  { xun: "甲戌", startIdx: 10, voids: ["申", "酉"] },
  { xun: "甲申", startIdx: 20, voids: ["午", "未"] },
  { xun: "甲午", startIdx: 30, voids: ["辰", "巳"] },
  { xun: "甲辰", startIdx: 40, voids: ["寅", "卯"] },
  { xun: "甲寅", startIdx: 50, voids: ["子", "丑"] },
];

/**
 * JDN（儒略日数）计算（§16.2），适用于格里历（1582 年前为顺推格里历）。
 * 注意：整数除法使用向零截断（Math.trunc），不得用 Math.floor，
 * 否则 1 月、2 月的负偏移结果会偏差 1–2 天。
 */
export function jdn(y: number, m: number, d: number): number {
  const a = Math.trunc((m - 14) / 12);
  return (
    Math.trunc((1461 * (y + 4800 + a)) / 4) +
    Math.trunc((367 * (m - 2 - 12 * a)) / 12) -
    Math.trunc((3 * Math.trunc((y + 4900 + a) / 100)) / 4) +
    d -
    32075
  );
}

/** 日柱在六十甲子中的序号：idx = (JDN + 49) mod 60，idx 0 = 甲子（§16.2） */
export function dayGanZhiIndex(y: number, m: number, d: number): number {
  return (((jdn(y, m, d) + 49) % 60) + 60) % 60;
}

/* ------------------------------------------------------------------ */
/* 时柱（日上起时法）                                                  */
/* ------------------------------------------------------------------ */
/** 时支序号（0 = 子）：23:00–00:59 子、01:00–02:59 丑 … 21:00–22:59 亥 */
export function hourBranchIndex(hour: number): number {
  return Math.floor(((((hour + 1) % 24) + 24) % 24) / 2);
}

/** 五鼠遁：甲己日起甲子时、乙庚日丙子、丙辛日戊子、丁壬日庚子、戊癸日壬子。返回子时天干序号（0 = 甲） */
export function hourStemBaseIndex(dayStemIdx: number): number {
  return (dayStemIdx % 5) * 2;
}

/** 五虎遁（§16.1）：年干 -> 寅月天干索引（0=甲） */
export function yinMonthStemIndex(yearStem: Stem): number {
  switch (yearStem) {
    case "甲":
    case "己":
      return 2; // 丙
    case "乙":
    case "庚":
      return 4; // 戊
    case "丙":
    case "辛":
      return 6; // 庚
    case "丁":
    case "壬":
      return 8; // 壬
    case "戊":
    case "癸":
      return 0; // 甲
  }
}

/** 十二节（换月用）名称，对应寅月 → 丑月 */
export const JIE_NAMES = [
  "立春", "惊蛰", "清明", "立夏", "芒种", "小暑",
  "立秋", "白露", "寒露", "立冬", "大雪", "小寒",
] as const;

/** 十二节 → 月支（立春 315° 起每 30° 进一支） */
const TERM_TO_MONTH_BRANCH: Record<string, Branch> = {
  立春: "寅", 惊蛰: "卯", 清明: "辰", 立夏: "巳", 芒种: "午", 小暑: "未",
  立秋: "申", 白露: "酉", 寒露: "戌", 立冬: "亥", 大雪: "子", 小寒: "丑",
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function xunOf(dayIdx: number): { xun: string; voids: [Branch, Branch] } {
  const entry = XUN_VOID_TABLE.find((x) => dayIdx >= x.startIdx && dayIdx < x.startIdx + 10);
  if (!entry) throw new Error(`旬空表异常: dayIdx=${dayIdx}`);
  return { xun: `甲${BRANCHES[entry.startIdx % 12]}`, voids: [entry.voids[0], entry.voids[1]] };
}

/**
 * timestampMs 之前（含）最近的一次十二节；公历年初小寒之前属上一年大雪。
 * 十二节均落在同名公历月内（小寒 1 月、立春 2 月……大雪 12 月），
 * 只需计算本月与上一月两个节，避免首次排盘时把全年 12 个节气全部求解一遍。
 */
function currentJie(
  timestampMs: number,
  wallYear: number,
  wallMonth: number
): { name: string; ms: number } {
  const idx = Math.min(12, Math.max(1, wallMonth)) - 1;
  const cur = JIE_CHRONOLOGICAL[idx] as { name: string; lon: number };
  const curMs = solarTermUtcMs(cur.lon, wallYear);
  if (timestampMs >= curMs) return { name: cur.name, ms: curMs };

  if (idx === 0) {
    // 1 月小寒之前属于上一年大雪
    const prev = JIE_CHRONOLOGICAL[JIE_CHRONOLOGICAL.length - 1] as { name: string; lon: number };
    return { name: prev.name, ms: solarTermUtcMs(prev.lon, wallYear - 1) };
  }
  const prev = JIE_CHRONOLOGICAL[idx - 1] as { name: string; lon: number };
  return { name: prev.name, ms: solarTermUtcMs(prev.lon, wallYear) };
}

/**
 * 由北京墙上时间构造完整时间上下文（四柱 + 旬空 + 月破）。
 * timestampMs 为该墙上时间对应的 UTC 时间戳；bp 为其北京年月日时分秒。
 */
export function buildTimeContextFromBeijing(timestampMs: number, bp: BeijingWall): TimeContext {
  if (bp.year < MIN_YEAR || bp.year > MAX_YEAR) {
    throw new Error(
      `超出支持范围（公元 ${MIN_YEAR}–${MAX_YEAR} 年）：禁止排盘并明确提示，不得外推（§16.3）`
    );
  }

  // 日柱：23:00 换日 —— 23:00–23:59 归入次日，再取该日日柱
  const dayDate = new Date(Date.UTC(bp.year, bp.month - 1, bp.day) + (bp.hour >= 23 ? DAY_MS : 0));
  const dayIdx = dayGanZhiIndex(
    dayDate.getUTCFullYear(), dayDate.getUTCMonth() + 1, dayDate.getUTCDate(),
  );
  const dayStem = STEMS[dayIdx % 10] as Stem;
  const dayBranch = BRANCHES[dayIdx % 12] as Branch;

  // 时柱：时支按时段，时干按（换日后的）日干五鼠遁
  const hBranchIdx = hourBranchIndex(bp.hour);
  const hourBranch = BRANCHES[hBranchIdx] as Branch;
  const hourStemIdx = (hourStemBaseIndex(dayIdx % 10) + hBranchIdx) % 10;
  const hourGanZhi = `${STEMS[hourStemIdx]}${hourBranch}`;

  // 年柱：立春换年（按时刻判断）
  const gzYear = timestampMs >= solarTermUtcMs(315, bp.year) ? bp.year : bp.year - 1;
  const yearStemIdx = (((gzYear - 4) % 10) + 10) % 10; // 公元 4 年为甲子年
  const yearBranchIdx = (((gzYear - 4) % 12) + 12) % 12;
  const yearGanZhi = `${STEMS[yearStemIdx]}${BRANCHES[yearBranchIdx]}`;

  // 月柱：十二节换月（按交节时刻）+ 五虎遁定月干
  const jie = currentJie(timestampMs, bp.year, bp.month);
  const monthBranch = TERM_TO_MONTH_BRANCH[jie.name];
  if (!monthBranch) throw new Error(`十二节映射缺失: ${jie.name}`);
  const monthsFromYin = (((BRANCHES.indexOf(monthBranch) - 2) % 12) + 12) % 12;
  const monthStemIdx = (yinMonthStemIndex(STEMS[yearStemIdx] as Stem) + monthsFromYin) % 10;
  const monthGanZhi = `${STEMS[monthStemIdx]}${monthBranch}`;

  // 旬空、月破
  const { xun, voids } = xunOf(dayIdx);
  const monthBrokenBranches = [chongOf(monthBranch)] as Branch[];

  return {
    mode: "solar",
    timezone: "Asia/Shanghai",
    timestamp: new Date(timestampMs).toISOString(),
    beijingDate: `${bp.year}-${pad2(bp.month)}-${pad2(bp.day)}`,
    beijingTime: `${pad2(bp.hour)}:${pad2(bp.minute)}:${pad2(bp.second)}`,
    yearGanZhi,
    monthGanZhi,
    dayGanZhi: GAN_ZHI_60[dayIdx],
    hourGanZhi,
    monthBranch,
    dayStem,
    dayBranch,
    hourBranch,
    jie: jie.name,
    jieTime: formatBeijing(jie.ms),
    xun,
    voidBranches: voids,
    monthBrokenBranches,
  };
}

/**
 * 由北京墙上时间（年月日时分秒）构造；夏令时空档 / 重叠按 core/beijingTime.ts 规则处理。
 * 空档中的时刻并不存在，按跳变前的偏移解释并顺延到跳变之后——四柱与返回的
 * beijingDate / beijingTime 均按顺延后的实际时刻计算；重叠时段取较早的一次。
 */
export function buildTimeContextFromWall(w: BeijingWall): TimeContext {
  if (w.year < MIN_YEAR || w.year > MAX_YEAR) {
    throw new Error(
      `超出支持范围（公元 ${MIN_YEAR}–${MAX_YEAR} 年）：禁止排盘并明确提示，不得外推（§16.3）`
    );
  }
  const { utcMs, ambiguous, skipped } = beijingWallToUtc(w);
  const { millisecond: _millisecond, ...resolved } = beijingParts(utcMs);
  const tc = buildTimeContextFromBeijing(utcMs, resolved);
  if (ambiguous) tc.timeAmbiguous = true;
  if (skipped) tc.timeSkipped = true;
  return tc;
}

/** 由 UTC 时间戳构造（「当前时间」入口）；墙上时间取整到秒，与手动输入、服务端复算保持一致 */
export function buildTimeContext(timestampMs: number): TimeContext {
  const whole = Math.floor(timestampMs / 1000) * 1000;
  const { millisecond: _millisecond, ...bp } = beijingParts(whole);
  return buildTimeContextFromBeijing(whole, bp);
}

/** 手动排盘：由用户选择的北京墙钟时间构造（秒可选，默认 0） */
export function buildTimeContextFromManualBeijing(
  year: number, month: number, day: number, hour: number, minute: number, second = 0,
): TimeContext {
  return buildTimeContextFromWall({ year, month, day, hour, minute, second });
}

/** 干支直接输入（书籍卦例等无公历日期的场景）：年柱 + 月支 + 日柱（+ 可选时支） */
export function buildTimeContextFromGanZhi(input: GanZhiInput): TimeContext {
  const yearIdx = GAN_ZHI_60.indexOf(input.year);
  const dayIdx = GAN_ZHI_60.indexOf(input.day);
  if (yearIdx < 0) throw new Error(`年柱无效：「${input.year}」不是六十甲子之一`);
  if (dayIdx < 0) throw new Error(`日柱无效：「${input.day}」不是六十甲子之一`);
  const monthBranchIdx = BRANCHES.indexOf(input.month);
  if (monthBranchIdx < 0) throw new Error(`月支无效：「${input.month}」`);
  const hourBranchIdx = input.hour ? BRANCHES.indexOf(input.hour) : -1;
  if (input.hour && hourBranchIdx < 0) throw new Error(`时支无效：「${input.hour}」`);

  const yearStemIdx = yearIdx % 10;
  const monthsFromYin = (((monthBranchIdx - 2) % 12) + 12) % 12;
  const monthStemIdx = (yinMonthStemIndex(STEMS[yearStemIdx] as Stem) + monthsFromYin) % 10;
  const monthBranch = input.month;
  const dayStem = STEMS[dayIdx % 10] as Stem;
  const dayBranch = BRANCHES[dayIdx % 12] as Branch;
  const hourGanZhi = hourBranchIdx >= 0
    ? `${STEMS[(hourStemBaseIndex(dayIdx % 10) + hourBranchIdx) % 10]}${input.hour}`
    : undefined;
  const { xun, voids } = xunOf(dayIdx);

  return {
    mode: "ganzhi",
    timezone: "Asia/Shanghai",
    yearGanZhi: input.year,
    monthGanZhi: `${STEMS[monthStemIdx]}${monthBranch}`,
    dayGanZhi: input.day,
    hourGanZhi,
    monthBranch,
    dayStem,
    dayBranch,
    hourBranch: hourBranchIdx >= 0 ? (input.hour as Branch) : undefined,
    xun,
    voidBranches: voids,
    monthBrokenBranches: [chongOf(monthBranch)] as Branch[],
  };
}

export function branchElement(b: Branch) {
  return BRANCH_ELEMENTS[b];
}
