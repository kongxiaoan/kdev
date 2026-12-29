<div align="center">

<img src="assets/logo.svg" width="96" alt="kdev logo">

# kdev

**Know one platform. Build them all with AI. Stay in charge.**

English | [简体中文](README.zh-CN.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![npm](https://img.shields.io/npm/v/@kongpingan/kdev.svg)](https://www.npmjs.com/package/@kongpingan/kdev)
![Status](https://img.shields.io/badge/status-early%20preview-orange.svg)
[![Cursor plugin](https://img.shields.io/badge/Cursor-plugin-black?logo=cursor&logoColor=white)](https://grok-build.directory/plugins/kdev)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kongxiaoan-kdev-87d78be0/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kongxiaoan-kdev-87d78be0)


</div>

You know one platform, and an agent can write the rest. But once it's done, you can barely read anything outside your own platform. Even your own gets hard to follow when the agent writes a lot of code with no structure. The code keeps growing. Can you still read it, and still control it?

kdev gives the agent rules to follow. Android, iOS, Flutter and React Native all use one architecture, the three layers + MVVM you probably use already, and the agent has to write to it. On any platform, you know what each class does and where to look. For a new feature, the agent shows you its plan first and writes code only after you say yes.

Agents use the MCP server (Claude Code, Codex, Cursor and others). You use the command line.

<p align="center"><img src="https://raw.githubusercontent.com/kongxiaoan/kdev/main/docs/media/demo.gif" width="900" alt="Terminal demo: kdev create app makes Android, iOS, Flutter and React Native apps; kdev where finds HomeViewModel and GetTipsUseCase on all four; kdev module create payment adds a module on every platform; kdev build packages the Android app"></p>

Try it (Node.js 22+):

```bash
npm install -g @kongpingan/kdev
kdev create app
```

> **Status: early preview (0.5).** `kdev create app`, `kdev module`, `kdev build`, `kdev where`, `kdev analyze`, `kdev spec check`, `kdev check`, `kdev doctor` and the MCP server work today. The other commands in `kdev --help` are planned and say so when you run them. Documentation: [kongxiaoan.github.io/kdev](https://kongxiaoan.github.io/kdev/). Design: [docs/DESIGN.en.md](docs/DESIGN.en.md).

## Why

Say you write Android and had an agent add an iOS feature. It runs fine. Two weeks later there's a bug, you open the iOS project, and you don't know which file to start with. You usually get stuck on one of three things, and those are what kdev takes care of:

1. **You can't read the code.**
   Every platform has the same layers and class names. You read `ViewModel → UseCase → Repository` on iOS the way you read it on Android. You don't need to be fluent in Swift: the business rules are in the UseCase, so look there.

2. **You can't find the place.**
   Run `kdev where OrderListViewModel` and it lists the file for that class on every platform. It finds test cases too.

3. **You find out too late that it went the wrong way.**
   The agent has to hand in a plan before it writes anything: what to reuse, what to create, which layers, what to test. kdev checks it against the architecture, then you read it. If it's wrong, have it changed. No code exists yet, so changing it is cheap.

<p align="center"><img src="assets/diagrams/compare.en.svg" width="860" alt="Without kdev, the same feature has different class names on iOS and Android; with kdev, every class matches one to one"></p>

The same feature as a kdev project generates it on each platform: identical layers and class names, with tests in a mirrored folder.

<p align="center"><img src="assets/diagrams/tree.all.svg" width="100%" alt="The order feature folder structure on Android, iOS, Flutter and React Native"></p>

## Learn the architecture in 5 minutes

kdev is built on a three-layer architecture plus MVVM. If you haven't used it before, this is all you need to start:

<p align="center"><img src="assets/diagrams/layers.svg" width="480" alt="Concentric layers: Presentation and Data both depend on Domain"></p>

1. **Domain is the core:** entities, business rules (UseCase) and data interfaces (Repository). It depends on nothing.
2. **Presentation and Data are the outer ring:** both depend on Domain and never on each other. Data *implements* Domain's interfaces.
3. **Use only the layers a feature needs:** a list page with no business rules has no UseCase; the ViewModel calls the Repository directly.

A user action travels `Screen → ViewModel → (UseCase) → Repository → DataSource`, and the data comes back the same way. The class suffix tells you the layer, on every platform.

**[Read the full guide →](docs/guide/architecture.md)** It walks one feature through every layer with code for Kotlin, Swift, Dart and TypeScript, plus testing, dependency injection, the design principles behind it and common questions.

## Install

> kdev is an early preview. `create app`, `module`, `build`, `where`, `analyze`, `spec check`, `check`, `doctor` and `mcp` work; the other commands in `kdev --help` are planned and not implemented yet.

Requires **Node.js 22 or later**.

### Option 1: install the npm package

```bash
npm install -g @kongpingan/kdev
kdev --version
```

With pnpm: `pnpm add -g @kongpingan/kdev`. To run it once without installing: `npx @kongpingan/kdev --help`.

The package is scoped because the name `kdev` was already taken on npm; the command you type is still `kdev`.

Update: `npm update -g @kongpingan/kdev` · Uninstall: `npm uninstall -g @kongpingan/kdev`

### Option 2: build from source

For contributors, or to try the latest `main`. Requires [pnpm](https://pnpm.io/installation) as well.

```bash
git clone https://github.com/kongxiaoan/kdev.git
cd kdev
pnpm install
pnpm build

# Run without installing
pnpm kdev --help

# Or put `kdev` on your PATH, linked to this checkout
cd packages/cli && npm link
kdev --version
```

After pulling new changes, run `pnpm install && pnpm build` again; the linked `kdev` picks them up. Remove the link with `npm unlink -g @kongpingan/kdev`.

### Add the MCP server to your agent

kdev includes an MCP server (`kdev mcp`) that lets AI agents analyze requirements, find code on every platform and create projects. After installing kdev with either option above, add it to your agent. Without a global install, replace `kdev mcp` with `npx -y @kongpingan/kdev mcp` (for JSON / YAML / TOML: `command` `npx`, `args` `["-y", "@kongpingan/kdev", "mcp"]`).

**Claude Code**

```bash
claude mcp add --scope user kdev -- kdev mcp
claude mcp list        # check: kdev ✓ Connected
```

Projects created by kdev already contain `.mcp.json`, so Claude Code offers to enable kdev when you open them.

**Codex**

```bash
codex mcp add kdev -- kdev mcp
codex mcp list         # check: kdev is listed
```

or add to `~/.codex/config.toml`:

```toml
[mcp_servers.kdev]
command = "kdev"
args = ["mcp"]
```

**Cursor (Grok Build)**: install this repository as a plugin. It starts the MCP server with `npx`, so kdev doesn't have to be installed globally.

```bash
grok plugin install kongxiaoan/kdev
```

or add the `kdev` entry to `~/.cursor/mcp.json` (keep the existing entries):

```json
{
  "mcpServers": {
    "kdev": { "command": "kdev", "args": ["mcp"] }
  }
}
```

**DeepSeek Harness (dsh)**: save as `kdev.cordis.yml`, then run `dsh web --patch "$PWD/kdev.cordis.yml"`. To keep it, merge the `insert` into `$DSH_HOME/cordis.patch.yml` (don't overwrite that file).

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

**WorkBuddy**: add the `kdev` entry under `mcpServers` in `~/.workbuddy/.mcp.json` (keep the existing entries), then restart WorkBuddy.

```json
{
  "mcpServers": {
    "kdev": { "command": "kdev", "args": ["mcp"] }
  }
}
```

**Other MCP clients**: `kdev mcp config generic` prints the entry; `kdev mcp config <claude|codex|deepseek|workbuddy> [--npx]` prints the setup for a specific client. kdev only prints configuration; it never edits your clients' files.

Then ask your agent "Which kdev tools do you have?" to check it works. More in [docs/MCP.en.md](docs/MCP.en.md).

## Create your first app

```bash
kdev doctor      # optional: are the JDK, Android SDK, Xcode and Flutter ready?
kdev create app
```

kdev asks a few questions, then creates one project with an app per platform:

```
? App name                                      My Shop
? App ID (Android package name / iOS bundle id) com.example.myshop
? Project directory                             my-shop
? Platform                                      Android (Kotlin, Jetpack Compose)
? Initialize a git repository?                  Yes
```

The platform question offers one platform (the default is Android), **All platforms**, or **Choose several…**.

Skip the questions by passing flags: `kdev create app --name "My Shop" --app-id com.example.myshop --platforms android --yes` (`--platforms` also takes a comma-separated list or `all`).

- Platform code comes from template packages on npm (`@kongpingan/kdev-template-android`, `-ios`, `-flutter`, `-rn`), like Capacitor's native platform packages. From a source checkout, kdev uses the repo's `templates/` instead.
- Flutter and React Native start from their official scaffolds (`flutter create`, React Native Community CLI), so those tools must be installed; iOS uses [XcodeGen](https://github.com/yonaskolb/XcodeGen) to generate the Xcode project.
- Every project starts with a small `home` feature that shows the architecture end to end, with tests.
- The SDK, toolchain and library versions each platform was created with are recorded in `kdev.json`. See [docs/VERSIONS.en.md](docs/VERSIONS.en.md) for the current choices.

## Split into modules

When a project grows, split it into build-level modules. One command creates the module on every platform and wires it into each app:

```bash
kdev module create payment     # run from the kdev.json folder or any folder below it
kdev module list
kdev module remove payment     # unwires and deletes (asks first)
```

| Platform | Module | Wired in through |
|---|---|---|
| Android | Gradle library `apps/android/payment/` | `settings.gradle.kts`, `app/build.gradle.kts` |
| iOS | Swift Package `apps/ios/Modules/Payment/` | `project.yml` (XcodeGen packages + app dependency + scheme tests) |
| Flutter | Dart package `apps/flutter/packages/payment/` | `pubspec.yaml` path dependency |
| React Native | Local package `apps/rn/modules/payment/` | `package.json` `file:` dependency |

Share a module between projects: `kdev module pack payment --out ~/kdev-modules`, then `kdev module add ~/kdev-modules/payment` in another project (a git URL or npm package works too). The app id, package paths and npm scope are adapted to the new project. Modules are recorded in `kdev.json`.

## Build packages

`kdev build` packages the apps with each platform's own tool (Gradle, `xcodebuild`, `flutter build`) and copies the results to `build/kdev/<platform>/<debug|release>/`:

```bash
kdev build --platform android                  # debug apk
kdev build --platform all --release            # every platform in kdev.json
kdev build --platform android,rn --release --type aab
kdev build --platform all --release --type android=aab,ios=ipa,flutter=aab,rn=aab
kdev build --platform ios --dry-run            # print the commands only
```

| Platform | Types (first is the default) |
|---|---|
| Android | `apk`, `aab` |
| iOS | `archive`, `ipa` |
| Flutter | `apk`, `appbundle` (`aab`), `ipa` |
| React Native | `apk`, `aab` (Android), `ipa` (iOS) |

Without `--platform`, kdev asks (one, several or all). Debug is the default.

**Release builds only use your own signing.** kdev never creates, downloads or stores signing keys, and never falls back to the debug key:

- **Android, and the Android side of Flutter and React Native:** put a `keystore.properties` next to the Gradle project (`apps/android/`, `apps/flutter/android/`, where Flutter's `key.properties` also works, or `apps/rn/android/`) with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`, or set `KDEV_ANDROID_KEYSTORE`, `KDEV_ANDROID_KEYSTORE_PASSWORD`, `KDEV_ANDROID_KEY_ALIAS` and `KDEV_ANDROID_KEY_PASSWORD`. kdev hands the key to Gradle the way Android Studio's "Generate Signed Bundle / APK" does, through environment variables rather than the command line, so it works without editing any build script and overrides the debug key that the Flutter and React Native scaffolds use for release.
- **iOS:** kdev uses the certificates and profiles in your Keychain / Xcode. Set your team as `DEVELOPMENT_TEAM` in `project.yml` (or in Xcode for Flutter and React Native), or with `KDEV_IOS_TEAM_ID`. `ipa` exports use `app-store-connect` for release and `debugging` for debug; pass `--export-options <plist>` for anything else, and `--allow-provisioning-updates` to let Xcode fetch profiles with your Apple account.

If something is missing (a tool, signing, `npm install` for React Native), kdev lists every problem before it builds anything. Generated projects keep `*.jks`, `*.keystore`, `keystore.properties`, `key.properties`, `*.p12`, `*.mobileprovision` and `build/` out of git.

> **Not yet verified on a real Mac:** iOS packaging (native iOS, Flutter `ipa`, React Native `ipa`) is covered by tests of the generated `xcodebuild` / `flutter` commands but hasn't been run end to end with Xcode. If you try it, please report what happens in [Discussions](https://github.com/kongxiaoan/kdev/discussions) or an issue.

## Check the code

After the agent has written a feature, `kdev check` tells you whether it stuck to the architecture and the plan, on every platform at once:

```bash
kdev check          # from anywhere in the project; exits with 1 when there are errors
kdev check --strict # also fail on anything outside the plan
kdev check --approved <commit> # strict, against the specs you approved in that commit
kdev check --json
```

| It reports | For example |
|---|---|
| Skipped layers | `presentation uses TipLocalDataSource, which is data`, with file and line |
| Misplaced or vague classes | a `UseCase` in `presentation/`, a `TipManager` |
| Shortcuts into another feature | using its `RepositoryImpl` instead of its `Repository` |
| Missing work | a class or test case that is in the spec but not on iOS |
| Work nobody planned (a warning; an error with `--strict`) | a UseCase, Repository, DataSource or Screen that isn't in the spec |

With `--strict` you decide about every addition. Approve the plan, commit its spec, then let the agent write the code: the check fails on anything outside the spec, and also when the spec no longer matches the last commit, so the agent can't get through by editing it. An agent that commits a changed spec itself would still pass, so in CI use `--approved` with the commit you approved. Keep that commit id where the agent can't change it, such as a CI variable, and update it when you approve a new plan.

It reads file locations and your project's own class names, so it needs no build. It doesn't check third-party imports, and it can't tell you whether the code is correct: that is what the tests and your review are for.

## Use it from AI agents

`kdev mcp` is an MCP server, so Codex, Claude Code, DeepSeek Harness, WorkBuddy and other agents can analyze a requirement against your project and propose a checked plan, create projects, read the conventions, find a class on every platform, and check names and the finished code themselves. Setup for each agent is under [Install → Add the MCP server to your agent](#add-the-mcp-server-to-your-agent).

Every generated project also ships `AGENTS.md` (root and per platform), `CLAUDE.md` and `.mcp.json`, so an agent opened in it knows the rules and the commands. See [docs/MCP.en.md](docs/MCP.en.md).

### Glama

kdev is listed on Glama, where you can browse its tools and quality score and try it online with the MCP Inspector:

[![kongxiaoan/kdev MCP server](https://glama.ai/mcp/servers/kongxiaoan/kdev/badges/card.svg)](https://glama.ai/mcp/servers/kongxiaoan/kdev)

## What it will look like

```bash
# Create a multi-platform app: same structure and names on every platform
kdev create app --name Shop --app-id com.example.shop --platforms android,ios,flutter,rn

# Add a module, or bring in an existing one
kdev module create payment
kdev module add @acme/kdev-module-login

# Describe a feature; the agent decides how many layers it needs, proposes names, and asks before generating
kdev plan "Order list with pull-to-refresh and a status filter"

# Package every platform; install on a connected phone; publish a build
kdev build --platform all --release
kdev run --device
kdev publish --channel testflight

# From any file or class: its upstream, downstream and tests
kdev related OrderListViewModel

# Run one test case on every platform
kdev test shows_orders_after_refresh

# Find a class on every platform
kdev where OrderListViewModel
```

Running `kdev` with no arguments starts a guided mode, so you don't need to remember any flags.

## The conventions in short

- **Mobile:** three layers (presentation / domain / data) plus MVVM, folders split by feature, identical class names on every platform.
- **Only the layers a feature needs:** tiers T0–T3. Layers can be left out, but never reordered or skipped over.

Details: [architecture guide](docs/guide/architecture.md) · [mobile conventions](docs/conventions/mobile.en.md).

## Agent plugins

This repository is a plugin for Cursor (Grok Build): `.cursor-plugin/plugin.json` describes it and `mcp.json` starts the MCP server. Plugins for Claude Code, Codex and other agents are planned. They all use the same MCP server, so whatever agent you use plans and generates code the same way.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Commits follow [Conventional Commits](https://www.conventionalcommits.org/).

## License

[Apache-2.0](LICENSE).
