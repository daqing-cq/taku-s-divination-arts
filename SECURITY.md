# 安全说明与审计记录

## 支持版本

| 版本 | 状态 |
| --- | --- |
| 1.7 | 当前版本，包含 v1.6 审计修复与六爻 AI 取用神逻辑调整 |
| 1.6 | 历史版本，已包含下列审计修复 |
| ≤ 1.5 | 历史版本，建议升级到 1.7 |

## 报告问题

如发现安全问题，请优先通过 GitHub 仓库的私密安全通告（Security Advisories）或 App 内「设置 → 联系我」私下反馈，不要在公开 Issue 中粘贴 API Key、签名密钥或未修复漏洞细节。

## 安全模型（本地优先）

- **网络**：仅 `android.permission.INTERNET`。除用户主动触发 AI 解读/「测试连接」以及通过系统默认浏览器打开官网/QQ 链接外，不发起网络请求。
- **WebView 隔离**：只加载 `https://appassets.androidplatform.net/assets/web/` 本地资源（`shouldInterceptRequest` 从 APK assets 读取；其他域一律返回 404）；`shouldOverrideUrlLoading` 拦截所有非本地跳转；本地 HTML 附带 CSP（`default-src 'self'`、`frame-src 'none'`、`object-src 'none'`、`base-uri 'self'` 等）。
- **文件访问**：`setAllowFileAccess(false)`；`setAllowContentAccess(true)` 仅用于读取系统文件选择器返回的 `content://` JSON；`setAllowFileAccessFromFileURLs(false)` / `setAllowUniversalAccessFromFileURLs(false)`。
- **导出**：六爻历史 JSON 通过 JS Bridge 写入系统「下载/六爻塔罗」目录（Android 10+，MediaStore）或 App 私有外部下载目录（Android 7–9），文件名经过非法字符与 `.`/`..` 清洗。
- **组件导出**：仅 `MainActivity` 导出（launcher）；其余 Activity 全部 `exported=false`；无深度链接、`Intent` 入参、`FileProvider`、`BroadcastReceiver`、`Service`。
- **备份与调试**：`android:allowBackup="false"`；Release 包不开启 WebView 调试；AI 接口配置页加入 `FLAG_SECURE`，禁止截屏/录屏。
- **数据存储**：六爻历史在 WebView LocalStorage；AI 配置与塔罗调试开关在本机 `SharedPreferences`（应用私有目录）。API Key 以明文保存在应用私有 `SharedPreferences` 中，未加密；已 root 的设备或具备系统级权限的恶意软件仍可能读取。
- **密钥**：仓库不包含任何发布签名密钥/密码；`android/app/build.gradle` 仅通过环境变量或本机 `~/.gradle/gradle.properties` 读取可选发布签名配置。
- **渲染安全**：六爻页面使用 React 文本渲染；塔罗页面 AI 文本与错误信息使用 `textContent` 或 `escapeHtml`；AI 返回不会被当作 HTML 执行。未发现可利用的 XSS 路径。
- **AI 请求**：由原生层 `HttpURLConnection` 发起，关闭自动重定向（避免 API Key 被转发到未知地址）；非流式响应 ≤ 约 1MB，流式单行 ≤ 100 万字符、累计 ≤ 200 万字符；错误信息长度截断；TLS 使用系统默认校验。

## v1.6 审计发现与修复

| # | 问题 | 影响 | 处理 |
| --- | --- | --- | --- |
| 1 | 自定义 `WebChromeClient` 未处理 JS `alert`/`confirm` | 历史页「全部清空」确认框可能不显示或确认无效 | 实现 `onJsAlert`/`onJsConfirm` 原生对话框并正确回传 `JsResult` |
| 2 | `setAllowContentAccess(false)` | 部分设备上文件选择器选中的 `content://` JSON 无法读取，导入失效 | 允许 content 访问；文件访问、外部导航/资源/CSP 限制保持不变 |
| 3 | 流式 AI 输出无累计上限 | 异常或恶意服务端可无限输出导致内存耗尽/闪退 | 非流式 1MB、流式单行 100 万字符、累计 200 万字符上限，超限报错 |
| 4 | `WebAssetServer` 无扩展名回退时重复打开流未关闭 | 极少数路径下资源流泄漏 | 单次打开候选文件并直接复用 |
| 5 | Base URL 可包含 query/fragment/内嵌凭据 | 路径拼接异常或凭据误写入 | 校验时拒绝；3xx 仅提示不跟随 |
| 6 | AI 配置页允许截屏 | API Key 可能被截屏/录屏泄露 | 加入 `FLAG_SECURE` |
| 7 | 导出使用 Activity Context、未拦截 `.`/`..` | 生命周期边界/异常文件名 | 改用 Application Context，并拦截 `.`/`..` |
| 8 | 六爻原文兜底可能展示 `null`/纯数字 | 无意义输出 | 识别并忽略无意义返回值，提示重试 |

审计未发现可被远程利用的高危漏洞；无任何第三方统计、广告、远程代码加载或硬编码密钥。

## v1.7 说明

- 六爻 AI 解读在用户填写所问事项时，由模型先根据问题判断用神再解读；该调整仅涉及前端提示词与结果展示，不改变权限、网络访问、本地存储与 AI 请求协议。
- AI 返回仍按纯文本/结构化宽松解析后以 React 文本渲染，不执行 HTML；其余安全模型与 v1.6 一致。

## 已知限制与设计取舍

- **AI 接口由用户提供**：Base URL、返回内容与可用性由用户填写的服务决定；应用不内置任何公共 AI Key。AI 请求会把卦象/牌面/问题文本发送到该服务，请自行评估隐私。
- **允许 HTTP**：`usesCleartextTraffic=true` 是为了兼容 `http://` 自建/局域网 AI 接口；如只使用 HTTPS 服务，可在 `AndroidManifest.xml` 关闭 `usesCleartextTraffic`（注意这会使 HTTP Base URL 不可用）。
- **API Key 明文存储**：为避免引入额外依赖，使用系统私有 SharedPreferences；如威胁模型包含已 root 设备，请自行接入 Android Keystore 加密存储。
- **无调用次数限制**：符合本地个人部署定位；请自行在 AI 供应商侧设置额度上限。
- **WebView 版本**：应用最低支持 Android 7.0（API 24），实际渲染与 JS 能力依赖设备系统 WebView（建议保持 WebView 更新）。
- **闪退类问题**：审计范围内未发现必然导致闪退的路径；但任何 Android 应用都无法保证在所有厂商 ROM/WebView 组合上零崩溃。本仓库的 CI/本地测试覆盖 Robolectric 层，真机兼容性仍建议安装 APK 后实测。
- **签名密钥**：正式版 APK 的签名密钥未上传到本仓库；若要发布自动更新，请妥善离线保存你自己的 keystore 与密码。
