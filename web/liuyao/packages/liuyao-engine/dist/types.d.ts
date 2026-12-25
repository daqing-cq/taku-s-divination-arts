/**
 * 开元六爻引擎 · 公共类型定义
 *
 * 核心防错原则（开发文档 §1.3 / §44 / §89-K）：
 *   - 展示序号 position / TossResult.index 恒为 1..6（1 = 初爻，6 = 上爻）
 *   - 引擎内部数组下标恒为 0..5（0 = 初爻，5 = 上爻），映射关系 array[index - 1]
 *   - 起卦时间强制北京时间 Asia/Shanghai / UTC+8
 */
export type YinYang = "yin" | "yang";
export type Stem = "甲" | "乙" | "丙" | "丁" | "戊" | "己" | "庚" | "辛" | "壬" | "癸";
export type Branch = "子" | "丑" | "寅" | "卯" | "辰" | "巳" | "午" | "未" | "申" | "酉" | "戌" | "亥";
export type Element = "木" | "火" | "土" | "金" | "水";
export type SixRelative = "父母" | "兄弟" | "子孙" | "妻财" | "官鬼";
export type SixGod = "青龙" | "朱雀" | "勾陈" | "螣蛇" | "白虎" | "玄武";
export type TrigramName = "乾" | "兑" | "离" | "震" | "巽" | "坎" | "艮" | "坤";
export type PalaceName = TrigramName;
export type MonthlyStrength = "旺" | "相" | "休" | "囚" | "死";
export type DayEffect = "日生" | "日克" | "日冲" | "日合" | "日扶" | "日平";
/** 爻的四象（§6 正式映射）：手动排卦时由「阴阳 + 是否动爻」决定 */
export type LineType = "oldYin" | "youngYang" | "youngYin" | "oldYang";
/** 问题类别（§3.3） */
export type InquiryCategory = "自己吉凶" | "求财" | "工作/官职" | "考试/功名" | "疾病" | "婚姻" | "寻物" | "房屋/车辆/合同/文书" | "子女/宠物/医药" | "朋友/竞争/合作" | "其他";
export type Gender = "male" | "female" | "unset";
/** 规则分层（§66） */
export type RuleLevel = "formal_handbook" | "common_modern" | "advanced_pending";
/** 结论证据链（§31） */
export type Evidence = {
    ruleId: string;
    title: string;
    statement: string;
    sourceType: "handbook" | "common_modern_rule" | "user_selected" | "derived";
    relatedLines?: number[];
};
/**
 * 单爻记录（§7 / §46）。名称沿用掷币时代的 TossResult 以兼容已保存的卦例数据；
 * 现在由手动排卦界面按「阴阳 + 动爻」生成（见 core/coin.ts 的 tossesFromManual）：
 * 老阳 = 3 背、少阳 = 1 背、少阴 = 2 背、老阴 = 0 背（三字）。
 * index 为展示序号 1..6（初爻 = 1）；引擎数组下标 = index - 1（§89-K 裁决）。
 */
export type TossResult = {
    index: 1 | 2 | 3 | 4 | 5 | 6;
    backs: 0 | 1 | 2 | 3;
    coins: ("front" | "back")[];
    lineType: LineType;
    isMoving: boolean;
};
/** 装卦后的单爻（§46） */
export type Line = {
    position: 1 | 2 | 3 | 4 | 5 | 6;
    backs: 0 | 1 | 2 | 3;
    yinYang: YinYang;
    isMoving: boolean;
    changedYinYang?: YinYang;
    changedStem?: Stem;
    changedBranch?: Branch;
    changedElement?: Element;
    changedRelative?: SixRelative;
    stem?: Stem;
    branch: Branch;
    element: Element;
    relative: SixRelative;
    sixGod: SixGod;
    shiYing: null | "世" | "应";
    monthStrength: MonthlyStrength;
    dayEffect: DayEffect;
    isVoid: boolean;
    isMonthBroken: boolean;
    isHiddenMoving: boolean;
    isDayBroken: boolean;
    /** 特殊标记（§25：空而被冲待确认 / 月破日冲难断） */
    specialMark?: "空而被冲，待确认" | "月破日冲，难断";
    returnEffect?: "回头生" | "回头克" | "比和" | null;
    /** 动爻化进神 / 化退神（《卜筮正宗》进神退神：同五行地支按序前进 / 后退） */
    changedProgress?: "进神" | "退神";
};
/** 时间输入方式：公历（北京时间，默认）或干支直接输入 */
export type TimeInputMode = "solar" | "ganzhi";
/** 干支直接输入：年柱 + 月支（月建）+ 日柱，时支可选 */
export type GanZhiInput = {
    year: string;
    month: Branch;
    day: string;
    hour?: Branch | null;
};
/**
 * 时间上下文（§16）：年月日时四柱 + 月建 / 日辰 / 旬空 / 月破。
 * 公历模式的字段（timestamp / beijingDate / beijingTime / jie）在干支模式下不存在；
 * 掷币起卦时代的旧记录没有 mode / hourGanZhi / jie 等字段，一律视为公历模式。
 */
export type TimeContext = {
    /** 缺省（旧记录）视为 "solar" */
    mode?: TimeInputMode;
    timezone: "Asia/Shanghai";
    /** 公历模式：UTC 时间戳（ISO 8601，整秒） */
    timestamp?: string;
    /** 公历模式：北京时间 YYYY-MM-DD */
    beijingDate?: string;
    /** 公历模式：北京时间 HH:mm:ss */
    beijingTime?: string;
    yearGanZhi: string;
    monthGanZhi: string;
    dayGanZhi: string;
    /** 时柱；干支模式未填时支时缺省，旧记录可能没有 */
    hourGanZhi?: string;
    monthBranch: Branch;
    dayStem: Stem;
    dayBranch: Branch;
    /** 时支；同上，可能缺省 */
    hourBranch?: Branch;
    /** 公历模式：当前所处的节（月柱起点）名称及其交节的北京时间 YYYY-MM-DD HH:mm:ss */
    jie?: string;
    jieTime?: string;
    xun: string;
    voidBranches: [Branch, Branch];
    monthBrokenBranches: Branch[];
    /** 公历模式：该墙钟时刻落在夏令时拨回的重叠段（已取较早一次）/ 拨快的空档（已顺延） */
    timeAmbiguous?: boolean;
    timeSkipped?: boolean;
};
/** 地支关系（§28） */
export type BranchRelation = {
    sourceLine: number;
    targetLine: number;
    relation: "冲" | "合" | "三合" | "三刑" | "六害";
};
/** 用神候选（§20.2） */
export type UseGodCandidate = {
    position: number;
    relative: SixRelative;
    stem: Stem;
    branch: Branch;
    element: Element;
    isMoving: boolean;
    isHiddenMoving: boolean;
    monthStrength: MonthlyStrength;
    isVoid: boolean;
    isMonthBroken: boolean;
    dayEffect: DayEffect;
    /** 透明推荐理由（§20.2 禁止黑盒评分） */
    reasons: string[];
    recommended: boolean;
    /** 用神不上卦，自本宫首卦借出的伏神（§20.3） */
    isFuShen?: boolean;
    /** 正卦无而变卦（动爻变出）有的用神 */
    isChangedUseGod?: boolean;
    /** 伏神所附飞神爻位（与 position 相同） */
    hiddenUnderPosition?: number;
    /** 伏神与飞神五行关系（《卜筮正宗》飞伏生克吉凶歌）：仅飞神生伏神为有利 */
    fuShenRelation?: "飞神生伏神" | "飞神克伏神" | "伏神生飞神" | "伏神克飞神" | "比和";
};
/** 用神分析（§20 / §21 / §22 / §23） */
export type UseGodAnalysis = {
    category: InquiryCategory;
    relative: SixRelative;
    /** 用神所在爻位；不上卦时为 null */
    position: number | null;
    element: Element;
    branch?: Branch;
    stem?: Stem;
    /** 原神 / 忌神 / 仇神五行及对应爻位（§21） */
    yuanShen: {
        element: Element;
        positions: number[];
    };
    jiShen: {
        element: Element;
        positions: number[];
    };
    chouShen: {
        element: Element;
        positions: number[];
    };
    monthStrength: MonthlyStrength;
    dayEffect: DayEffect;
    isVoid: boolean;
    isMonthBroken: boolean;
    /** 当前用神为伏神 / 变卦用神时的来源标记 */
    isFuShen?: boolean;
    isChangedUseGod?: boolean;
    hiddenUnderPosition?: number;
    /** 伏神与飞神五行关系：飞神生伏神为有利，其余三种对伏神不利 */
    fuShenRelation?: "飞神生伏神" | "飞神克伏神" | "伏神生飞神" | "伏神克飞神" | "比和";
    /** 疾病占双用神（§20.4）：官鬼（病）与子孙（药）双轨 */
    dualUseGod?: {
        ghost: UseGodCandidate | null;
        descendant: UseGodCandidate | null;
    };
    /** 婚姻占性别未填提示（§3.3 / §20.1） */
    genderPrompt?: string;
    /** 用神不上卦提示（§20.3） */
    notOnChartPrompt?: string;
    evidence: Evidence[];
};
/** 动爻分析（§24） */
export type MovingLineAnalysis = {
    position: number;
    relative: SixRelative;
    element: Element;
    branch: Branch;
    /** 对用神的作用 */
    actionToUseGod: "生用神" | "克用神" | "扶用神" | "无直接关系" | "用神自身";
    /** 对世爻的作用（参考信息） */
    actionToWorld?: string;
    selfStatus: string;
    changedInfo: string;
    returnEffect?: "回头生" | "回头克" | "比和" | null;
    isHiddenMoving: boolean;
    /** 供结论规则判断动爻自身状态（旧记录可能没有） */
    monthStrength?: MonthlyStrength;
    dayEffect?: DayEffect;
    isVoid?: boolean;
    isMonthBroken?: boolean;
    evidence: Evidence[];
};
/** 基础结论（§29） */
export type ConclusionResult = {
    conclusion: "吉" | "凶" | "难断" | "吉/平";
    /** 命中的规则 id（有序表首条命中，§29.1） */
    ruleId: string;
    ruleTitle: string;
    statement: string;
    evidence: Evidence[];
    /** 多动爻 / 双用神冲突时列明双方依据（CONFLICT_POLICY = conservative） */
    conflicts?: {
        sideA: string;
        sideB: string;
    }[];
};
export type AnalysisResult = {
    useGod: UseGodAnalysis;
    movingLines: MovingLineAnalysis[];
    relations: BranchRelation[];
    conclusion: ConclusionResult;
    rulesVersion: string;
    engineVersion: string;
};
export type ChartResult = {
    engineVersion: string;
    rulesVersion: string;
    generatedAt: string;
    original: {
        name: string;
        palace: string;
        palaceElement: Element;
        upper: TrigramName;
        lower: TrigramName;
    };
    changing?: {
        name: string;
        upper: TrigramName;
        lower: TrigramName;
        lines: Array<{
            position: number;
            branch: Branch;
            element: Element;
            relative: SixRelative;
        }>;
    };
    lines: Line[];
    shiPosition: number;
    yingPosition: number;
    timeContext: TimeContext;
    relations: BranchRelation[];
    useGodCandidates?: UseGodCandidate[];
    selectedUseGod?: UseGodAnalysis;
};
/** AI 结构化输出（§35） */
export type AIInterpretation = {
    summary: string;
    overall: "吉" | "凶" | "难断";
    sections: Array<{
        title: string;
        content: string;
        evidence: string[];
    }>;
    notice: string;
};
/** 完整历史记录（§37） */
export type DivinationRecord = {
    schemaVersion: 1;
    engineVersion: string;
    rulesVersion: string;
    id: string;
    createdAt: string;
    timeContext: TimeContext;
    inquiry?: string;
    category?: InquiryCategory;
    gender?: Gender;
    birthDate?: string;
    tosses: TossResult[];
    chart: ChartResult;
    analysis: AnalysisResult;
    aiInterpretation?: AIInterpretation;
};
/** 引擎版本（1.4.0：动爻进神退神 / 飞伏生克 / 六冲六合卦识别，四象一致性由 backs 判定） */
export declare const ENGINE_VERSION = "1.4.0";
/** 规则版本（1.3.0：世应回头规则限定用神即世、疾病空破处理、原神/扶用神区分、飞伏生克与进神退神提示） */
export declare const RULES_VERSION = "1.3.0";
