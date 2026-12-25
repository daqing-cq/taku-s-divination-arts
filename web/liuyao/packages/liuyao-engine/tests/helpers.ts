/** 测试辅助：构造六爻记录 tosses（自下而上，下标 0 = 初爻） */
import {
  isMovingByBacks, lineTypeFromBacks, tossesFromManual,
  type LineType, type TossResult, type YinYang,
} from "liuyao-engine";

/**
 * 由四象编码构造（兼容已保存卦例的存储格式：0 老阴 / 1 少阳 / 2 少阴 / 3 老阳）。
 * 等价于手动排卦界面勾选「阴阳 + 动爻」后交给 tossesFromManual 的结果。
 */
export function tossesFromBacks(backs: Array<0 | 1 | 2 | 3>): TossResult[] {
  return tossesFromManual(
    backs.map((b) => ({ yinYang: yinYangOf(b), isMoving: isMovingByBacks(b) })),
  );
}

function yinYangOf(b: 0 | 1 | 2 | 3): YinYang {
  const t: LineType = lineTypeFromBacks(b);
  return t === "youngYang" || t === "oldYang" ? "yang" : "yin";
}
