# kdev 设计

## 1. 定位

kdev 包括四样东西：**一套架构约定、一个生成器、一个检查器、一个给 Agent 用的接口**。

只有脚手架是不够的。脚手架只在创建项目时用一次，之后代码会慢慢偏离约定，AI 写得越多，偏得越快。所以 kdev 的重点放在后三样：

- **生成**：让项目从一开始就符合约定（`create`、`add`、`apply`）。
- **检查**：让项目一直符合约定（`check`）。
- **Agent 规划**：让 AI 写代码前先按约定想清楚结构（`plan`、MCP）。
- **定位**：让人在大量代码里快速找到东西（`where`）。

## 2. 命令

| 命令 | 作用 |
|---|---|
| `kdev create app` | 创建多端移动项目：输入项目名、包名，选平台 |
| `kdev create server --size s\|m\|l` | 创建服务端项目 |
| `kdev add feature <name>` | 新增功能目录和 spec |
| `kdev add screen\|usecase\|repository <name>` | 在已有功能里加一个角色，所有平台同时加 |
| `kdev plan "<需求>"` | Agent 根据需求输出级别、结构和命名，确认后生成 |
| `kdev apply <spec>` | 按 spec 在每个平台生成骨架（只增不删，冲突时停下） |
| `kdev where <类名>` | 列出这个类在各平台的文件位置和所在层 |
| `kdev check` | 检查分层、命名、依赖方向，以及代码和 spec 是否一致 |
| `kdev upgrade` | 把项目迁移到新版本的模板和约定 |
| `kdev deploy` | 部署服务端（第一版只支持 Docker / compose） |
| `kdev mcp` | 启动 MCP server，把以上能力提供给任意 Agent |

所有命令都支持 `--json` 输出，方便 Agent 和 CI 调用。

## 3. 多端项目结构

```
shop/
  kdev.json                 项目配置：平台、包名、模板版本、约定版本
  AGENTS.md                 生成的，给 AI 看的约定说明
  spec/features/*.yaml      每个功能一份，各平台共用
  apps/
    ios/  android/  flutter/  rn/
  server/                   可选
```

默认把所有平台放在一个仓库。需要拆成多个仓库时，每个仓库各放一份 `spec/`，由 `kdev check` 检查它们是否一致。

## 4. 模板

### 4.1 分发

每个模板是一个 npm 包，比如 `@kdev/template-android`。包里有：

- `template.json`：参数（项目名、包名……）、模板版本、对应的约定版本；
- `files/`：模板文件，变量用 `{{ name | pascal }}` 这种写法，可用的转换有 `pascal`、`camel`、`snake`、`kebab`，以及包名转路径的 `pkgpath`；
- `migrations/`：给 `kdev upgrade` 用的迁移脚本。

公司可以发布自己的模板（`kdev create app --template @acme/kdev-template-android`），只要通过约定检查就行。这是开源后让各公司按自己的需要改的主要方式。

### 4.2 各平台生成策略

| 平台 | 策略 | 原因 |
|---|---|---|
| iOS | 模板 + XcodeGen 生成 `.xcodeproj` | `.pbxproj` 不适合用模板生成 |
| Android | 完整模板 | Gradle 工程结构稳定，改包名要同时改目录 |
| Flutter | `flutter create` + 覆盖层 | 跟着官方升级，kdev 只维护 lib/ 下的结构 |
| React Native | 官方 CLI + 覆盖层 | 同上 |

覆盖层模板依赖用户本机装好的官方工具，`kdev doctor` 会检查。

### 4.3 质量保证

每天在 CI 里用每个模板生成一个项目，在各平台编译并跑测试。模板编译不过就不发布。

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

1. **`kdev mcp`（主推）**：提供 `kdev_conventions`、`kdev_plan_validate`、`kdev_apply`、`kdev_where`、`kdev_check` 几个工具。用户已有的 Agent（Claude Code、Codex、Cursor 等）直接调，不用另配 API key。
2. **生成到项目里的 `AGENTS.md`**：从约定文档派生，告诉任何 AI 分层规则、分级规则、命名表，以及「新增功能前先跑 `kdev plan` 或调 MCP」。
3. **`kdev plan` 内置**：用户在配置里填自己的模型和 key，模型提供方不写死。

## 6. 检查器（`kdev check`）

| 规则 | 例子 |
|---|---|
| 后缀和所在层一致 | `*ViewModel` 只能在 `presentation/` |
| 依赖方向 | domain 引用了网络库；ViewModel 直接引用 DataSource |
| 命名 | UseCase 的动词不在动词表里 |
| 跨平台一致 | spec 里有 `GetOrderListUseCase`，但 Android 里没有 |
| 级别一致 | spec 写 T2，代码里却出现了 UseCase：要么升级 spec，要么删掉 |
| 模块边界（服务端 M/L） | 模块 A 直接引用了模块 B 的 `data/` |

实现上用 tree-sitter 解析 Swift、Kotlin、Dart、TypeScript，只看声明和 import，不做完整编译。每条规则都可以在 `kdev.json` 里调整级别（error / warn / off）。

## 7. CLI 自身的技术选型

- TypeScript + Node 20 以上，pnpm monorepo。
- 包划分：
  - `packages/cli`：命令入口
  - `packages/core`：约定模型、spec、命名转换、模板渲染
  - `packages/check`：检查器
  - `packages/mcp`：MCP server
  - `packages/agent`：plan 用的 LLM 调用
  - `templates/*`：各平台模板
- 约定本身（层、角色、后缀、动词表、分级规则）写成一份机器可读的定义，放在 `packages/core/conventions`。生成器、检查器、AGENTS.md 都从这份定义派生，保证三者说的是同一套规则。

## 8. 路线图

| 阶段 | 内容 |
|---|---|
| M0 | 约定文档定稿（当前） |
| M1 | core + Android、iOS 模板 + `create app`、`add`、`where` |
| M2 | Flutter、RN 模板 + spec + `apply` + `check` |
| M3 | `plan` + `kdev mcp` + 生成 AGENTS.md |
| M4 | 服务端 S、M（TypeScript）+ `deploy`（Docker） |
| M5 | 服务端 L + `upgrade` |

先做两个平台，把约定在真实代码里验证一遍，再推到四个平台。约定改起来比模板便宜，越早用真实代码检验越好。

## 9. 待定事项

1. **npm 包名。** `kdev` 已经被别人占用（一个与本项目无关的 CLI）。建议用 scope 包，比如 `@kdev/cli`，命令名仍然是 `kdev`。scope `@kdev` 下目前查不到包，但这个 npm 组织名能不能注册还要确认。备选：换一个项目名。
2. **生成代码的许可。** kdev 本身用 Apache-2.0。按 Apache-2.0，从模板生成的代码严格来说也带着这个协议。建议把 `templates/` 单独声明为 0BSD 或 MIT-0，让生成的代码归用户、不带任何义务。
3. **服务端语言。** 第一版用 TypeScript，还是用 Kotlin / Spring Boot（对移动端团队，尤其是 Android 开发更熟），需要拍板。
4. **Flutter 状态管理。** 默认用 `ChangeNotifier` 最贴近 MVVM；Riverpod 或 Bloc 社区更常用，可以作为备选模板。
5. **仓库归属。** 目前建在个人账号下（私有）。以后要不要转到组织下，以什么名义开源，需要决定。
