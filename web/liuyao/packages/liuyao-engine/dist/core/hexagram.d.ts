/**
 * 装卦核心（§9 / §11–§15 / §45–§47）
 *
 * 流程：画卦（本卦/变卦识别）→ 纳甲装地支天干 → 定六亲（本卦宫五行=我）→
 *       安世应（从 HexagramDefinition 读取，§11）→ 起六神（日干起点，自初向上，§15）。
 */
import type { Branch, ChartResult, Element, Line, Stem, TossResult, TimeContext, YinYang } from "../types.js";
import { type HexagramDefinition } from "../data/hexagrams.js";
export declare function changedProgressOf(from: Branch, to: Branch): "进神" | "退神" | undefined;
/** 由 tosses（index 1..6）得到自下而上阴阳序列（内部下标 0..5 = index-1，§89-K） */
export declare function linesFromTosses(tosses: TossResult[]): YinYang[];
/** 变卦阴阳序列：动爻翻转。动静一律由 backs 判定（四象 = 0/3 背发动），不信任独立的 isMoving 字段 */
export declare function changedLines(tosses: TossResult[]): YinYang[];
/** 对一个给定六爻形态装卦（本卦或变卦均可用；变卦六亲仍按本卦宫，§14.1） */
declare function assembleLines(hex: HexagramDefinition, palaceElement: Element, dayStem: Stem, opts?: {
    backs?: Array<0 | 1 | 2 | 3>;
    isMoving?: boolean[];
}): Line[];
export type BuildChartOptions = {
    tosses: TossResult[];
    timeContext: TimeContext;
    generatedAt?: string;
};
/** 由 tosses + timeContext 装出完整卦盘（确定性：同输入字节级一致，§83-2） */
export declare function buildChart(opts: BuildChartOptions): ChartResult;
export { assembleLines };
