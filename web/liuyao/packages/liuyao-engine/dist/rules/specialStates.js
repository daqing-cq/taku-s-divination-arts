import { isChong, isHai, isHe, SANHE_GROUPS, SANXING_GROUPS } from "../data/branches.js";
/** 旬空判定（§17）：日柱所在旬的空亡二支 */
export function voidBranchesFor(dayGanZhiIdx) {
    const start = dayGanZhiIdx - (dayGanZhiIdx % 10);
    // 甲子(0)→戌亥；甲戌(10)→申酉；甲申(20)→午未；甲午(30)→辰巳；甲辰(40)→寅卯；甲寅(50)→子丑
    // 注意：按旬首索引 start 查表，不能用 start % 12（20/30/40/50 取模后变成 8/6/4/2 而查不到）
    const table = {
        0: ["戌", "亥"],
        10: ["申", "酉"],
        20: ["午", "未"],
        30: ["辰", "巳"],
        40: ["寅", "卯"],
        50: ["子", "丑"],
    };
    const v = table[start];
    if (!v)
        throw new Error(`旬空表异常: idx=${dayGanZhiIdx}`);
    return [v[0], v[1]];
}
export function applyVoidAndMonthBroken(lines, tc) {
    for (const line of lines) {
        line.isVoid = tc.voidBranches.includes(line.branch);
        line.isMonthBroken = tc.monthBrokenBranches.includes(line.branch);
    }
}
/**
 * 地支关系识别（§19 / §28）。
 * 三刑 / 六害为 common_modern：第一版仅识别，不直接参与自动吉凶结论（§66）。
 * 三合仅识别组合，不自动断合化成功（§65-I）。
 */
export function findBranchRelations(lines) {
    const out = [];
    for (let i = 0; i < lines.length; i++) {
        const a = lines[i];
        if (!a)
            continue;
        for (let j = i + 1; j < lines.length; j++) {
            const b = lines[j];
            if (!b)
                continue;
            if (isChong(a.branch, b.branch)) {
                out.push({ sourceLine: a.position, targetLine: b.position, relation: "冲" });
            }
            if (isHe(a.branch, b.branch)) {
                out.push({ sourceLine: a.position, targetLine: b.position, relation: "合" });
            }
            if (isHai(a.branch, b.branch)) {
                out.push({ sourceLine: a.position, targetLine: b.position, relation: "六害" });
            }
            // 三刑
            for (const group of SANXING_GROUPS) {
                const branches = group.filter(Boolean);
                if (branches.includes(a.branch) && branches.includes(b.branch) && a.branch !== b.branch) {
                    out.push({ sourceLine: a.position, targetLine: b.position, relation: "三刑" });
                }
            }
        }
    }
    // 三合：全部三支均在卦中出现
    for (const group of SANHE_GROUPS) {
        const positions = [];
        for (const gb of group) {
            const line = lines.find((l) => l.branch === gb);
            if (line)
                positions.push(line.position);
        }
        if (positions.length === 3) {
            out.push({ sourceLine: positions[0], targetLine: positions[positions.length - 1], relation: "三合" });
        }
    }
    // 自刑（辰辰 午午 酉酉 亥亥）：任意两爻同支都要识别，不能只查相邻两爻
    const selfXingBranches = ["辰", "午", "酉", "亥"];
    for (let i = 0; i < lines.length; i++) {
        const a = lines[i];
        if (!a)
            continue;
        if (!selfXingBranches.includes(a.branch))
            continue;
        for (let j = i + 1; j < lines.length; j++) {
            const b = lines[j];
            if (!b)
                continue;
            if (a.branch === b.branch) {
                out.push({ sourceLine: a.position, targetLine: b.position, relation: "三刑" });
            }
        }
    }
    return out;
}
