/**
 * 北京时间（Asia/Shanghai）UTC 偏移转换表生成器
 *
 * 把 Node 内置 ICU 时区库中的 Asia/Shanghai 历史偏移变化（1919、1940–1949、1986–1991 年
 * 夏令时）逐个精确定位到秒，写入
 *   packages/liuyao-engine/src/data/shanghaiTz.ts（生成物，附 FNV-1a 校验和）
 *
 * 目的：让引擎在运行时不依赖 Intl / ICU（不同环境、不同版本的 ICU 对 1901 年前的
 * 中国时区定义并不一致），同一输入永远得到同一结果。1901 年前的「地方平时」一律按
 * 东八区标准时 +8:00 处理——这是所有六爻 / 历法工具的通行约定。
 *
 * 用法：node scripts/build-shanghai-tz.mjs
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TZ = "Asia/Shanghai";
const HOUR = 3600000;
const STD_MS = 8 * HOUR;

const fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" });
function offsetMs(utcMs) {
  const name = fmt.formatToParts(new Date(utcMs)).find((p) => p.type === "timeZoneName").value;
  const m = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) throw new Error(`无法解析时区偏移: ${name}`);
  return (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60) * 1000;
}

// 1) 每 6 小时扫描一遍，找出偏移发生变化的区间
const start = Date.UTC(1900, 0, 1);
const end = Date.UTC(2036, 0, 1);
const changes = [];
let prev = offsetMs(start);
for (let t = start + 6 * HOUR; t < end; t += 6 * HOUR) {
  const o = offsetMs(t);
  if (o !== prev) changes.push([t - 6 * HOUR, t]);
  prev = o;
}
// 2) 二分细化到秒
const transitions = [];
for (const [lo, hi] of changes) {
  let a = lo;
  let b = hi;
  while (b - a > 1000) {
    const mid = Math.floor((a + b) / 2 / 1000) * 1000;
    if (offsetMs(mid) === offsetMs(a)) a = mid;
    else b = mid;
  }
  transitions.push([b, offsetMs(b)]);
}
// 首条是 1901 年初「地方平时 → +8:00」的切换：更早年代一律按 +8:00，故不保留
const kept = transitions[0][1] === STD_MS ? transitions.slice(1) : transitions.slice();
if (kept.some(([, off]) => off !== STD_MS && off !== STD_MS + HOUR)) {
  throw new Error("出现非预期的偏移值（应只有 +8:00 与夏令时 +9:00）");
}

const body = kept.map(([utc, off]) => `  [${utc}, ${off}],`).join("\n");
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
const checksum = fnv1a(body);
const wall = (utc, off) => new Date(utc + off).toISOString().slice(0, 19);
const comments = kept
  .map(([utc, off], i) => {
    const before = i === 0 ? STD_MS : kept[i - 1][1];
    const what = off > before ? "开始" : "结束";
    return ` *   ${wall(utc, before)} → ${wall(utc, off)}  夏令时${what}（墙钟时间）`;
  })
  .join("\n");

const content = `/**
 * 北京时间 UTC 偏移转换表 —— 生成物，请勿手改（回归测试会校验 SHANGHAI_TZ_CHECKSUM）。
 *
 * 生成：scripts/build-shanghai-tz.mjs，数据取自 IANA tzdb（Asia/Shanghai，规则 Shang / PRC），
 * 经 Node ${process.version}（ICU ${process.versions.icu}，tz ${process.versions.tz}）逐条定位到秒。
 *
 * 1901 年以前一律按东八区标准时 +8:00；1991 年夏令时结束后也恒为 +8:00。
 * 历年夏令时（已与公开规则核对）：1986 年自 5 月首个周日、1987–1991 年自 4 月中旬首个周日，
 * 至 9 月中旬首个周日，均在 02:00 切换；1940–1949 年多在午夜切换：
${comments}
 */
export const SHANGHAI_TZ_CHECKSUM = "${checksum}";

/** 东八区标准时偏移（毫秒） */
export const SHANGHAI_STANDARD_OFFSET_MS = ${STD_MS};

/**
 * 偏移转换点：[UTC 时刻(ms), 自该时刻起生效的偏移(ms)]，按 UTC 时刻升序。
 */
export const SHANGHAI_TRANSITIONS: ReadonlyArray<readonly [number, number]> = [
${body}
];
`;

const outPath = join(__dirname, "..", "packages", "liuyao-engine", "src", "data", "shanghaiTz.ts");
writeFileSync(outPath, content, "utf8");
console.log(`written ${outPath}`);
console.log(`transitions: ${kept.length}, checksum = ${checksum}`);
for (const [utc, off] of kept) console.log(`  ${new Date(utc).toISOString()}  -> +${off / HOUR}h`);
