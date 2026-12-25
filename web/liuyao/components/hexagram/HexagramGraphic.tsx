/**
 * 卦象图形（§45 / §44）：自上而下渲染（上爻在上、初爻在下），与排卦输入顺序一致。
 * 阳爻一整条（青色 --yang），阴爻两段（橙色 --yin）；动爻在右侧标 ○（老阳）/ ×（老阴）。
 * 所有数组均自下而上（下标 0 = 初爻）。
 */
import type { YinYang } from "liuyao-engine";

const POSITION_NAMES = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"] as const;

/** 单条爻线：阳爻一整条，阴爻两段 */
export function LineBar({
  yinYang,
  width = 104,
  height = 10,
  className = "",
}: {
  yinYang: YinYang;
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width, height }} aria-hidden="true">
      {yinYang === "yang" ? (
        <span className="absolute inset-y-0 left-0 right-0 rounded-[2px] bg-[var(--yang)]" />
      ) : (
        <>
          <span
            className="absolute inset-y-0 left-0 rounded-[2px] bg-[var(--yin)]"
            style={{ width: "40%" }}
          />
          <span
            className="absolute inset-y-0 right-0 rounded-[2px] bg-[var(--yin)]"
            style={{ width: "40%" }}
          />
        </>
      )}
    </span>
  );
}

/** 动爻标记：老阳 ○、老阴 ×；静爻为空 */
export function movingMark(lines: readonly YinYang[], i: number, moving?: readonly boolean[]): string {
  if (moving?.[i] !== true) return "";
  return lines[i] === "yang" ? "○" : "×";
}

function SideLayout({
  lines,
  moving,
  left,
  right,
  width,
  height,
  compact,
}: {
  lines: readonly YinYang[];
  moving?: readonly boolean[];
  left?: ReadonlyArray<string | undefined>;
  right?: ReadonlyArray<string | undefined>;
  width: number;
  height: number;
  compact: boolean;
}) {
  return (
    <div
      className={`flex flex-col justify-center ${compact ? "gap-1" : "gap-1.5"}`}
      aria-hidden="true"
    >
      {[5, 4, 3, 2, 1, 0].map((i) => (
        <div
          key={i}
          className={`flex items-center ${compact ? "gap-[2px] text-[10px] leading-4" : "gap-2 text-xs leading-4"}`}
        >
          {left ? (
            <span className={`shrink-0 text-right ${compact ? "w-[44px]" : "w-14"}`}>
              {left[i] ?? ""}
            </span>
          ) : null}
          <LineBar yinYang={lines[i] as YinYang} width={width} height={height} />
          <span
            className={`shrink-0 text-center ${
              compact ? "w-3 text-[11px] leading-4" : "w-4 text-sm leading-4"
            }`}
          >
            {movingMark(lines, i, moving)}
          </span>
          {right ? (
            <span className={`shrink-0 text-[var(--muted)] ${compact ? "w-3" : "w-6"}`}>
              {right[i] ?? ""}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export default function HexagramGraphic({
  lines,
  moving,
  left,
  right,
  width = 104,
  height = 10,
  responsive = false,
  mobileWidth,
  mobileHeight,
}: {
  lines: readonly YinYang[];
  moving?: readonly boolean[];
  /** 爻左侧文字（如 六亲·干支） */
  left?: ReadonlyArray<string | undefined>;
  /** 爻右侧文字（如 世 / 应） */
  right?: ReadonlyArray<string | undefined>;
  width?: number;
  height?: number;
  /**
   * 手机端（<640px）使用缩小版文字与卦线尺寸，仍保持“左标签 - 卦线 - 动爻 - 世应”的原有结构，
   * 使本卦与变卦可在窄屏左右并排完整显示；桌面端保持原尺寸。
   */
  responsive?: boolean;
  /** 手机端卦线宽度（默认按 width * 0.45 取整） */
  mobileWidth?: number;
  /** 手机端卦线高度（默认按 height * 0.58 取整，最小 6） */
  mobileHeight?: number;
}) {
  if (!responsive) {
    return (
      <SideLayout
        lines={lines}
        moving={moving}
        left={left}
        right={right}
        width={width}
        height={height}
        compact={false}
      />
    );
  }

  const mw = mobileWidth ?? Math.max(48, Math.round(width * 0.45));
  const mh = mobileHeight ?? Math.max(6, Math.round(height * 0.58));

  return (
    <>
      <div className="sm:hidden">
        <SideLayout
          lines={lines}
          moving={moving}
          left={left}
          right={right}
          width={mw}
          height={mh}
          compact
        />
      </div>
      <div className="hidden sm:block">
        <SideLayout
          lines={lines}
          moving={moving}
          left={left}
          right={right}
          width={width}
          height={height}
          compact={false}
        />
      </div>
    </>
  );
}

export { POSITION_NAMES };
