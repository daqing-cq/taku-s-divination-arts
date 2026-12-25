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
import { beijingParts } from "../core/beijingTime.js";
import type { BeijingWall } from "../core/beijingTime.js";
export { beijingParts };
export declare const MIN_YEAR = 1000;
export declare const MAX_YEAR = 3000;
/** 旬空正式表（§17） */
export declare const XUN_VOID_TABLE: Array<{
    xun: string;
    startIdx: number;
    voids: [Branch, Branch];
}>;
/**
 * JDN（儒略日数）计算（§16.2），适用于格里历（1582 年前为顺推格里历）。
 * 注意：整数除法使用向零截断（Math.trunc），不得用 Math.floor，
 * 否则 1 月、2 月的负偏移结果会偏差 1–2 天。
 */
export declare function jdn(y: number, m: number, d: number): number;
/** 日柱在六十甲子中的序号：idx = (JDN + 49) mod 60，idx 0 = 甲子（§16.2） */
export declare function dayGanZhiIndex(y: number, m: number, d: number): number;
/** 时支序号（0 = 子）：23:00–00:59 子、01:00–02:59 丑 … 21:00–22:59 亥 */
export declare function hourBranchIndex(hour: number): number;
/** 五鼠遁：甲己日起甲子时、乙庚日丙子、丙辛日戊子、丁壬日庚子、戊癸日壬子。返回子时天干序号（0 = 甲） */
export declare function hourStemBaseIndex(dayStemIdx: number): number;
/** 五虎遁（§16.1）：年干 -> 寅月天干索引（0=甲） */
export declare function yinMonthStemIndex(yearStem: Stem): number;
/** 十二节（换月用）名称，对应寅月 → 丑月 */
export declare const JIE_NAMES: readonly ["立春", "惊蛰", "清明", "立夏", "芒种", "小暑", "立秋", "白露", "寒露", "立冬", "大雪", "小寒"];
/**
 * 由北京墙上时间构造完整时间上下文（四柱 + 旬空 + 月破）。
 * timestampMs 为该墙上时间对应的 UTC 时间戳；bp 为其北京年月日时分秒。
 */
export declare function buildTimeContextFromBeijing(timestampMs: number, bp: BeijingWall): TimeContext;
/**
 * 由北京墙上时间（年月日时分秒）构造；夏令时空档 / 重叠按 core/beijingTime.ts 规则处理。
 * 空档中的时刻并不存在，按跳变前的偏移解释并顺延到跳变之后——四柱与返回的
 * beijingDate / beijingTime 均按顺延后的实际时刻计算；重叠时段取较早的一次。
 */
export declare function buildTimeContextFromWall(w: BeijingWall): TimeContext;
/** 由 UTC 时间戳构造（「当前时间」入口）；墙上时间取整到秒，与手动输入、服务端复算保持一致 */
export declare function buildTimeContext(timestampMs: number): TimeContext;
/** 手动排盘：由用户选择的北京墙钟时间构造（秒可选，默认 0） */
export declare function buildTimeContextFromManualBeijing(year: number, month: number, day: number, hour: number, minute: number, second?: number): TimeContext;
/** 干支直接输入（书籍卦例等无公历日期的场景）：年柱 + 月支 + 日柱（+ 可选时支） */
export declare function buildTimeContextFromGanZhi(input: GanZhiInput): TimeContext;
export declare function branchElement(b: Branch): import("../types.js").Element;
