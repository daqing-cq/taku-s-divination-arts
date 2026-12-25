/**
 * 爻的四象（§6 / §84）
 *
 * 本站已取消掷币起卦，全部为手动排卦。四象仍沿用「三枚铜钱」的背面数编码，
 * 以兼容已保存的卦例数据（0 背 = 三字 / 老阴，1 背 = 少阳，2 背 = 少阴，3 背 = 老阳）。
 */
import type { LineType, TossResult, YinYang } from "../types.js";
export type CoinFace = "front" | "back";
/** 背面数 → 四象：0 老阴（动）/ 1 少阳 / 2 少阴 / 3 老阳（动） */
export declare function lineTypeFromBacks(backs: 0 | 1 | 2 | 3): LineType;
export declare function isMovingByBacks(backs: 0 | 1 | 2 | 3): boolean;
/** 变爻翻转（§6）：老阳 O → 阴；老阴 X → 阳 */
export declare function flipped(yinYang: YinYang): YinYang;
/** 由 backs 得到阴阳 */
export declare function yinYangFromBacks(backs: 0 | 1 | 2 | 3): YinYang;
/** 四象的常用名称 */
export declare const LINE_TYPE_NAMES: Record<LineType, string>;
/** 四象 → 背面数（与 lineTypeFromBacks 互逆） */
export declare function backsFromLineType(t: LineType): 0 | 1 | 2 | 3;
/**
 * 手动排卦输入 → 六爻记录。lines 自下而上（下标 0 = 初爻），
 * 每项为 { yinYang, isMoving }：阳 + 动 = 老阳，阴 + 动 = 老阴，其余为少阳 / 少阴。
 */
export declare function tossesFromManual(lines: ReadonlyArray<{
    yinYang: YinYang;
    isMoving: boolean;
}>): TossResult[];
