/**
 * 动爻分析（§24 / §26）与结论引擎（§29 / §29.1 / §20.4）
 *
 * 结论引擎：有序规则表、首条命中生效（§29.1）；证据链记录 ruleId；
 * 多动爻 / 双用神冲突默认 conservative 输出"难断"并列明双方依据。
 * 禁止数字评分、百分比、AI confidence（§48）。
 */
import type { AnalysisResult, ChartResult, ConclusionResult, InquiryCategory, MovingLineAnalysis, UseGodCandidate, UseGodAnalysis } from "../types.js";
/** 冲突策略（§20.4 配置项，默认 conservative） */
export declare let CONFLICT_POLICY: "conservative" | "first_match";
export declare function setConflictPolicy(p: "conservative" | "first_match"): void;
/** 动爻清单（§24） */
export declare function analyzeMovingLines(chart: ChartResult, useGod: UseGodAnalysis): MovingLineAnalysis[];
/** 结论引擎主入口（§29 / §29.1） */
export declare function conclude(chart: ChartResult, useGod: UseGodAnalysis, movingLines: MovingLineAnalysis[]): ConclusionResult;
/** 完整分析入口：装卦后调用（selectedPosition 可手动切换用神候选） */
export declare function analyze(chart: ChartResult, category: InquiryCategory, gender?: "male" | "female" | "unset", selectedPosition?: number | null): AnalysisResult;
export type { UseGodCandidate };
