# 塔罗秘境 · 离线 App 适配源码

本目录是塔罗抽牌网页在 Android App 内使用的离线版本，基于项目提供的 `ai-tarot-main/frontend` 修改而来。所有文件会被同步到 `android/app/src/main/assets/web/tarot/` 并打包进 APK。

## 文件说明

| 文件 | 说明 |
| --- | --- |
| `index.html` | 主页（牌阵选择、抽牌、AI 解读） |
| `four-seasons-spread.html` | 四季牌阵独立页面 |
| `style.css` | 原始样式 |
| `card-picker.js` | 78 张盲牌手动选牌/拖拽/翻牌组件（未改动逻辑） |
| `app.js` / `four-seasons.js` | 页面交互逻辑（原版；仅四季跳转改为相对路径 `four-seasons-spread.html`） |
| `tarot-cards.js` | 78 张牌完整数据与牌阵位置表（由原 `backend/tarot-data.js` 生成） |
| `local-api.js` | 离线 API 兼容层：拦截 `/api/cards`、`/api/season-status`、`/api/pentagram-status`、`/api/interpret`，在浏览器内完成牌库、校验、提示词与流式输出 |
| `ai-bridge.js` | 原生 AI 桥接：`window.aiChat(...)` → `AndroidApp.aiChat(...)` |
| `cards/card-00.webp` … `card-77.webp` | 78 张牌面图片 |

## 主要修改

- 删除后端 Express 依赖与所有 `/api/*` 网络请求；`window.fetch` 在 `local-api.js` 中被本地兼容层接管，非本地接口一律返回 404（离线模式不访问外部网络）。
- 移除每 IP / 全站 24 小时调用次数限制、并发限制、限流与倒计时展示逻辑（页面保留原样式，但不再触发）。
- 移除 `cards-notice` 区块中的联系方式/付费说明与页面底部外链；联系方式统一在 App 原生设置中。
- 新增原生调试开关支持：`AndroidApp.getTarotDebugConfig()` 返回 `{forcePentagram, forceSeason}`，由 App「设置 → 塔罗配置」控制，开启后分别跳过正五芒星时段（北京时间 23:00–02:00）与四季牌阵节气限制。
- AI 解读通过 `window.aiChat({messages, maxTokens, temperature, stream:true, onDelta})` 调用 App 内统一配置的 AI 接口，以 SSE 兼容格式回传给原页面逻辑。

## 本地测试

仓库根目录 `scripts/test-web-ui.js`（`npm run test:web`）会用 Chrome/Edge 无头模式加载打包后的资源并验证：
六爻排盘→结果→AI 解读（含别名 JSON 与纯文本降级）→历史导出；塔罗 78 张牌库→随机抽牌→翻牌→AI 流式解读；四季牌阵；两个调试开关；共 21 项。

## 版权说明

原始塔罗前端与牌面素材来自项目提供材料，未附带独立许可证；公开再分发前请确认授权或替换为你有权发布的素材。
