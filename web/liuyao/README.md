# 开元六爻 · 离线 App 适配源码

本目录是「开元六爻」网页在 Android App 内使用的离线适配版本，基于项目提供的 `liuyao-main`（MIT）修改而来。它不再作为公网多用户网站部署，而是由 Next.js 静态导出后打包进 APK 的 `assets/web/liuyao/`。

## 与原始公开版的主要差异

- **静态导出**：`next.config.mjs` 使用 `output: "export"`、`trailingSlash: true`、`basePath: "/assets/web/liuyao"`；移除了 `app/api/`、`app/admin/`、`lib/admin/`、`lib/server/` 与 Docker/环境变量配置。
- **页面链接**：内部链接改为 `/assets/web/liuyao/...` 绝对路径以配合 `basePath`；历史上「生成排盘」使用 `result/?id=...`。
- **AI 解读**：`components/ai/AiSection.tsx` 不再请求 `/api/ai/interpret`，而是调用原生注入的 `window.aiChat(...)`（见 `lib/nativeBridge.ts`）。访问口令、限流、服务端防篡改逻辑全部移除；新增容错解析：
  - 兼容 markdown 代码块、前后说明文字、结尾逗号、字段别名、`sections` 为对象、`data/result` 包装等；
  - 首次不是结构化 JSON 时重试一次；仍失败则把原文（或从残缺 JSON 中抽取的正文）分段展示；
  - 忽略 `null`、`undefined`、布尔值、纯数字等无意义返回。
- **历史导出**：若存在 `window.AndroidApp.saveTextFile`，导出改为原生写入下载目录；普通浏览器仍保留 Blob 下载。
- **联系方式**：AI 解读区的付费/微信联系信息已移除，统一放到 App 原生「设置 → 联系我」。
- **引擎**：`packages/liuyao-engine` 保持不变（含其单元测试），为排盘/装卦/四柱/规则分析核心。

## 构建（生成静态产物）

```bash
cd web/liuyao
npm ci
npm run build --workspace liuyao-engine   # 先生成 packages/liuyao-engine/dist
npm run build                             # 输出到 web/liuyao/out
```

或在仓库根目录执行一键脚本（同时同步到 Android assets）：

```bash
node scripts/build-web-assets.mjs
```

## 注意

- `out/` 目录内的 `_next/` 以下划线开头，Android aapt2 默认会忽略；`android/app/build.gradle` 已通过 `androidResources.ignoreAssetsPattern` 关闭该忽略规则。
- 原始 `public/taku19980.webp` 已移除；构建时无需任何 `.env` 或服务端环境。
- 许可证：MIT，见本目录 `LICENSE`（原始版权归原作者所有）。
