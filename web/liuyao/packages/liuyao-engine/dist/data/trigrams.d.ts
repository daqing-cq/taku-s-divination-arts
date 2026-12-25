/**
 * 八卦基础数据（§10）
 * lines 自下而上（bottom -> top），index 0 = 初位。
 */
import type { Element, TrigramName, YinYang } from "../types.js";
export type TrigramCode = {
    name: TrigramName;
    lines: [YinYang, YinYang, YinYang];
    element: Element;
};
export declare const TRIGRAMS: Record<TrigramName, TrigramCode>;
export declare const TRIGRAM_NAMES: TrigramName[];
export declare const PALACE_ELEMENTS: Record<TrigramName, Element>;
/** 由三爻阴阳序列（bottom->top）反查卦名 */
export declare function trigramByLines(lines: YinYang[]): TrigramName;
