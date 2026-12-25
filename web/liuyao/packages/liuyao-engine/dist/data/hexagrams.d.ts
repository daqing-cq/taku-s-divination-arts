/**
 * 六十四卦静态表（§11 / §83-3）
 *
 * 按 §83-3 要求：由八宫变爻算法生成（纯卦 → 初爻变一世 → … → 五世 →
 * 四爻变游魂 → 内卦复归归魂），卦名表与人工核对 fixture 比对，禁止纯手抄无校验。
 * 回归测试（tests/）校验：id 唯一、每宫恰好 8 卦、世应分布与八宫正式表一致（§63）。
 */
import type { PalaceName, TrigramName, YinYang } from "../types.js";
export type GenerationType = "pure" | "first" | "second" | "third" | "fourth" | "fifth" | "wandering" | "returning";
export type HexagramDefinition = {
    id: string;
    name: string;
    upper: TrigramName;
    lower: TrigramName;
    /** 自下而上六爻阴阳，index 0 = 初爻 */
    lines: YinYang[];
    palace: PalaceName;
    palaceElement: string;
    generationType: GenerationType;
    shiPosition: 1 | 2 | 3 | 4 | 5 | 6;
    yingPosition: 1 | 2 | 3 | 4 | 5 | 6;
};
/** 八宫顺序（京房八宫次序） */
export declare const PALACE_ORDER: PalaceName[];
/** 八宫世应正式表（§11） */
export declare const SHI_YING_TABLE: Record<GenerationType, {
    shi: 1 | 2 | 3 | 4 | 5 | 6;
    ying: 1 | 2 | 3 | 4 | 5 | 6;
}>;
/** 完整 64 卦表（按宫生成，顺序稳定；同输入字节级确定） */
export declare const HEXAGRAMS: HexagramDefinition[];
/** 由六爻阴阳序列（bottom->top）查找卦定义 */
export declare function hexagramByLines(lines: YinYang[]): HexagramDefinition;
export declare function hexagramByName(name: string): HexagramDefinition;
/** 六冲卦：八纯卦 + 天雷无妄 + 雷天大壮（传统六冲卦十卦） */
export declare const LIU_CHONG_NAMES: ReadonlyArray<string>;
/** 六合卦：天地否、地天泰、泽水困、水泽节、山火贲、火山旅、雷地豫、地雷复（传统六合卦八卦） */
export declare const LIU_HE_NAMES: ReadonlyArray<string>;
export declare function isLiuChongHexagram(name: string): boolean;
export declare function isLiuHeHexagram(name: string): boolean;
