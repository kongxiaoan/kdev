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
| `kdev_conventions` | 返回完整的架构约定：分层、后缀、目录、分级、测试规则 | 否 |
| `kdev_project_info` | 读 `kdev.json`：应用名、App ID、各平台目录、模板、记录的 SDK 和依赖版本 | 否 |
| `kdev_list_features` | 列出 `spec/features/` 里的功能、级别，以及哪些平台已经实现 | 否 |
| `kdev_where` | 在所有平台上找一个类或一条测试用例（自动处理 Dart 的 snake_case 和 Jest 的 `.test.ts`） | 否 |
| `kdev_check_names` | 创建文件前检查类名：后缀和层是否对应、UseCase 动词、禁止 Manager / Helper 这类含糊的名字 | 否 |
| `kdev_create_app` | 创建新的多端项目，等同于 `kdev create app --yes` | 会创建新目录 |

读项目的工具都接受 `projectDir`（项目里的任意目录），默认是 MCP server 的工作目录，也就是你启动 Agent 的位置。

## 可以这样对 Agent 说

- 「用 kdev 创建一个叫 My Shop 的 App，包名 com.example.myshop，只要 Android 和 iOS。」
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
