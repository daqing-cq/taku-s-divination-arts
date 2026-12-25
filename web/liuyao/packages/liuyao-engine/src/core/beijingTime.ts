/**
 * 北京时间 ↔ UTC（Asia/Shanghai）
 *
 * 运行时不使用 Intl / ICU：偏移规则固化为一张转换表（data/shanghaiTz.ts，生成自 IANA tzdb），
 * 保证任何环境下同一输入得到同一结果。规则：
 *   - 恒为东八区标准时 +8:00，1919、1940–1949、1986–1991 年的夏令时期间为 +9:00；
 *   - 「当前时间」：UTC 时间戳 → 北京墙上时间；
 *   - 「手动输入」：北京墙上时间 → UTC 时间戳。落在夏令时跳变的空档（不存在的时刻）时
 *     按转换前的偏移解释，结果顺延到跳变之后；落在拨回的重叠时段时取较早的一次（夏令时）。
 */
import {
  SHANGHAI_STANDARD_OFFSET_MS, SHANGHAI_TRANSITIONS,
} from "../data/shanghaiTz.js";

const DAY_MS = 86400000;
const HOUR_MS = 3600000;

export type BeijingWall = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export type WallToUtcResult = {
  utcMs: number;
  /** 该墙钟时刻因夏令时拨回而出现两次（取了较早的一次） */
  ambiguous: boolean;
  /** 该墙钟时刻因夏令时拨快而不存在（已顺延） */
  skipped: boolean;
};

/** 某一 UTC 时刻的北京时区偏移（毫秒，东八区为 +28800000） */
export function shanghaiOffsetMs(utcMs: number): number {
  let lo = 0;
  let hi = SHANGHAI_TRANSITIONS.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((SHANGHAI_TRANSITIONS[mid] as readonly [number, number])[0] <= utcMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans < 0
    ? SHANGHAI_STANDARD_OFFSET_MS
    : (SHANGHAI_TRANSITIONS[ans] as readonly [number, number])[1];
}

/** UTC 时间戳 → 北京墙上时间（年月日时分秒，不受运行环境影响时区影响） */
export function beijingParts(timestampMs: number): BeijingWall & { millisecond: number } {
  const d = new Date(timestampMs + shanghaiOffsetMs(timestampMs));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    millisecond: d.getUTCMilliseconds(),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 北京墙上时间 → "YYYY-MM-DD HH:mm:ss" */
export function formatBeijing(timestampMs: number): string {
  const p = beijingParts(timestampMs);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

/**
 * 北京墙上时间 → UTC 时间戳。输入必须是真实存在的公历日期（2 月 30 日之类直接报错）。
 */
export function beijingWallToUtc(w: BeijingWall): WallToUtcResult {
  const wallAsUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  const check = new Date(wallAsUtc);
  if (
    check.getUTCFullYear() !== w.year || check.getUTCMonth() !== w.month - 1 ||
    check.getUTCDate() !== w.day || check.getUTCHours() !== w.hour ||
    check.getUTCMinutes() !== w.minute || check.getUTCSeconds() !== w.second
  ) {
    throw new Error(`公历日期不存在：${w.year}-${pad2(w.month)}-${pad2(w.day)}`);
  }
  const guess = wallAsUtc - SHANGHAI_STANDARD_OFFSET_MS;
  // 该墙钟时刻前后可能涉及的偏移：标准时，以及其对应 UTC 时刻前后一天内的实际偏移
  const candidates = new Set<number>([
    SHANGHAI_STANDARD_OFFSET_MS,
    shanghaiOffsetMs(guess - 26 * HOUR_MS),
    shanghaiOffsetMs(guess + 26 * HOUR_MS),
  ]);
  const solutions = [...candidates]
    .map((off) => ({ off, t: wallAsUtc - off }))
    .filter((c) => shanghaiOffsetMs(c.t) === c.off)
    .sort((a, b) => a.t - b.t);
  const first = solutions[0];
  if (first) {
    return { utcMs: first.t, ambiguous: solutions.length > 1, skipped: false };
  }
  // 空档：用转换前的偏移解释，所得 UTC 时刻落在跳变之后
  return {
    utcMs: wallAsUtc - shanghaiOffsetMs(guess - 26 * HOUR_MS),
    ambiguous: false,
    skipped: true,
  };
}

export { DAY_MS, HOUR_MS };
