# 第三方组件与素材声明

本项目包含或改编自以下第三方作品/素材；公开发布前请确认你拥有相应内容的发布授权，并遵守其许可证。

## 1. 开元六爻（六爻网页与引擎）

- 位置：`web/liuyao/`、`android/app/src/main/java/top/taku/oracle/` 中与之交互的原生桥接、`android/app/src/main/assets/web/liuyao/`
- 来源：项目提供的本地素材 `liuyao-main`
- 许可证：**MIT**（见 `web/liuyao/LICENSE` 与 `licenses/liuyao-LICENSE.txt`）
- 本项目修改：移除管理后台/服务端 API，改为 Next.js 静态导出（`basePath=/assets/web/liuyao`）；移除访问口令、限流及严格 JSON 报错逻辑；AI 解读改由原生桥接调用用户自配置接口；历史导出改由原生桥接写入下载目录；移除公开版联系方式展示。

## 2. 塔罗前端与牌面数据

- 位置：`web/tarot/`、`android/app/src/main/assets/web/tarot/`
- 来源：项目提供的本地素材 `ai-tarot-main/frontend`
- 本项目修改：移除后端 Express 依赖，新增 `local-api.js`（本地实现 `/api/cards`、`/api/season-status`、`/api/pentagram-status`、`/api/interpret` 的校验、牌库、提示词与流式输出）与 `ai-bridge.js`（原生 AI 桥接）；移除调用次数限制、联系方式区块与外部页脚链接；新增「塔罗配置」调试开关支持。
- 原始素材中未附带独立许可证文件；如计划公开再分发，请先确认原项目授权，或替换为你有权发布的牌面/文案/代码。

## 3. 应用图标、联系方式、二维码与站点信息

- 应用图标：由项目提供的 `默认.png` 生成各密度启动图标与自适应前景。
- 联系方式与二维码：`taku19980`（微信）、`1849280528`（QQ）及对应二维码图片来自项目提供的本地素材。
- 网站域名：`www.ta-ku.top`、`tarot.ta-ku.top`、`liuyao.ta-ku.top`、`qm.qq.com/q/jLzrZ8H0D8` 等来自需求。
- **若 Fork 或公开部署，请替换为你自己的联系信息、二维码、站点与图标素材，并确认素材版权。**

## 4. 主要开源依赖（构建/运行/测试）

| 组件 | 用途 | 许可证 |
| --- | --- | --- |
| Next.js 15 / React 18 | 六爻网页静态构建（`web/liuyao`，已构建产物内置于 APK） | MIT |
| Tailwind CSS / PostCSS / Autoprefixer | 六爻网页样式构建（开发依赖） | MIT |
| TypeScript | 六爻引擎与网页类型检查/编译（开发依赖） | Apache-2.0 |
| Android Gradle Plugin / Android SDK | Android 构建 | Apache-2.0 等（以 Android SDK 条款为准） |
| JUnit 4 | Android 单元测试 | Eclipse Public License 1.0 |
| Robolectric 4.13 | Android 单元测试与原生图形渲染（含其传递依赖，如 AndroidX Test） | MIT / Apache-2.0（以各组件为准） |
| playwright-core 1.66.1 | 网页无头测试（`scripts/`，开发工具，不随 APK 分发） | Apache-2.0 |
| org.json | 仅 AI 传输 JVM 测试时使用（未随 APK 分发） | JSON License（“Good, not Evil”） |

> 注：APK 运行时仅使用 Android 系统框架 API，未打包 AndroidX/第三方运行时库；上方部分依赖只存在于构建或测试阶段。测试依赖会由 Gradle/Maven 按各自许可证下载。

## 5. 免责声明

本应用及源码仅用于传统文化学习与娱乐参考；六爻/塔罗结果不构成医疗、法律、财务等专业决策建议。完整免责声明亦显示在应用相应页面与说明文档中。
