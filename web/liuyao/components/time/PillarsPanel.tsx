"use client";

/**
 * 四柱面板（§16 / §17 / §18）：年月日时四柱 + 旬空 + 月破 + 节气，手动排卦页与结果页共用。
 * 兼容三类时间上下文：公历模式（新）、干支直接输入模式、掷币时代的旧记录（无时柱 / 无节气信息）。
 */
import type { TimeContext } from "liuyao-engine";

export default function PillarsPanel({
  tc,
  title = "四柱",
  compact = false,
}: {
  tc: TimeContext;
  title?: string;
  compact?: boolean;
}) {
  const pillars: Array<[string, string]> = [
    ["年柱", tc.yearGanZhi],
    ["月柱", tc.monthGanZhi],
    ["日柱", tc.dayGanZhi],
    ["时柱", tc.hourGanZhi ?? ""],
  ];
  const hourBranch = tc.hourBranch ?? tc.hourGanZhi?.slice(1);
  const isLateNight = tc.beijingTime?.startsWith("23:");

  return (
    <div className={`rounded-lg border border-[var(--border)] ${compact ? "px-3 py-2.5" : "p-4"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-medium">{title}</h2>
        <span className="text-xs text-[var(--muted)]">
          {tc.mode === "ganzhi"
            ? "干支直接输入"
            : tc.beijingDate
              ? `${tc.beijingDate} ${tc.beijingTime ?? ""}（北京时间）`
              : ""}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-4 text-center">
        {pillars.map(([label, value]) => (
          <div key={label}>
            <div className="text-xs text-[var(--muted)]">{label}</div>
            <div className={`font-semibold tracking-widest ${compact ? "text-xl" : "text-2xl"}`}>
              {value || <span className="text-base font-normal text-[var(--muted)]">未填</span>}
            </div>
          </div>
        ))}
      </div>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-[var(--muted)]">旬空</dt>
        <dd>
          {tc.voidBranches.join("、")}
          <span className="ml-1 text-xs text-[var(--muted)]">{tc.xun}旬</span>
        </dd>
        <dt className="text-[var(--muted)]">月破</dt>
        <dd>{tc.monthBrokenBranches.join("、")}</dd>
        {tc.jie ? (
          <>
            <dt className="text-[var(--muted)]">节气</dt>
            <dd>
              {tc.jie}
              {tc.jieTime ? (
                <span className="ml-1 text-xs text-[var(--muted)]">交节 {tc.jieTime}</span>
              ) : null}
            </dd>
          </>
        ) : null}
        {hourBranch ? (
          <>
            <dt className="text-[var(--muted)]">时辰</dt>
            <dd>
              {hourBranch}时{isLateNight ? "（23:00 起按次日子时计日柱、时柱）" : ""}
            </dd>
          </>
        ) : null}
      </dl>

      {tc.timeSkipped ? (
        <p className="mt-2 text-xs text-[var(--accent)]">
          所选时刻当天因夏令时拨快而不存在，已按 {tc.beijingTime} 排盘。
        </p>
      ) : null}
      {tc.timeAmbiguous ? (
        <p className="mt-2 text-xs text-[var(--accent)]">
          所选时刻当天出现两次（夏令时结束拨回），已按较早的一次排盘。
        </p>
      ) : null}
    </div>
  );
}
