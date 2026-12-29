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

### Claude Code

```bash
claude mcp add --scope user kdev -- kdev mcp
```

Projects created by kdev ship a `.mcp.json`, so Claude Code offers to enable kdev when you open them.

### Codex

```bash
codex mcp add kdev -- kdev mcp
```

or in `~/.codex/config.toml`:

```toml
[mcp_servers.kdev]
command = "kdev"
args = ["mcp"]
```

### Cursor (Grok Build)

Install the plugin in this repository. It starts the server with `npx`, so a global install isn't needed:

```bash
grok plugin install kongxiaoan/kdev
```

or add an entry under `mcpServers` in `~/.cursor/mcp.json` (keep the existing ones):

```json
{ "mcpServers": { "kdev": { "command": "kdev", "args": ["mcp"] } } }
```

### DeepSeek Harness (dsh)

Save this as `kdev.cordis.yml` and run `dsh web --patch "$PWD/kdev.cordis.yml"`. To keep it, merge the `insert` into `$DSH_HOME/cordis.patch.yml` (don't overwrite that file).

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

Add an entry under `mcpServers` in `~/.workbuddy/.mcp.json` (keep the existing ones) and restart WorkBuddy:

```json
{ "mcpServers": { "kdev": { "command": "kdev", "args": ["mcp"] } } }
```

### Other MCP clients

Most clients take the same `command` + `args`; see `kdev mcp config generic`.

## Tools

| Tool | What it does | Writes files? |
|---|---|---|
| `kdev_analyze_requirement` | **Start here for a requirement.** Returns an analysis brief: the architecture in brief, the project's features and classes (from specs and the code on every platform), existing code the requirement may touch, a fixed checklist and the plan format | No |
| `kdev_validate_plan` | Checks the agent's plan (a spec): tier vs. layers, UseCase justification, names, collisions with existing classes, cross-feature dependencies, implementations, test cases; lists files to create and change per platform | No |
| `kdev_conventions` | The full architecture rules: layers, suffixes, folders, tiers, tests | No |
| `kdev_project_info` | Reads `kdev.json`: app name, app id, platform folders, templates, recorded SDK and library versions | No |
| `kdev_list_features` | Features in `spec/features/`, their tier, and which platforms implement them | No |
| `kdev_where` | Finds a class or a test case id on every platform (handles Dart snake_case and Jest `.test.ts`) | No |
| `kdev_check_names` | Checks class names before you create files: suffix vs. layer, UseCase verbs, no vague Manager / Helper names | No |
| `kdev_check` | Checks the finished code on every platform: layers, names, dependency direction, use of other features, and whether the classes and test cases in the spec are all there, like `kdev check`. With `strict`, code outside the spec and a spec that differs from the last commit are errors | No |
| `kdev_list_modules` | Build-level modules and their folder on each platform | No |
| `kdev_create_module` | Creates a build-level module on every platform and wires it in, like `kdev module create` | Creates folders, edits build files |
| `kdev_build` | Packages the app (apk / aab / archive / ipa) with each platform's tool, like `kdev build`; release and ipa builds use only the user's own signing | Writes build output to `build/kdev/` |
| `kdev_create_app` | Creates a new multi-platform project, like `kdev create app --yes` | Creates a new folder |

Tools that read a project take `projectDir` (any folder inside it); the default is the server's working directory, i.e. where you started the agent.

## Requirement analysis

The agent does the thinking; kdev supplies the rules, the context and the format, then checks the result:

1. The agent calls `kdev_analyze_requirement`.
2. It follows the brief: explain how the architecture applies; relation to the existing project (reuse / extend / new, tier changes, affected tests, cross-feature dependencies); tier and UseCase justification; future extension (seams, and what is not built now); multiple implementations; platforms.
3. It writes the plan (a spec), checks it with `kdev_validate_plan` and fixes every error.
4. It presents the plan for your approval before writing code.
5. After writing the code it runs `kdev_check`, fixes the errors and tells you about the warnings.

In clients that support MCP prompts this is also a slash command, `analyze_requirement` (`/mcp__kdev__analyze_requirement <requirement>` in Claude Code). Without an agent: `kdev analyze "<requirement>"` prints the same brief for any chat tool, and `kdev spec check <file>` validates a plan.

## Things to ask your agent

- "Use kdev to create an app called My Shop, app id com.example.myshop, Android and iOS only."
- "Analyze this requirement: users can favorite tips and see only favorites on the home screen; syncing to a server may come later. Give me a plan first."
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
