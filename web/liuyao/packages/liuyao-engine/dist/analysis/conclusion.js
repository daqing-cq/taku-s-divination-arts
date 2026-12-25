import { ENGINE_VERSION, RULES_VERSION } from "../types.js";
import { analyzeUseGod } from "../rules/useGod.js";
import { findBranchRelations } from "../rules/specialStates.js";
import { chongOf, ke, sheng } from "../data/branches.js";
/** 冲突策略（§20.4 配置项，默认 conservative） */
export let CONFLICT_POLICY = "conservative";
export function setConflictPolicy(p) {
    CONFLICT_POLICY = p;
}
/** 动爻对用神的作用描述 */
function actionOf(moverElement, useGodElement) {
    const m = moverElement;
    const u = useGodElement;
    if (m === u)
        return "扶用神";
    if (sheng(m, u))
        return "生用神";
    if (ke(m, u))
        return "克用神";
    return "无直接关系";
}
/** 动爻清单（§24） */
export function analyzeMovingLines(chart, useGod) {
    const out = [];
    for (const line of chart.lines) {
        const active = line.isMoving || line.isHiddenMoving;
        if (!active)
            continue;
        // 伏神 / 变卦用神不是正卦某爻本身，不能把该爻当作“用神自身”
        const isUseGod = !useGod.isFuShen && !useGod.isChangedUseGod && useGod.position === line.position;
        const action = isUseGod ? "用神自身" : actionOf(line.element, useGod.element);
        const evidence = [];
        if (line.isMoving) {
            evidence.push({
                ruleId: `MOVING_${line.position}`,
                title: `${line.position} 爻发动`,
                statement: `${line.position} 爻${line.relative}${line.element}（${line.branch}）为明动爻，${action === "用神自身" ? "即用神" : `对用神${useGod.relative}${useGod.element}构成：${action}`}。`,
                sourceType: "derived",
                relatedLines: [line.position],
            });
        }
        else {
            evidence.push({
                ruleId: `HIDDEN_${line.position}`,
                title: `${line.position} 爻暗动`,
                statement: `${line.position} 爻${line.relative}${line.element}旺相逢日冲为暗动，可参与生克但强度低于明动（§25）。`,
                sourceType: "derived",
                relatedLines: [line.position],
            });
        }
        if (line.returnEffect) {
            evidence.push({
                ruleId: `RETURN_${line.position}`,
                title: "变爻回头作用",
                statement: `${line.position} 爻动而化${line.changedBranch}（${line.changedElement}），变爻回头${line.returnEffect}（§26）。`,
                sourceType: "derived",
                relatedLines: [line.position],
            });
        }
        // 化进神 / 化退神（《卜筮正宗》论进神与退神）
        if (line.changedProgress) {
            evidence.push({
                ruleId: `PROGRESS_${line.position}`,
                title: `变爻化${line.changedProgress}`,
                statement: `${line.position} 爻${line.branch}动而化${line.changedBranch}，为化${line.changedProgress}（《卜筮正宗》：同五行地支${line.changedProgress === "进神" ? "顺进为进神" : "逆退为退神"}）。`,
                sourceType: "handbook",
                relatedLines: [line.position],
            });
        }
        // 化空 / 化破：变爻支落旬空、月破（仅作信息提示，不单独定吉凶）
        const tc = chart.timeContext;
        const changedMarkers = [];
        if (line.changedBranch) {
            if (tc.voidBranches.includes(line.changedBranch))
                changedMarkers.push("空");
            if (tc.monthBrokenBranches.includes(line.changedBranch))
                changedMarkers.push("破");
        }
        out.push({
            position: line.position,
            relative: line.relative,
            element: line.element,
            branch: line.branch,
            actionToUseGod: action,
            selfStatus: `月建${line.monthStrength}、${line.dayEffect}${line.isVoid ? "、旬空" : ""}${line.isMonthBroken ? "、月破" : ""}`,
            changedInfo: line.changedBranch
                ? `化${line.changedBranch}（${line.changedElement}、${line.changedRelative}）${line.changedProgress ? `化${line.changedProgress}` : ""}${changedMarkers.length ? `（化${changedMarkers.join("、")}）` : ""}`
                : "静爻暗动，无变爻",
            returnEffect: line.returnEffect ?? null,
            isHiddenMoving: line.isHiddenMoving,
            monthStrength: line.monthStrength,
            dayEffect: line.dayEffect,
            isVoid: line.isVoid,
            isMonthBroken: line.isMonthBroken,
            evidence,
        });
    }
    return out.sort((a, b) => a.position - b.position);
}
const strongStates = ["旺", "相"];
const weakStates = ["休", "囚", "死"];
const isStrong = (s) => !!s && strongStates.includes(s);
const isWeak = (s) => !!s && weakStates.includes(s);
function lineAt(c, position) {
    return c.chart.lines.find((l) => l.position === position);
}
/** 用神在正卦上的原爻（伏神/变卦用神不是正卦某爻） */
function useGodLine(c) {
    if (c.useGod.position === null || c.useGod.isFuShen || c.useGod.isChangedUseGod) {
        return undefined;
    }
    return lineAt(c, c.useGod.position);
}
/** 动爻是否真正有力：化回头克、空破日破、休囚又不得日助者不能作实 */
function moverIsEffective(c, m) {
    if (m.returnEffect === "回头克")
        return false; // 忌神/原神化回头克：贼先受害 / 生用无力
    const line = lineAt(c, m.position);
    if (!line)
        return true;
    if (line.isVoid || line.isMonthBroken || line.isDayBroken)
        return false;
    const dayHelp = line.dayEffect === "日生" || line.dayEffect === "日扶" || line.dayEffect === "日合";
    return !(isWeak(line.monthStrength) && !dayHelp);
}
function effectiveMovers(c) {
    return c.movingLines.filter((m) => moverIsEffective(c, m));
}
function hasEffectiveSheng(c) {
    return effectiveMovers(c).some((m) => m.actionToUseGod === "生用神" || m.actionToUseGod === "扶用神");
}
/** 只有五行上真正生用神的原神（不含同五行比扶）——贪生忘克规则专用 */
function hasEffectiveYuanSheng(c) {
    return effectiveMovers(c).some((m) => m.actionToUseGod === "生用神");
}
function hasEffectiveKe(c) {
    return effectiveMovers(c).some((m) => m.actionToUseGod === "克用神");
}
function rawHasSheng(c) {
    return c.movingLines.some((m) => m.actionToUseGod === "生用神" || m.actionToUseGod === "扶用神");
}
function rawHasKe(c) {
    return c.movingLines.some((m) => m.actionToUseGod === "克用神");
}
/** 用神（正卦原爻）是否发动或暗动 */
function useGodIsActive(c) {
    const line = useGodLine(c);
    return !!line && (line.isMoving || line.isHiddenMoving);
}
/**
 * 旬空/月破是否有解救：
 * 用神发动/暗动、动爻生扶、日辰生合、日冲空（冲空则实）、
 * 月破逢日合或临日建（填实）。
 */
function useGodRescued(c) {
    const active = useGodIsActive(c);
    const moversHelp = effectiveMovers(c).some((m) => m.actionToUseGod === "生用神" || m.actionToUseGod === "扶用神");
    const dayBranch = c.chart.timeContext.dayBranch;
    const dayShengHe = c.useGod.dayEffect === "日生" || c.useGod.dayEffect === "日合";
    const voidByDayChong = c.useGod.isVoid && !!c.useGod.branch && dayBranch === chongOf(c.useGod.branch);
    const brokenByDay = c.useGod.isMonthBroken && !!c.useGod.branch &&
        (c.useGod.dayEffect === "日合" || dayBranch === c.useGod.branch);
    const voidRescued = !c.useGod.isVoid || active || moversHelp || dayShengHe || voidByDayChong;
    const brokenRescued = !c.useGod.isMonthBroken || active || moversHelp || brokenByDay;
    return voidRescued && brokenRescued;
}
/** 有序规则表（§29）：多条同时命中时首条命中生效（§29.1） */
const RULE_TABLE = [
    {
        ruleId: "CONC_NOT_ON_CHART",
        title: "用神不上卦",
        statement: "正卦、变卦与本宫首卦均无对应六亲，基础结论难断。",
        outcome: "难断",
        when: (c) => c.useGod.position === null,
    },
    {
        ruleId: "CONC_VOID_OR_BROKEN",
        title: "用神旬空/月破且无解救",
        statement: "用神旬空或月破且无解救，不自动强断，输出难断。",
        outcome: "难断",
        when: (c) => (c.useGod.isVoid || c.useGod.isMonthBroken) && !useGodRescued(c),
    },
    // 用神伏藏且飞伏关系不利（《卜筮正宗》飞伏生克吉凶歌：飞克伏、伏生飞、伏克飞三种对伏神不利）
    {
        ruleId: "CONC_FUSHEN_RELATION_UNFAVORABLE",
        title: "用神伏藏且飞伏关系不利",
        statement: "用神不上卦而伏藏，飞神与伏神关系为飞神克伏神 / 伏神生飞神（泄气）/ 伏神克飞神（出暴），按《卜筮正宗》对伏神不利，保守输出难断。",
        outcome: "难断",
        when: (c) => !!c.useGod.isFuShen &&
            (c.useGod.fuShenRelation === "飞神克伏神" ||
                c.useGod.fuShenRelation === "伏神生飞神" ||
                c.useGod.fuShenRelation === "伏神克飞神"),
    },
    // 用神自身动爻的回头生克优先于一般旺衰（《黄金策》：回头克即使旺相也不称意）
    {
        ruleId: "CONC_USE_RETURN_KE",
        title: "用神动化回头克",
        statement: "用神自身发动，变爻回头克用神，大凶之兆，即使旺相亦不称意。",
        outcome: "凶",
        when: (c) => {
            const l = useGodLine(c);
            return !!l && l.isMoving && l.returnEffect === "回头克";
        },
    },
    {
        ruleId: "CONC_USE_RETURN_SHENG",
        title: "用神动化回头生",
        statement: "用神自身发动，变爻回头生用神，得变爻生助，吉。",
        outcome: "吉",
        when: (c) => {
            const l = useGodLine(c);
            return !!l && l.isMoving && l.returnEffect === "回头生";
        },
    },
    // 占自身：世爻（即用神）
    {
        ruleId: "CONC_SELF_STRONG",
        title: "占自身世爻旺相",
        statement: "占自身吉凶且用神为世，世爻月建旺相、日辰不克，且无有效动爻克世，吉。",
        outcome: "吉",
        when: (c) => c.useGod.category === "自己吉凶" &&
            c.useGod.relative === (c.chart.lines.find((l) => l.shiYing === "世")?.relative ?? "") &&
            isStrong(c.useGod.monthStrength) &&
            c.useGod.dayEffect !== "日克" &&
            c.useGod.dayEffect !== "日冲" &&
            !hasEffectiveKe(c),
    },
    {
        ruleId: "CONC_SELF_WEAK",
        title: "占自身世爻衰弱",
        statement: "占自身吉凶且用神为世，世爻衰弱又无日辰/动爻生扶，凶。",
        outcome: "凶",
        when: (c) => c.useGod.category === "自己吉凶" &&
            c.useGod.relative === (c.chart.lines.find((l) => l.shiYing === "世")?.relative ?? "") &&
            isWeak(c.useGod.monthStrength) &&
            !useGodIsActive(c) &&
            !hasEffectiveSheng(c) &&
            c.useGod.dayEffect !== "日生" &&
            c.useGod.dayEffect !== "日扶" &&
            c.useGod.dayEffect !== "日合",
    },
    // 世爻回头生/克：仅当用神即世爻本爻（自己吉凶 / 其他）时成立；
    // 其他类别用神另有所指，不能用世爻回头生克覆盖用神结论
    // 用神自身发动（含世爻为用神时的世爻发动，非回头克）：《卜筮正宗》用神发动诀“纵值休囚亦不凶”
    {
        ruleId: "CONC_WEAK_USE_MOVING",
        title: "用神衰弱但发动",
        statement: "用神衰弱却发动，发动不为凶；如得生扶兼旺相更吉，今无有效克用，吉/平。",
        outcome: "吉/平",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            useGodIsActive(c) &&
            !hasEffectiveKe(c),
    },
    // 旺相用神 + 有效动爻生/扶，无有效克用
    {
        ruleId: "CONC_STRONG_YUAN_SHENG",
        title: "用神旺相 + 原神发动生用",
        statement: "用神旺相，动爻生扶用神（原神动生），无有效忌神克用，事可成，吉。",
        outcome: "吉",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            hasEffectiveSheng(c) &&
            !hasEffectiveKe(c),
    },
    // 旺相用神 + 忌神动克 + 原神动制/生用（贪生忘克）
    {
        ruleId: "CONC_STRONG_JI_KE_YUAN_ZHI",
        title: "用神旺相 + 忌神动克 + 原神制忌",
        statement: "用神旺相，忌神发动克用，但有原神动来生用（忌神贪生原神而忘克，贪生忘克），吉。",
        outcome: "吉",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            hasEffectiveKe(c) &&
            hasEffectiveYuanSheng(c),
    },
    // 衰弱用神 + 有效动爻生扶，无有效克用
    {
        ruleId: "CONC_WEAK_YUAN_SHENG",
        title: "用神衰弱 + 动爻生扶用神",
        statement: "用神衰弱，动爻生用或扶用，且无有效忌神动克，有救，吉。",
        outcome: "吉",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            hasEffectiveSheng(c) &&
            !hasEffectiveKe(c),
    },
    // 衰弱用神 + 忌神动克 + 原神动生（贪生忘克，有救）
    {
        ruleId: "CONC_WEAK_JI_KE_YUAN_ZHI",
        title: "用神衰弱 + 忌神动克 + 原神制忌",
        statement: "用神衰弱，忌神发动克用，但原神同时发动生用（贪生忘克），有救，吉。",
        outcome: "吉",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            hasEffectiveKe(c) &&
            hasEffectiveYuanSheng(c),
    },
    {
        ruleId: "CONC_WEAK_JI_KE",
        title: "用神衰弱 + 忌神发动克用",
        statement: "用神衰弱，忌神发动克用，无原神生扶解救，事难成，凶。",
        outcome: "凶",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            hasEffectiveKe(c) &&
            !hasEffectiveSheng(c),
    },
    {
        ruleId: "CONC_STRONG_JI_KE",
        title: "用神旺相 + 忌神发动克用",
        statement: "用神虽旺，忌神发动有效克用且无原神解救，用神受克，凶。",
        outcome: "凶",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            hasEffectiveKe(c) &&
            !hasEffectiveSheng(c),
    },
    {
        ruleId: "CONC_STRONG_DAY_KE",
        title: "用神旺相但日辰克用",
        statement: "用神月建旺相，但日辰克用且无动爻生扶；旺相暂时无事而终受其伤，保守难断。",
        outcome: "难断",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            c.useGod.dayEffect === "日克" &&
            !hasEffectiveSheng(c),
    },
    {
        ruleId: "CONC_STRONG_MOVING_NEUTRAL",
        title: "用神旺相 + 动爻无直接关系",
        statement: "用神旺相，动爻与用神无有效生克，日辰亦不克用，按用神旺相论，吉/平。",
        outcome: "吉/平",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            c.movingLines.length > 0 &&
            !hasEffectiveSheng(c) &&
            !hasEffectiveKe(c),
    },
    {
        ruleId: "CONC_STRONG_NO_MOVING",
        title: "用神旺相 + 无动爻",
        statement: "用神旺相而卦中无动爻、日辰不克用，吉/平，按用神状态定。",
        outcome: "吉/平",
        when: (c) => isStrong(c.useGod.monthStrength) &&
            c.movingLines.length === 0,
    },
    {
        ruleId: "CONC_WEAK_DAY_HELP",
        title: "用神衰弱但得日辰生扶",
        statement: "用神衰弱，但得日辰生、扶、合，当下虽弱而终有救，吉/平。",
        outcome: "吉/平",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            (c.useGod.dayEffect === "日生" || c.useGod.dayEffect === "日扶" || c.useGod.dayEffect === "日合") &&
            !hasEffectiveKe(c),
    },
    {
        ruleId: "CONC_WEAK_MOVING_NEUTRAL",
        title: "用神衰弱 + 动爻无直接关系",
        statement: "用神衰弱，动爻与用神无有效生克亦无生助，事难成，凶。",
        outcome: "凶",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            c.movingLines.length > 0 &&
            !hasEffectiveSheng(c) &&
            !hasEffectiveKe(c),
    },
    {
        ruleId: "CONC_WEAK_NO_MOVING",
        title: "用神衰弱 + 无动爻",
        statement: "用神衰弱且无动爻、日辰亦无生扶，保守显示难断。",
        outcome: "难断",
        when: (c) => isWeak(c.useGod.monthStrength) &&
            c.movingLines.length === 0,
    },
    // 多动爻生克信号冲突：具体规则均未命中时的保守兜底
    {
        ruleId: "CONC_MULTI_MOVING_CONFLICT",
        title: "多动爻生克信号冲突",
        statement: "存在生扶用神与克用神的动爻并存，且无法按正式规则（含贪生忘克）排序，保守输出难断（CONFLICT_POLICY=conservative）。",
        outcome: "难断",
        when: (c) => CONFLICT_POLICY === "conservative" &&
            c.movingLines.length > 1 &&
            rawHasSheng(c) &&
            rawHasKe(c),
    },
];
/** 疾病双用神合成（§20.4）：官鬼（病）/ 子孙（药），并结合世爻 */
function concludeIllnessDual(chart, useGod, movingLines) {
    const ghost = useGod.dualUseGod?.ghost ?? null;
    const desc = useGod.dualUseGod?.descendant ?? null;
    const shi = chart.lines.find((l) => l.shiYing === "世") ?? null;
    // 病爻旬空 / 月破时不论旺相，皆按病势退（空破优先于月建旺相）
    const ghostStrong = !!ghost && isStrong(ghost.monthStrength) && !ghost.isVoid && !ghost.isMonthBroken;
    const ghostWeak = !!ghost && (isWeak(ghost.monthStrength) || ghost.isVoid || ghost.isMonthBroken);
    const descStrong = !!desc && isStrong(desc.monthStrength);
    const descDayHelp = !!desc && (desc.dayEffect === "日生" || desc.dayEffect === "日扶" || desc.dayEffect === "日合");
    const descActive = !!desc && (desc.isMoving || desc.isHiddenMoving);
    // 药爻旬空 / 月破不能作实
    const descEffective = descActive && !desc.isVoid && !desc.isMonthBroken && (descStrong || descDayHelp);
    const shiDayHelp = !!shi &&
        (shi.dayEffect === "日生" || shi.dayEffect === "日扶" || shi.dayEffect === "日合");
    const shiStrong = !!shi &&
        !shi.isVoid &&
        !shi.isMonthBroken &&
        ((isStrong(shi.monthStrength) && shi.dayEffect !== "日克") || shiDayHelp);
    const shiWeak = !!shi &&
        !shiStrong &&
        (isWeak(shi.monthStrength) || shi.isVoid || shi.isMonthBroken) &&
        !shiDayHelp;
    // 无鬼病难疗
    if (!ghost) {
        return descEffective
            ? { outcome: "吉", conflicts: [] }
            : { outcome: "难断", conflicts: [] };
    }
    // 药旺动制鬼：病可愈
    if (descEffective) {
        if (shiWeak) {
            return {
                outcome: "难断",
                conflicts: [{ sideA: "子孙（药）旺动可制官鬼（病）", sideB: "世爻衰弱，自身难支" }],
            };
        }
        return { outcome: "吉", conflicts: [] };
    }
    // 病爻衰弱、空、破：病势退
    if (ghostWeak && !ghostStrong) {
        if (shiWeak) {
            return {
                outcome: "难断",
                conflicts: [{ sideA: "官鬼（病）衰弱/空破，病势退", sideB: "世爻衰弱，自身难支" }],
            };
        }
        return { outcome: "吉", conflicts: [] };
    }
    // 病旺而无有效药制
    if (ghostStrong) {
        if (shiWeak) {
            return { outcome: "凶", conflicts: [] };
        }
        // 世旺而病旺，胜负未分，保守难断
        return {
            outcome: "难断",
            conflicts: [{ sideA: "官鬼（病）旺相", sideB: `世爻${shiStrong ? "旺相可抗" : "平常"}，子孙（药）未有效发动` }],
        };
    }
    // 其余（理论上月建状态已穷尽）：保守难断
    void movingLines;
    return { outcome: "难断", conflicts: [] };
}
/** 结论引擎主入口（§29 / §29.1） */
export function conclude(chart, useGod, movingLines) {
    // 疾病占始终走双轨合成，禁止回退到把官鬼（病）当普通用神的通用规则
    if (useGod.category === "疾病") {
        const dual = concludeIllnessDual(chart, useGod, movingLines);
        return {
            conclusion: dual.outcome,
            ruleId: "CONC_ILLNESS_DUAL",
            ruleTitle: "疾病双用神合成",
            statement: dual.outcome === "凶"
                ? "疾病双轨分析结论：凶（官鬼病旺、子孙药未有效制鬼）。"
                : dual.outcome === "吉"
                    ? "疾病双轨分析结论：吉（病势退或子孙药有效制鬼，世爻未败）。"
                    : "疾病双轨分析结论：难断（病与药、世爻信号冲突或未决，保守输出难断）。",
            evidence: [...useGod.evidence, ...movingLines.flatMap((m) => m.evidence)],
            conflicts: dual.conflicts.length ? dual.conflicts : undefined,
        };
    }
    const ctx = { useGod, movingLines, chart };
    const evidence = [];
    // 有序规则表首条命中（§29.1）
    for (const rule of RULE_TABLE) {
        if (rule.when(ctx)) {
            evidence.push({
                ruleId: rule.ruleId,
                title: rule.title,
                statement: rule.statement,
                sourceType: "handbook",
            });
            return {
                conclusion: rule.outcome,
                ruleId: rule.ruleId,
                ruleTitle: rule.title,
                statement: rule.statement,
                evidence: [...useGod.evidence, ...evidence],
            };
        }
    }
    // 兜底：保守
    return {
        conclusion: "难断",
        ruleId: "CONC_FALLBACK",
        ruleTitle: "无规则命中",
        statement: "现有正式规则未覆盖此情形，保守输出难断。",
        evidence: useGod.evidence,
    };
}
/** 完整分析入口：装卦后调用（selectedPosition 可手动切换用神候选） */
export function analyze(chart, category, gender, selectedPosition) {
    const { analysis: useGod, candidates } = analyzeUseGod(chart, category, gender, selectedPosition);
    const movingLines = analyzeMovingLines(chart, useGod);
    const relations = findBranchRelations(chart.lines);
    const conclusion = conclude(chart, useGod, movingLines);
    chart.relations = relations;
    chart.useGodCandidates = candidates;
    chart.selectedUseGod = useGod;
    return {
        useGod,
        movingLines,
        relations,
        conclusion,
        engineVersion: ENGINE_VERSION,
        rulesVersion: RULES_VERSION,
    };
}
