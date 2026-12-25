#!/usr/bin/env node
/**
 * 一键重建六爻网页并把 web/tarot、web/liuyao/out 同步进 Android assets。
 * 需要本机已安装 Node.js >= 22.6 与 npm。
 *
 * 用法：node scripts/build-web-assets.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const liuyaoDir = path.join(repoRoot, 'web', 'liuyao');
const isWin = process.platform === 'win32';

function run(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(' ')}  (cwd: ${path.relative(repoRoot, cwd)})`);
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const hasNodeModules = fs.existsSync(path.join(liuyaoDir, 'node_modules'));

if (hasNodeModules) {
  console.log('[web] web/liuyao/node_modules 已存在，跳过 npm ci。');
} else {
  run('npm', ['ci', '--no-audit', '--no-fund'], liuyaoDir);
}
run('npm', ['run', 'build', '--workspace', 'liuyao-engine'], liuyaoDir);
run('npm', ['run', 'build'], liuyaoDir);
run(process.execPath, [path.join(scriptDir, 'sync-assets.mjs')], repoRoot);
