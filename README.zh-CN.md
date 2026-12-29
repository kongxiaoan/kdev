<div align="center">

<img src="assets/logo.svg" width="96" alt="kdev logo">

# kdev

**会一端，就能带着 AI 做完所有移动端。业务和代码往哪走，始终你说了算。**

[English](README.md) | 简体中文

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![npm](https://img.shields.io/npm/v/@kongpingan/kdev.svg)](https://www.npmjs.com/package/@kongpingan/kdev)
![Status](https://img.shields.io/badge/status-early%20preview-orange.svg)
[![Cursor 插件](https://img.shields.io/badge/Cursor-plugin-black?logo=cursor&logoColor=white)](https://grok-build.directory/plugins/kdev)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kongxiaoan-kdev-87d78be0/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kongxiaoan-kdev-87d78be0)


</div>

你只熟悉一端，Agent 能帮你写完其他端。但写完之后，除了自己那一端，其他的基本看不懂。就连自己那一端，Agent 写多了、没了章法，也一样看不明白。代码还在越来越多，你还看得懂、管得住吗？

kdev 给 Agent 立了章法：Android、iOS、Flutter、React Native 都用同一套架构，就是你平时用的三层 + MVVM，Agent 得照着它写。换一端，你照样知道哪个类管什么、代码该去哪找。要做新功能，Agent 得先把方案给你看，你点头了它再写。

给 Agent 用的是 MCP server，Claude Code、Codex、Cursor 都能接；给你自己用的是命令行工具。

<p align="center"><img src="https://raw.githubusercontent.com/kongxiaoan/kdev/main/docs/media/demo.gif" width="900" alt="终端演示：kdev create app 生成 Android、iOS、Flutter、React Native 四端应用；kdev where 在四端找到 HomeViewModel 和 GetTipsUseCase；kdev module create payment 在每个平台加模块；kdev build 打包 Android 应用"></p>

试一下（需要 Node.js 22+）：

```bash
npm install -g @kongpingan/kdev
kdev create app
```

> **状态：早期预览版（0.6）。** `kdev create app`、`kdev module`、`kdev build`、`kdev where`、`kdev analyze`、`kdev spec check`、`kdev check`、`kdev doctor` 和 MCP 服务已经能用。`kdev --help` 里的其他命令还在计划中，运行时会提示尚未实现。文档站：[kongxiaoan.github.io/kdev](https://kongxiaoan.github.io/kdev/)。设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 它要解决的问题

你是写 Android 的，让 Agent 加了个 iOS 功能，跑起来没问题。过两周出了 bug，你打开 iOS 工程，不知道从哪个文件看起。这时候一般会卡在三件事上，kdev 就管这三件：

1. **代码看不懂。**
   每一端的分层和类名都一样。你在 Android 上怎么看 `ViewModel → UseCase → Repository`，在 iOS 上就怎么看。Swift 语法不熟没关系，业务规则在 UseCase 里，去那儿看就行。

2. **地方找不到。**
   敲一句 `kdev where OrderListViewModel`，这个类在每一端的哪个文件，全列出来。测试用例也能这么找。

3. **写完才发现方向不对。**
   Agent 动手之前得先交方案：哪些用现成的、哪些要新建、分几层、测什么。kdev 先查一遍合不合架构，再给你看。你觉得不对就让它改，这时候代码还没写，改起来不费事。

<p align="center"><img src="assets/diagrams/compare.zh-CN.svg" width="860" alt="没有 kdev 时，同一个需求在 iOS 和 Android 上类名各不相同；用了 kdev，每个类一一对应"></p>

同一个需求在四个平台上生成出来的样子：分层和类名完全一致，测试目录和源码目录一一对应。

<p align="center"><img src="assets/diagrams/tree.all.svg" width="100%" alt="Android、iOS、Flutter、React Native 上订单功能的目录结构"></p>

## 五分钟学会这套架构

kdev 建立在「三层架构 + MVVM」之上。没接触过也没关系，先记住下面这些就能上手：

<p align="center"><img src="assets/diagrams/layers.svg" width="480" alt="同心圆：Presentation 和 Data 都依赖中间的 Domain"></p>

1. **Domain 是核心**：业务实体、业务规则（UseCase）和数据接口（Repository）。它不依赖任何其他层。
2. **Presentation 和 Data 在外圈**：都依赖 Domain，彼此不引用。Data 负责*实现* Domain 定义的接口。
3. **需要几层就用几层**：没有业务规则的列表页不需要 UseCase，ViewModel 直接调 Repository。

一次用户操作沿着 `Screen → ViewModel →（UseCase）→ Repository → DataSource` 往里走，数据再原路返回。看类名的后缀就知道它在哪一层，所有平台都一样。

**[阅读完整指南 →](docs/guide/architecture.zh-CN.md)** 用一个需求从头走到尾，带 Kotlin、Swift、Dart、TypeScript 代码，还讲了测试、依赖注入、背后的设计原则和常见疑问。

## 安装

> kdev 是早期预览版：`create app`、`module`、`build`、`where`、`analyze`、`spec check`、`check`、`doctor` 和 `mcp` 已经能用，`kdev --help` 里的其他命令还没有实现。

需要 **Node.js 22 或更高版本**。

### 方式一：安装 npm 包

```bash
npm install -g @kongpingan/kdev
kdev --version
```

用 pnpm 的话：`pnpm add -g @kongpingan/kdev`。不想安装、只跑一次：`npx @kongpingan/kdev --help`。

包名带 scope，是因为 npm 上的 `kdev` 已经被别人占用了；装好后敲的命令仍然是 `kdev`。

升级：`npm update -g @kongpingan/kdev` · 卸载：`npm uninstall -g @kongpingan/kdev`

### 方式二：下载源码构建

适合参与开发，或者想试用 `main` 上的最新代码。还需要先装好 [pnpm](https://pnpm.io/zh/installation)。

```bash
git clone https://github.com/kongxiaoan/kdev.git
cd kdev
pnpm install
pnpm build

# 不安装，直接运行
pnpm kdev --help

# 或者把 kdev 链接到全局，指向这份源码
cd packages/cli && npm link
kdev --version
```

拉取新代码后，重新执行 `pnpm install && pnpm build`，链接的 `kdev` 会直接用上新代码。取消链接：`npm unlink -g @kongpingan/kdev`。

### 把 MCP server 加到你的 Agent 里

kdev 自带一个 MCP server（`kdev mcp`），AI Agent 接上以后可以分析需求、在所有平台上定位代码、创建项目。用上面任一方式装好 kdev 后，把它加到你的 Agent 里。没有全局安装的话，把 `kdev mcp` 换成 `npx -y @kongpingan/kdev mcp`（JSON / YAML / TOML 配置里写 `command` 为 `npx`，`args` 为 `["-y", "@kongpingan/kdev", "mcp"]`）。

**Claude Code**

```bash
claude mcp add --scope user kdev -- kdev mcp
claude mcp list        # 确认：显示 kdev ✓ Connected
```

由 kdev 创建的项目自带 `.mcp.json`，在这些项目里打开 Claude Code 会提示启用 kdev。

**Codex**

```bash
codex mcp add kdev -- kdev mcp
codex mcp list         # 确认：列表里有 kdev
```

或者写进 `~/.codex/config.toml`：

```toml
[mcp_servers.kdev]
command = "kdev"
args = ["mcp"]
```

**Cursor（Grok Build）**：把这个仓库作为插件安装。插件用 `npx` 启动 MCP 服务，不需要全局安装 kdev。

```bash
grok plugin install kongxiaoan/kdev
```

或者在 `~/.cursor/mcp.json` 里加上 `kdev`（保留原有的条目）：

```json
{
  "mcpServers": {
    "kdev": { "command": "kdev", "args": ["mcp"] }
  }
}
```

**DeepSeek Harness（dsh）**：存成 `kdev.cordis.yml`，然后运行 `dsh web --patch "$PWD/kdev.cordis.yml"`。想一直生效，就把这段 `insert` 合并进 `$DSH_HOME/cordis.patch.yml`（不要直接覆盖那个文件）。

```yaml
- insert:
    - id: kdev
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: kdev
        transport: stdio
        command: kdev
        args: ["mcp"]
        env: {}
        cwd: !!js process.cwd()
```

**WorkBuddy**：在 `~/.workbuddy/.mcp.json` 的 `mcpServers` 里加上 `kdev`（保留原有的条目），然后重启 WorkBuddy。

```json
{
  "mcpServers": {
    "kdev": { "command": "kdev", "args": ["mcp"] }
  }
}
```

**其他 MCP 客户端**：`kdev mcp config generic` 打印通用配置；`kdev mcp config <claude|codex|deepseek|workbuddy> [--npx]` 打印某个客户端的配置。kdev 只打印配置，不会去改你客户端的配置文件。

接好后问 Agent「你有哪些 kdev 工具？」确认一下。更多说明见 [docs/MCP.md](docs/MCP.md)。

## 创建第一个项目

```bash
kdev doctor      # 可选：看看 JDK、Android SDK、Xcode、Flutter 装好没有
kdev create app
```

kdev 会问几个问题，然后生成一个项目，每个平台一个 App：

```
? App name                                      My Shop
? App ID (Android package name / iOS bundle id) com.example.myshop
? Project directory                             my-shop
? Platform                                      Android (Kotlin, Jetpack Compose)
? Initialize a git repository?                  Yes
```

选平台时可以只选一个（默认 Android），也可以选「All platforms」（全部平台）或「Choose several…」（选几个）。

不想回答问题，可以直接传参数：`kdev create app --name "My Shop" --app-id com.example.myshop --platforms android --yes`（`--platforms` 也可以写成逗号分隔的列表，或者 `all`）。

- 各平台的代码来自 npm 上的模板包（`@kongpingan/kdev-template-android`、`-ios`、`-flutter`、`-rn`），做法和 Capacitor 的原生平台包一样。从源码运行时，kdev 直接用仓库里的 `templates/`。
- Flutter 和 React Native 先用官方脚手架生成原生工程（`flutter create`、React Native Community CLI），所以需要先装好这些工具；iOS 用 [XcodeGen](https://github.com/yonaskolb/XcodeGen) 生成 Xcode 工程。
- 每个项目自带一个小的 `home` 功能，从头到尾演示这套架构，并带测试。
- 每个平台生成时用的 SDK、工具链和依赖版本都记录在 `kdev.json` 里。当前选用的版本见 [docs/VERSIONS.md](docs/VERSIONS.md)。

## 拆分模块

项目变大以后，可以拆成工程级模块。一条命令就会在每个平台上创建模块，并接入各自的 App：

```bash
kdev module create payment     # 在 kdev.json 所在目录或任意子目录运行
kdev module list
kdev module remove payment     # 解除接入并删除（会先确认）
```

| 平台 | 模块形态 | 接入位置 |
|---|---|---|
| Android | Gradle library `apps/android/payment/` | `settings.gradle.kts`、`app/build.gradle.kts` |
| iOS | Swift Package `apps/ios/Modules/Payment/` | `project.yml`（XcodeGen 的 packages、App 依赖、scheme 测试） |
| Flutter | Dart package `apps/flutter/packages/payment/` | `pubspec.yaml` 的 path 依赖 |
| React Native | 本地包 `apps/rn/modules/payment/` | `package.json` 的 `file:` 依赖 |

在项目之间共享模块：`kdev module pack payment --out ~/kdev-modules`，然后在另一个项目里 `kdev module add ~/kdev-modules/payment`（也支持 git 地址和 npm 包）。App ID、包路径和 npm scope 会自动换成新项目的。模块都记录在 `kdev.json` 里。

## 打包

`kdev build` 用各平台自己的工具（Gradle、`xcodebuild`、`flutter build`）打包，并把产物复制到 `build/kdev/<平台>/<debug|release>/`：

```bash
kdev build --platform android                  # debug apk
kdev build --platform all --release            # 所有平台
kdev build --platform android,rn --release --type aab
kdev build --platform all --release --type android=aab,ios=ipa,flutter=aab,rn=aab
kdev build --platform ios --dry-run            # 只打印要执行的命令
```

| 平台 | 包类型（第一个是默认） |
|---|---|
| Android | `apk`、`aab` |
| iOS | `archive`、`ipa` |
| Flutter | `apk`、`appbundle`（`aab`）、`ipa` |
| React Native | `apk`、`aab`（Android），`ipa`（iOS） |

不传 `--platform` 时，kdev 会问你打哪个平台（一个、几个或全部）。默认打 debug 包。

**release 包只用你自己的签名。** kdev 不生成、不下载、不保存签名密钥，也不会退回去用 debug 密钥：

- **Android，以及 Flutter、React Native 的 Android 部分**：在 Gradle 工程旁边放一个 `keystore.properties`（`apps/android/`、`apps/flutter/android/`，Flutter 习惯的 `key.properties` 也认，或 `apps/rn/android/`），写上 `storeFile`、`storePassword`、`keyAlias`、`keyPassword`；或者设置环境变量 `KDEV_ANDROID_KEYSTORE`、`KDEV_ANDROID_KEYSTORE_PASSWORD`、`KDEV_ANDROID_KEY_ALIAS`、`KDEV_ANDROID_KEY_PASSWORD`。kdev 用 Android Studio「Generate Signed Bundle / APK」同样的方式把密钥交给 Gradle，走环境变量、不进命令行，所以不用改任何构建脚本，也能覆盖 Flutter 和 React Native 脚手架里 release 默认用的 debug 密钥。
- **iOS**：用你 Keychain 和 Xcode 里已有的证书和描述文件。在 `project.yml` 里设置 `DEVELOPMENT_TEAM`（Flutter 和 React Native 在 Xcode 里设置），或者用环境变量 `KDEV_IOS_TEAM_ID`。导出 `ipa` 时，release 用 `app-store-connect`，debug 用 `debugging`；其他方式用 `--export-options <plist>` 传自己的配置；加 `--allow-provisioning-updates` 可以让 Xcode 用你的 Apple 账号获取描述文件。

缺东西时（工具、签名、React Native 没有 `npm install`），kdev 会在开始构建之前一次列出所有问题。生成的项目已经把 `*.jks`、`*.keystore`、`keystore.properties`、`key.properties`、`*.p12`、`*.mobileprovision` 和 `build/` 排除在 git 之外。

> **还没在真机 Mac 上验证：** iOS 打包（原生 iOS、Flutter `ipa`、React Native `ipa`）目前只有测试检查生成的 `xcodebuild` / `flutter` 命令，还没有在装了 Xcode 的 Mac 上完整跑过。如果你试了，欢迎在 [Discussions](https://github.com/kongxiaoan/kdev/discussions) 或 issue 里反馈结果。

## 检查写完的代码

Agent 写完一个功能后，`kdev check` 告诉你它有没有守住架构、有没有照方案写，四端一次查完：

```bash
kdev check          # 在项目里任何目录都能跑，有错误时退出码为 1
kdev check --strict # 多写了方案外的东西也算错误
kdev check --approved <commit> # 严格模式，和你批准过的那次提交里的 spec 对比
kdev check --json
```

| 能查出什么 | 例子 |
|---|---|
| 跳层 | `presentation uses TipLocalDataSource, which is data`，带文件和行号 |
| 放错地方、名字含糊 | `UseCase` 放进了 `presentation/`，或者起名叫 `TipManager` |
| 抄近路用别的功能 | 直接用别的功能的 `RepositoryImpl`，而不是它的 `Repository` |
| 漏写 | spec 里有的类或测试用例，iOS 上没有 |
| 方案里没有的东西（警告，加 `--strict` 算错误） | 多出来的 UseCase、Repository、DataSource 或 Screen |

加上 `--strict`，多写的每一样都得你点头。你批准方案后先把 spec 提交进 git，再让 Agent 写代码：多出方案外的东西会报错，spec 和最近一次提交不一致也会报错，所以 Agent 没法靠改 spec 蒙混过去。但 Agent 要是自己把改过的 spec 提交了，还是能通过，所以在 CI 里请用 `--approved` 加上你批准的那次提交。这个提交号要放在 Agent 改不到的地方，比如 CI 变量，批准新方案时再更新。

它只看文件位置和你项目里自己的类名，不用编译。它不查第三方库的引用，也判断不了代码对不对，那要靠测试和你自己 review。

## 让 AI Agent 直接用

`kdev mcp` 是一个 MCP server。Codex、Claude Code、DeepSeek Harness、WorkBuddy 等 Agent 接上以后，可以结合现有项目分析需求、给出经过检查的方案，还能自己创建项目、查约定、在所有平台上定位一个类，检查命名和写完的代码。各个 Agent 的接入方式见 [安装 → 把 MCP server 加到你的 Agent 里](#把-mcp-server-加到你的-agent-里)。

每个生成的项目也自带 `AGENTS.md`（根目录和每个平台各一份）、`CLAUDE.md` 和 `.mcp.json`，Agent 一打开项目就知道规则和命令。详见 [docs/MCP.md](docs/MCP.md)。

### Glama

kdev 已收录在 Glama：可以在那里查看它提供的工具和质量评分，也可以用 MCP Inspector 在线试用。

[![kongxiaoan/kdev MCP server](https://glama.ai/mcp/servers/kongxiaoan/kdev/badges/card.svg)](https://glama.ai/mcp/servers/kongxiaoan/kdev)

## 设想中的用法

```bash
# 创建多端移动项目：各平台结构和命名一致
kdev create app --name Shop --app-id com.example.shop --platforms android,ios,flutter,rn

# 新建模块，或引入已有模块
kdev module create payment
kdev module add @acme/kdev-module-login

# 用一句话描述需求：Agent 判断要用几层，给出结构和命名，确认后生成
kdev plan "订单列表页，支持下拉刷新和按状态筛选"

# 打包所有平台；装到连着的手机上；发布一个测试包
kdev build --platform all --release
kdev run --device
kdev publish --channel testflight

# 从任意文件或类名，找到它的上下游和测试
kdev related OrderListViewModel

# 在所有平台上只跑某一条测试用例
kdev test shows_orders_after_refresh

# 查一个类在各平台的位置
kdev where OrderListViewModel
```

直接运行 `kdev`、不带参数，会进入引导模式，一步步提示，不用记参数。

## 核心约定（一句话版）

- **移动端**：三层（presentation / domain / data）加 MVVM，按功能分目录，所有平台的类名完全一致。
- **按需分级**：需求越简单，用的层越少（T0 到 T3）。层可以省，但顺序不能乱，也不能跳过。

详见 [架构指南](docs/guide/architecture.zh-CN.md) 和 [移动端约定](docs/conventions/mobile.md)。

## Agent 插件

这个仓库本身就是 Cursor（Grok Build）的插件：`.cursor-plugin/plugin.json` 是插件清单，`mcp.json` 负责启动 MCP 服务。Claude Code、Codex 等 Agent 的插件在计划中。它们都用同一个 MCP server，所以不管你用哪个 Agent，规划和生成代码的方式都一样。

## 参与贡献

见 [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)。提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)。

## 协议

[Apache-2.0](LICENSE)。
