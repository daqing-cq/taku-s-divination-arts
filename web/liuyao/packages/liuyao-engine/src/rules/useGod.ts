/**
 * 用神系统（§20 / §21）
 *
 * - 按问题类别推荐用神（正式表）。
 * - 多个同类用神全部列出，透明推荐优先级（禁止黑盒评分），用户可切换。
 * - 疾病占双用神：官鬼（病）/ 子孙（药）双轨（§20.4）。
 * - 婚姻占性别未填：提示手动确认，不自动猜（§3.3）。
 * - 用神不上卦：先看变卦（动爻变出），再无则按本宫首卦借伏神（§20.3）。
 */
import type {
  ChartResult, Evidence, InquiryCategory, SixRelative,
  UseGodAnalysis, UseGodCandidate, Element, Stem,
} from "../types.js";
import { BRANCH_ELEMENTS, ke, sheng, sixRelativeOf } from "../data/branches.js";
import { NA_JIA_TABLE } from "../data/naJiaTable.js";
import { HEXAGRAMS } from "../data/hexagrams.js";
import { dayEffectFor, monthlyStrength } from "./strength.js";

export const ADVANCED_FUSHEN = true; // 伏神与变卦用神已实现

/** 类别 -> 用神六亲（§20.1 正式表） */
export function categoryToRelative(
  category: InquiryCategory,
  gender?: "male" | "female" | "unset"
): { primary: SixRelative | "世爻"; secondary?: SixRelative; genderPrompt?: string } {
  switch (category) {
    case "自己吉凶":
      return { primary: "世爻" };
    case "求财":
      return { primary: "妻财" };
    case "工作/官职":
    case "考试/功名":
      return { primary: "官鬼" };
    case "疾病":
      return { primary: "官鬼", secondary: "子孙" }; // 官鬼为病、子孙为药（§20.4）
    case "婚姻":
      if (gender === "male") return { primary: "妻财" };
      if (gender === "female") return { primary: "官鬼" };
      // 性别未填写：不自动猜（§3.3）
      return {
        primary: "妻财",
        genderPrompt: "性别未填写：婚姻用神存在两种取法（男占妻财、女占官鬼），请手动确认。",
      };
    case "寻物":
      // 《卜筮正宗》妻财主物品、《黄金策》失脱以财爻为用；舟车衣服文书用父母、禽畜用子孙
      return { primary: "妻财" };
    case "房屋/车辆/合同/文书":
      return { primary: "父母" };
    case "子女/宠物/医药":
      return { primary: "子孙" };
    case "朋友/竞争/合作":
      return { primary: "兄弟" };
    case "其他":
      return { primary: "世爻" };
  }
}

/** 原神 / 忌神 / 仇神（§21） */
export function yuanJiChou(useGodElement: Element): {
  yuan: Element; ji: Element; chou: Element;
} {
  const shengTo: Record<Element, Element> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  const keTo: Record<Element, Element> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
  // 生用神者 = 生我之五行；克用神者 = 克我之五行（方向必须与 shengTo/keTo 相反）
  const shengFrom: Record<Element, Element> = { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" };
  const keFrom: Record<Element, Element> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
  const yuan = shengFrom[useGodElement]; // 生用神者
  const ji = keFrom[useGodElement];      // 克用神者
  // 仇神：克原神、生忌神 —— 克 yuan 且生 ji 的五行
  const all: Element[] = ["木", "火", "土", "金", "水"];
  const chou =
    all.find((e) => keTo[e] === yuan && shengTo[e] === ji) ?? "土";
  return { yuan, ji, chou };
}

/** 透明推荐理由（§20.2 推荐优先级，无评分） */
function candidateReasons(c: UseGodCandidate): string[] {
  const r: string[] = [];
  if (c.isFuShen) r.push("伏神（本宫首卦借出，用神不上卦）");
  if (c.isChangedUseGod) r.push("变卦用神（动爻变出）");
  if (c.isMoving) r.push("明动爻（动爻优先于静爻）");
  else if (c.isHiddenMoving) r.push("暗动爻（优先于普通静爻，低于明动）");
  if (c.recommended === false && c.isMoving === false && !c.isHiddenMoving) r.push("静爻");
  if (c.monthStrength === "旺" || c.monthStrength === "相") {
    r.push(`月建${c.monthStrength}（月建旺相优先）`);
  } else {
    r.push(`月建${c.monthStrength}`);
  }
  if (!c.isVoid && !c.isMonthBroken) r.push("不旬空、不月破");
  if (c.isVoid) r.push("旬空");
  if (c.isMonthBroken) r.push("月破");
  if (c.dayEffect === "日生" || c.dayEffect === "日合" || c.dayEffect === "日扶") {
    r.push(`得日助（${c.dayEffect}）`);
  } else {
    r.push(c.dayEffect);
  }
  return r;
}

function toCandidate(chart: ChartResult, position: number): UseGodCandidate | null {
  const line = chart.lines.find((l) => l.position === position);
  if (!line || !line.stem) return null;
  return {
    position,
    relative: line.relative,
    stem: line.stem,
    branch: line.branch,
    element: line.element,
    isMoving: line.isMoving,
    isHiddenMoving: line.isHiddenMoving,
    monthStrength: line.monthStrength,
    isVoid: line.isVoid,
    isMonthBroken: line.isMonthBroken,
    dayEffect: line.dayEffect,
    reasons: [],
    recommended: false,
  };
}

/** 动爻变出的用神（正卦无、变卦有） */
function changedUseGodCandidates(chart: ChartResult, relative: SixRelative): UseGodCandidate[] {
  const tc = chart.timeContext;
  const out: UseGodCandidate[] = [];
  for (const line of chart.lines) {
    if (!line.isMoving || line.changedRelative !== relative) continue;
    if (!line.changedBranch || !line.changedElement) continue;
    out.push({
      position: line.position,
      relative,
      stem: (line.changedStem ?? line.stem ?? "") as Stem,
      branch: line.changedBranch,
      element: line.changedElement,
      isMoving: false,
      isHiddenMoving: false,
      monthStrength: monthlyStrength(line.changedElement, tc.monthBranch),
      isVoid: tc.voidBranches.includes(line.changedBranch),
      isMonthBroken: tc.monthBrokenBranches.includes(line.changedBranch),
      dayEffect: dayEffectFor(line.changedBranch, line.changedElement, tc.dayBranch),
      reasons: [],
      recommended: false,
      isChangedUseGod: true,
    });
  }
  return out;
}

/** 本宫首卦（八纯卦）借伏神：用神不上卦时按同宫首卦同位置六亲借出 */
function fuShenCandidates(chart: ChartResult, relative: SixRelative): UseGodCandidate[] {
  const pure = HEXAGRAMS.find(
    (h) => h.palace === chart.original.palace && h.generationType === "pure"
  );
  if (!pure) return [];
  const tc = chart.timeContext;
  const palaceElement = chart.original.palaceElement;
  const out: UseGodCandidate[] = [];
  for (let i = 0; i < 6; i++) {
    const branch =
      i < 3
        ? NA_JIA_TABLE[pure.lower].innerBranches[i]
        : NA_JIA_TABLE[pure.upper].outerBranches[i - 3];
    const stem =
      i < 3
        ? NA_JIA_TABLE[pure.lower].innerStem
        : NA_JIA_TABLE[pure.upper].outerStem;
    const element = BRANCH_ELEMENTS[branch];
    if (sixRelativeOf(element, palaceElement) !== relative) continue;
    out.push({
      position: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      relative,
      stem,
      branch,
      element,
      isMoving: false,
      isHiddenMoving: false,
      monthStrength: monthlyStrength(element, tc.monthBranch),
      isVoid: tc.voidBranches.includes(branch),
      isMonthBroken: tc.monthBrokenBranches.includes(branch),
      dayEffect: dayEffectFor(branch, element, tc.dayBranch),
      reasons: [],
      recommended: false,
      isFuShen: true,
      hiddenUnderPosition: i + 1,
    });
  }
  return out;
}

/** 收集某六亲的全部候选：正卦优先；不上卦时依次取变卦用神、本宫首卦伏神 */
function collectCandidates(chart: ChartResult, relative: SixRelative): UseGodCandidate[] {
  const original = chart.lines
    .filter((l) => l.relative === relative)
    .map((l) => toCandidate(chart, l.position))
    .filter((c): c is UseGodCandidate => c !== null);
  if (original.length > 0) return original;

  const changed = changedUseGodCandidates(chart, relative);
  if (changed.length > 0) return changed;

  return fuShenCandidates(chart, relative);
}

/**
 * 透明推荐排序键（按 §20.2 优先级依次比较；返回负数表示 a 优先）。
 * 无数字评分，仅逐条规则比较。
 */
function compareCandidates(a: UseGodCandidate, b: UseGodCandidate): number {
  const sourceRank = (c: UseGodCandidate) =>
    c.isFuShen ? 2 : c.isChangedUseGod ? 1 : 0;
  if (sourceRank(a) !== sourceRank(b)) return sourceRank(a) - sourceRank(b);
  const movingScore = (c: UseGodCandidate) => (c.isMoving ? 3 : c.isHiddenMoving ? 2 : 0);
  if (movingScore(a) !== movingScore(b)) return movingScore(b) - movingScore(a);
  const strengthRank: Record<string, number> = { "旺": 4, "相": 3, "休": 2, "囚": 1, "死": 0 };
  const sa = strengthRank[a.monthStrength] ?? 0;
  const sb = strengthRank[b.monthStrength] ?? 0;
  if (sa !== sb) return sb - sa;
  const okState = (c: UseGodCandidate) => (c.isVoid || c.isMonthBroken ? 0 : 1);
  if (okState(a) !== okState(b)) return okState(b) - okState(a);
  const dayRank: Record<string, number> = { "日生": 3, "日合": 3, "日扶": 2, "日平": 1, "日克": 0, "日冲": 0 };
  const da = dayRank[a.dayEffect] ?? 0;
  const db = dayRank[b.dayEffect] ?? 0;
  if (da !== db) return db - da;
  return a.position - b.position; // 仍并列：按爻位从初爻到上爻（§20.2-7）
}

export type UseGodSelection = {
  analysis: UseGodAnalysis;
  candidates: UseGodCandidate[];
};

/** 伏神与飞神五行关系（《卜筮正宗》飞伏生克吉凶歌） */
export function fuShenRelationOf(
  fuElement: Element,
  feiElement: Element
): "飞神生伏神" | "飞神克伏神" | "伏神生飞神" | "伏神克飞神" | "比和" | undefined {
  if (fuElement === feiElement) return "比和";
  if (sheng(feiElement, fuElement)) return "飞神生伏神";
  if (ke(feiElement, fuElement)) return "飞神克伏神";
  if (sheng(fuElement, feiElement)) return "伏神生飞神";
  if (ke(fuElement, feiElement)) return "伏神克飞神";
  return undefined;
}

/** 用神分析主入口（selectedPosition 可由用户切换用神候选） */
export function analyzeUseGod(
  chart: ChartResult,
  category: InquiryCategory,
  gender?: "male" | "female" | "unset",
  selectedPosition?: number | null
): UseGodSelection {
  const spec = categoryToRelative(category, gender);
  const evidence: Evidence[] = [];

  const targetRelative = spec.primary === "世爻"
    ? (chart.lines.find((l) => l.shiYing === "世")?.relative ?? "兄弟")
    : spec.primary;
  const byRelative: SixRelative = targetRelative;

  evidence.push({
    ruleId: "USE_GOD_CATEGORY_001",
    title: "取用神",
    statement:
      spec.primary === "世爻"
        ? `占问类别为「${category}」，按规则以世爻为用神。`
        : `占问类别为「${category}」，按规则以${spec.primary}为用神。`,
    sourceType: "handbook",
  });

  if (spec.genderPrompt) {
    evidence.push({
      ruleId: "USE_GOD_MARRIAGE_GENDER",
      title: "婚姻用神性别确认",
      statement: spec.genderPrompt,
      sourceType: "user_selected",
    });
  }

  // 考试/功名：本站正式表以官鬼为主用神；《卜筮正宗》亦重父母（文书、文章），提示一并参看
  if (category === "考试/功名") {
    evidence.push({
      ruleId: "USE_GOD_EXAM_NOTE",
      title: "考试/功名参考父母",
      statement: "《卜筮正宗》：父母爻主文书、文章，官鬼爻主功名；本站以官鬼为主用神，解卦时可一并参看父母爻。",
      sourceType: "handbook",
    });
  }

  // 候选收集
  let candidates: UseGodCandidate[] = [];
  if (spec.primary === "世爻") {
    const shiLine = chart.lines.find((l) => l.shiYing === "世");
    if (shiLine && shiLine.stem) {
      const c = toCandidate(chart, shiLine.position);
      if (c) candidates = [c];
    }
  } else {
    candidates = collectCandidates(chart, byRelative);
  }

  // 推荐排序（透明：比较规则即 §20.2 优先级本身）
  const sorted = [...candidates].sort(compareCandidates);
  // 用户手动切换的候选优先（找不到时回退默认推荐）
  const picked = selectedPosition != null
    ? sorted.find((c) => c.position === selectedPosition)
    : undefined;
  const best = picked ?? sorted[0];
  if (best) best.recommended = true;
  for (const c of sorted) {
    c.reasons = candidateReasons(c);
  }

  // 伏神与飞神（伏神所附之爻）五行关系：飞神生伏神为有利，其余对伏神不利
  let fuShenRelation: UseGodAnalysis["fuShenRelation"];
  if (best?.isFuShen) {
    const feiPos = best.hiddenUnderPosition ?? best.position;
    const feiLine = chart.lines.find((l) => l.position === feiPos);
    if (feiLine) {
      fuShenRelation = fuShenRelationOf(best.element, feiLine.element);
      if (fuShenRelation) {
        best.fuShenRelation = fuShenRelation;
        evidence.push({
          ruleId: "USE_GOD_FUSHEN_RELATION",
          title: "伏神与飞神生克",
          statement: `伏神${best.relative}${best.element}伏于第 ${feiPos} 爻${feiLine.relative}${feiLine.element}（飞神）之下：${fuShenRelation}${fuShenRelation === "飞神生伏神" ? "，飞神生伏为得长生，有利" : "，按《卜筮正宗》飞伏生克吉凶歌对伏神不利"}。`,
          sourceType: "handbook",
        });
      }
    }
  }

  if (best?.isChangedUseGod) {
    evidence.push({
      ruleId: "USE_GOD_CHANGED",
      title: "用神不上卦，取变卦用神",
      statement: `正卦无用神，动爻变出${byRelative}，按变爻取用（第 ${best.position} 爻）。`,
      sourceType: "handbook",
    });
  } else if (best?.isFuShen) {
    evidence.push({
      ruleId: "USE_GOD_FUSHEN",
      title: "用神不上卦，取伏神",
      statement: `正卦与变卦均无用神，按本宫首卦（${chart.original.palace}宫纯卦）借伏神：${byRelative}${best.stem}${best.branch}（${best.element}），伏于第 ${best.position} 爻飞神之下。`,
      sourceType: "handbook",
    });
  } else if (selectedPosition != null && picked) {
    evidence.push({
      ruleId: "USE_GOD_USER_SELECTED",
      title: "用户切换用神",
      statement: `用户手动选择第 ${picked.position} 爻 ${picked.relative}${picked.branch}（${picked.element}）为用神。`,
      sourceType: "user_selected",
    });
  }

  // 原神/忌神/仇神（按正确的五行生克方向）
  const useElement: Element = best ? best.element : "木";
  const { yuan, ji, chou } = yuanJiChou(useElement);
  const positionsOfElement = (el: Element) =>
    chart.lines.filter((l) => l.element === el).map((l) => l.position);

  const analysis: UseGodAnalysis = {
    category,
    relative: byRelative,
    position: best ? best.position : null,
    element: useElement,
    branch: best?.branch,
    stem: best?.stem,
    isFuShen: best?.isFuShen,
    isChangedUseGod: best?.isChangedUseGod,
    hiddenUnderPosition: best?.hiddenUnderPosition,
    fuShenRelation,

    yuanShen: { element: yuan, positions: positionsOfElement(yuan) },
    jiShen: { element: ji, positions: positionsOfElement(ji) },
    chouShen: { element: chou, positions: positionsOfElement(chou) },

    monthStrength: best?.monthStrength ?? "休",
    dayEffect: best?.dayEffect ?? "日平",
    isVoid: best?.isVoid ?? false,
    isMonthBroken: best?.isMonthBroken ?? false,
    genderPrompt: spec.genderPrompt,
    evidence,
  };

  // 疾病双用神（§20.4）：官鬼（病）+ 子孙（药）双轨
  if (category === "疾病") {
    const ghost = [...collectCandidates(chart, "官鬼")].sort(compareCandidates)[0];
    const desc = [...collectCandidates(chart, "子孙")].sort(compareCandidates)[0];
    if (ghost) ghost.reasons = candidateReasons(ghost);
    if (desc) desc.reasons = candidateReasons(desc);
    analysis.dualUseGod = { ghost: ghost ?? null, descendant: desc ?? null };
    evidence.push({
      ruleId: "USE_GOD_ILLNESS_DUAL",
      title: "疾病占双用神",
      statement: "疾病占以官鬼为病、子孙为药，双轨分析（§20.4）。",
      sourceType: "handbook",
    });
  }

  // 用神不上卦（§20.3）：伏神与变卦用神都已尝试后仍无候选
  if (!best) {
    analysis.notOnChartPrompt = "用神不上卦，且本宫首卦与变卦均无对应六亲，基础结论：难断。";
    evidence.push({
      ruleId: "USE_GOD_NOT_ON_CHART",
      title: "用神不上卦",
      statement: analysis.notOnChartPrompt,
      sourceType: "derived",
    });
  }

  return { analysis, candidates: sorted };
}
