/**
 * 基础数据表：天干、地支、五行（§10、§14、§19）
 * 数据驱动（§67），关系表集中于此。
 */
import type { Branch, Element, Stem } from "../types.js";
export declare const STEMS: Stem[];
export declare const BRANCHES: Branch[];
/** 甲子 → 癸亥 六十甲子（index 0 = 甲子） */
export declare const GAN_ZHI_60: string[];
export declare const STEM_ELEMENTS: Record<Stem, Element>;
export declare const BRANCH_ELEMENTS: Record<Branch, Element>;
/** a 生 b */
export declare function sheng(a: Element, b: Element): boolean;
/** a 克 b */
export declare function ke(a: Element, b: Element): boolean;
/** a 对 b 的六亲称呼（以 b 为"我"）：生我=父母，同我=兄弟，我生=子孙，我克=妻财，克我=官鬼（§14） */
export declare function sixRelativeOf(a: Element, b: Element): "父母" | "兄弟" | "子孙" | "妻财" | "官鬼";
/** 三合（§19.3，第一版仅识别，不断合化） */
export declare const SANHE_GROUPS: Branch[][];
/** 三刑（common_modern，仅识别不参与结论 §19/§66） */
export declare const SANXING_GROUPS: Array<[Branch, Branch, Branch?]>;
export declare function isChong(a: Branch, b: Branch): boolean;
export declare function isHe(a: Branch, b: Branch): boolean;
export declare function isHai(a: Branch, b: Branch): boolean;
/** 与给定地支相冲的地支 */
export declare function chongOf(b: Branch): Branch;
