"use client";

/**
 * 手动排卦（§40–§42）：逐爻点选阴阳、勾选动爻（默认全为阳爻），选定起卦时间后自动装卦。
 * 起卦时间默认取实时北京时间，也可手动选择公历时间（公元 1000–3000 年）或直接输入干支；
 * 年月日时四柱、旬空、月破、节气由引擎本地计算并实时显示。
 */
import { useEffect, useMemo, useState } from "react";
import {
  BRANCHES,
  ENGINE_VERSION,
  GAN_ZHI_60,
  MAX_YEAR,
  MIN_YEAR,
  RULES_VERSION,
  beijingParts,
  buildChart,
  buildTimeContext,
  buildTimeContextFromGanZhi,
  buildTimeContextFromManualBeijing,
  runDivination,
  tossesFromManual,
  type Branch,
  type DivinationRecord,
  type InquiryCategory,
  type TimeContext,
  type YinYang,
} from "liuyao-engine";
import HexagramGraphic, { POSITION_NAMES, movingMark } from "@/components/hexagram/HexagramGraphic";
import PillarsPanel from "@/components/time/PillarsPanel";
import { CATEGORIES, newId, saveRecord, type Category } from "@/lib/storage";

type LineInput = { yinYang: YinYang; isMoving: boolean };
type TimeMode = "now" | "manual" | "ganzhi";
type Gender = "male" | "female" | "unset";
type ManualFields = { year: string; month: string; day: string; hour: string; minute: string };

const DEFAULT_LINES: LineInput[] = Array.from({ length: 6 }, () => ({ yinYang: "yang", isMoving: false }));
/** 预览卦象用的时间上下文：卦名、宫、世应、纳甲、六亲与时间无关 */
const PREVIEW_TC: TimeContext = buildTimeContextFromGanZhi({ year: "甲子", month: "寅", day: "甲子", hour: "子" });
const SELECT_CLS = "h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm outline-none focus:border-[var(--accent)]";
const pad2 = (n: number) => String(n).padStart(2, "0");

function lineTypeName(l: LineInput): string {
  if (l.yinYang === "yang") return l.isMoving ? "老阳" : "少阳";
  return l.isMoving ? "老阴" : "少阴";
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="w-10 shrink-0 text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

/** 仅刷新当前时间文本的独立小组件，避免整页每秒重渲染（低端安卓/内嵌浏览器友好） */
function LiveBeijingClock() {
  const [text, setText] = useState("");
  useEffect(() => {
    const update = () => {
      const p = beijingParts(Date.now());
      setText(`${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="ml-2 font-medium tracking-wide">{text || "—"}</span>;
}

export default function ManualPage() {
  const [lines, setLines] = useState<LineInput[]>(DEFAULT_LINES);
  const [inquiry, setInquiry] = useState("");
  const [gender, setGender] = useState<Gender>("unset");
  const [category, setCategory] = useState<Category | "">("");
  const [timeMode, setTimeMode] = useState<TimeMode>("now");
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [manual, setManual] = useState<ManualFields>({ year: "", month: "", day: "", hour: "", minute: "" });
  const [gz, setGz] = useState({ year: "", month: "", day: "", hour: "" });
  const [error, setError] = useState("");

  // 「当前时间」：四柱上下文每 15 秒刷新一次即可；秒级时钟由 LiveBeijingClock 独立刷新，
  // 避免整页每秒重算四柱与重渲染造成低端安卓 WebView 点击卡顿。
  useEffect(() => {
    if (timeMode !== "now") return;
    setNowMs(Math.floor(Date.now() / 1000) * 1000);
    const timer = setInterval(() => setNowMs(Math.floor(Date.now() / 1000) * 1000), 15_000);
    return () => clearInterval(timer);
  }, [timeMode]);

  const switchTimeMode = (mode: TimeMode) => {
    setTimeMode(mode);
    setError("");
    if (mode === "manual" && manual.year === "") {
      // 首次切到手动选择时，以当前北京时间预填
      const p = beijingParts(Date.now());
      setManual({
        year: String(p.year), month: String(p.month), day: String(p.day),
        hour: String(p.hour), minute: String(p.minute),
      });
    }
  };

  /** 修改手动时间的某一栏；月份 / 年份变化后日期不超过当月天数 */
  const setManualField = (field: keyof ManualFields, value: string) => {
    const digits = field === "year" ? value.replace(/\D/g, "").slice(0, 4) : value;
    setManual((m) => {
      const next = { ...m, [field]: digits };
      const y = Number(next.year);
      if (next.day !== "" && next.month !== "" && Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR) {
        next.day = String(Math.min(Number(next.day), daysInMonth(y, Number(next.month))));
      }
      return next;
    });
  };

  const toggleYinYang = (i: number) => {
    setLines((prev) => prev.map((l, k) => (k === i ? { ...l, yinYang: l.yinYang === "yang" ? "yin" : "yang" } : l)));
  };
  const toggleMoving = (i: number) => {
    setLines((prev) => prev.map((l, k) => (k === i ? { ...l, isMoving: !l.isMoving } : l)));
  };

  /* ---- 起卦时间 → 四柱（实时计算） ---- */
  const yearNum = Number(manual.year);
  const yearOk = manual.year !== "" && Number.isInteger(yearNum) && yearNum >= MIN_YEAR && yearNum <= MAX_YEAR;
  const dayCount = yearOk && manual.month !== "" ? daysInMonth(yearNum, Number(manual.month)) : 31;

  const time = useMemo<{ tc: TimeContext | null; error: string }>(() => {
    try {
      if (timeMode === "now") {
        return nowMs === null ? { tc: null, error: "" } : { tc: buildTimeContext(nowMs), error: "" };
      }
      if (timeMode === "manual") {
        if (!yearOk) return { tc: null, error: `年份需为公元 ${MIN_YEAR}–${MAX_YEAR} 年的整数。` };
        if (manual.month === "" || manual.day === "" || manual.hour === "" || manual.minute === "") {
          return { tc: null, error: "请选择完整的日期与时间。" };
        }
        return {
          tc: buildTimeContextFromManualBeijing(yearNum, Number(manual.month), Number(manual.day), Number(manual.hour), Number(manual.minute)),
          error: "",
        };
      }
      if (gz.year === "" || gz.month === "" || gz.day === "") {
        return { tc: null, error: "请选择年柱、月支与日柱。" };
      }
      return {
        tc: buildTimeContextFromGanZhi({
          year: gz.year, month: gz.month as Branch, day: gz.day, hour: gz.hour ? (gz.hour as Branch) : null,
        }),
        error: "",
      };
    } catch (e) {
      return { tc: null, error: e instanceof Error ? e.message : "时间无效" };
    }
  }, [timeMode, nowMs, yearOk, yearNum, manual, gz]);

  /* ---- 卦象预览（本卦 / 变卦） ---- */
  const lineYinYangs = lines.map((l) => l.yinYang);
  const lineMovings = lines.map((l) => l.isMoving);
  // 预览只需要本卦/变卦卦盘，不跑用神与结论分析，减少每次点击卦爻后的主线程开销
  const preview = useMemo(
    () => buildChart({ tosses: tossesFromManual(lines), timeContext: PREVIEW_TC }),
    [lines],
  );

  const submit = () => {
    setError("");
    let tc: TimeContext;
    if (timeMode === "now") {
      tc = buildTimeContext(Date.now()); // 点击瞬间锁定起卦时间
    } else {
      if (time.error || !time.tc) {
        setError(time.error || "时间无效");
        return;
      }
      tc = time.tc;
    }
    const categoryValue = (category || "其他") as Category;
    const tosses = tossesFromManual(lines);
    const generatedAt = new Date().toISOString();
    const { chart, analysis } = runDivination({
      tosses,
      timeContext: tc,
      category: categoryValue as InquiryCategory,
      gender,
      generatedAt,
    });
    const record: DivinationRecord = {
      schemaVersion: 1,
      engineVersion: ENGINE_VERSION,
      rulesVersion: RULES_VERSION,
      id: newId(),
      createdAt: generatedAt,
      timeContext: tc,
      inquiry: inquiry.trim() || undefined,
      category: categoryValue,
      gender: gender === "unset" ? undefined : gender,
      tosses,
      chart,
      analysis,
    };
    const saveError = saveRecord(record);
    if (saveError) {
      setError(saveError);
      return;
    }
    // 使用原生整页跳转：在微信/微博/飞书/抖音等内嵌 WebView 中比 Next 客户端路由更可靠，
    // 避免 RSC 预取/流式响应卡住导致点击后长时间无反应。
    window.location.assign(`/assets/web/liuyao/result/?id=${record.id}`);
  };

  return (
    <div className="mx-auto max-w-xl px-2 py-8 sm:px-4">
      <h1 className="text-xl font-semibold">手动排卦</h1>
      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
        自初爻至上爻逐爻设置，默认全为阳爻：点击卦线切换为阴爻，再点切回阳爻，可反复切换；勾选「动爻」即为老阳 / 老阴。
      </p>

      {/* ① 卦象 */}
      <section className="mt-6 rounded-lg border border-[var(--border)] p-4">
        <div>
          {[5, 4, 3, 2, 1, 0].map((i) => {
            const l = lines[i] as LineInput;
            const yang = l.yinYang === "yang";
            return (
              <div key={i} className="flex items-center gap-3 border-b border-[var(--border)] py-2 last:border-b-0">
                <span className="w-8 shrink-0 text-sm text-[var(--muted)]">{POSITION_NAMES[i]}</span>
                <button
                  type="button"
                  onClick={() => toggleYinYang(i)}
                  aria-label={`${POSITION_NAMES[i]}：${yang ? "阳爻" : "阴爻"}，点击切换阴阳`}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 hover:bg-black/5"
                >
                  <span className="relative block h-4 min-w-0 flex-1">
                    {yang ? (
                      <span className="absolute inset-y-0 left-0 right-0 rounded-[2px] bg-[var(--yang)]" />
                    ) : (
                      <>
                        <span className="absolute inset-y-0 left-0 rounded-[2px] bg-[var(--yin)]" style={{ width: "40%" }} />
                        <span className="absolute inset-y-0 right-0 rounded-[2px] bg-[var(--yin)]" style={{ width: "40%" }} />
                      </>
                    )}
                  </span>
                  <span className="w-4 shrink-0 text-center text-base leading-none">
                    {movingMark(lineYinYangs, i, lineMovings)}
                  </span>
                </button>
                <span className={`w-8 shrink-0 text-sm ${yang ? "text-[var(--yang)]" : "text-[var(--yin)]"}`}>
                  {lineTypeName(l)}
                </span>
                <label className="flex w-16 shrink-0 cursor-pointer items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={l.isMoving} onChange={() => toggleMoving(i)} />
                  动爻
                </label>
              </div>
            );
          })}
        </div>

        {/* 本卦 / 变卦预览：窄屏保持“标签 - 卦线 - 动爻 - 世应”结构，仅缩小文字与卦线尺寸，两卦左右并排 */}
        <div className="mt-4 rounded-md bg-black/[0.03] px-2 py-3">
          <div className="flex items-center justify-center gap-0.5 sm:gap-x-6">
            <figure className="w-[124px] shrink-0 text-center sm:w-auto">
              <figcaption className="mb-2 text-sm font-medium">
                本卦 {preview.original.name}
                <span className="ml-1 text-xs font-normal text-[var(--muted)]">{preview.original.palace}宫</span>
              </figcaption>
              <HexagramGraphic
                lines={lineYinYangs}
                moving={lineMovings}
                left={preview.lines.map((l) => `${l.relative} ${l.stem}${l.branch}`)}
                right={preview.lines.map((l) => l.shiYing ?? "")}
                width={72}
                height={9}
                responsive
                mobileWidth={50}
                mobileHeight={6}
              />
            </figure>
            {preview.changing ? (
              <>
                <span className="shrink-0 text-[var(--muted)]">→</span>
                <figure className="w-[124px] shrink-0 text-center sm:w-auto">
                  <figcaption className="mb-2 text-sm font-medium">变卦 {preview.changing.name}</figcaption>
                  <HexagramGraphic
                    lines={lineYinYangs.map((y, k) => (lineMovings[k] ? (y === "yang" ? "yin" : "yang") : y))}
                    left={preview.changing.lines.map((c) => `${c.relative} ${c.branch}`)}
                    width={72}
                    height={9}
                    responsive
                    mobileWidth={50}
                    mobileHeight={6}
                  />
                </figure>
              </>
            ) : (
              <p className="w-[124px] shrink-0 text-center text-xs text-[var(--muted)] sm:w-40">无动爻，无变卦</p>
            )}
          </div>
        </div>
      </section>

      {/* ② 卦问 */}
      <section className="mt-4 rounded-lg border border-[var(--border)] p-4">
        <h2 className="text-sm font-medium">卦问（均可选）</h2>
        <input
          value={inquiry}
          onChange={(e) => setInquiry(e.target.value)}
          maxLength={500}
          placeholder="所问事项，例如：明天面试能否顺利"
          aria-label="所问事项"
          className="mt-3 h-10 w-full rounded-md border border-[var(--border)] px-3 text-sm outline-none focus:border-[var(--accent)]"
        />
        <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="w-10 shrink-0 text-[var(--muted)]">性别</span>
          <div className="flex gap-2">
            {(
              [
                ["male", "男"],
                ["female", "女"],
                ["unset", "未填"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setGender(v)}
                aria-pressed={gender === v}
                className={`h-8 rounded-full border px-4 text-xs ${
                  gender === v
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm">
          <label htmlFor="manual-category" className="w-10 shrink-0 text-[var(--muted)]">
            类别
          </label>
          <select
            id="manual-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category | "")}
            className={`${SELECT_CLS} flex-1`}
          >
            <option value="">未选择（按「其他」分析）</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* ③ 起卦时间 */}
      <section className="mt-4 rounded-lg border border-[var(--border)] p-4">
        <h2 className="text-sm font-medium">起卦时间</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              ["now", "当前北京时间"],
              ["manual", "手动选择时间"],
              ["ganzhi", "直接输入干支"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => switchTimeMode(v)}
              aria-pressed={timeMode === v}
              className={`h-9 rounded-md border text-xs ${
                timeMode === v
                  ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                  : "border-[var(--border)] hover:border-[var(--muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {timeMode === "now" ? (
          <div className="mt-3 text-sm">
            当前北京时间
            <LiveBeijingClock />
            <p className="mt-1 text-xs text-[var(--muted)]">以点击「生成排卦」瞬间为准</p>
          </div>
        ) : null}

        {timeMode === "manual" ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Field label="年">
              <input
                type="text"
                inputMode="numeric"
                value={manual.year}
                onChange={(e) => setManualField("year", e.target.value)}
                placeholder={String(MIN_YEAR)}
                className={`${SELECT_CLS} w-20 text-center`}
              />
            </Field>
            <Field label="月">
              <select value={manual.month} onChange={(e) => setManualField("month", e.target.value)} className={SELECT_CLS}>
                <option value="">—</option>
                {Array.from({ length: 12 }, (_, k) => (
                  <option key={k + 1} value={String(k + 1)}>{k + 1} 月</option>
                ))}
              </select>
            </Field>
            <Field label="日">
              <select value={manual.day} onChange={(e) => setManualField("day", e.target.value)} className={SELECT_CLS}>
                <option value="">—</option>
                {Array.from({ length: dayCount }, (_, k) => (
                  <option key={k + 1} value={String(k + 1)}>{k + 1} 日</option>
                ))}
              </select>
            </Field>
            <Field label="时">
              <select value={manual.hour} onChange={(e) => setManualField("hour", e.target.value)} className={SELECT_CLS}>
                <option value="">—</option>
                {Array.from({ length: 24 }, (_, k) => (
                  <option key={k} value={String(k)}>{pad2(k)} 时</option>
                ))}
              </select>
            </Field>
            <Field label="分">
              <select value={manual.minute} onChange={(e) => setManualField("minute", e.target.value)} className={SELECT_CLS}>
                <option value="">—</option>
                {Array.from({ length: 60 }, (_, k) => (
                  <option key={k} value={String(k)}>{pad2(k)} 分</option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}

        {timeMode === "ganzhi" ? (
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Field label="年柱">
              <select value={gz.year} onChange={(e) => setGz((g) => ({ ...g, year: e.target.value }))} className={`${SELECT_CLS} flex-1`}>
                <option value="">选择年柱</option>
                {GAN_ZHI_60.map((x) => (
                  <option key={x} value={x}>{x}年</option>
                ))}
              </select>
            </Field>
            <Field label="月支">
              <select value={gz.month} onChange={(e) => setGz((g) => ({ ...g, month: e.target.value }))} className={`${SELECT_CLS} flex-1`}>
                <option value="">选择月支</option>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}月</option>
                ))}
              </select>
            </Field>
            <Field label="日柱">
              <select value={gz.day} onChange={(e) => setGz((g) => ({ ...g, day: e.target.value }))} className={`${SELECT_CLS} flex-1`}>
                <option value="">选择日柱</option>
                {GAN_ZHI_60.map((x) => (
                  <option key={x} value={x}>{x}日</option>
                ))}
              </select>
            </Field>
            <Field label="时支">
              <select value={gz.hour} onChange={(e) => setGz((g) => ({ ...g, hour: e.target.value }))} className={`${SELECT_CLS} flex-1`}>
                <option value="">未填</option>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}时</option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}

        <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
          {timeMode === "ganzhi"
            ? "适用于书籍卦例等只记载干支的情形；月干按年干（五虎遁）、时干按日干（五鼠遁）推出。"
            : `支持公元 ${MIN_YEAR}–${MAX_YEAR} 年的北京时间（含历史夏令时）；年柱以立春换年、月柱以交节时刻换月；23:00 起日柱、时柱按次日子时计。`}
        </p>

        {time.tc ? (
          <div className="mt-3">
            <PillarsPanel tc={time.tc} title="四柱" compact />
          </div>
        ) : null}
        {time.error ? <p className="mt-2 text-xs text-red-600">{time.error}</p> : null}
      </section>

      {error ? <p className="mt-3 text-xs text-red-600">{error}</p> : null}

      <button
        type="button"
        onClick={submit}
        className="mt-6 h-12 w-full rounded-full bg-[var(--fg)] text-[var(--bg)] tracking-widest hover:opacity-90"
      >
        生成排盘
      </button>
    </div>
  );
}
