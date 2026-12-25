/**
 * 特殊状态：旬空（§17）、月破（§18）、地支关系（§19 / §28）
 */
import type { Branch, BranchRelation, Line, TimeContext } from "../types.js";
/** 旬空判定（§17）：日柱所在旬的空亡二支 */
export declare function voidBranchesFor(dayGanZhiIdx: number): [Branch, Branch];
export declare function applyVoidAndMonthBroken(lines: Line[], tc: TimeContext): void;
/**
 * 地支关系识别（§19 / §28）。
 * 三刑 / 六害为 common_modern：第一版仅识别，不直接参与自动吉凶结论（§66）。
 * 三合仅识别组合，不自动断合化成功（§65-I）。
 */
export declare function findBranchRelations(lines: Line[]): BranchRelation[];
