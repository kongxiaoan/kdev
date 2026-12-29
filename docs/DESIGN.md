# kdev 设计

[English](DESIGN.en.md) | 简体中文

> 本文写的是目标设计。现在哪些能用，看 [README](../README.zh-CN.md) 开头的状态说明。和 [TEMPLATES.md](TEMPLATES.md)、[MCP.md](MCP.md) 不一致的地方，以那两份为准，它们写的是实际实现。

## 0. 要解决的问题

让熟悉一端的一个人，带着 AI 做完所有移动端，并且始终掌握业务和代码的走向。Agent 写的代码多到人 review 不过来，所以拆成三件事：看得懂、找得到、定得住。

| 痛点 | 现状 | kdev 的做法 |
|---|---|---|
| 1. 语言平权了，但人还是很难及时介入另一端 | 有 AI 后，不用逐一精通每种语言；但另一端的结构陌生，出问题时人接不住 | 所有端用同一套分层和类名，看懂一端就能看懂所有端 |
| 2. 同一需求在不同端被写成两种风格 | 要做一处小的人工修改，得在每一端分别找、分别猜 | 同一需求在每一端都落到同名的类、同一层；`kdev where` 列出所有端的位置 |
| 3. 开发节奏被 AI 牵着走 | AI 一次写完一大片，人不知道哪一步出了问题，也不知道该从哪开始读 | 先定结构、先写测试用例，再逐层实现（见第 6 节）；`kdev related` 从任意文件找到上下游和测试 |

统一分层和命名是手段，不是目的。所有设计都要能对应回这三点。对不上的功能，先不做。

## 1. 定位

kdev 包括四样东西：**一套架构约定、一个生成器、一个检查器、一个给 Agent 用的接口**。

只有脚手架是不够的。脚手架只在创建项目时用一次，之后代码会慢慢偏离约定，AI 写得越多，偏得越快。所以 kdev 的重点放在后三样：

- **生成**：让项目从一开始就符合约定（`create`、`add`、`apply`）。
- **检查**：让项目一直符合约定（`check`）。
- **Agent 规划**：让 AI 写代码前先按约定想清楚结构（`plan`、MCP）。
- **定位**：让人在大量代码里快速找到东西（`where`、`related`）。

## 2. 用户与命令

### 2.1 两类用户

| | 专业开发者 | 普通用户 |
|---|---|---|
| 用法 | 带参数直接调用，写进脚本和 CI | 直接运行 `kdev`，进入引导模式，一步步选 |
| 关心 | 约定、可定制、可组合 | 少报错，出错时告诉下一步怎么办 |

所以命令设计遵循三条：

- **每个命令都有引导模式。** 缺少参数时改成交互式提问，不直接报错退出；加 `--yes` 或在 CI 环境里则不提问。
- **出错要给出下一步。** 比如「没找到 XcodeGen，用 `brew install xcodegen` 安装」，而不是直接把底层工具的报错甩出来。
- **所有命令都支持 `--json`**，方便 Agent、插件和 CI 调用。

### 2.2 命令一览

命令按「名词 动词」分组。常用的几个也可以不写名词，直接用顶层简写（如 `kdev run`）。

**项目**

| 命令 | 作用 |
|---|---|
| `kdev create app` | 创建多端移动项目：输入项目名、包名，选平台（已实现） |
| `kdev upgrade` | 把项目迁移到新版本的模板和约定 |

**结构**

| 命令 | 作用 |
|---|---|
| `kdev module create <name>` | 新建一个工程级模块，所有平台同时建，并接入各平台的构建（已实现，见 [TEMPLATES.md 第 8 节](TEMPLATES.md#8-模块kdev-module)） |
| `kdev module pack <name>` | 把模块打成可共享的模块包（已实现） |
| `kdev module add <source>` | 引入已有模块：来源可以是 npm 包、git 地址或本地路径（已实现） |
| `kdev module remove <name>` | 移除模块，并清理注册代码（已实现） |
| `kdev module list` | 列出模块和它们在各平台的位置（已实现） |
| `kdev add feature <name>` | 在模块里新增功能目录和 spec |
| `kdev add screen\|usecase\|repository <name>` | 在已有功能里加一个角色，所有平台同时加 |
| `kdev apply <spec>` | 按 spec 在每个平台生成骨架（只增不删，冲突时停下） |

**运行与发布**

| 命令 | 作用 |
|---|---|
| `kdev devices` | 列出连着的真机和可用的模拟器（iOS、Android 都列） |
| `kdev run [--device <id>] [--platform ios\|android]` | 编译、安装到手机或模拟器上并启动 |
| `kdev install <包文件>` | 把已有的 apk / aab / ipa 装到手机上 |
| `kdev build [--release]` | 打包（已实现） |
| `kdev publish --channel <渠道>` | 发布：TestFlight、App Store、Google Play 内测轨道、Firebase App Distribution、蒲公英等 |

**约定与 AI**

| 命令 | 作用 |
|---|---|
| `kdev plan "<需求>"` | Agent 根据需求输出级别、结构和命名，确认后生成 |
| `kdev analyze "<需求>"` | 打印需求分析材料（架构简介、现有项目、相关代码、分析步骤、方案格式），MCP 里是 `kdev_analyze_requirement`（已实现） |
| `kdev spec check <文件>` | 检查功能 spec / 分析方案，并按平台列出要新建和修改的文件，MCP 里是 `kdev_validate_plan`（已实现） |
| `kdev where <类名或测试用例 id>` | 列出它在各平台的文件位置和所在层（已实现） |
| `kdev related <文件或类名>` | 列出它的调用链（Screen → ViewModel → UseCase → Repository → DataSource）中的上下游，以及对应的测试 |
| `kdev test [<类名>\|<用例 id>] [--platform]` | 只跑某个类或某条用例在各平台的测试 |
| `kdev check` | 检查分层、命名、依赖方向，以及代码和 spec 是否一致，MCP 里是 `kdev_check`（已实现） |
| `kdev mcp` | 启动 MCP server，把以上能力提供给任意 Agent（已实现第一批工具，见 [MCP.md](MCP.md)） |
| `kdev mcp config <client>` | 打印 Claude Code、Codex、DeepSeek Harness、WorkBuddy 等客户端的接入配置（已实现） |

**环境**

| 命令 | 作用 |
|---|---|
| `kdev doctor` | 检查 Node.js、JDK、Android SDK、Xcode、XcodeGen、Flutter 是否就绪，缺什么就提示怎么装。在项目里只查这个项目用到的平台（已实现；自动修复的 `--fix` 在计划中） |
| `kdev config` | 查看和修改配置（模型、发布渠道凭据的位置等） |

### 2.3 在项目的哪一级运行

所有针对已有项目的命令（`module`、`build`、`add`、`apply`、`where`、`related`、`check`、`test`、`analyze`、`spec check`、`upgrade`、MCP 工具），都可以在 `kdev.json` 所在目录或它下面的任意子目录里运行。kdev 会向上找到 `kdev.json`，所有路径都以那一级为准，和当前所在的目录无关。在项目之外运行时，会提示需要进入项目。

不管选了几个平台，生成的项目根目录结构都一样：`AGENTS.md`、`CLAUDE.md`、`README.md`、`.gitignore`、`.mcp.json`、`kdev.json`、`spec/`、`apps/<platform>/`。

### 2.4 功能（feature）和模块（module）的区别

- **feature** 是目录级的：`features/order/`，同一个工程里按功能分目录。
- **module** 是工程级的：Android 的 Gradle module、iOS 的 Swift Package、Flutter 的 Dart package、RN 的本地包。一个 module 可以包含多个 feature。

小项目只有一个 app module，按 feature 分目录就够了。项目变大、需要多人并行或复用时，再拆出 module。分级的思路和分层一样：按需拆，不预先拆。

### 2.5 运行与发布的实现原则

- **封装各平台的官方工具，不另造轮子。** iOS 用 `xcodebuild` 和 `xcrun devicectl`，Android 用 Gradle 和 `adb`，Flutter、RN 用各自的 CLI。kdev 负责统一入口、找设备、整理报错。
- **发布到商店时可以选用 fastlane，但不强制依赖它。** 不装 fastlane 也能打包、装真机、发到 Firebase、蒲公英这类分发渠道。
- **凭据不进项目仓库。** 签名证书、商店 API key 只记录存放位置（钥匙串、环境变量、密钥管理工具），`kdev.json` 里不放凭据的值。

## 3. 多端项目结构

```
shop/
  kdev.json                 项目配置：平台、包名、模板版本、约定版本
  AGENTS.md                 生成的，给 AI 看的约定说明
  spec/features/*.yaml      每个功能一份，各平台共用
  apps/
    ios/  android/  flutter/  rn/
```

默认把所有平台放在一个仓库。需要拆成多个仓库时，每个仓库各放一份 `spec/`，由 `kdev check` 检查它们是否一致。

## 4. 模板

### 4.1 分发

每个模板是一个 npm 包，比如 `@kongpingan/kdev-template-android`。包里有 `template.json`（模板描述和版本记录）和 `files/`（要写入的文件，带占位符），具体格式见 [TEMPLATES.md](TEMPLATES.md)。给 `kdev upgrade` 用的迁移脚本在计划中。

以后公司可以发布自己的模板（`kdev create app --template @acme/kdev-template-android`，计划中），只要通过约定检查就行。这是让各公司按自己的需要改的主要方式。

### 4.2 各平台生成策略

| 平台 | 策略 | 原因 |
|---|---|---|
| iOS | 模板 + XcodeGen 生成 `.xcodeproj` | `.pbxproj` 不适合用模板生成 |
| Android | 完整模板 | Gradle 工程结构稳定，改包名要同时改目录 |
| Flutter | `flutter create` + 覆盖层 | 跟着官方升级，kdev 只维护 lib/ 下的结构 |
| React Native | 官方 CLI + 覆盖层 | 同上 |

覆盖层模板依赖用户本机装好的官方工具，`kdev doctor` 会检查它们。

### 4.3 质量保证

目标：每天在 CI 里用每个模板生成一个项目，在各平台编译并跑测试。模板编译不过就不发布。

## 5. Agent

### 5.1 分工原则

**LLM 决定做什么，确定性的生成器负责写骨架。**

- LLM 读需求，判断级别（T0–T3）、要哪些页面、实体、UseCase，输出一份 spec。
- kdev 校验这份 spec（命名合不合规、级别和内容对不对得上），展示给用户确认。
- 确认后由生成器按模板生成骨架，不让 LLM 自由发挥目录和命名。
- 业务逻辑由开发者或任意编码 Agent 在骨架里填，AGENTS.md 告诉它规则。

这样，同一个需求无论让哪个模型来做，生成的结构都一样。

### 5.2 交互示例

```
$ kdev plan "订单列表页，支持下拉刷新和按状态筛选"

级别：T2（只读取订单，筛选在服务端完成，没有业务规则）
省略：UseCase，OrderListViewModel 直接调 OrderRepository

将在 ios、android、flutter、rn 各创建：
  presentation  OrderListScreen  OrderListViewModel  OrderListUiState  OrderListUiAction
  domain        Order  OrderRepository
  data          OrderRepositoryImpl  OrderRemoteDataSource  OrderDto  OrderMapper

spec 写入 spec/features/order.yaml
? 按此创建吗？ (Y)es / (e)dit spec / (n)o
```

### 5.3 提供方式

1. **`kdev mcp`（核心）**：用户已有的 Agent 直接调这些工具，不用另配 API key。现有工具见 [MCP.md](MCP.md)。
2. **各 Agent 的插件**（见 5.4）：把 MCP、命令和技能打包成各家的插件格式，装上就能用。
3. **生成到项目里的 `AGENTS.md`**：从约定文档派生，告诉任何 AI 分层规则、分级规则、命名表，以及新增功能前要先做需求分析。没装插件的 Agent 也能看懂。
4. **`kdev plan` 内置**：给不用编码 Agent 的人。用户在配置里填自己的模型和 key，模型提供方不写死。

### 5.4 Agent 插件

所有插件共用一个内核：`kdev mcp`，加上从约定派生出的技能说明。每个插件只是一层薄薄的适配。

| Agent | 插件内容 |
|---|---|
| Claude Code | plugin：MCP 配置 + skills（规划功能、定位代码、修复 check 报错）+ 斜杠命令（`/kdev-plan`、`/kdev-where`） |
| Codex | MCP 配置 + AGENTS.md 片段 |
| Cursor | MCP 配置 + rules |
| 其他支持 MCP 的 Agent | 通用 MCP 配置 |

规则：

- **插件不另写逻辑。** 判断、生成、检查都在 CLI 里做，插件只负责调用，这样各家 Agent 的结果一致。
- **插件版本跟随 CLI。** 插件声明它需要的最低 CLI 版本，版本不够时提示升级。
- **插件生成的内容不带 Agent 署名。** 生成的代码、commit、PR 描述里都不加「由某某 Agent 生成」之类的标记。

## 6. 开发流程：开发者控制节奏

一个功能从需求到完成，分成可以随时停下来检查的几步：

| 步骤 | 谁做 | 产物 | 开发者检查什么 |
|---|---|---|---|
| 1. 规划 | `kdev plan` | spec：级别、类、命名 | 结构对不对，层是不是多了或少了 |
| 2. 设计测试用例 | 开发者，或 Agent 起草、开发者确认 | spec 里的 `tests` | 每一层要验证什么行为 |
| 3. 生成骨架 | `kdev apply` | 所有平台的类和测试（测试先失败） | 不用细看，结构由生成器保证 |
| 4. 逐层实现 | Agent 或开发者，一次一层：data → domain → presentation | 实现代码 | 这一层的测试是否通过，代码是否满意 |
| 5. 收尾 | `kdev check` + `kdev test` | 全部通过 | 各平台是否一致 |

要点：

- **测试用例写在 spec 里，各平台共用。** 同一条用例在每个平台的测试里有同一个 id，所以「这个行为在 iOS 上过了，在 Android 上没过」一眼就能看出来。
- **一次一层。** Agent 每次只实现一层，跑过这一层的测试再进下一层。哪一层不满意，就只看、只改那一层。
- **哪一步出问题，就去那一步。** 测试失败时，失败的用例 id 直接对应到某一层的某个类，`kdev related` 再给出它的上下游。

测试的命名和位置规则见[移动端约定第 8 节](conventions/mobile.md#8-测试)。

## 7. 检查器（`kdev check`）

| 规则 | 例子 |
|---|---|
| 后缀和所在层一致 | `*ViewModel` 只能在 `presentation/` |
| 依赖方向 | domain 用到了 Dto；ViewModel 直接引用 DataSource |
| 命名 | UseCase 的动词不在动词表里 |
| 跨平台一致 | spec 里有 `GetOrderListUseCase`，但 Android 里没有 |
| 级别一致 | spec 写 T2，代码里却出现了 UseCase：要么升级 spec，要么删掉 |
| 功能边界 | 功能 A 直接引用了功能 B 的 `data/` |

各平台类名一致，所以 Swift、Kotlin、Dart、TypeScript 用同一套实现：先去掉注释和字符串，再看每个文件提到了项目里的哪些类、这些类在哪一层。不需要解析器，也不用编译。加 `--strict` 时，方案外的代码算错误，spec 还必须和最近一次 git 提交一致，提交过的版本就当作已批准的版本。CI 里可以用 `--approved <commit>` 明确指定是哪次提交。

还没做的：domain 引用第三方库（网络库、UI 库）、功能以外的模块边界、在 `kdev.json` 里调整规则级别。

## 8. CLI 自身的技术选型

- TypeScript，编译成 CommonJS；命令行框架用 [Commander.js](https://github.com/tj/commander.js) 14（CommonJS 版本。Commander 15 起只提供 ESM）。
- Node.js 22 以上，pnpm monorepo。
- npm 包名 `@kongpingan/kdev`，命令名 `kdev`。发布流程见 [RELEASING.md](RELEASING.md)。
- 目前只有 `packages/cli` 一个包，下面其他包等到需要时再拆出来。
- 计划中的包划分：
  - `packages/cli`：命令入口
  - `packages/core`：约定模型、spec、命名转换、模板渲染
  - `packages/check`：检查器
  - `packages/mcp`：MCP server
  - `packages/agent`：plan 用的 LLM 调用
  - `packages/device`：设备发现、安装、启动（封装 adb、devicectl、模拟器）
  - `packages/publish`：打包和各发布渠道
  - `plugins/*`：各 Agent 的插件（claude-code、codex、cursor……）
- `templates/*` 放各平台的项目模板和模块模板。CLI 和四个模板用同一个版本号，一起发布。
- 约定本身（层、角色、后缀、动词表、分级规则）也有一份机器可读的定义，现在在 `packages/cli/src/lib/conventions.ts`。生成器、检查器、AGENTS.md 都应从它派生，保证三者说的是同一套规则。

## 9. 路线图

| 阶段 | 内容 |
|---|---|
| M0 | 约定文档定稿 |
| M1 | core + Android、iOS 模板 + `create app`、`add`、`where`、`related`、`doctor`、`devices`、`run` |
| M2 | Flutter、RN 模板 + `module` + spec（含测试用例）+ `apply` + `check` + `test` |
| M3 | `plan` + `kdev mcp` + 生成 AGENTS.md + Claude Code 插件 |
| M4 | 其他 Agent 插件 + `build`、`publish` |
| M5 | `upgrade` |

实际推进没有严格按阶段走。截至 0.5 已完成：`create app` 和四个平台的模板、`module`、`build`、`where`、`analyze`、`spec check`、`check`、`doctor`、`kdev mcp`、生成 AGENTS.md。

## 10. 待定事项

1. ~~**npm 包名。**~~ 已定：`kdev` 被别人占用，改用 `@kongpingan/kdev`，命令名仍然是 `kdev`。
2. **生成代码的许可。** kdev 本身用 Apache-2.0。按 Apache-2.0，从模板生成的代码严格来说也带着这个协议。建议把 `templates/` 单独声明为 0BSD 或 MIT-0，让生成的代码归用户、不带任何义务。
3. **Flutter 状态管理。** 默认用 `ChangeNotifier` 最贴近 MVVM；Riverpod 或 Bloc 社区更常用，可以作为备选模板。
4. **仓库归属。** 目前公开在个人账号下。以后要不要转到组织下，还没定。
5. ~~**设计文档的语言。**~~ 已定：所有文档都有中英文两份，由 CI 检查。
