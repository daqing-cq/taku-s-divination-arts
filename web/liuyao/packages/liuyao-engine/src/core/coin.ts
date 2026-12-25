/**
 * 爻的四象（§6 / §84）
 *
 * 本站已取消掷币起卦，全部为手动排卦。四象仍沿用「三枚铜钱」的背面数编码，
 * 以兼容已保存的卦例数据（0 背 = 三字 / 老阴，1 背 = 少阳，2 背 = 少阴，3 背 = 老阳）。
 */
import type { LineType, TossResult, YinYang } from "../types.js";

export type CoinFace = "front" | "back";

const COINS_BY_BACKS: Array<[CoinFace, CoinFace, CoinFace]> = [
  ["front", "front", "front"],
  ["back", "front", "front"],
  ["back", "back", "front"],
  ["back", "back", "back"],
];

/** 背面数 → 四象：0 老阴（动）/ 1 少阳 / 2 少阴 / 3 老阳（动） */
export function lineTypeFromBacks(backs: 0 | 1 | 2 | 3): LineType {
  switch (backs) {
    case 0: return "oldYin";
    case 1: return "youngYang";
    case 2: return "youngYin";
    case 3: return "oldYang";
  }
}

export function isMovingByBacks(backs: 0 | 1 | 2 | 3): boolean {
  return backs === 0 || backs === 3;
}

/** 变爻翻转（§6）：老阳 O → 阴；老阴 X → 阳 */
export function flipped(yinYang: YinYang): YinYang {
  return yinYang === "yang" ? "yin" : "yang";
}

/** 由 backs 得到阴阳 */
export function yinYangFromBacks(backs: 0 | 1 | 2 | 3): YinYang {
  // 1 背少阳=阳；2 背少阴=阴；3 背老阳=阳；0 背老阴=阴
  return backs === 1 || backs === 3 ? "yang" : "yin";
}

/** 四象的常用名称 */
export const LINE_TYPE_NAMES: Record<LineType, string> = {
  oldYang: "老阳",
  oldYin: "老阴",
  youngYang: "少阳",
  youngYin: "少阴",
};

/** 四象 → 背面数（与 lineTypeFromBacks 互逆） */
export function backsFromLineType(t: LineType): 0 | 1 | 2 | 3 {
  return t === "oldYin" ? 0 : t === "youngYang" ? 1 : t === "youngYin" ? 2 : 3;
}

/**
 * 手动排卦输入 → 六爻记录。lines 自下而上（下标 0 = 初爻），
 * 每项为 { yinYang, isMoving }：阳 + 动 = 老阳，阴 + 动 = 老阴，其余为少阳 / 少阴。
 */
export function tossesFromManual(
  lines: ReadonlyArray<{ yinYang: YinYang; isMoving: boolean }>,
): TossResult[] {
  if (lines.length !== 6) throw new Error("必须提供六爻");
  return lines.map((l, i) => {
    const lineType: LineType =
      l.yinYang === "yang" ? (l.isMoving ? "oldYang" : "youngYang")
        : (l.isMoving ? "oldYin" : "youngYin");
    const backs = backsFromLineType(lineType);
    return {
      index: (i + 1) as TossResult["index"],
      backs,
      coins: COINS_BY_BACKS[backs],
      lineType,
      isMoving: lineType === "oldYang" || lineType === "oldYin",
    };
  });
}
