"use client";

/** 结果页（§43 / §30 / §68）：完整装卦 + 四步透明分析 + 可展开依据 + AI 解读 */
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { analyze as analyzeChart, isLiuChongHexagram, isLiuHeHexagram } from "liuyao-engine";
import type {
  AnalysisResult, ChartResult, DivinationRecord, InquiryCategory, Line, YinYang,
} from "liuyao-engine";
import { loadHistory } from "@/lib/storage";
import AiSection from "@/components/ai/AiSection";
import HexagramGraphic from "@/components/hexagram/HexagramGraphic";
import PillarsPanel from "@/components/time/PillarsPanel";

const GENDER_TEXT = { male: "男", female: "女" } as const;

export default function ResultPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-[var(--muted)]">
          加载中…
        </div>
      }
    >
      <ResultInner />
    </Suspense>
  );
}

function ResultInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const [record, setRecord] = useState<DivinationRecord | null>(null);
  const [missing, setMissing] = useState(false);
  const [selectedUseGodPos, setSelectedUseGodPos] = useState<number | null>(null);
  const [genderOverride, setGenderOverride] = useState<"male" | "female" | undefined>(undefined);

  useEffect(() => {
    if (!id) {
      setMissing(true);
      return;
    }
    const rec = loadHistory().find((r) => r.id === id);
    if (rec) setRecord(rec);
    else setMissing(true);
  }, [id]);

  // 用户切换用神候选 / 婚姻性别后，使用引擎对当前卦盘重新分析（不改变卦象本身）
  const derived = useMemo<{ chart: ChartResult; analysis: AnalysisResult } | null>(() => {
    if (!record) return null;
    if (selectedUseGodPos === null && genderOverride === undefined) {
      return { chart: record.chart, analysis: record.analysis };
    }
    try {
      const cloned = JSON.parse(JSON.stringify(record.chart)) as ChartResult;
      const analysis = analyzeChart(
        cloned,
        (record.category ?? "其他") as InquiryCategory,
        genderOverride ?? record.gender,
        selectedUseGodPos
      );
      return { chart: cloned, analysis };
    } catch {
      return { chart: record.chart, analysis: record.analysis };
    }
  }, [record, selectedUseGodPos, genderOverride]);

  if (missing) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-[var(--muted)]">
        未找到该卦象（可能已被删除或属于其他浏览器）。
        <div className="mt-4">
          <a href="/assets/web/liuyao/manual/" className="text-[var(--fg)] underline">
            去手动排卦
          </a>
        </div>
      </div>
    );
  }

  if (!record) {
    return <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-[var(--muted)]">加载中…</div>;
  }

  const chart = derived?.chart ?? record.chart;
  const analysis = derived?.analysis ?? record.analysis;
  const tc = chart.timeContext;
  const movingPositions = chart.lines.filter((l) => l.isMoving).map((l) => l.position);
  // 卦象图形用：自下而上的阴阳 / 动爻 / 世应
  const originalLines = chart.lines.map((l) => l.yinYang);
  const movingFlags = chart.lines.map((l) => l.isMoving);
  const changedLines: YinYang[] = chart.lines.map((l) =>
    l.isMoving ? (l.yinYang === "yang" ? "yin" : "yang") : l.yinYang,
  );
  const changedByPosition = new Map((chart.changing?.lines ?? []).map((c) => [c.position, c]));
  const hasMoving = movingFlags.some(Boolean);

  return (
    <div className="mx-auto max-w-3xl px-2 py-8 sm:px-4">
      {/* 标题区 */}
      <section className="text-center">
        <h1 className="text-3xl font-semibold tracking-widest">{chart.original.name}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {chart.original.palace}宫 · {movingPositions.length ? `${movingPositions.length} 爻动` : "静卦"}
          {isLiuChongHexagram(chart.original.name) ? " · 六冲卦" : ""}
          {isLiuHeHexagram(chart.original.name) ? " · 六合卦" : ""}
          {chart.changing ? ` · 变卦 ${chart.changing.name}` : " · 变卦：无"}
        </p>
        {record.inquiry ? (
          <p className="mt-2 text-sm">所问：{record.inquiry}</p>
        ) : null}
        {record.category ? (
          <p className="text-xs text-[var(--muted)]">
            类别：{record.category}
            {record.gender && record.gender !== "unset" ? ` · 性别：${GENDER_TEXT[record.gender]}` : ""}
          </p>
        ) : null}
      </section>

      {/* 时间信息：四柱 / 旬空 / 月破 / 节气 */}
      <section className="mt-8">
        <PillarsPanel tc={tc} title="起卦时间与四柱" />
      </section>

      {/* 卦象图形（§44 / §45）：本卦 → 变卦，上爻在上 */}
      <section className="mt-4 rounded-lg border border-[var(--border)] p-1.5 sm:p-4">
        <h2 className="mb-4 font-medium">卦象</h2>
        {/* 窄屏：保持“标签 - 卦线 - 动爻 - 世应”结构，仅缩小文字与卦线尺寸，使两卦左右并排完整显示 */}
        <div className="flex items-center justify-center gap-0.5 sm:gap-4">
          <figure className="w-[132px] shrink-0 text-center sm:w-auto">
            <figcaption className="mb-3 text-base font-medium">
              本卦 {chart.original.name}
              <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                上{chart.original.upper} 下{chart.original.lower}
              </span>
            </figcaption>
            <HexagramGraphic
              lines={originalLines}
              moving={movingFlags}
              left={chart.lines.map((l) => `${l.relative} ${l.stem}${l.branch}`)}
              right={chart.lines.map((l) => l.shiYing ?? "")}
              width={128}
              height={12}
              responsive
            />
            <div className="mt-3 text-xs text-[var(--muted)]">世在 {chart.shiPosition} 爻 · 应在 {chart.yingPosition} 爻</div>
          </figure>
          <span className="shrink-0 text-xl text-[var(--muted)]">→</span>
          {hasMoving && chart.changing ? (
            <figure className="w-[132px] shrink-0 text-center sm:w-auto">
              <figcaption className="mb-3 text-base font-medium">
                变卦 {chart.changing.name}
                <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                  上{chart.changing.upper} 下{chart.changing.lower}
                </span>
              </figcaption>
              <HexagramGraphic
                lines={changedLines}
                left={chart.lines.map((l) => {
                  const c = changedByPosition.get(l.position);
                  return c ? `${c.relative} ${c.branch}` : "";
                })}
                width={128}
                height={12}
                responsive
              />
              <div className="mt-3 text-xs text-[var(--muted)]">
                动爻：{movingPositions.join("、")} 爻（变爻六亲以本卦宫五行为我）
              </div>
            </figure>
          ) : (
            <p className="w-[132px] shrink-0 text-center text-xs text-[var(--muted)] sm:w-40 sm:text-sm">无动爻，无变卦</p>
          )}
        </div>
      </section>

      {/* 六爻装卦表（§44）：上爻在前 */}
      <section className="mt-4 rounded-lg border border-[var(--border)] p-4 text-sm overflow-x-auto">
        <h2 className="font-medium mb-2">六爻装卦</h2>
        <table className="w-full text-center border-collapse">
          <thead>
            <tr className="text-xs text-[var(--muted)]">
              <th className="py-1">六神</th>
              <th>六亲</th>
              <th>干支</th>
              <th>五行</th>
              <th>世应</th>
              <th>动静</th>
              <th>变爻</th>
              <th>旺衰</th>
            </tr>
          </thead>
          <tbody>
            {[...chart.lines].reverse().map((l) => {
              const changed = l.isMoving ? changedByPosition.get(l.position) : undefined;
              return (
                <tr key={l.position} className="border-t border-[var(--border)]">
                  <td className="py-1.5">{l.sixGod}</td>
                  <td>{l.relative}</td>
                  <td>{l.stem}{l.branch}</td>
                  <td>{l.element}</td>
                  <td>{l.shiYing ?? ""}</td>
                  <td>
                    {l.isMoving ? "动" : l.isHiddenMoving ? "暗动" : l.isDayBroken ? "日破" : "静"}
                    {l.isVoid ? " · 空" : ""}
                    {l.isMonthBroken ? " · 破" : ""}
                    {l.specialMark ? ` · ${l.specialMark}` : ""}
                  </td>
                  <td>
                    {changed
                      ? `${changed.relative}${changed.branch}`
                      : l.isMoving
                        ? `${l.changedRelative ?? ""}${l.changedBranch ?? ""}`
                        : "—"}
                    {l.returnEffect && l.returnEffect !== "比和" ? <span className="ml-1 text-xs text-[var(--muted)]">（{l.returnEffect}）</span> : null}
                    {l.changedProgress ? <span className="ml-1 text-xs text-[var(--muted)]">（化{l.changedProgress}）</span> : null}
                  </td>
                  <td>{l.monthStrength} · {l.dayEffect}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* 用神分析（§30 第①步） */}
      <Section title="① 取用神" evidence={analysis.useGod.evidence}>
        <div className="text-sm space-y-1">
          <p>占问类别：{analysis.useGod.category}</p>
          {analysis.useGod.position ? (
            <p>
              用神：<strong>{analysis.useGod.isFuShen ? "伏神 " : analysis.useGod.isChangedUseGod ? "变卦用神 " : ""}{analysis.useGod.relative}{analysis.useGod.branch}（{analysis.useGod.element}）</strong>
              ，第 {analysis.useGod.position} 爻
              {analysis.useGod.isFuShen
                ? `（伏于第 ${analysis.useGod.hiddenUnderPosition ?? analysis.useGod.position} 爻飞神之下${analysis.useGod.fuShenRelation ? `，${analysis.useGod.fuShenRelation}` : ""}）`
                : analysis.useGod.isChangedUseGod
                  ? "（由动爻变出）"
                  : ""}
            </p>
          ) : (
            <p className="text-[var(--accent)]">{analysis.useGod.notOnChartPrompt}</p>
          )}
          {analysis.useGod.genderPrompt ? (
            <div className="space-y-1">
              <p className="text-[var(--accent)]">{analysis.useGod.genderPrompt}</p>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => { setGenderOverride("male"); setSelectedUseGodPos(null); }}
                  className="rounded-full border border-[var(--border)] px-3 py-1"
                >
                  按男命取妻财
                </button>
                <button
                  type="button"
                  onClick={() => { setGenderOverride("female"); setSelectedUseGodPos(null); }}
                  className="rounded-full border border-[var(--border)] px-3 py-1"
                >
                  按女命取官鬼
                </button>
              </div>
            </div>
          ) : null}
          {chart.useGodCandidates && chart.useGodCandidates.length > 0 ? (
            <div className="space-y-1">
              <p className="text-xs text-[var(--muted)]">用神候选（可点击切换）：</p>
              <div className="flex flex-wrap gap-2">
                {chart.useGodCandidates.map((c) => {
                  const active =
                    analysis.useGod.position === c.position &&
                    !!analysis.useGod.isFuShen === !!c.isFuShen &&
                    !!analysis.useGod.isChangedUseGod === !!c.isChangedUseGod;
                  return (
                    <button
                      key={`${c.position}-${c.isFuShen ? "f" : c.isChangedUseGod ? "c" : "o"}`}
                      type="button"
                      onClick={() => setSelectedUseGodPos(c.position)}
                      title={c.reasons.join("；")}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        active ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]" : "border-[var(--border)]"
                      }`}
                    >
                      {c.isFuShen ? "伏神 " : c.isChangedUseGod ? "变卦 " : ""}
                      第{c.position}爻 {c.relative}{c.branch}（{c.element}）
                    </button>
                  );
                })}
                {selectedUseGodPos !== null || genderOverride !== undefined ? (
                  <button
                    type="button"
                    onClick={() => { setSelectedUseGodPos(null); setGenderOverride(undefined); }}
                    className="rounded-full border border-[var(--border)] px-3 py-1 text-xs underline"
                  >
                    恢复默认
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
          {analysis.useGod.position ? (
            <p className="text-[var(--muted)]">
              原神：{analysis.useGod.yuanShen.element}（{analysis.useGod.yuanShen.positions.join("、") || "不上卦"}）
              ；忌神：{analysis.useGod.jiShen.element}（{analysis.useGod.jiShen.positions.join("、") || "不上卦"}）
              ；仇神：{analysis.useGod.chouShen.element}（{analysis.useGod.chouShen.positions.join("、") || "不上卦"}）
            </p>
          ) : null}
        </div>
      </Section>

      {/* 旺衰（§30 第②步） */}
      <Section title="② 定旺衰" evidence={analysis.useGod.evidence}>
        <p className="text-sm">
          月建 {chart.timeContext.monthBranch}，用神 {analysis.useGod.branch}
          （{analysis.useGod.element}）→ 月建状态：<strong>{analysis.useGod.monthStrength}</strong>
          ；日辰作用：<strong>{analysis.useGod.dayEffect}</strong>
          {analysis.useGod.isVoid ? "；用神旬空" : ""}
          {analysis.useGod.isMonthBroken ? "；用神月破" : ""}
        </p>
      </Section>

      {/* 动爻（§30 第③步） */}
      <Section title="③ 看动爻">
        {analysis.movingLines.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">无动爻。</p>
        ) : (
          <ul className="text-sm space-y-3">
            {analysis.movingLines.map((m) => (
              <li key={m.position}>
                <EvidenceBlock
                  title={`${m.position} 爻 ${m.relative}${m.branch}${m.element}${m.isHiddenMoving ? "（暗动）" : ""}`}
                  lines={[
                    `对用神：${m.actionToUseGod}`,
                    `自身状态：${m.selfStatus}`,
                    `变爻：${m.changedInfo}`,
                    m.returnEffect ? `回头作用：${m.returnEffect}` : "",
                  ].filter(Boolean)}
                  evidence={m.evidence}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* 基础判断（§30 第④步） */}
      <Section title="④ 断吉凶" evidence={analysis.conclusion.evidence}>
        <p className="text-2xl font-semibold text-center py-2">{analysis.conclusion.conclusion}</p>
        <p className="text-sm text-[var(--muted)]">{analysis.conclusion.statement}</p>
        <p className="mt-1 text-xs text-[var(--muted)]">命中规则：{analysis.conclusion.ruleId}</p>
        {analysis.conclusion.conflicts?.length ? (
          <ul className="mt-2 text-xs text-[var(--accent)] list-disc list-inside">
            {analysis.conclusion.conflicts.map((c, i) => (
              <li key={i}>冲突：{c.sideA} ⇄ {c.sideB}</li>
            ))}
          </ul>
        ) : null}
      </Section>

      {/* AI 解读（可选，独立于规则计算）；发送当前展示的 chart/analysis，与页面切换后的用神保持一致 */}
      <AiSection
        record={record}
        chart={chart}
        analysis={analysis}
        gender={genderOverride ?? record.gender}
        useGodPosition={selectedUseGodPos}
      />

      <p className="mt-8 text-center text-xs text-[var(--muted)]">
        引擎 {chart.engineVersion} · 规则 {chart.rulesVersion} ·{" "}
        <a href="/assets/web/liuyao/history/" className="underline">
          返回历史
        </a>{" "}
        ·{" "}
        <a href="/assets/web/liuyao/manual/" className="underline">
          再排一卦
        </a>
      </p>
    </div>
  );
}

function Section({
  title,
  children,
  evidence,
}: {
  title: string;
  children: React.ReactNode;
  evidence?: DivinationRecord["analysis"]["conclusion"]["evidence"];
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-4 rounded-lg border border-[var(--border)] p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">{title}</h2>
        {evidence && evidence.length > 0 ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className="text-xs text-[var(--muted)] hover:text-[var(--fg)]"
            aria-expanded={open}
          >
            ⓘ 判断依据
          </button>
        ) : null}
      </div>
      <div className="mt-2">{children}</div>
      {open && evidence ? (
        <ul className="mt-2 space-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
          {evidence.map((e, i) => (
            <li key={i}>
              [{e.ruleId}] {e.statement}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function EvidenceBlock({
  title,
  lines,
  evidence,
}: {
  title: string;
  lines: string[];
  evidence: DivinationRecord["analysis"]["conclusion"]["evidence"];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between">
        <strong>{title}</strong>
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-xs text-[var(--muted)] hover:text-[var(--fg)]"
          aria-expanded={open}
        >
          ⓘ 依据
        </button>
      </div>
      <ul className="text-[var(--muted)] list-inside">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {open ? (
        <ul className="mt-1 text-xs text-[var(--muted)] border-t border-[var(--border)] pt-1">
          {evidence.map((e, i) => (
            <li key={i}>[{e.ruleId}] {e.statement}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
