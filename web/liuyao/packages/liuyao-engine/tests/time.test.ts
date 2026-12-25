/**
 * 时间引擎测试（§16）
 *
 * 覆盖：儒略日数与日柱、23:00 换日、时支划分与五鼠遁（日上起时法）、五虎遁、立春换年 / 交节换月、
 * 旬空、月破、支持范围（1000–3000 年）、历史夏令时、干支直接输入、系数表完整性，
 * 以及与独立参照比对生成的回归样本（tests/fixtures，说明见各夹具文件头部）。
 *
 * 节气时刻的全面验证（随机 12 万时刻四柱比对、与寿星万年历 / Moshier 星历逐项对比、
 * 香港天文台历表核对）见 Development Environment/verify/report/verification-report.md。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BRANCHES, DELTA_T_OBSERVED, GAN_ZHI_60, JIE_CHRONOLOGICAL, MAX_YEAR, MIN_YEAR, NUTATION_2000B,
  SHANGHAI_TZ_CHECKSUM, SHANGHAI_TRANSITIONS, SOLAR_MOTION_CHECKSUM, SOLAR_TERMS, VSOP87D_L,
  beijingParts, beijingWallToUtc, buildTimeContext, buildTimeContextFromGanZhi,
  buildTimeContextFromManualBeijing, buildTimeContextFromWall, chongOf, dayGanZhiIndex,
  deltaTSeconds, hourBranchIndex, hourStemBaseIndex, jdn, shanghaiOffsetMs, solarTermJde,
  solarTermUtcMs, sunApparentLongitude, yinMonthStemIndex,
} from "liuyao-engine";
import type { Branch, Stem, TimeContext } from "liuyao-engine";

const HOUR = 3600000;
const DAY = 86400000;
const STD = 8 * HOUR;
const pad2 = (n: number) => String(n).padStart(2, "0");
const wallOf = (ms: number) => {
  const p = beijingParts(ms);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
};
const jdOf = (decimalYear: number) => 2451545 + (decimalYear - 2000) * 365.25;
const at = (y: number, mo: number, d: number, h = 12, mi = 0, s = 0) => buildTimeContextFromManualBeijing(y, mo, d, h, mi, s);
const pillars = (tc: TimeContext) => [tc.yearGanZhi, tc.monthGanZhi, tc.dayGanZhi, tc.hourGanZhi].join(" ");

/* ================= 儒略日数与日柱 ================= */

test("JDN 公式：已知锚点（2000-01-01 = 2451545，1582-10-15 = 2299161，1000-01-01 = 2086303）", () => {
  assert.equal(jdn(2000, 1, 1), 2451545);
  assert.equal(jdn(1582, 10, 15), 2299161);
  assert.equal(jdn(1582, 10, 4), 2299150); // 其间被跳过的 10 天不存在，10-04 与 10-15 相隔 11 天
  assert.equal(jdn(1000, 1, 1), 2086303);
  assert.equal(jdn(1949, 10, 1), 2433191);
});

test("JDN 公式：1000–3000 年逐月 1 日与运行平台公历实现一致（24012 个日期）", () => {
  let n = 0;
  for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
    for (let m = 1; m <= 12; m++) {
      const platform = (Date.UTC(y, m - 1, 1) - Date.UTC(2000, 0, 1)) / DAY + 2451545;
      assert.equal(jdn(y, m, 1), platform, `${y}-${m}`);
      n++;
    }
  }
  assert.equal(n, 24012);
});

test("日柱锚点：1900-01-01 甲戌、1949-10-01 甲子、2000-01-01 戊午、2024-01-01 甲子", () => {
  assert.equal(dayGanZhiIndex(1900, 1, 1), 10);
  assert.equal(GAN_ZHI_60[dayGanZhiIndex(1900, 1, 1)], "甲戌");
  assert.equal(dayGanZhiIndex(1949, 10, 1), 0);
  assert.equal(GAN_ZHI_60[dayGanZhiIndex(1949, 10, 1)], "甲子");
  assert.equal(dayGanZhiIndex(2000, 1, 1), 54);
  assert.equal(GAN_ZHI_60[dayGanZhiIndex(2000, 1, 1)], "戊午");
  assert.equal(dayGanZhiIndex(2024, 1, 1), 0);
  assert.equal(at(1949, 10, 1).dayGanZhi, "甲子");
  assert.equal(at(2000, 1, 1).dayGanZhi, "戊午");
  assert.equal(at(2024, 1, 1).dayGanZhi, "甲子");
  assert.equal(at(2026, 9, 20).dayGanZhi, "丁酉");
  assert.equal(at(2026, 9, 13).dayGanZhi, "庚寅");
});

test("23:00 换日：22:59 当日、23:00 次日（§16.5）", () => {
  const day20 = at(2026, 9, 20).dayGanZhi;
  const day21 = at(2026, 9, 21).dayGanZhi;
  assert.equal(day20, "丁酉");
  assert.equal(day21, "戊戌");
  assert.equal(at(2026, 9, 20, 22, 59).dayGanZhi, day20);
  assert.equal(at(2026, 9, 20, 23, 0).dayGanZhi, day21);
  assert.equal(at(2026, 9, 20, 23, 59, 59).dayGanZhi, day21);
  assert.equal(at(2026, 9, 21, 0, 0).dayGanZhi, day21);
});

test("月柱、年柱不因 23:00 换日而改变（§16.4）", () => {
  const before = at(2026, 9, 20, 22, 59);
  const after = at(2026, 9, 20, 23, 0);
  assert.equal(before.monthGanZhi, after.monthGanZhi);
  assert.equal(before.monthBranch, after.monthBranch);
  assert.equal(before.yearGanZhi, after.yearGanZhi);
  // 旬空随日柱进入次日所在旬（丁酉 → 戊戌，同在甲午旬，空辰巳）
  assert.deepEqual(after.voidBranches, ["辰", "巳"]);
  assert.equal(after.xun, "甲午");
});

/* ================= 时柱（日上起时法 / 五鼠遁） ================= */

test("时支划分：23–01 子、01–03 丑 … 21–23 亥", () => {
  const expect = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 0];
  assert.deepEqual([...Array(24).keys()].map(hourBranchIndex), expect);
});

test("五鼠遁：甲己日起甲子、乙庚日丙子、丙辛日戊子、丁壬日庚子、戊癸日壬子", () => {
  assert.deepEqual([...Array(10).keys()].map(hourStemBaseIndex), [0, 2, 4, 6, 8, 0, 2, 4, 6, 8]);
});

test("时柱示例：甲子日（1949-10-01）各时辰", () => {
  const expect: Array<[number, number, string]> = [
    [0, 0, "甲子"], [0, 59, "甲子"], [1, 0, "乙丑"], [3, 0, "丙寅"], [6, 30, "丁卯"],
    [9, 0, "己巳"], [12, 0, "庚午"], [15, 0, "壬申"], [18, 0, "癸酉"], [19, 0, "甲戌"],
    [21, 0, "乙亥"], [22, 59, "乙亥"],
  ];
  for (const [h, mi, hourGanZhi] of expect) assert.equal(at(1949, 10, 1, h, mi).hourGanZhi, hourGanZhi, `${h}:${mi}`);
  // 23:00 起按次日（乙丑日）日干起时：乙庚日丙子
  const late = at(1949, 10, 1, 23, 0);
  assert.equal(late.dayGanZhi, "乙丑");
  assert.equal(late.hourGanZhi, "丙子");
});

test("时柱示例：戊日壬子时、癸日壬子时；己日甲子时", () => {
  // 2026-09-23 = 庚子日 → 乙庚日丙子起：子时丙子
  assert.equal(at(2026, 9, 23, 0, 10).dayGanZhi, "庚子");
  assert.equal(at(2026, 9, 23, 0, 10).hourGanZhi, "丙子");
  // 2026-09-24 辛丑日 → 丙辛日戊子起
  assert.equal(at(2026, 9, 24, 4, 0).dayGanZhi, "辛丑");
  assert.equal(at(2026, 9, 24, 4, 0).hourGanZhi, "庚寅"); // 03–05 寅时
  // 2026-09-25 壬寅日 → 丁壬日庚子起；23:00 起按癸卯日 → 戊癸日壬子起
  assert.equal(at(2026, 9, 25, 12, 0).dayGanZhi, "壬寅");
  assert.equal(at(2026, 9, 25, 12, 0).hourGanZhi, "丙午");
  assert.equal(at(2026, 9, 25, 23, 30).dayGanZhi, "癸卯");
  assert.equal(at(2026, 9, 25, 23, 30).hourGanZhi, "壬子");
  // 2026-09-27 甲辰日 → 甲己日甲子起
  assert.equal(at(2026, 9, 27, 1, 0).dayGanZhi, "甲辰");
  assert.equal(at(2026, 9, 27, 1, 0).hourGanZhi, "乙丑");
});

test("四柱示例：2026-09-20 19:21 = 丙午年 丁酉月 丁酉日 庚戌时，甲午旬空辰巳", () => {
  const tc = at(2026, 9, 20, 19, 21);
  assert.equal(pillars(tc), "丙午 丁酉 丁酉 庚戌");
  assert.equal(tc.xun, "甲午");
  assert.deepEqual(tc.voidBranches, ["辰", "巳"]);
  assert.deepEqual(tc.monthBrokenBranches, ["卯"]);
  assert.equal(tc.mode, "solar");
  assert.equal(tc.beijingDate, "2026-09-20");
  assert.equal(tc.beijingTime, "19:21:00");
  assert.equal(tc.timestamp, "2026-09-20T11:21:00.000Z");
  assert.equal(tc.jie, "白露");
  assert.equal(tc.jieTime, "2026-09-07 22:41:16");
});

/* ================= 年柱 / 月柱（节气） ================= */

test("五虎遁：甲己年丙寅起、乙庚戊寅、丙辛庚寅、丁壬壬寅、戊癸甲寅（§16.1）", () => {
  const stems: Stem[] = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const expect = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0];
  assert.deepEqual(stems.map((s) => yinMonthStemIndex(s)), expect);
});

test("年柱立春换年：2026-02-04 立春 04:02 前后年柱不同", () => {
  const before = at(2026, 2, 4, 4, 1);
  const after = at(2026, 2, 4, 4, 3);
  assert.equal(before.yearGanZhi, "乙巳");
  assert.equal(after.yearGanZhi, "丙午");
  // 立春前属上一年丑月（乙巳年己丑），立春后属寅月（丙午年庚寅）
  assert.equal(before.monthGanZhi, "己丑");
  assert.equal(after.monthGanZhi, "庚寅");
  assert.equal(before.jie, "小寒");
  assert.equal(after.jie, "立春");
  assert.equal(after.jieTime, "2026-02-04 04:02:08");
});

test("交节换月：惊蛰（2026-03-05 21:59）前后月柱不同", () => {
  assert.equal(at(2026, 3, 5, 21, 58).monthGanZhi, "庚寅");
  assert.equal(at(2026, 3, 5, 22, 0).monthGanZhi, "辛卯");
  assert.equal(at(2026, 3, 5, 22, 0).jie, "惊蛰");
});

test("小寒换月（2026-01-05 16:23）：年初小寒之前属上一年大雪", () => {
  const before = at(2026, 1, 5, 16, 22);
  const after = at(2026, 1, 5, 16, 24);
  assert.equal(before.jie, "大雪");
  assert.equal(before.jieTime, "2025-12-07 05:04:35"); // 上一年（2025）的大雪
  assert.equal(before.monthGanZhi, "戊子"); // 乙巳年子月
  assert.equal(after.jie, "小寒");
  assert.equal(after.monthGanZhi, "己丑"); // 乙巳年丑月
  assert.equal(after.yearGanZhi, "乙巳");
});

test("1900–1920 年交节时刻回归（ΔT 多项式 1900–1920 段以 1900 为起点）", () => {
  // 与寿星万年历一致的交节时刻：1901 立春 02-04 19:39:51；1910 立冬 11-08 14:53:23
  assert.equal(wallOf(solarTermUtcMs(315, 1901)), "1901-02-04 19:39:51");
  assert.equal(wallOf(solarTermUtcMs(225, 1910)), "1910-11-08 14:53:23");
  assert.equal(at(1901, 2, 4, 19, 39).yearGanZhi, "庚子");
  assert.equal(at(1901, 2, 4, 19, 40).yearGanZhi, "辛丑");
  assert.equal(at(1910, 11, 8, 14, 50).monthGanZhi, "丙戌");
  assert.equal(at(1910, 11, 8, 14, 54).monthGanZhi, "丁亥");
});

test("范围两端可用：1000-01-01 与 3000-12-31", () => {
  const lo = at(1000, 1, 1, 0, 0, 0);
  const hi = at(3000, 12, 31, 23, 59, 59);
  assert.equal(lo.beijingDate, "1000-01-01");
  assert.equal(hi.beijingDate, "3000-12-31");
  assert.equal(lo.jie, "大雪");
  assert.equal(hi.jie, "大雪");
  for (const tc of [lo, hi]) {
    assert.equal(GAN_ZHI_60.indexOf(tc.yearGanZhi) >= 0, true);
    assert.equal(GAN_ZHI_60.indexOf(tc.monthGanZhi) >= 0, true);
    assert.equal(GAN_ZHI_60.indexOf(tc.dayGanZhi) >= 0, true);
    assert.equal(GAN_ZHI_60.indexOf(tc.hourGanZhi as string) >= 0, true);
    assert.equal(tc.voidBranches.length, 2);
  }
});

test("支持范围 1000–3000 年之外被拒绝，不得外推（§16.3-3）", () => {
  assert.throws(() => at(999, 12, 31, 23, 59), /超出支持范围/);
  assert.throws(() => at(3001, 1, 1, 0, 0), /超出支持范围/);
  // 1582 年改历被跳过的 10 天（10-05 ~ 10-14）按顺推格里历照常可排
  assert.doesNotThrow(() => at(1582, 10, 5));
  assert.throws(() => buildTimeContext(Date.UTC(999, 11, 31, 15, 59)), /超出支持范围/); // 北京 999-12-31 23:59
  assert.throws(() => buildTimeContext(Date.UTC(3000, 11, 31, 16, 0)), /超出支持范围/); // 北京 3001-01-01 00:00
  assert.doesNotThrow(() => buildTimeContext(Date.UTC(3000, 11, 31, 15, 59, 59)));
});

test("无效输入：不存在的日期 / 时刻被拒绝", () => {
  assert.throws(() => at(2026, 2, 30), /公历日期不存在/);
  assert.throws(() => at(2026, 13, 1), /公历日期不存在/);
  assert.throws(() => at(2026, 1, 0), /公历日期不存在/);
  assert.throws(() => at(2023, 2, 29), /公历日期不存在/);
  assert.throws(() => at(2026, 1, 1, 24, 0), /公历日期不存在/);
  assert.throws(() => at(2026, 1, 1, 12, 60), /公历日期不存在/);
  assert.throws(() => at(2026, 1, 1, 12, 0, 60), /公历日期不存在/);
  assert.doesNotThrow(() => at(2024, 2, 29));
});

/* ================= 旬空 / 月破 ================= */

test("旬空：六十甲子六旬（§17）——1949-10-01 起每旬旬首日", () => {
  const expect: Array<[string, string, string[]]> = [
    ["甲子", "1949-10-01", ["戌", "亥"]],
    ["甲戌", "1949-10-11", ["申", "酉"]],
    ["甲申", "1949-10-21", ["午", "未"]],
    ["甲午", "1949-10-31", ["辰", "巳"]],
    ["甲辰", "1949-11-10", ["寅", "卯"]],
    ["甲寅", "1949-11-20", ["子", "丑"]],
    ["甲子", "1949-11-30", ["戌", "亥"]],
  ];
  for (const [xun, date, voids] of expect) {
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    const tc = at(y, m, d);
    assert.equal(tc.dayGanZhi, xun, date);
    assert.equal(tc.xun, xun, date);
    assert.deepEqual(tc.voidBranches, voids, date);
  }
  // 23:00 换日后按次日所在旬：10-10 23:00 已是甲戌日 → 空申酉
  assert.deepEqual(at(1949, 10, 10, 22, 59).voidBranches, ["戌", "亥"]);
  assert.deepEqual(at(1949, 10, 10, 23, 0).voidBranches, ["申", "酉"]);
});

test("旬空表对六十甲子逐日自洽：空亡二支不在本旬十日之内", () => {
  for (let i = 0; i < 60; i++) {
    const tc = buildTimeContextFromGanZhi({ year: "甲子", month: "寅", day: GAN_ZHI_60[i] as string });
    const xunStart = i - (i % 10);
    for (const v of tc.voidBranches) {
      for (let k = 0; k < 10; k++) {
        const idx = xunStart + k;
        assert.notEqual(GAN_ZHI_60[idx]?.slice(1), v, `${GAN_ZHI_60[i]} 旬 ${v}`);
      }
    }
    assert.equal(tc.xun, GAN_ZHI_60[xunStart]);
  }
});

test("月破：与月建相冲（§18），十二个月支逐一核对", () => {
  const expect: Record<string, string> = {
    子: "午", 丑: "未", 寅: "申", 卯: "酉", 辰: "戌", 巳: "亥",
    午: "子", 未: "丑", 申: "寅", 酉: "卯", 戌: "辰", 亥: "巳",
  };
  for (const b of BRANCHES) {
    assert.equal(chongOf(b), expect[b], b);
    const tc = buildTimeContextFromGanZhi({ year: "丙午", month: b, day: "甲子" });
    assert.deepEqual(tc.monthBrokenBranches, [expect[b]], b);
  }
  assert.deepEqual(at(2026, 9, 20).monthBrokenBranches, ["卯"]);
});

/* ================= 当前时间入口 ================= */

test("UTC 时间戳入口：结果只取决于 UTC 时刻，与运行环境时区无关；毫秒截断到秒", () => {
  const tc = buildTimeContext(Date.UTC(2026, 8, 20, 11, 21, 0, 987));
  assert.equal(tc.beijingDate, "2026-09-20");
  assert.equal(tc.beijingTime, "19:21:00");
  assert.equal(tc.timestamp, "2026-09-20T11:21:00.000Z");
  assert.equal(pillars(tc), pillars(at(2026, 9, 20, 19, 21)));
});

/* ================= 历史夏令时 ================= */

test("时区转换表完整性：由转换表重算的 FNV-1a 与记录值一致；28 个转换点均为 +8 ↔ +9", () => {
  const fnv1a = (str: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  };
  assert.equal(SHANGHAI_TZ_CHECKSUM, "32d77685");
  assert.equal(fnv1a(SHANGHAI_TRANSITIONS.map(([t, off]) => `  [${t}, ${off}],`).join("\n")), SHANGHAI_TZ_CHECKSUM);
  assert.equal(SHANGHAI_TRANSITIONS.length, 28);
  for (let i = 0; i < SHANGHAI_TRANSITIONS.length; i++) {
    const [t, off] = SHANGHAI_TRANSITIONS[i] as readonly [number, number];
    assert.ok(off === STD || off === STD + HOUR, `${t}`);
    assert.equal(shanghaiOffsetMs(t), off);
    assert.notEqual(shanghaiOffsetMs(t - 1), off, "转换点必须改变偏移");
    if (i > 0) assert.ok((t as number) > (SHANGHAI_TRANSITIONS[i - 1] as readonly [number, number])[0]);
  }
  // 1919 年与 1991 年之外没有夏令时
  assert.equal(shanghaiOffsetMs(Date.UTC(1900, 0, 1)), STD);
  assert.equal(shanghaiOffsetMs(Date.UTC(1985, 5, 15)), STD);
  assert.equal(shanghaiOffsetMs(Date.UTC(1992, 5, 15)), STD);
  assert.equal(shanghaiOffsetMs(Date.UTC(2100, 5, 15)), STD);
});

test("1986–1991 年夏令时：每年一对转换点，均在周日 02:00 切换", () => {
  const byYear = new Map<number, number[]>();
  for (const [t] of SHANGHAI_TRANSITIONS) {
    const p = beijingParts(t - 1000);
    if (p.year < 1986 || p.year > 1991) continue;
    assert.equal(`${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`, "01:59:59", `${t}`);
    assert.equal(new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(), 0, "周日");
    const list = byYear.get(p.year) ?? [];
    list.push(t);
    byYear.set(p.year, list);
  }
  assert.equal(byYear.size, 6);
  for (const [year, list] of byYear) {
    assert.equal(list.length, 2, `${year}`);
    assert.equal(shanghaiOffsetMs((list[0] as number) - 1), STD);
    assert.equal(shanghaiOffsetMs(list[0] as number), STD + HOUR);
  }
  assert.equal(wallOf(SHANGHAI_TRANSITIONS[16]![0] - 1000), "1986-05-04 01:59:59");
  assert.equal(wallOf(SHANGHAI_TRANSITIONS[16]![0]), "1986-05-04 03:00:00");
});

test("夏令时期间墙上时间 → UTC：1988-06-11 12:00（+9）= UTC 03:00", () => {
  const tc = at(1988, 6, 11, 12, 0);
  assert.equal(tc.timestamp, "1988-06-11T03:00:00.000Z");
  assert.equal(tc.beijingDate, "1988-06-11");
  assert.equal(tc.dayGanZhi, "丁酉");
  assert.equal(tc.timeSkipped, undefined);
  assert.equal(tc.timeAmbiguous, undefined);
  // 23:00 换日 + 五鼠遁：1988-06-11 23:00（+9）= UTC 14:00，日柱按 06-12 戊戌 → 壬子时
  const late = at(1988, 6, 11, 23, 0);
  assert.equal(late.timestamp, "1988-06-11T14:00:00.000Z");
  assert.equal(late.dayGanZhi, "戊戌");
  assert.equal(late.hourGanZhi, "壬子");
  // 非夏令时年份按 +8
  assert.equal(at(1985, 6, 11, 12, 0).timestamp, "1985-06-11T04:00:00.000Z");
});

test("夏令时空档（拨快时被跳过的时刻）按跳变前的偏移解释并顺延", () => {
  // 1988-04-17 02:00 → 03:00，墙上 02:30 不存在：按 02:30（+8）= UTC 18:30 = 夏令时 03:30
  const tc = at(1988, 4, 17, 2, 30);
  assert.equal(tc.timeSkipped, true);
  assert.equal(tc.timeAmbiguous, undefined);
  assert.equal(tc.timestamp, "1988-04-16T18:30:00.000Z");
  assert.equal(tc.beijingTime, "03:30:00");
  assert.equal(tc.hourBranch, "寅"); // 02:30 本为丑时，顺延到 03:30 后按寅时
  // 01:59:59 仍存在（1988-04-17 壬寅日 → 丁壬日庚子起 → 丑时辛丑）
  const before = at(1988, 4, 17, 1, 59, 59);
  assert.equal(before.timeSkipped, undefined);
  assert.equal(before.timestamp, "1988-04-16T17:59:59.000Z");
  assert.equal(before.dayGanZhi, "壬寅");
  assert.equal(before.hourGanZhi, "辛丑");
  const edge = at(1986, 5, 4, 2, 0);
  assert.equal(edge.timeSkipped, true);
  assert.equal(edge.beijingTime, "03:00:00");
  assert.equal(edge.timestamp, "1986-05-03T18:00:00.000Z");
});

test("夏令时重叠段（拨回时出现两次的时刻）取较早的一次", () => {
  // 1988-09-11 02:00 → 01:00，墙上 01:00–01:59 出现两次
  const tc = at(1988, 9, 11, 1, 30);
  assert.equal(tc.timeAmbiguous, true);
  assert.equal(tc.timeSkipped, undefined);
  assert.equal(tc.timestamp, "1988-09-10T16:30:00.000Z"); // 夏令时（+9）的那一次
  assert.equal(tc.beijingTime, "01:30:00");
  const early = at(1988, 9, 11, 0, 30);
  assert.equal(early.timeAmbiguous, undefined);
  assert.equal(early.timestamp, "1988-09-10T15:30:00.000Z");
  const later = at(1988, 9, 11, 2, 30);
  assert.equal(later.timeAmbiguous, undefined);
  assert.equal(later.timestamp, "1988-09-10T18:30:00.000Z"); // 已恢复 +8
});

test("1919 / 1940–1949 年的历史夏令时", () => {
  // 1919-04-12 24:00 起拨快至 +9：04-13 00:30 不存在，顺延为 01:30
  const gap = at(1919, 4, 13, 0, 30);
  assert.equal(gap.timeSkipped, true);
  assert.equal(gap.timestamp, "1919-04-12T16:30:00.000Z");
  assert.equal(gap.beijingTime, "01:30:00");
  assert.equal(at(1919, 4, 12, 23, 59).timestamp, "1919-04-12T15:59:00.000Z");
  // 1940-10-12 23:00 拨回：墙上 23:30 出现两次，取夏令时那一次
  const overlap = at(1940, 10, 12, 23, 30);
  assert.equal(overlap.timeAmbiguous, true);
  assert.equal(overlap.timestamp, "1940-10-12T14:30:00.000Z");
  // 1944 年夏令时期间：1944 立夏 UTC 05-05 15:39 = 北京（+9）05-06 00:39
  const p = beijingParts(solarTermUtcMs(45, 1944));
  assert.equal(`${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`, "1944-05-06 00:39:42");
  assert.equal(at(1944, 5, 6, 0, 39).timestamp, "1944-05-05T15:39:00.000Z");
  assert.equal(at(1944, 5, 6, 0, 39).dayGanZhi, "庚午");
});

test("beijingWallToUtc：普通时刻往返一致", () => {
  const w = { year: 2026, month: 12, day: 19, hour: 15, minute: 47, second: 6 };
  const r = beijingWallToUtc(w);
  assert.equal(r.ambiguous, false);
  assert.equal(r.skipped, false);
  assert.equal(r.utcMs, Date.UTC(2026, 11, 19, 7, 47, 6));
  assert.deepEqual(beijingParts(r.utcMs), { ...w, millisecond: 0 });
  assert.equal(wallOf(Date.UTC(2026, 11, 19, 16, 0)), "2026-12-20 00:00:00"); // UTC 16:00 = 北京次日 00:00
});

/* ================= 干支直接输入 ================= */

test("干支直接输入：月干由年干五虎遁、时干由日干五鼠遁推出", () => {
  const tc = buildTimeContextFromGanZhi({ year: "丙午", month: "寅", day: "甲子", hour: "子" });
  assert.equal(tc.mode, "ganzhi");
  assert.equal(pillars(tc), "丙午 庚寅 甲子 甲子");
  assert.equal(tc.xun, "甲子");
  assert.deepEqual(tc.voidBranches, ["戌", "亥"]);
  assert.deepEqual(tc.monthBrokenBranches, ["申"]);
  assert.equal(tc.timestamp, undefined);
  assert.equal(tc.beijingDate, undefined);
  assert.equal(tc.jie, undefined);
  // 未填时支：时柱缺省；乙年五虎遁戊寅起 → 酉月乙酉
  const noHour = buildTimeContextFromGanZhi({ year: "乙巳", month: "酉", day: "丁酉", hour: null });
  assert.equal(noHour.monthGanZhi, "乙酉");
  assert.equal(noHour.hourGanZhi, undefined);
  assert.equal(noHour.hourBranch, undefined);
  assert.deepEqual(noHour.voidBranches, ["辰", "巳"]);
  assert.equal(buildTimeContextFromGanZhi({ year: "丙午", month: "亥", day: "己卯", hour: "亥" }).hourGanZhi, "乙亥"); // 甲己日甲子起
});

test("干支直接输入：非法干支被拒绝", () => {
  assert.throws(() => buildTimeContextFromGanZhi({ year: "甲丑", month: "寅", day: "甲子" }), /年柱无效/);
  assert.throws(() => buildTimeContextFromGanZhi({ year: "甲子", month: "寅", day: "乙子" }), /日柱无效/); // 干支阴阳不配对
  assert.throws(() => buildTimeContextFromGanZhi({ year: "甲子", month: "X" as Branch, day: "甲子" }), /月支无效/);
  assert.throws(() => buildTimeContextFromGanZhi({ year: "甲子", month: "寅", day: "甲子", hour: "X" as Branch }), /时支无效/);
});

test("公历 → 干支 → 公历模式的干支输入：四柱、旬空、月破一致", () => {
  for (const tc of [at(2026, 9, 20, 19, 21), at(1988, 6, 11, 23, 0), at(1500, 3, 15, 6, 30), at(2999, 12, 31, 23, 59)]) {
    const gz = buildTimeContextFromGanZhi({
      year: tc.yearGanZhi, month: tc.monthBranch, day: tc.dayGanZhi, hour: tc.hourBranch as Branch,
    });
    assert.equal(pillars(gz), pillars(tc));
    assert.equal(gz.xun, tc.xun);
    assert.deepEqual(gz.voidBranches, tc.voidBranches);
    assert.deepEqual(gz.monthBrokenBranches, tc.monthBrokenBranches);
  }
});

/* ================= 太阳视运动系数表 ================= */

test("系数表完整性：校验和、VSOP87D 地球黄经项数、IAU 2000B 章动项数、ΔT 实测节点", () => {
  // 校验和为生成器（scripts/build-solar-motion.mjs）对官方系数文件生成内容的 FNV-1a；
  // 数据变更后需重新生成并同步更新此值
  assert.equal(SOLAR_MOTION_CHECKSUM, "2c336454");
  assert.deepEqual(VSOP87D_L.map((a) => a.length / 3), [559, 341, 142, 22, 11, 5]);
  assert.equal(NUTATION_2000B.length, 77 * 8);
  assert.equal(DELTA_T_OBSERVED.length, 45);
  for (let i = 1; i < DELTA_T_OBSERVED.length; i++) {
    assert.ok((DELTA_T_OBSERVED[i] as readonly [number, number])[0] > (DELTA_T_OBSERVED[i - 1] as readonly [number, number])[0]);
  }
  const first = DELTA_T_OBSERVED[0] as readonly [number, number];
  const last = DELTA_T_OBSERVED[DELTA_T_OBSERVED.length - 1] as readonly [number, number];
  assert.ok(first[0] > 2005 && first[0] < 2005.01);
  assert.ok(last[0] > 2026.8 && last[0] < 2027);
  // 二十四节气与十二节
  assert.equal(SOLAR_TERMS.length, 24);
  assert.equal(SOLAR_TERMS.filter((t) => t.isJie).length, 12);
  for (const [i, t] of SOLAR_TERMS.entries()) assert.equal((t.lon - 315 + 360) % 360, (i * 15) % 360, t.name);
  assert.deepEqual(JIE_CHRONOLOGICAL.map((j) => j.name), ["小寒", "立春", "惊蛰", "清明", "立夏", "芒种", "小暑", "立秋", "白露", "寒露", "立冬", "大雪"]);
});

test("ΔT：各段起点的取值与 Espenak–Meeus (2006) 多项式一致（1900–1920 段以 1900 为起点）", () => {
  const near = (y: number, expected: number, tol = 0.02) => assert.ok(Math.abs(deltaTSeconds(jdOf(y)) - expected) < tol, `${y}: ${deltaTSeconds(jdOf(y))} vs ${expected}`);
  near(1900, -2.79);
  near(1910, 10.39);
  near(1920, 21.19);
  near(1950, 29.07);
  near(2000, 63.86);
});

test("ΔT：各段接缝连续，IERS 实测节点被精确还原", () => {
  const e = 1e-4;
  for (const y of [1600, 1700, 1800, 1860, 1900, 1920, 1941, 1961, 1986, 2005, 2050]) {
    const jump = Math.abs(deltaTSeconds(jdOf(y + e)) - deltaTSeconds(jdOf(y - e)));
    assert.ok(jump < 0.3, `${y}: jump ${jump}`);
  }
  for (const [y, v] of DELTA_T_OBSERVED) assert.ok(Math.abs(deltaTSeconds(jdOf(y)) - v) < 1e-6, `${y}`);
  // 1970 年以后无跳变：半年内的变化不超过 4 秒（外推公式在 3000 年附近的增速约每年 7.6 秒）
  for (let y = 1970; y < 3000; y += 0.5) {
    assert.ok(Math.abs(deltaTSeconds(jdOf(y + 0.5)) - deltaTSeconds(jdOf(y))) < 4, `${y}`);
  }
});

test("2000 年二分二至（UTC）与 USNO 公布的分钟级时刻一致（±40 秒）", () => {
  const expect: Array<[number, string]> = [
    [0, "2000-03-20T07:35:00Z"], [90, "2000-06-21T01:48:00Z"], [180, "2000-09-22T17:27:00Z"], [270, "2000-12-21T13:37:00Z"],
  ];
  for (const [lon, iso] of expect) {
    const diff = (solarTermUtcMs(lon, 2000) - Date.parse(iso)) / 1000;
    assert.ok(Math.abs(diff) < 40, `${lon}°: ${diff}s`);
  }
});

test("节气：求解时刻的太阳视黄经恰为目标值；一年 24 个时刻严格递增", () => {
  const lons = [...Array(24).keys()].map((i) => (285 + i * 15) % 360); // 小寒 → 冬至
  for (const y of [1000, 1582, 1900, 1949, 2000, 2026, 3000]) {
    let prev = -Infinity;
    for (const lon of lons) {
      const ms = solarTermUtcMs(lon, y);
      assert.ok(ms > prev, `${y} ${lon}`);
      prev = ms;
      const lambdaDeg = (sunApparentLongitude(solarTermJde(lon, y)) * 180) / Math.PI;
      const errArcsec = Math.abs(((lambdaDeg - lon) % 360 + 540) % 360 - 180) * 3600;
      assert.ok(errArcsec < 0.001, `${y} ${lon}: ${errArcsec}″`);
      const p = beijingParts(ms);
      assert.equal(p.year, y, `${y} ${lon} 应落在公历 ${y} 年内`);
    }
  }
});

test("太阳视黄经：2000-03-20 春分时刻（力学时）黄经为 0°", () => {
  // 春分 UT 07:35:14 + ΔT 63.9 秒
  const jde = 2451623.5 + (7 * 3600 + 36 * 60 + 18) / 86400;
  const lambdaDeg = sunApparentLongitude(jde) * (180 / Math.PI);
  const errDeg = ((lambdaDeg % 360) + 540) % 360 - 180;
  const lambdaArcsec = Math.abs(errDeg) * 3600;
  assert.ok(lambdaArcsec < 0.5, `${lambdaArcsec}″`);
});

/* ================= 与独立参照比对的回归样本 ================= */

type Sample = { t: string; y: string; m: string; d: string; h: string; k: string; j: string };
type TermSample = { y: number; name: string; lon: number; ref: string };

const fixtures = new URL("./fixtures/", import.meta.url);

test("回归样本：240 个随机时刻（1000–3000 年）四柱与旬空 = lunar-javascript 的比对结果", () => {
  const { samples } = JSON.parse(readFileSync(new URL("timeSamples.json", fixtures), "utf8")) as { samples: Sample[] };
  assert.equal(samples.length, 240);
  const years = samples.map((s) => Number(s.t.slice(0, 4)));
  assert.ok(Math.min(...years) < 1100 && Math.max(...years) > 2900);
  for (const s of samples) {
    const [date, time] = s.t.split(" ") as [string, string];
    const [y, mo, d] = date.split("-").map(Number) as number[];
    const [h, mi, sec] = time.split(":").map(Number) as number[];
    const tc = buildTimeContextFromManualBeijing(y as number, mo as number, d as number, h as number, mi as number, sec as number);
    const actual = [tc.yearGanZhi, tc.monthGanZhi, tc.dayGanZhi, tc.hourGanZhi, tc.voidBranches.join(""), tc.jie].join(" ");
    assert.equal(actual, [s.y, s.m, s.d, s.h, s.k, s.j].join(" "), s.t);
  }
});

test("回归样本：504 个节气时刻与寿星万年历（独立实现）一致", () => {
  const fx = JSON.parse(readFileSync(new URL("termInstants.json", fixtures), "utf8")) as {
    toleranceSeconds: { untilYear2100: number; afterYear2100: number };
    terms: TermSample[];
  };
  assert.equal(fx.terms.length, 504);
  for (const t of fx.terms) {
    const tol = t.y <= 2100 ? fx.toleranceSeconds.untilYear2100 : fx.toleranceSeconds.afterYear2100;
    const diff = (solarTermUtcMs(t.lon, t.y) - Date.parse(t.ref)) / 1000;
    assert.ok(Math.abs(diff) <= tol, `${t.y} ${t.name}: ${diff}s`);
  }
});

/* ================= 墙钟入口（buildTimeContextFromWall） ================= */

test("墙钟入口：普通时刻与手动入口等价", () => {
  const a = buildTimeContextFromWall({ year: 2026, month: 9, day: 20, hour: 19, minute: 21, second: 0 });
  assert.equal(JSON.stringify(a), JSON.stringify(at(2026, 9, 20, 19, 21)));
});
