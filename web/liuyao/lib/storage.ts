"use client";

/**
 * LocalStorage 历史与设置（§37 / §38 / §87）
 * 完全匿名；写入必须捕获 QuotaExceededError（§38）。
 */
import type { DivinationRecord } from "liuyao-engine";

const HISTORY_KEY = "kaiyuan-liuyao:history:v1";
const SETTINGS_KEY = "kaiyuan-liuyao:settings:v1";

export const CATEGORIES = [
  "自己吉凶",
  "求财",
  "工作/官职",
  "考试/功名",
  "疾病",
  "婚姻",
  "寻物",
  "房屋/车辆/合同/文书",
  "子女/宠物/医药",
  "朋友/竞争/合作",
  "其他",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** 卦例 id：8 字节 crypto 随机数（十六进制） */
export function newId(): string {
  const buf = new Uint8Array(8);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** 手动排卦时的可选卦问信息 */
export type ManualInput = {
  inquiry?: string;
  category?: Category;
  gender?: "male" | "female" | "unset";
};

/** 历史记录条数上限（§38：5MB / 1000 条上限） */
export const MAX_HISTORY_RECORDS = 1000;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

/**
 * 记录结构校验（读取历史与导入时共用）：
 * 结果页会直接渲染 chart.lines / analysis.movingLines / useGod.yuanShen 等字段，
 * 因此这些字段必须是页面实际使用的类型，避免畸形 JSON 导致结果页白屏。
 */
export function isValidRecordShape(raw: unknown): raw is DivinationRecord {
  if (!isObject(raw)) return false;
  if (typeof raw["id"] !== "string" || raw["id"].length === 0) return false;
  if (typeof raw["createdAt"] !== "string") return false;
  const tosses = raw["tosses"];
  if (!Array.isArray(tosses) || tosses.length !== 6) return false;
  if (!tosses.every((t) => {
    if (!isObject(t)) return false;
    if (typeof t["backs"] !== "number" || t["backs"] < 0 || t["backs"] > 3) return false;
    if (t["isMoving"] !== undefined && typeof t["isMoving"] !== "boolean") return false;
    return true;
  })) return false;

  const chart = raw["chart"];
  if (!isObject(chart)) return false;
  const original = chart["original"];
  if (!isObject(original) || typeof original["name"] !== "string") return false;
  const timeContext = chart["timeContext"];
  if (!isObject(timeContext)) return false;
  if (
    typeof timeContext["yearGanZhi"] !== "string" ||
    typeof timeContext["monthGanZhi"] !== "string" ||
    typeof timeContext["dayGanZhi"] !== "string" ||
    typeof timeContext["monthBranch"] !== "string" ||
    typeof timeContext["dayStem"] !== "string" ||
    typeof timeContext["dayBranch"] !== "string" ||
    !isStringArray(timeContext["voidBranches"]) ||
    !isStringArray(timeContext["monthBrokenBranches"])
  ) return false;

  const lines = chart["lines"];
  if (!Array.isArray(lines) || lines.length !== 6) return false;
  if (!lines.every((l) => {
    if (!isObject(l)) return false;
    return (
      typeof l["position"] === "number" &&
      typeof l["yinYang"] === "string" &&
      typeof l["isMoving"] === "boolean" &&
      typeof l["branch"] === "string" &&
      typeof l["element"] === "string" &&
      typeof l["relative"] === "string" &&
      (l["shiYing"] === null || l["shiYing"] === undefined || typeof l["shiYing"] === "string")
    );
  })) return false;

  const changing = chart["changing"];
  if (changing !== undefined && changing !== null) {
    if (!isObject(changing) || typeof changing["name"] !== "string") return false;
    if (changing["lines"] !== undefined) {
      if (
        !Array.isArray(changing["lines"]) ||
        !changing["lines"].every((x) => isObject(x) && typeof x["position"] === "number")
      ) return false;
    }
  }
  const candidates = chart["useGodCandidates"];
  if (candidates !== undefined && candidates !== null) {
    if (
      !Array.isArray(candidates) ||
      !candidates.every((c) => isObject(c) && typeof c["position"] === "number")
    ) return false;
  }

  const analysis = raw["analysis"];
  if (!isObject(analysis)) return false;
  const conclusion = analysis["conclusion"];
  if (!isObject(conclusion)) return false;
  if (typeof conclusion["conclusion"] !== "string" || typeof conclusion["ruleId"] !== "string") return false;
  if (conclusion["evidence"] !== undefined && !Array.isArray(conclusion["evidence"])) return false;
  const useGod = analysis["useGod"];
  if (!isObject(useGod)) return false;
  if (typeof useGod["relative"] !== "string" || typeof useGod["category"] !== "string") return false;
  for (const key of ["yuanShen", "jiShen", "chouShen"]) {
    const s = useGod[key];
    if (!isObject(s) || typeof s["element"] !== "string" || !Array.isArray(s["positions"])) return false;
  }
  if (useGod["evidence"] !== undefined && !Array.isArray(useGod["evidence"])) return false;
  const movingLines = analysis["movingLines"];
  if (!Array.isArray(movingLines)) return false;
  if (!movingLines.every((m) => isObject(m) && typeof m["position"] === "number" && Array.isArray(m["evidence"]))) return false;
  if (analysis["relations"] !== undefined && !Array.isArray(analysis["relations"])) return false;
  return true;
}

export function loadHistory(): DivinationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecordShape);
  } catch {
    return [];
  }
}

/** 返回错误信息；成功返回 null */
export function saveRecord(record: DivinationRecord): string | null {
  try {
    const records = loadHistory();
    records.unshift(record);
    if (records.length > MAX_HISTORY_RECORDS) records.length = MAX_HISTORY_RECORDS;
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
    return null;
  } catch (e) {
    if (e instanceof DOMException && e.name === "QuotaExceededError") {
      return "本地存储空间不足，请清理历史记录后重试。";
    }
    return "保存失败，请重试。";
  }
}

export function deleteRecord(id: string): void {
  const records = loadHistory().filter((r) => r.id !== id);
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
}

export function clearHistory(): void {
  window.localStorage.removeItem(HISTORY_KEY);
}

export type ImportResult = {
  imported: number;
  skipped: number;
  errors: string[];
};

/** 导入校验（§38）：app 名、version、schema、tosses 长度、backs 范围 */
export function importRecords(jsonText: string): ImportResult {
  const result: ImportResult = { imported: 0, skipped: 0, errors: [] };
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    result.errors.push("JSON 解析失败");
    return result;
  }
  if (typeof data !== "object" || data === null) {
    result.errors.push("文件格式不正确");
    return result;
  }
  const obj = data as Record<string, unknown>;
  if (obj["app"] !== "kaiyuan-liuyao") {
    result.errors.push("app 名称不匹配");
    return result;
  }
  if (obj["version"] !== 1) {
    result.errors.push("版本不兼容（version != 1）");
    return result;
  }
  if (!Array.isArray(obj["records"])) {
    result.errors.push("records 不是数组");
    return result;
  }
  const existing = loadHistory();
  const existingIds = new Set(existing.map((r) => r.id));
  let reachedLimit = false;
  for (const raw of obj["records"] as unknown[]) {
    const rec = raw as Record<string, unknown>;
    if (
      !isValidRecordShape(rec) ||
      isNaN(Date.parse(rec["createdAt"] as string))
    ) {
      result.errors.push("存在不合 schema 的记录，已跳过");
      result.skipped++;
      continue;
    }
    if (existingIds.has(rec.id)) {
      result.skipped++; // 同 id 默认跳过（§38）
      continue;
    }
    if (existing.length >= MAX_HISTORY_RECORDS) {
      reachedLimit = true;
      result.skipped++;
      continue;
    }
    existing.unshift(rec);
    existingIds.add(rec.id);
    result.imported++;
  }
  if (result.imported > 0) {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(existing));
    } catch {
      result.imported = 0;
      result.errors.push("本地存储空间不足或写入失败，导入未保存");
    }
  }
  if (reachedLimit) {
    result.errors.push(`历史记录已达 ${MAX_HISTORY_RECORDS} 条上限，多余记录已跳过`);
  }
  return result;
}

export function exportRecords(): string {
  const records = loadHistory();
  return JSON.stringify(
    {
      app: "kaiyuan-liuyao",
      version: 1,
      exportedAt: new Date().toISOString(),
      records,
    },
    null,
    2
  );
}
