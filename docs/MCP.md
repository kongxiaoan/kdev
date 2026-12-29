# 用 Agent 操作 kdev（MCP）

[English](MCP.en.md) | 简体中文

`kdev mcp` 是一个 stdio MCP server。连上以后，Codex、Claude Code、DeepSeek Harness、WorkBuddy 这类 Agent 就能直接创建项目、查询约定、定位代码，不用你在终端里替它敲命令。

## 先装 kdev

```bash
npm install -g @kongpingan/kdev
```

不想全局安装，下面所有配置里的 `kdev mcp` 都可以换成 `npx -y @kongpingan/kdev mcp`（`kdev mcp config <client> --npx` 会直接打印这种写法）。

## 接入各个 Agent

`kdev mcp config <client>` 会打印对应的配置，`<client>` 可以是 `claude`、`codex`、`deepseek`、`workbuddy`、`generic`。kdev 不会去改这些工具的配置文件。

### Claude Code

```bash
claude mcp add --scope user kdev -- kdev mcp
```

由 kdev 创建的项目根目录自带 `.mcp.json`，在项目里打开 Claude Code 时会提示启用 kdev，不需要再配。

### Codex

```bash
codex mcp add kdev -- kdev mcp
```

或者写进 `~/.codex/config.toml`：

```toml
[mcp_servers.kdev]
command = "kdev"
args = ["mcp"]
```

### Cursor（Grok Build）

安装这个仓库里的插件。插件用 `npx` 启动服务，不需要全局安装：

```bash
grok plugin install kongxiaoan/kdev
```

或者在 `~/.cursor/mcp.json` 的 `mcpServers` 里加一项（保留原有的条目）：

```json
{ "mcpServers": { "kdev": { "command": "kdev", "args": ["mcp"] } } }
```

### DeepSeek Harness（dsh）

把下面内容存成 `kdev.cordis.yml`，然后 `dsh web --patch "$PWD/kdev.cordis.yml"`。想一直生效，就把这段 `insert` 合并进 `$DSH_HOME/cordis.patch.yml`（不要直接覆盖那个文件）。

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

### WorkBuddy

在 `~/.workbuddy/.mcp.json` 的 `mcpServers` 里加一项（保留原有的条目），然后重启 WorkBuddy：

```json
{
  "mcpServers": {
    "kdev": { "command": "kdev", "args": ["mcp"] }
  }
}
```

### 其他支持 MCP 的工具

大多数工具都接受同样的 `command` + `args` 写法：`kdev mcp config generic`。

## 工具

| 工具 | 作用 | 会改文件吗 |
|---|---|---|
| `kdev_analyze_requirement` | **需求分析的起点**。返回一份分析材料：架构简介、项目现有的功能和类（来自 spec 和四个平台的代码）、可能相关的现有代码、固定的分析步骤和方案格式 | 否 |
| `kdev_validate_plan` | 检查 Agent 写出的方案（spec）：级别和层是否一致、UseCase 是否站得住、命名、和现有类是否重名、跨功能依赖、多实现、测试用例；并按平台列出要新建和要修改的文件 | 否 |
| `kdev_conventions` | 返回完整的架构约定：分层、后缀、目录、分级、测试规则 | 否 |
| `kdev_project_info` | 读 `kdev.json`：应用名、App ID、各平台目录、模板、记录的 SDK 和依赖版本 | 否 |
| `kdev_list_features` | 列出 `spec/features/` 里的功能、级别，以及哪些平台已经实现 | 否 |
| `kdev_where` | 在所有平台上找一个类或一条测试用例（自动处理 Dart 的 snake_case 和 Jest 的 `.test.ts`） | 否 |
| `kdev_check_names` | 创建文件前检查类名：后缀和层是否对应、UseCase 动词、禁止 Manager / Helper 这类含糊的名字 | 否 |
| `kdev_check` | 检查各平台写完的代码：分层、命名、依赖方向、有没有直接用别的功能的内部实现、spec 里的类和测试用例是否都有，等同于 `kdev check`。传 `strict` 时，方案外的代码、和最近一次提交不一致的 spec 都算错误 | 否 |
| `kdev_list_modules` | 列出工程级模块和它们在各平台的目录 | 否 |
| `kdev_create_module` | 在每个平台创建一个工程级模块并接入 App，等同于 `kdev module create` | 会创建目录、修改构建文件 |
| `kdev_build` | 用各平台自己的工具打包（apk / aab / archive / ipa），等同于 `kdev build`；release 和 ipa 只用用户自己的签名 | 构建产物写到 `build/kdev/` |
| `kdev_create_app` | 创建新项目，可以只要一个平台，也可以要全部平台，等同于 `kdev create app --yes` | 会创建新目录 |

读项目的工具都接受 `projectDir`（项目里的任意目录），默认是 MCP server 的工作目录，也就是你启动 Agent 的位置。

## 需求分析

需求分析由 Agent 来想，kdev 负责把规则、上下文和格式交给它，再检查它的结论：

1. Agent 调 `kdev_analyze_requirement`，拿到分析材料。
2. 按材料里的步骤分析：
   - 先用几句话讲清楚这套架构在这个需求上怎么用；
   - 和现有项目的关系：复用、扩展还是新建；是否会让已有功能升级；影响哪些已有测试；有没有跨功能依赖；
   - 分级，以及 UseCase 是否站得住；
   - 未来可能的扩展：留什么接口，明确现在不做什么；
   - 是否需要多个实现；
   - 涉及哪些平台，各平台有什么不同。
3. 按固定格式写出方案（spec），调 `kdev_validate_plan` 检查，把错误全部修掉。
4. 把方案交给你确认，确认之前不写代码。
5. 写完代码后调 `kdev_check`，修掉错误，把警告告诉你。

在 Claude Code 等支持 MCP prompt 的工具里，这个流程也是一个斜杠命令：`analyze_requirement`（Claude Code 里是 `/mcp__kdev__analyze_requirement <需求>`）。

不用 Agent 也可以：`kdev analyze "<需求>"` 打印同一份分析材料，可以贴给任何聊天工具；`kdev spec check <文件>` 检查方案。

## 可以这样对 Agent 说

- 「用 kdev 创建一个叫 My Shop 的 App，包名 com.example.myshop，只要 Android 和 iOS。」
- 「分析一下这个需求：用户可以收藏提示，首页可以只看收藏的；以后可能要同步到服务器。先给方案。」
- 「HomeViewModel 在各个平台上分别在哪？」
- 「我要加一个订单列表功能，先按 kdev 的约定给我结构和命名，检查一遍再动手。」
- 「shows_tips_after_refresh 这条用例在哪几个平台上有？」

## 生成的项目里给 Agent 的说明

由 kdev 创建的项目已经带好这些文件，Agent 打开项目就知道该怎么做：

| 文件 | 给谁 |
|---|---|
| `AGENTS.md`（项目根目录） | 所有平台共用的规则、项目地图、kdev 工具、新功能的工作流程 |
| `apps/<platform>/AGENTS.md` | 这个平台的目录、构建和测试命令（包括按用例 id 跑单个测试）、加功能的步骤 |
| `CLAUDE.md`（根目录和每个平台目录） | 内容是 `@AGENTS.md`，让 Claude Code 读到同一份说明 |
| `.mcp.json` | 让 Claude Code 自动接上 kdev MCP |
