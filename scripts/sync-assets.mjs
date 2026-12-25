#!/usr/bin/env node
/**
 * 把 web/ 下的网页源码同步到 Android 工程的 assets：
 *   web/tarot  -> android/app/src/main/assets/web/tarot
 *   web/liuyao/out（需先构建）-> android/app/src/main/assets/web/liuyao
 *
 * 用法：node scripts/sync-assets.mjs
 * 可选：设置环境变量 LIUYAO_OUT_DIR 指向已构建好的 Next.js 导出目录（默认 web/liuyao/out）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const assetsRoot = path.join(repoRoot, 'android', 'app', 'src', 'main', 'assets', 'web');

const SKIP_NAMES = new Set(['README.md', '.DS_Store', 'Thumbs.db', '.gitkeep', 'taku19980.webp']);

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP_NAMES.has(entry.name) || entry.name.startsWith('.')) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      count += 1;
    }
  }
  return count;
}

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const tarotSrc = path.join(repoRoot, 'web', 'tarot');
const tarotDst = path.join(assetsRoot, 'tarot');
resetDir(tarotDst);
const tarotCount = copyDir(tarotSrc, tarotDst);
console.log(`[sync] tarot: ${tarotCount} files -> ${path.relative(repoRoot, tarotDst)}`);

const liuyaoOut = process.env.LIUYAO_OUT_DIR
  ? path.resolve(process.env.LIUYAO_OUT_DIR)
  : path.join(repoRoot, 'web', 'liuyao', 'out');
if (!fs.existsSync(path.join(liuyaoOut, 'index.html'))) {
  console.error('[sync] web/liuyao/out 不存在。请先执行：');
  console.error('       cd web/liuyao && npm ci && npm run build --workspace liuyao-engine && npm run build');
  process.exit(1);
}
const liuyaoDst = path.join(assetsRoot, 'liuyao');
resetDir(liuyaoDst);
const liuyaoCount = copyDir(liuyaoOut, liuyaoDst);
console.log(`[sync] liuyao: ${liuyaoCount} files -> ${path.relative(repoRoot, liuyaoDst)}`);
console.log('[sync] done. 现在可以运行 Android 构建：cd android && ./gradlew assembleRelease');
