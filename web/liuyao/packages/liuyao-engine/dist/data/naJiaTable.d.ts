/**
 * 京房纳甲 / 纳支正式表（§12、§13）
 *
 * 每组三支自下而上。内卦用于下三爻（初→三），外卦用于上三爻（四→上）。
 * 天干：乾内甲外壬、坤内乙外癸，其余内外同干（§65-F）。
 */
import type { Branch, Stem, TrigramName } from "../types.js";
export type NaJiaEntry = {
    innerBranches: [Branch, Branch, Branch];
    outerBranches: [Branch, Branch, Branch];
    innerStem: Stem;
    outerStem: Stem;
};
export declare const NA_JIA_TABLE: Record<TrigramName, NaJiaEntry>;
/** 六神固定顺序（§15），自初爻向上依次排列，绝对禁止从上往下排 */
export declare const SIX_GOD_ORDER: readonly ["青龙", "朱雀", "勾陈", "螣蛇", "白虎", "玄武"];
/**
 * 六神起点（§15 / §89-L：以起卦日日柱天干为依据）
 * 甲乙 → 初爻青龙；丙丁 → 初爻朱雀；戊 → 初爻勾陈；
 * 己 → 初爻螣蛇；庚辛 → 初爻白虎；壬癸 → 初爻玄武。
 */
export declare function sixGodStartIndex(dayStem: Stem): number;
