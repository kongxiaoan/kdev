# Using kdev from AI agents (MCP)

English | [简体中文](MCP.md)

`kdev mcp` is a stdio MCP server. Once connected, agents such as Codex, Claude Code, DeepSeek Harness and WorkBuddy can create projects, read the conventions and find code themselves, instead of asking you to run commands.

## Install kdev

```bash
npm install -g @kongpingan/kdev
```

Without a global install, replace `kdev mcp` below with `npx -y @kongpingan/kdev mcp` (`kdev mcp config <client> --npx` prints that form).

## Connect an agent

`kdev mcp config <client>` prints the setup for `claude`, `codex`, `deepseek`, `workbuddy` or `generic`. kdev never edits those tools' config files itself.

**Claude Code**

```bash
claude mcp add --scope user kdev -- kdev mcp
```

Projects created by kdev ship a `.mcp.json`, so Claude Code offers to enable kdev when you open them.

**Codex**

```bash
codex mcp add kdev -- kdev mcp
```

or in `~/.codex/config.toml`:

```toml
[mcp_servers.kdev]
command = "kdev"
args = ["mcp"]
```

**DeepSeek Harness (dsh)**: save as `kdev.cordis.yml` and run `dsh web --patch "$PWD/kdev.cordis.yml"`. To keep it, merge the `insert` into `$DSH_HOME/cordis.patch.yml` (don't overwrite that file).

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

**WorkBuddy**: add an entry under `mcpServers` in `~/.workbuddy/.mcp.json` (keep the existing ones) and restart WorkBuddy:

```json
{ "mcpServers": { "kdev": { "command": "kdev", "args": ["mcp"] } } }
```

**Anything else**: most clients take the same `command` + `args`; see `kdev mcp config generic`.

## Tools

| Tool | What it does | Writes files? |
|---|---|---|
| `kdev_conventions` | The full architecture rules: layers, suffixes, folders, tiers, tests | No |
| `kdev_project_info` | Reads `kdev.json`: app name, app id, platform folders, templates, recorded SDK and library versions | No |
| `kdev_list_features` | Features in `spec/features/`, their tier, and which platforms implement them | No |
| `kdev_where` | Finds a class or a test case id on every platform (handles Dart snake_case and Jest `.test.ts`) | No |
| `kdev_check_names` | Checks class names before you create files: suffix vs. layer, UseCase verbs, no vague Manager / Helper names | No |
| `kdev_create_app` | Creates a new multi-platform project, like `kdev create app --yes` | Creates a new folder |

Tools that read a project take `projectDir` (any folder inside it); the default is the server's working directory, i.e. where you started the agent.

## Things to ask your agent

- "Use kdev to create an app called My Shop, app id com.example.myshop, Android and iOS only."
- "Where is HomeViewModel on each platform?"
- "I want an order list feature. Propose the structure and names following kdev's conventions and check them before writing code."
- "Which platforms have the shows_tips_after_refresh test?"

## Agent instructions inside generated projects

| File | For |
|---|---|
| `AGENTS.md` (project root) | Rules shared by all platforms, project map, kdev tools, feature workflow |
| `apps/<platform>/AGENTS.md` | That platform's folders, build and test commands (including running one test case by id), steps to add a feature |
| `CLAUDE.md` (root and each platform) | Contains `@AGENTS.md`, so Claude Code reads the same instructions |
| `.mcp.json` | Connects Claude Code to the kdev MCP server |
