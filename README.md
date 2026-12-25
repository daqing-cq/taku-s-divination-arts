# taku的术数 · taku's divination arts

一款**本地离线优先**的 Android 六爻 / 塔罗应用：原生 Android 外壳 + 内置离线网页资源，六爻与塔罗共用同一个由用户自行配置的 AI 接口。

- 应用名：`taku的术数`
- 包名：`top.taku.oracle`
- 当前版本：**v1.7**（versionCode 8）
- 系统要求：Android 7.0+（minSdk 24，targetSdk 34）
- 安装包：[release/taku的术数-v1.7.apk](release/taku的术数-v1.7.apk)（英文文件名副本：[release/taku-divination-v1.7.apk](release/taku-divination-v1.7.apk)）
- SHA-256：`515ee47ac93b8d7fec53cdba174776d88646d97c9f4f29bf933ea2c4d8b6d5ba`

> 本应用仅用于传统文化学习与娱乐参考，不构成医疗、法律、财务等专业建议。

## 界面预览

| 开屏（六爻 / 塔罗） | 设置 | AI 接口配置 | 塔罗配置（调试） |
| --- | --- | --- | --- |
| ![开屏](docs/screenshots/home.png) | ![设置](docs/screenshots/settings.png) | ![AI 接口配置](docs/screenshots/ai-config.png) | ![塔罗配置](docs/screenshots/tarot-config.png) |

| 官方网站 | 联系我 | 塔罗 | 六爻 AI 解读 |
| --- | --- | --- | --- |
| ![官方网站](docs/screenshots/websites.png) | ![联系我](docs/screenshots/contact.png) | ![塔罗](docs/screenshots/tarot-home.png) | ![六爻 AI 解读](docs/screenshots/liuyao-result-ai.png) |

## 功能特性

### 开屏首页
- 中间分割线：左侧「六爻」（白底 + 青/橙卦爻），右侧「塔罗」（深紫黑底 + 金/紫星光），配色分别与两个网页保持一致。
- 点击左侧或右侧任意位置：从**点击位置圆形展开**至全屏，随后进入六爻排盘 / 塔罗抽牌界面。
- 底部正中为深黑蓝色圆形设置按钮（米白齿轮，骑在分界线上）。

### 六爻（开元六爻离线版）
- 逐爻手动排卦、自动装卦、四柱/旬空/月破/节气换算、规则分析、历史卦象（查看/删除/清空/导入/导出 JSON）。
- AI 解读使用本地容错解析：兼容字段别名、markdown 代码块、结尾逗号、缺少字段；模型直接返回纯文本时自动分段展示，不再因“格式校验失败”不可用。
- AI 取用神：填写了所问事项时，AI 会先根据问题本身判断应取何用神（六亲/世爻，可结合伏神、变卦用神与主次用神）并说明理由，再以该用神为主线解读；引擎按类别预选的用神仅作参考。未填写问题时沿用类别用神。
- 返回逻辑：手动排卦、生成排盘（含连续多次结果）、历史卦象等任意子页面按系统返回键均**直接回到六爻主页**；在六爻主页再返回则退出到 App 开屏首页。

### 塔罗（离线版）
- 牌阵：单张、时间三张、选择二选一、大十字、爱情十字、未来恋人、满月之旅、凯尔特十字、正五芒星，以及四季牌阵独立页面。
- 78 张盲牌拖拽/点选、随机抽牌、翻牌、AI 流式解读、再次占卜。
- 无每 24 小时限次；四季牌阵与正五芒星的时间规则可在「设置 → 塔罗配置」中开启调试开关。

### 设置
- **塔罗配置**：两个调试开关「全天开放“正五芒星牌阵”」「开启“四季牌阵”」，即时保存生效。
- **AI 接口配置**：供应商名字、Base URL、API Key、模型 ID、API 格式（`anthropic` / `chat completions` / `responses`）；支持「测试连接」与「保存配置」；六爻与塔罗共用这一份配置。
- **联系我**：微信 / QQ 快捷复制、二维码添加、QQ 快捷跳转（默认浏览器）。
- **官方网站**：开元六爻、塔罗秘境、`taku的个人主页` 三个入口（小号纯文本域名，无下划线），由系统默认浏览器打开。

## AI 接口

App 仅在你点击 AI 解读 /「测试连接」时联网请求你填写的 Base URL；不会上传配置到任何第三方服务器。

| API 格式 | 自动拼接的请求路径 | 说明 |
| --- | --- | --- |
| `anthropic` | Base URL 后加 `/v1/messages`（已以 `/v1` 结尾则加 `/messages`；已含 `/v1/messages` 则原样使用） | `x-api-key` + `anthropic-version: 2023-06-01`，system 单独字段 |
| `chat completions` | Base URL 后加 `/chat/completions`（已含则原样使用） | `Authorization: Bearer <API Key>` |
| `responses` | Base URL 后加 `/responses`（已含则原样使用） | `Authorization: Bearer <API Key>`，system 映射为 `instructions` |

示例（以各供应商文档为准）：

- Anthropic：Base URL `https://api.anthropic.com`，格式 `anthropic`。
- OpenAI：Base URL `https://api.openai.com/v1`，格式 `chat completions` 或 `responses`。
- DeepSeek：Base URL `https://api.deepseek.com/v1`，格式 `chat completions`，模型 `deepseek-chat`。
- 自建 / 中转接口：填写最终 Base URL（通常以 `/v1` 结尾）；允许 `http://` 与 `https://`；Base URL 不允许包含查询参数、片段或内嵌账号密码。

## 目录结构

```text
.
├─ android/                         # Android Gradle 工程（可直接构建）
│  ├─ gradlew / gradlew.bat         # Gradle Wrapper（Gradle 8.9）
│  ├─ gradle/wrapper/
│  └─ app/
│     ├─ build.gradle               # 可选发布签名（环境变量 / gradle.properties）
│     └─ src/
│        ├─ main/                   # Java 源码、资源、内置离线网页资源
│        │  └─ assets/web/          # 构建 APK 时使用的最终网页资源
│        └─ test/                   # Robolectric 自动化测试 + 原生界面渲染测试
├─ web/
│  ├─ liuyao/                       # 修改后的开元六爻 Next.js 源码（静态导出 + 原生 AI 桥接）
│  └─ tarot/                        # 离线化塔罗前端源码（local-api.js + ai-bridge.js）
├─ scripts/
│  ├─ build-web-assets.mjs          # 重建六爻网页并同步到 Android assets
│  ├─ sync-assets.mjs               # 仅同步 web/ → android assets
│  └─ test-web-ui.js                # Chrome 无头网页功能测试（24 项）
├─ docs/screenshots/                # README 使用的界面截图
├─ release/                         # v1.7 APK 与校验和
├─ licenses/liuyao-LICENSE.txt      # 开元六爻 MIT 许可证
├─ CHANGELOG.md
├─ SECURITY.md                      # 安全模型、审计记录、已知限制
├─ THIRD_PARTY_NOTICES.md
└─ README.md
```

## 从源码构建

### 1. Android APK（仓库已自带构建好的网页资源，可直接构建）

环境要求：JDK 17、Android SDK（platform `android-35`、build-tools `35.0.0`）。

```bash
cd android
# 方式一：设置 ANDROID_HOME / ANDROID_SDK_ROOT 环境变量
# 方式二：创建 android/local.properties（已被 .gitignore 忽略）
#   sdk.dir=/path/to/Android/Sdk

# Windows: gradlew.bat assembleDebug     Linux/macOS: ./gradlew assembleDebug
./gradlew assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

发布构建（可选签名）：在 `~/.gradle/gradle.properties` 或环境变量中提供：

```properties
RELEASE_STORE_FILE=/absolute/path/to/your-release.jks
RELEASE_STORE_PASSWORD=your-store-password
RELEASE_KEY_ALIAS=your-key-alias
RELEASE_KEY_PASSWORD=your-key-password
```

```bash
./gradlew assembleRelease
# 产物：android/app/build/outputs/apk/release/app-release.apk
```

- 未提供上述签名配置时，`assembleRelease` 仍可执行，但产物为未签名 APK（`app-release-unsigned.apk`）。
- 仓库**不包含**任何签名密钥（`.jks` / `.keystore` 已被 `.gitignore` 忽略），请勿把密钥和密码提交到 GitHub。
- `release/taku的术数-v1.7.apk` 为 Release 签名构建（已开启 release 签名，未开启 debuggable；签名密钥不包含在仓库中）；自行构建时需在 `~/.gradle/gradle.properties` 或环境变量配置 `RELEASE_STORE_*` 后执行 `assembleRelease`，使用不同密钥签名后无法直接覆盖安装已有版本（需先卸载）。
- Windows 提示：`android/gradle.properties` 已设置 `android.overridePathCheck=true`，因此工程放在包含中文/非 ASCII 字符的路径下也能构建 APK；但 Robolectric 单元测试在非 ASCII 路径下可能报 `ClassNotFoundException`，此时请把工程复制到纯 ASCII 路径（例如 `C:\dev\taku`）或直接依赖 GitHub Actions CI 运行测试。

### 2. 重新构建网页资源（可选）

仓库的 `android/app/src/main/assets/web/` 已包含与 v1.7 一致的构建产物，直接构建 APK 无需 Node。修改网页源码后：

```bash
# 需要 Node.js >= 22.6 与 npm
node scripts/build-web-assets.mjs
```

该脚本会：安装 `web/liuyao` 依赖（如缺少 `node_modules`）→ 编译 `liuyao-engine` → `next build` 静态导出 → 将 `web/liuyao/out` 与 `web/tarot` 同步到 Android assets（自动排除 `README.md` 等非运行文件）。

> 打包注意：Next.js 的 `_next` 目录以下划线开头，Android aapt2 默认会忽略 `<dir>_*`。`android/app/build.gradle` 已重写 `androidResources.ignoreAssetsPattern` 以把 `_next` 打入 APK，请勿删除该配置。

### 3. 自动化测试

```bash
# Android：Robolectric（17 项功能 + 3 项原生渲染截图 = 20 项）
cd android
./gradlew testDebugUnitTest

# 网页：Chrome/Edge 无头浏览器（21 项，需本机浏览器）
cd scripts
npm install
npm run test:web
# 找不到浏览器时设置 CHROME_PATH=/path/to/chrome-or-edge
```

## 隐私与离线模式

- 六爻、塔罗网页、78 张牌面图片与全部界面资源均内置在 APK 中；WebView 只访问 `appassets.androidplatform.net` 内置资源域，外部请求与外部跳转均被拦截。
- 仅以下用户主动操作会联网：
  1. 点击 AI 解读 /「测试连接」——由原生层直接请求你配置的 AI Base URL；
  2. 点击官方网站或「点此跳转至QQ」——交给系统默认浏览器。
- 六爻历史保存在 WebView 本地存储；AI 配置与塔罗调试开关保存在本机 SharedPreferences；应用只有一个 `INTERNET` 权限，`allowBackup=false`，无统计、广告或追踪 SDK。
- AI API Key 保存在 App 私有存储中（未加密），AI 配置页已禁止截屏/录屏；已 root 设备仍可能读取本地数据。
- 详细安全模型、v1.6 审计修复、v1.7 说明与已知限制见 [SECURITY.md](SECURITY.md)。

## 版本记录

见 [CHANGELOG.md](CHANGELOG.md)。当前 `v1.7` 为六爻 AI 解读按所问事项自行取用神版本：填写问题后 AI 先判断应用何用神并说明理由，不再强制沿用所选类别用神；未填写问题时保持类别用神逻辑。

## 第三方组件与使用声明

- 六爻部分基于 **开元六爻**（MIT，许可证见 `web/liuyao/LICENSE` / `licenses/liuyao-LICENSE.txt`），并修改为离线静态导出 + 原生 AI 桥接。
- 塔罗前端、牌面图片、应用图标、联系方式与二维码图片来自本项目提供的本地素材；**公开发布前请确认你拥有这些素材、图标、联系方式与站点域名的发布授权**。若 Fork 本项目，请替换为你自己的联系方式、二维码、站点与素材。
- 其他第三方依赖与许可证说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 除 `web/liuyao` 保留的 MIT 许可证外，本仓库根目录尚未指定统一的开源许可证；如公开发布，请按你的意愿补充根目录 `LICENSE` 文件。

## 上传到 GitHub

```bash
cd taku-s-divination-arts-main    # 本目录（仓库名可自行修改）
git init
git add .
git commit -m "Release v1.7: taku's divination arts Android app"
git branch -M main
git remote add origin https://github.com/<your-account>/<your-repo>.git
git push -u origin main
```

`.gitignore` 已排除构建产物、`node_modules`、`.next`、`local.properties`、keystore 与测试临时输出；`release/` 下的 v1.7 APK 会随仓库提交（如不想把二进制放进 Git，可在 `.gitignore` 中忽略 `release/*.apk`，改为上传到 GitHub Releases）。
