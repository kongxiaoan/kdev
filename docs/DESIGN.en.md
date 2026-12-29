# kdev design

English | [简体中文](DESIGN.md)

> This document describes the target design. For what works today, see the status at the top of the [README](../README.md). Where it differs from [TEMPLATES.en.md](TEMPLATES.en.md) or [MCP.en.md](MCP.en.md), those two describe the actual implementation.

## 0. The problem to solve

One person who knows one platform, working with AI, builds every mobile platform and stays in charge of where the business logic and the code are going. Agents write more code than people can review, so this is broken down into three things: understand it, find it, steer it.

| Pain point | Today | What kdev does |
|---|---|---|
| 1. Language is no longer the barrier, but stepping into another platform's code still is | With AI you don't have to master every language, but the other platform's structure is unfamiliar, so people can't take over when something breaks | Every platform uses the same layers and class names. Understand one and you can read them all |
| 2. The same feature is written in a different style on each platform | A small manual fix means searching and guessing on each platform separately | The same feature lands in classes with the same names, in the same layer, on every platform; `kdev where` lists all the locations |
| 3. The AI sets the pace | The AI writes a large chunk at once; nobody knows which step went wrong or where to start reading | Decide the structure and write the test cases first, then implement layer by layer (see section 6); `kdev related` finds upstream, downstream and tests from any file |

Shared layers and names are the means, not the goal. Every design decision has to trace back to one of these three. Features that don't are left out for now.

## 1. Positioning

kdev is four things: **a set of architecture conventions, a generator, a checker, and an interface for agents**.

Scaffolding alone isn't enough. It is used once, when the project is created; after that the code slowly drifts away from the conventions, and the more AI writes, the faster it drifts. So kdev focuses on keeping projects on track:

- **Generate:** the project follows the conventions from the start (`create`, `add`, `apply`).
- **Check:** the project keeps following them (`check`).
- **Plan with agents:** the AI thinks the structure through, by the conventions, before writing code (`plan`, MCP).
- **Locate:** people find things quickly in a large codebase (`where`, `related`).

## 2. Users and commands

### 2.1 Two kinds of users

| | Professional developers | Casual users |
|---|---|---|
| How they use it | Call commands with flags, in scripts and CI | Run `kdev` and choose step by step in guided mode |
| What they care about | Conventions, customization, composability | Few errors, and a clear next step when one happens |

Three rules follow for every command:

- **Every command has a guided mode.** Missing arguments turn into questions instead of an error; with `--yes` or in CI, nothing is asked.
- **Errors say what to do next.** For example "XcodeGen not found, install it with `brew install xcodegen`", not the raw error of the underlying tool.
- **Every command supports `--json`**, for agents, plugins and CI.

### 2.2 Command overview

Commands are grouped as "noun verb". A few common ones also have a top-level shortcut without the noun, such as `kdev run`.

**Project**

| Command | What it does |
|---|---|
| `kdev create app` | Create a multi-platform mobile project: enter the app name and app ID, choose platforms (implemented) |
| `kdev upgrade` | Migrate a project to newer templates and conventions |

**Structure**

| Command | What it does |
|---|---|
| `kdev module create <name>` | Create a build-level module on every platform and wire it into each build (implemented, see [TEMPLATES.en.md, section 8](TEMPLATES.en.md#8-modules-kdev-module)) |
| `kdev module pack <name>` | Pack a module into a shareable bundle (implemented) |
| `kdev module add <source>` | Bring in an existing module from an npm package, a git URL or a local path (implemented) |
| `kdev module remove <name>` | Remove a module and undo its wiring (implemented) |
| `kdev module list` | List modules and where they live on each platform (implemented) |
| `kdev add feature <name>` | Add a feature folder and its spec to a module |
| `kdev add screen\|usecase\|repository <name>` | Add a role to an existing feature, on every platform at once |
| `kdev apply <spec>` | Generate the skeleton on every platform from a spec (only adds, never deletes; stops on conflicts) |

**Run and publish**

| Command | What it does |
|---|---|
| `kdev devices` | List connected devices and available simulators (iOS and Android) |
| `kdev run [--device <id>] [--platform ios\|android]` | Build, install on a phone or simulator, and launch |
| `kdev install <file>` | Install an existing apk / aab / ipa on a phone |
| `kdev build [--release]` | Package the apps (implemented) |
| `kdev publish --channel <channel>` | Publish to TestFlight, the App Store, a Google Play testing track, Firebase App Distribution, Pgyer and others |

**Conventions and AI**

| Command | What it does |
|---|---|
| `kdev plan "<requirement>"` | An agent proposes the tier, structure and names; generates after you confirm |
| `kdev analyze "<requirement>"` | Print a requirement analysis brief (architecture, existing project, related code, steps, plan format). In MCP it is `kdev_analyze_requirement` (implemented) |
| `kdev spec check <file>` | Check a feature spec or analysis plan and list the files to create and change on each platform. In MCP it is `kdev_validate_plan` (implemented) |
| `kdev where <class name or test case id>` | List its file and layer on every platform (implemented) |
| `kdev related <file or class name>` | List what is upstream and downstream in its call chain (Screen → ViewModel → UseCase → Repository → DataSource), and the matching tests |
| `kdev test [<class name>\|<case id>] [--platform]` | Run only the tests of one class or one case on every platform |
| `kdev check` | Check layers, names, the direction of dependencies, and whether code and spec match. In MCP it is `kdev_check` (implemented) |
| `kdev mcp` | Start the MCP server that offers these abilities to any agent (first set of tools implemented, see [MCP.en.md](MCP.en.md)) |
| `kdev mcp config <client>` | Print the setup for Claude Code, Codex, DeepSeek Harness, WorkBuddy and other clients (implemented) |

**Environment**

| Command | What it does |
|---|---|
| `kdev doctor` | Check that Node.js, the JDK, the Android SDK, Xcode, XcodeGen and Flutter are ready, with a hint for anything missing. In a project it checks only that project's platforms (implemented; `--fix`, to repair what it can, is planned) |
| `kdev config` | View and change configuration (model, where publishing credentials are kept, and so on) |

### 2.3 Where to run commands in a project

Every command that works on an existing project (`module`, `build`, `add`, `apply`, `where`, `related`, `check`, `test`, `analyze`, `spec check`, `upgrade` and the MCP tools) can run in the folder that holds `kdev.json` or any folder below it. kdev walks up to find `kdev.json` and resolves every path from there, whatever the current folder is. Outside a project, it tells you to enter one.

Whichever platforms you choose, the root of the generated project looks the same: `AGENTS.md`, `CLAUDE.md`, `README.md`, `.gitignore`, `.mcp.json`, `kdev.json`, `spec/`, `apps/<platform>/`.

### 2.4 Features and modules

- A **feature** is a folder: `features/order/`. One build splits its folders by feature.
- A **module** is a build unit: a Gradle module on Android, a Swift Package on iOS, a Dart package in Flutter, a local package in React Native. One module can hold several features.

A small project has a single app module, and splitting folders by feature is enough. Split out modules when the project grows, or when you need parallel work or reuse. The idea is the same as with layers: split when needed, not in advance.

### 2.5 Principles for running and publishing

- **Wrap each platform's official tools; don't reinvent them.** `xcodebuild` and `xcrun devicectl` on iOS, Gradle and `adb` on Android, and the Flutter and React Native CLIs. kdev provides one entry point, finds devices and makes errors readable.
- **fastlane is optional for store publishing, never required.** Without it you can still package, install on a device, and publish to channels such as Firebase or Pgyer.
- **Credentials stay out of the repository.** For signing certificates and store API keys, only the location is recorded (keychain, environment variable, secret manager). `kdev.json` never contains a credential's value.

## 3. Multi-platform project structure

```
shop/
  kdev.json                 project config: platforms, app ID, template and convention versions
  AGENTS.md                 generated; explains the conventions to AI agents
  spec/features/*.yaml      one per feature, shared by all platforms
  apps/
    ios/  android/  flutter/  rn/
```

By default all platforms live in one repository. If you need several, each one keeps its own copy of `spec/`, and `kdev check` checks that the copies match.

## 4. Templates

### 4.1 Distribution

Each template is an npm package, such as `@kongpingan/kdev-template-android`. It contains `template.json` (the manifest and versions) and `files/` (the files to write, with placeholders). The exact format is in [TEMPLATES.en.md](TEMPLATES.en.md). Migration scripts for `kdev upgrade` are planned.

Companies will be able to publish their own templates (`kdev create app --template @acme/kdev-template-android`, planned), as long as they pass the convention checks. That is the main way for a company to adapt kdev to its needs.

### 4.2 How each platform is generated

| Platform | Strategy | Why |
|---|---|---|
| iOS | Template + XcodeGen generates the `.xcodeproj` | `.pbxproj` files are not suited to templating |
| Android | Full template | The Gradle project structure is stable; changing the app ID also changes folders |
| Flutter | `flutter create` + overlay | Follows official upgrades; kdev only maintains the structure under lib/ |
| React Native | Official CLI + overlay | Same as above |

Overlay templates need the official tools on your machine; `kdev doctor` checks for them.

### 4.3 Quality

The goal: CI generates a project from every template daily, then builds it and runs its tests on each platform. A template that doesn't build isn't released.

## 5. Agents

### 5.1 Division of work

**The LLM decides what to do; a deterministic generator writes the skeleton.**

- The LLM reads the requirement, decides the tier (T0–T3) and which pages, entities and UseCases are needed, and outputs a spec.
- kdev validates the spec (do names follow the rules, does the tier match the content) and shows it to the user.
- After confirmation, the generator builds the skeleton from templates. The LLM doesn't improvise folders or names.
- Business logic is filled into the skeleton by the developer or any coding agent, with AGENTS.md stating the rules.

That way the same requirement gives the same structure, whichever model does the work.

### 5.2 Example

```
$ kdev plan "Order list with pull-to-refresh and a status filter"

Tier: T2 (only reads orders; filtering happens on the server; no business rules)
Left out: UseCase. OrderListViewModel calls OrderRepository directly

Will create on ios, android, flutter and rn:
  presentation  OrderListScreen  OrderListViewModel  OrderListUiState  OrderListUiAction
  domain        Order  OrderRepository
  data          OrderRepositoryImpl  OrderRemoteDataSource  OrderDto  OrderMapper

Spec written to spec/features/order.yaml
? Create it? (Y)es / (e)dit spec / (n)o
```

### 5.3 How it is offered

1. **`kdev mcp` (the core):** tools an existing agent calls directly, with no extra API key. The current tools are listed in [MCP.en.md](MCP.en.md).
2. **Plugins for each agent** (see 5.4): MCP setup, commands and skills in each agent's own plugin format, ready to install.
3. **`AGENTS.md` generated into the project:** derived from the conventions. It tells any AI the layering rules, the tiers, the naming table, and to analyze before adding a feature. Agents without the plugin can follow it too.
4. **Built-in `kdev plan`:** for people without a coding agent. Users configure their own model and key; the provider isn't hard-coded.

### 5.4 Agent plugins

All plugins share one core: `kdev mcp` plus skill descriptions derived from the conventions. Each plugin is only a thin adapter.

| Agent | Plugin contents |
|---|---|
| Claude Code | Plugin: MCP setup + skills (plan a feature, locate code, fix check errors) + slash commands (`/kdev-plan`, `/kdev-where`) |
| Codex | MCP setup + an AGENTS.md snippet |
| Cursor | MCP setup + rules |
| Other agents with MCP | Generic MCP setup |

Rules:

- **No logic in plugins.** Deciding, generating and checking happen in the CLI; plugins only call it, so every agent gets the same result.
- **Plugin versions follow the CLI.** A plugin declares the minimum CLI version it needs and asks for an upgrade when it isn't met.
- **No agent attribution in generated content.** Generated code, commits and PR descriptions carry no "generated by" marks.

## 6. Workflow: the developer sets the pace

A feature goes from requirement to done in steps, and you can stop and check after each one:

| Step | Who | Result | What the developer checks |
|---|---|---|---|
| 1. Plan | `kdev plan` | Spec: tier, classes, names | Is the structure right? Too many or too few layers? |
| 2. Design test cases | The developer, or an agent drafts and the developer confirms | `tests` in the spec | Which behavior each layer has to prove |
| 3. Generate the skeleton | `kdev apply` | Classes and tests on every platform (tests fail at first) | No close reading needed; the generator guarantees the structure |
| 4. Implement layer by layer | An agent or the developer, one layer at a time: data → domain → presentation | Implementation | Do this layer's tests pass, and is the code good? |
| 5. Finish | `kdev check` + `kdev test` | Everything passes | Do the platforms match? |

Key points:

- **Test cases live in the spec and are shared by all platforms.** A case has the same id in every platform's tests, so "this behavior passes on iOS but fails on Android" is visible at a glance.
- **One layer at a time.** An agent implements one layer, runs its tests, then moves on. If a layer isn't right, you read and change only that layer.
- **Go to the step that went wrong.** The id of a failing case points to one class in one layer, and `kdev related` shows what is upstream and downstream.

Naming and location rules for tests are in [mobile conventions, section 8](conventions/mobile.en.md#8-tests).

## 7. The checker (`kdev check`)

| Rule | Example |
|---|---|
| Suffix matches the layer | `*ViewModel` only in `presentation/` |
| Direction of dependencies | domain uses a Dto; a ViewModel references a DataSource directly |
| Naming | A UseCase verb that isn't in the verb list |
| Platforms match | The spec has `GetOrderListUseCase` but Android doesn't |
| Tier matches | The spec says T2 but the code has a UseCase: raise the tier or delete it |
| Feature boundaries | Feature A references feature B's `data/` directly |

Class names are the same on every platform, so one implementation covers Swift, Kotlin, Dart and TypeScript: it blanks out comments and strings, then looks at which of the project's own classes each file mentions and which layer they are in. There is no parser and no build. With `--strict`, code outside the spec is an error, and the specs must match the last git commit, which stands for the approved version. `--approved <commit>` names that commit explicitly, for CI.

Not implemented yet: third-party imports in domain (a network or UI library), module boundaries beyond features, and rule levels in `kdev.json`.

## 8. How the CLI itself is built

- TypeScript compiled to CommonJS; the command-line framework is [Commander.js](https://github.com/tj/commander.js) 14 (the CommonJS version; from 15 on, Commander is ESM only).
- Node.js 22 or later, pnpm monorepo.
- npm package `@kongpingan/kdev`, command `kdev`. The release process is in [RELEASING.en.md](RELEASING.en.md).
- `packages/cli` is the only package for now. The others below are split out when they are needed.
- Planned packages:
  - `packages/cli`: command entry points
  - `packages/core`: convention model, specs, name conversion, template rendering
  - `packages/check`: the checker
  - `packages/mcp`: the MCP server
  - `packages/agent`: LLM calls for plan
  - `packages/device`: finding devices, installing, launching (wraps adb, devicectl and simulators)
  - `packages/publish`: packaging and publishing channels
  - `plugins/*`: plugins for each agent (claude-code, codex, cursor and so on)
- `templates/*` holds each platform's project and module templates. The CLI and the four templates share one version number and are released together.
- The conventions themselves (layers, roles, suffixes, verb list, tier rules) also exist in machine-readable form, now in `packages/cli/src/lib/conventions.ts`. The generator, the checker and AGENTS.md should all derive from it, so they state the same rules.

## 9. Roadmap

| Stage | Content |
|---|---|
| M0 | Conventions settled |
| M1 | core + Android and iOS templates + `create app`, `add`, `where`, `related`, `doctor`, `devices`, `run` |
| M2 | Flutter and React Native templates + `module` + spec (with test cases) + `apply` + `check` + `test` |
| M3 | `plan` + `kdev mcp` + generated AGENTS.md + Claude Code plugin |
| M4 | Other agent plugins + `build`, `publish` |
| M5 | `upgrade` |

Work hasn't followed the stages strictly. Done as of 0.6: `create app` and templates for all four platforms, `module`, `build`, `where`, `analyze`, `spec check`, `check`, `doctor`, `kdev mcp` and the generated AGENTS.md.

## 10. Open questions

1. ~~**npm package name.**~~ Settled: `kdev` was taken, so the package is `@kongpingan/kdev` and the command is still `kdev`.
2. **License of generated code.** kdev uses Apache-2.0. Strictly speaking, code generated from the templates carries that license too. The suggestion is to declare `templates/` separately as 0BSD or MIT-0, so generated code belongs to the user with no obligations.
3. **Flutter state management.** `ChangeNotifier`, the default, is closest to MVVM. Riverpod and Bloc are more common in the community and could be alternative templates.
4. **Where the repository lives.** It is public under a personal account. Whether to move it to an organization is still open.
5. ~~**Language of the design docs.**~~ Settled: every document exists in English and Chinese, and CI checks it.
