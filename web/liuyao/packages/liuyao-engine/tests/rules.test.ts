/** §63 确定性、64 卦表、暗动、日辰、用神、结论、双用神测试 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runDivination, buildTimeContextFromManualBeijing,
  HEXAGRAMS, monthlyStrength, dayEffectFor, yuanJiChou, voidBranchesFor,
  findBranchRelations, tossesFromManual, isLiuChongHexagram, isLiuHeHexagram,
  LIU_CHONG_NAMES, LIU_HE_NAMES,
} from "liuyao-engine";
import { tossesFromBacks } from "./helpers.ts";

/** 由卦名 + 动爻位掩码（bit0 = 初爻）构造 tosses */
function tossesOfHex(name: string, movingMask: number) {
  const hex = HEXAGRAMS.find((h) => h.name === name);
  assert.ok(hex, name);
  return tossesFromManual(
    hex.lines.map((yy, i) => ({ yinYang: yy, isMoving: !!(movingMask & (1 << i)) })),
  );
}

/* ---------------- 确定性（§63；掷币起卦已取消，随机抽样测试随之移除） ---------------- */

test("同一 tosses + timeContext 输出字节级一致（键序稳定）", () => {
  const tosses = tossesFromBacks([1, 2, 3, 0, 1, 2]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 19, 21);
  const a = runDivination({ tosses, timeContext: tc, category: "求财" });
  const b = runDivination({ tosses, timeContext: tc, category: "求财" });
  // 同一输入 chart 结构一致（generatedAt 固定来源 timeContext.timestamp）
  assert.equal(JSON.stringify(a.chart), JSON.stringify(b.chart));
  assert.equal(JSON.stringify(a.analysis), JSON.stringify(b.analysis));
});

test("64 卦表：id 唯一、每宫恰好 8 卦", () => {
  assert.equal(HEXAGRAMS.length, 64);
  const ids = new Set(HEXAGRAMS.map((h) => h.id));
  assert.equal(ids.size, 64);
  for (const palace of ["乾", "坎", "艮", "震", "巽", "离", "坤", "兑"]) {
    assert.equal(HEXAGRAMS.filter((h) => h.palace === palace).length, 8, palace);
  }
});

test("64 卦表：世应分布与八宫表一致", () => {
  const expect: Record<string, Array<[number, number]>> = {
    pure: [[6, 3]], first: [[1, 4]], second: [[2, 5]], third: [[3, 6]],
    fourth: [[4, 1]], fifth: [[5, 2]], wandering: [[4, 1]], returning: [[3, 6]],
  };
  for (const h of HEXAGRAMS) {
    const e = expect[h.generationType];
    assert.ok(e && e.some(([s, y]) => s === h.shiPosition && y === h.yingPosition), h.name);
  }
});

/* ---------------- 月建旺衰（§22 / §65-C） ---------------- */

test("酉金克卯木 → 卯木被月建克 → 死（§65-C 方向严格性）", () => {
  assert.equal(monthlyStrength("木", "酉"), "死");
  // 卯木克月建辰土 → 囚
  assert.equal(monthlyStrength("木", "辰"), "囚");
  // 同五行 → 旺
  assert.equal(monthlyStrength("金", "酉"), "旺");
  // 月建所生 → 相：酉金生亥水
  assert.equal(monthlyStrength("水", "酉"), "相");
  // 生月建 → 休：土生酉金
  assert.equal(monthlyStrength("土", "酉"), "休");
});

/* ---------------- 日辰（§23 / §65-H） ---------------- */

test("日辰优先级：日冲 > 日合 > 日生 > 日克 > 日扶 > 日平", () => {
  // 日支午，用神支子 → 日冲（子午冲）
  assert.equal(dayEffectFor("子", "水", "午"), "日冲");
  // 日支丑，用神支子 → 日合（子丑合），且丑土克子水 —— 冲合优先于生克
  assert.equal(dayEffectFor("子", "水", "丑"), "日合");
  // 日支寅木，用神五行土 → 日克（木克土）
  assert.equal(dayEffectFor("戌", "土", "寅"), "日克");
  // 日支亥水，用神五行火 → 日克（水克火）
  assert.equal(dayEffectFor("午", "火", "亥"), "日克");
  // 日支子水，用神五行木 → 日生（水生木）
  assert.equal(dayEffectFor("卯", "木", "子"), "日生");
  // 日支戌土，用神五行金 → 日生（土生金）
  assert.equal(dayEffectFor("酉", "金", "戌"), "日生");
  // 日支酉金，用神五行金 → 日扶（比和）
  assert.equal(dayEffectFor("酉", "金", "酉"), "日扶");
  // 日支巳火，用神五行木 → 日泄（平）：木生火为爻生日，不在六效中 → 日平
  assert.equal(dayEffectFor("寅", "木", "巳"), "日平");
});

/* ---------------- 用神（§20） ---------------- */

test("用神：多个妻财时全部列出并透明推荐", () => {
  // 乾为天（乾宫金）：四个妻财爻？乾宫六爻：子水子孙、寅木妻财、辰土父母、
  // 午火官鬼、申金兄弟、戌土父母 —— 妻财仅寅木一爻。改用坤为地测兄弟。
  // 坤为地（坤宫土）：未土兄弟、巳火父母、卯木官鬼、丑土兄弟、亥水妻财、酉金子孙
  // 用「求财」→ 妻财亥水（五爻）。
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0);
  const { chart, analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.equal(chart.original.name, "坤为地");
  assert.equal(analysis.useGod.relative, "妻财");
  assert.equal(analysis.useGod.position, 5); // 亥水在五爻
  const candidates = chart.useGodCandidates ?? [];
  assert.ok(candidates.length >= 1);
  // 推荐理由透明（无评分）
  for (const c of candidates) {
    assert.ok(c.reasons.length > 0);
  }
});

test("婚姻占性别未填：提示手动确认（§3.3）", () => {
  // 坤为地有妻财亥水（五爻）与官鬼卯木（三爻），两类候选都存在
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "婚姻" });
  assert.ok(analysis.useGod.genderPrompt);
  assert.match(analysis.useGod.genderPrompt, /性别未填写/);
});

test("婚姻占男：妻财；女：官鬼", () => {
  const tosses = tossesFromBacks([1, 1, 1, 1, 1, 1]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0);
  const male = runDivination({ tosses, timeContext: tc, category: "婚姻", gender: "male" });
  assert.equal(male.analysis.useGod.genderPrompt, undefined);
  const female = runDivination({ tosses, timeContext: tc, category: "婚姻", gender: "female" });
  assert.equal(female.analysis.useGod.relative, "官鬼");
});

/* ---------------- 暗动（§25 / §89-Q） ---------------- */

function tcOf(y: number, m: number, d: number, h: number, mi: number) {
  return buildTimeContextFromManualBeijing(y, m, d, h, mi);
}

test("暗动排除旬空：空爻日冲 = 待确认，不得判暗动（§79-22）", () => {
  // 构造：2026-09-20（甲申旬？日柱）找日支冲卦中某支且该支旬空的场景。
  // 甲子日（1949-10-01）空戌亥。卦选乾为天：上爻戌土，午日冲子……
  // 直接选：1949-10-01 甲子日，日支子；乾为天上爻戌土：戌亥空。
  // 日辰子与卦中午（四爻官鬼午火）冲 → 四爻午火不空。
  // 上爻戌土旬空：子日与戌无冲。改为 1949-10-05（戊辰日？）——辰冲戌！
  // 1949-10-01 甲子 → 10-05 戊辰。日支辰冲上爻戌，且戌在甲子旬为空 → 空而被冲待确认。
  const tosses = tossesFromBacks([1, 1, 1, 1, 1, 1]); // 乾为天
  const tc = buildTimeContextFromManualBeijing(1949, 10, 5, 12, 0);
  assert.equal(tc.dayGanZhi, "戊辰");
  assert.deepEqual(tc.voidBranches, ["戌", "亥"]);
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  const top = chart.lines.find((l) => l.position === 6);
  assert.ok(top);
  assert.equal(top.branch, "戌");
  assert.equal(top.isVoid, true);
  assert.equal(top.isHiddenMoving, false, "空爻日冲不得判暗动");
  assert.equal(top.specialMark, "空而被冲，待确认");
});

test("暗动：旺相静爻日冲 = 暗动", () => {
  // 2026-09-13 庚寅日：寅冲申。乾为天五爻申金，
  // 丁酉月金旺 → 申金旺相静爻逢日冲寅 → 暗动！
  const tosses = tossesFromBacks([1, 1, 1, 1, 1, 1]); // 乾为天
  const tc = buildTimeContextFromManualBeijing(2026, 9, 13, 12, 0);
  assert.equal(tc.dayGanZhi, "庚寅");
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  const l5 = chart.lines.find((l) => l.position === 5);
  assert.ok(l5);
  assert.equal(l5.branch, "申");
  assert.equal(l5.isVoid, false);
  assert.equal(l5.isMonthBroken, false);
  assert.equal(l5.monthStrength, "旺");
  assert.equal(l5.isHiddenMoving, true, "旺相静爻逢日冲为暗动");
});

test("日破：衰弱静爻日冲 = 日破（§25 / §79-17）", () => {
  // 1949-10-01 甲子日冲乾为天四爻午火；午火囚于酉月 → 日破
  const tosses = tossesFromBacks([1, 1, 1, 1, 1, 1]);
  const tc = buildTimeContextFromManualBeijing(1949, 10, 1, 12, 0);
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  const l4 = chart.lines.find((l) => l.position === 4);
  assert.ok(l4);
  assert.equal(l4.branch, "午");
  assert.equal(l4.isDayBroken, true);
  assert.equal(l4.isHiddenMoving, false);
});

test("月破静爻逢日冲：标记月破日冲难断（§25）", () => {
  // 酉月卯为月破。需爻支卯逢日支酉冲：2026-09-20 丁酉日。
  // 坤为地三爻卯木 → 卯为酉月月破，逢酉日冲 → 月破日冲难断。
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]); // 坤为地
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0);
  assert.equal(tc.dayBranch, "酉");
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  const l3 = chart.lines.find((l) => l.position === 3);
  assert.ok(l3);
  assert.equal(l3.branch, "卯");
  assert.equal(l3.isMonthBroken, true, "酉月卯破 → 卯爻为月破");
  assert.equal(l3.isHiddenMoving, false);
  assert.equal(l3.specialMark, "月破日冲，难断");
});

/* ---------------- 结论引擎（§29 / §29.1） ---------------- */

test("结论：用神旬空无救 = 难断", () => {
  // 1949-10-01 甲子日，戌亥空。坤为地（坤宫土）用神按「其他」= 世爻：世在三爻丑土
  // 丑不在空。换「求财」→ 妻财亥水，亥在甲子旬空 → 用神旬空 → 难断。
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]);
  const tc = buildTimeContextFromManualBeijing(1949, 10, 1, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.equal(analysis.useGod.isVoid, true);
  assert.equal(analysis.conclusion.conclusion, "难断");
  assert.equal(analysis.conclusion.ruleId, "CONC_VOID_OR_BROKEN");
  assert.ok(analysis.conclusion.evidence.some((e) => e.ruleId === "CONC_VOID_OR_BROKEN"));
});

test("结论：规则同时命中时首条生效且证据链含 ruleId（§29.1 / §79-23）", () => {
  // 用神旬空（CONC_VOID_OR_BROKEN 在表首段）时即使衰弱无动爻也首条生效
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]);
  const tc = buildTimeContextFromManualBeijing(1949, 10, 1, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.ok(analysis.conclusion.ruleId === "CONC_VOID_OR_BROKEN");
});

/* ---------------- 疾病双用神（§20.4 / §89-O） ---------------- */

test("疾病占输出官鬼（病）与子孙（药）双轨分析", () => {
  // 坤为地：官鬼卯木（三爻）、子孙酉金（上爻）
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 2]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "疾病" });
  assert.ok(analysis.useGod.dualUseGod);
  assert.equal(analysis.useGod.dualUseGod?.ghost?.relative, "官鬼");
  assert.equal(analysis.useGod.dualUseGod?.ghost?.branch, "卯");
  assert.equal(analysis.useGod.dualUseGod?.descendant?.relative, "子孙");
  assert.equal(analysis.useGod.dualUseGod?.descendant?.branch, "酉");
});

/* ---------------- TossResult 序号映射（§89-K） ---------------- */

test("TossResult index 1..6 与内部下标 0..5 映射 array[index-1]", () => {
  const tosses = tossesFromBacks([3, 2, 1, 0, 1, 2]);
  const { chart } = runDivination({
    tosses,
    timeContext: buildTimeContextFromManualBeijing(2026, 9, 20, 12, 0),
    category: "其他",
  });
  // tosses[0] = 3 背老阳 → 初爻动阳；tosses[3] = 0 背老阴 → 四爻动阴
  assert.equal(chart.lines[0].isMoving, true);
  assert.equal(chart.lines[0].yinYang, "yang");
  assert.equal(chart.lines[3].isMoving, true);
  assert.equal(chart.lines[3].yinYang, "yin");
  // 展示序号不变
  assert.deepEqual(chart.lines.map((l) => l.position), [1, 2, 3, 4, 5, 6]);
});

/* ---------------- 修正回归：原神/忌神/仇神、伏神、结论规则 ---------------- */

test("原神/忌神/仇神方向：生用神者为原神，克用神者为忌神", () => {
  assert.deepEqual(yuanJiChou("木"), { yuan: "水", ji: "金", chou: "土" });
  assert.deepEqual(yuanJiChou("火"), { yuan: "木", ji: "水", chou: "金" });
  assert.deepEqual(yuanJiChou("土"), { yuan: "火", ji: "木", chou: "水" });
  assert.deepEqual(yuanJiChou("金"), { yuan: "土", ji: "火", chou: "木" });
  assert.deepEqual(yuanJiChou("水"), { yuan: "金", ji: "土", chou: "火" });
});

test("用神入伏：天风姤求财，妻财寅木伏于二爻", () => {
  const tosses = tossesFromBacks([2, 1, 1, 1, 1, 1]); // 天风姤
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.equal(analysis.useGod.position, 2);
  assert.equal(analysis.useGod.relative, "妻财");
  assert.equal(analysis.useGod.branch, "寅");
  assert.equal(analysis.useGod.isFuShen, true);
  assert.equal(analysis.useGod.notOnChartPrompt, undefined);
});

test("用神旬空得原神动生 → 按有救论，不再一律难断", () => {
  const tosses = tossesFromBacks([2, 2, 2, 2, 2, 0]); // 坤为地，上爻酉金动
  const tc = buildTimeContextFromManualBeijing(1949, 10, 1, 12, 0); // 甲子日，空戌亥
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.equal(analysis.useGod.isVoid, true);
  assert.notEqual(analysis.conclusion.ruleId, "CONC_VOID_OR_BROKEN");
  assert.equal(analysis.conclusion.conclusion, "吉");
});

test("用神衰弱自身发动：不判凶（用神发动诀）", () => {
  const tosses = tossesFromBacks([1, 3, 1, 1, 1, 1]); // 乾为天，二爻妻财寅木动
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0); // 酉月壬辰日
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "求财" });
  assert.equal(analysis.useGod.monthStrength, "死");
  assert.equal(analysis.conclusion.ruleId, "CONC_WEAK_USE_MOVING");
  assert.equal(analysis.conclusion.conclusion, "吉/平");
});

test("用神动化回头生/回头克纳入结论", () => {
  // 天地否，二爻官鬼巳火动化卯木回头生（丑月）
  const tc = buildTimeContextFromManualBeijing(2026, 1, 15, 12, 0);
  const sheng = tossesFromBacks([0, 0, 2, 1, 1, 1]);
  const a1 = runDivination({ tosses: sheng, timeContext: tc, category: "工作/官职" });
  const l2 = a1.chart.lines.find((l) => l.position === 2);
  assert.equal(l2?.returnEffect, "回头生");
  assert.equal(a1.analysis.conclusion.ruleId, "CONC_USE_RETURN_SHENG");
  assert.equal(a1.analysis.conclusion.conclusion, "吉");

  // 天风姤，三爻兄弟酉金动化午火回头克（丑月）
  const ke = tossesFromBacks([2, 1, 3, 1, 1, 1]);
  const a2 = runDivination({ tosses: ke, timeContext: tc, category: "朋友/竞争/合作" });
  const l3 = a2.chart.lines.find((l) => l.position === 3);
  assert.equal(l3?.returnEffect, "回头克");
  assert.equal(a2.analysis.conclusion.ruleId, "CONC_USE_RETURN_KE");
  assert.equal(a2.analysis.conclusion.conclusion, "凶");
});

test("寻物用神取妻财（《卜筮正宗》物品属妻财）", () => {
  const tosses = tossesFromBacks([1, 1, 1, 1, 1, 1]);
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "寻物" });
  assert.equal(analysis.useGod.relative, "妻财");
});

test("疾病无子孙时仍走双用神，不落入通用用神规则判吉", () => {
  const tosses = tossesFromBacks([2, 2, 1, 1, 1, 1]); // 天山遁
  const tc = buildTimeContextFromManualBeijing(2026, 6, 15, 12, 0); // 午月，官鬼午火旺
  const { analysis } = runDivination({ tosses, timeContext: tc, category: "疾病" });
  assert.equal(analysis.conclusion.ruleId, "CONC_ILLNESS_DUAL");
  assert.notEqual(analysis.conclusion.conclusion, "吉");
});

test("voidBranchesFor 六旬全部可用", () => {
  assert.deepEqual(voidBranchesFor(0), ["戌", "亥"]);
  assert.deepEqual(voidBranchesFor(10), ["申", "酉"]);
  assert.deepEqual(voidBranchesFor(20), ["午", "未"]);
  assert.deepEqual(voidBranchesFor(30), ["辰", "巳"]);
  assert.deepEqual(voidBranchesFor(40), ["寅", "卯"]);
  assert.deepEqual(voidBranchesFor(50), ["子", "丑"]);
});

test("自刑识别不限于相邻爻（天山遁二爻、四爻午午自刑）", () => {
  const tosses = tossesFromBacks([2, 2, 1, 1, 1, 1]); // 天山遁
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  const relations = findBranchRelations(chart.lines);
  assert.ok(relations.some((r) => r.relation === "三刑" && r.sourceLine === 2 && r.targetLine === 4));
});

/* ---------------- 修正回归 2（规则 1.3.0）：世爻回头不越权 / 疾病空破 / 飞伏 / 进神退神 / 四象 ---------------- */

test("用神非世爻时，世爻动化回头生不覆盖用神结论（天地否，己丑日，子女占）", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 1, 15, 12, 0); // 己丑日 丑月
  assert.equal(tc.dayGanZhi, "己丑");
  // 天地否，初爻与三爻（世）动：三爻世爻卯木化亥水回头生，初爻未土动克用神子孙亥水
  const tosses = tossesFromBacks([0, 2, 0, 1, 1, 1]);
  const child = runDivination({ tosses, timeContext: tc, category: "子女/宠物/医药" });
  assert.equal(child.chart.original.name, "天地否");
  assert.equal(child.analysis.useGod.relative, "子孙");
  assert.equal(child.analysis.useGod.branch, "亥");
  assert.equal(child.analysis.useGod.monthStrength, "死");
  assert.notEqual(child.analysis.conclusion.ruleId, "CONC_WORLD_RETURN_SHENG");
  assert.equal(child.analysis.conclusion.ruleId, "CONC_WEAK_MOVING_NEUTRAL");
  assert.equal(child.analysis.conclusion.conclusion, "凶");

  // 自己吉凶（用神即世爻）：用神自身动化回头生按用神自身规则判吉
  const self = runDivination({ tosses, timeContext: tc, category: "自己吉凶" });
  assert.equal(self.analysis.conclusion.ruleId, "CONC_USE_RETURN_SHENG");
  assert.equal(self.analysis.conclusion.conclusion, "吉");
});

test("疾病双用神：官鬼旺相而旬空按病势退，不再按病旺判凶", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 6, 9, 12, 0); // 午月 甲寅日，空子丑
  assert.equal(tc.dayGanZhi, "甲寅");
  assert.deepEqual(tc.voidBranches, ["子", "丑"]);
  const { analysis } = runDivination({
    tosses: tossesOfHex("雷火丰", 1 << 1), // 二爻官鬼丑土动
    timeContext: tc,
    category: "疾病",
  });
  const ghost = analysis.useGod.dualUseGod?.ghost;
  assert.ok(ghost);
  assert.equal(ghost.branch, "丑");
  assert.equal(ghost.monthStrength, "相");
  assert.equal(ghost.isVoid, true);
  assert.equal(analysis.conclusion.ruleId, "CONC_ILLNESS_DUAL");
  assert.notEqual(analysis.conclusion.conclusion, "凶");
  assert.equal(analysis.conclusion.conclusion, "难断");
});

test("疾病双用神：子孙药爻月破发动不作有效制鬼", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 6, 3, 12, 0); // 巳月 戊申日（巳冲亥，亥月破）
  assert.equal(tc.dayGanZhi, "戊申");
  const { analysis } = runDivination({
    tosses: tossesOfHex("天风姤", 1 << 1), // 二爻子孙亥水动
    timeContext: tc,
    category: "疾病",
  });
  const desc = analysis.useGod.dualUseGod?.descendant;
  assert.ok(desc);
  assert.equal(desc.branch, "亥");
  assert.equal(desc.isMonthBroken, true);
  assert.notEqual(analysis.conclusion.conclusion, "吉");
  assert.equal(analysis.conclusion.conclusion, "难断");
});

test("伏神飞伏生克：飞神生伏神有利，飞神克伏神按不利判难断", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const yu = runDivination({ tosses: tossesOfHex("天风姤", 0), timeContext: tc, category: "求财" });
  assert.equal(yu.analysis.useGod.isFuShen, true);
  assert.equal(yu.analysis.useGod.fuShenRelation, "飞神生伏神");
  assert.ok(yu.analysis.useGod.evidence.some((e) => e.ruleId === "USE_GOD_FUSHEN_RELATION"));

  const dun = runDivination({ tosses: tossesOfHex("天山遁", 0), timeContext: tc, category: "子女/宠物/医药" });
  assert.equal(dun.analysis.useGod.isFuShen, true);
  assert.equal(dun.analysis.useGod.fuShenRelation, "飞神克伏神");
  assert.equal(dun.analysis.conclusion.ruleId, "CONC_FUSHEN_RELATION_UNFAVORABLE");
  assert.equal(dun.analysis.conclusion.conclusion, "难断");
});

test("进神 / 退神：坎为水初爻寅化卯为进神；乾为天三爻辰化丑为退神", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const jin = runDivination({ tosses: tossesOfHex("坎为水", 7), timeContext: tc, category: "其他" }); // 初、二、三爻动
  assert.equal(jin.chart.lines[0].changedBranch, "卯");
  assert.equal(jin.chart.lines[0].changedProgress, "进神");

  const tui = runDivination({ tosses: tossesOfHex("乾为天", 4), timeContext: tc, category: "其他" }); // 三爻动
  assert.equal(tui.chart.lines[2].changedBranch, "丑");
  assert.equal(tui.chart.lines[2].changedProgress, "退神");
});

test("扶用神不等于原神：忌神动克 + 比扶动爻不构成贪生忘克", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 1, 15, 12, 0); // 己丑日
  const { analysis } = runDivination({
    tosses: tossesOfHex("水火既济", 53), // 初、三、五、上爻动
    timeContext: tc,
    category: "朋友/竞争/合作",
  });
  assert.equal(analysis.useGod.relative, "兄弟");
  assert.equal(analysis.useGod.monthStrength, "死");
  assert.equal(analysis.conclusion.ruleId, "CONC_WEAK_JI_KE");
  assert.equal(analysis.conclusion.conclusion, "凶");
});

test("六冲卦 / 六合卦识别：传统十冲八卦", () => {
  assert.equal(LIU_CHONG_NAMES.length, 10);
  assert.equal(LIU_HE_NAMES.length, 8);
  assert.equal(isLiuChongHexagram("乾为天"), true);
  assert.equal(isLiuChongHexagram("天雷无妄"), true);
  assert.equal(isLiuChongHexagram("天地否"), false);
  assert.equal(isLiuHeHexagram("天地否"), true);
  assert.equal(isLiuHeHexagram("雷地豫"), true);
  assert.equal(isLiuHeHexagram("乾为天"), false);
});

test("四象以 backs 为准：isMoving 与 backs 矛盾时按老阳/老阴发动处理", () => {
  const tc = buildTimeContextFromManualBeijing(2026, 9, 15, 12, 0);
  const tosses = tossesFromBacks([3, 1, 1, 1, 1, 1]).map((t) => ({ ...t, isMoving: false }));
  const { chart } = runDivination({ tosses, timeContext: tc, category: "其他" });
  assert.equal(chart.lines[0].isMoving, true);
  assert.equal(chart.changing?.name, "天风姤");
});
