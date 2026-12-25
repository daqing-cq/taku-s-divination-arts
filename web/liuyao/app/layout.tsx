import type { Metadata } from "next";
import { BROWSER_POLYFILLS } from "@/lib/browserPolyfills";
import { NATIVE_BRIDGE } from "@/lib/nativeBridge";
import "./globals.css";

export const metadata: Metadata = {
  title: "开元六爻 · 六爻手动排卦与装卦",
  description:
    "六爻手动排卦 · 自动装卦 · 干支换算 · 规则分析 · AI 解读。可复核的六爻计算引擎与逐爻点选排卦体验。",
};

const basename = "/assets/web/liuyao";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: BROWSER_POLYFILLS }} />
        <script dangerouslySetInnerHTML={{ __html: NATIVE_BRIDGE }} />
        <header className="border-b border-[var(--border)]">
          <div className="mx-auto max-w-5xl px-4 h-12 flex items-center justify-between">
            <a href={`${basename}/`} className="font-semibold tracking-wide">
              开元六爻
            </a>
            <nav className="flex items-center gap-4 text-sm text-[var(--muted)]">
              <a href={`${basename}/manual/`} className="hover:text-[var(--fg)]">
                手动排卦
              </a>
              <a href={`${basename}/history/`} className="hover:text-[var(--fg)]">
                历史卦象
              </a>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[var(--border)] py-6 text-center text-xs text-[var(--muted)] px-4">
          本站用于传统文化学习与娱乐参考。六爻结果不构成医疗、法律、财务等专业决策建议；重大事项请咨询相关专业人士。
        </footer>
      </body>
    </html>
  );
}
