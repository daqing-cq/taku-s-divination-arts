const basename = "/assets/web/liuyao";

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-4">
      <section className="flex flex-col items-center justify-center py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-widest">开元六爻</h1>
        <p className="mt-4 text-[var(--muted)]">手动排卦 · 自动装卦 · 干支换算</p>
        <a
          href={`${basename}/manual/`}
          className="mt-10 inline-flex h-12 w-56 items-center justify-center rounded-full bg-[var(--fg)] text-[var(--bg)] text-base tracking-widest hover:opacity-90"
        >
          手动排卦
        </a>
        <a
          href={`${basename}/history/`}
          className="mt-6 text-sm text-[var(--muted)] hover:text-[var(--fg)]"
        >
          历史卦象 →
        </a>
      </section>
      <section className="grid gap-4 pb-16 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-medium">逐爻点选</h2>
          <p className="mt-2 text-[var(--muted)]">
            自初爻至上爻，点击切换阴阳、勾选动爻，默认全为阳爻；本卦、变卦实时预览。
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-medium">干支自动换算</h2>
          <p className="mt-2 text-[var(--muted)]">
            摇卦时间自动换算年月日时四柱、旬空、月破，支持公元 1000–3000 年，也可直接输入干支。
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-medium">装卦可复核</h2>
          <p className="mt-2 text-[var(--muted)]">
            纳甲、六亲、世应、六神全部数据驱动，可回归测试。
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] p-4">
          <h2 className="font-medium">分析透明</h2>
          <p className="mt-2 text-[var(--muted)]">
            每条结论给出规则依据；AI 只负责解释，不参与计算。
          </p>
        </div>
      </section>
    </div>
  );
}
