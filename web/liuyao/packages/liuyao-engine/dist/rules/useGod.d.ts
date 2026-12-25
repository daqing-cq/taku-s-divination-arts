/**
 * 用神系统（§20 / §21）
 *
 * - 按问题类别推荐用神（正式表）。
 * - 多个同类用神全部列出，透明推荐优先级（禁止黑盒评分），用户可切换。
 * - 疾病占双用神：官鬼（病）/ 子孙（药）双轨（§20.4）。
 * - 婚姻占性别未填：提示手动确认，不自动猜（§3.3）。
 * - 用神不上卦：先看变卦（动爻变出），再无则按本宫首卦借伏神（§20.3）。
 */
import type { ChartResult, InquiryCategory, SixRelative, UseGodAnalysis, UseGodCandidate, Element } from "../types.js";
export declare const ADVANCED_FUSHEN = true;
/** 类别 -> 用神六亲（§20.1 正式表） */
export declare function categoryToRelative(category: InquiryCategory, gender?: "male" | "female" | "unset"): {
    primary: SixRelative | "世爻";
    secondary?: SixRelative;
    genderPrompt?: string;
};
/** 原神 / 忌神 / 仇神（§21） */
export declare function yuanJiChou(useGodElement: Element): {
    yuan: Element;
    ji: Element;
    chou: Element;
};
export type UseGodSelection = {
    analysis: UseGodAnalysis;
    candidates: UseGodCandidate[];
};
/** 伏神与飞神五行关系（《卜筮正宗》飞伏生克吉凶歌） */
export declare function fuShenRelationOf(fuElement: Element, feiElement: Element): "飞神生伏神" | "飞神克伏神" | "伏神生飞神" | "伏神克飞神" | "比和" | undefined;
/** 用神分析主入口（selectedPosition 可由用户切换用神候选） */
export declare function analyzeUseGod(chart: ChartResult, category: InquiryCategory, gender?: "male" | "female" | "unset", selectedPosition?: number | null): UseGodSelection;
