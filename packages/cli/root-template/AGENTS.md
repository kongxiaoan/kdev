# AGENTS.md

This project was created with [kdev](https://github.com/kongxiaoan/kdev). Every platform under `apps/` follows the same architecture. Follow these rules when you add or change code, on every platform.

## Project map

| Path | What |
|---|---|
| `kdev.json` | App name, app id, platforms and their folders, and the SDK / library versions each platform was created with |
| `spec/features/<feature>.yaml` | One spec per feature, shared by all platforms: tier, classes, test cases |
| `apps/<platform>/` | One app per platform. **Each has its own `AGENTS.md` with build/test commands and platform specifics; read it before working there.** |

## kdev tools

If the `kdev` MCP server is connected (this folder's `.mcp.json` sets it up for Claude Code; `kdev mcp config <client>` prints setup for Codex, DeepSeek Harness, WorkBuddy and others), use it:

| Tool | Use it to |
|---|---|
| `kdev_analyze_requirement` | **Start here for any new requirement**: architecture brief, this project's features, related code, analysis checklist, plan format |
| `kdev_validate_plan` | Check your plan (spec) and get the files to create / change on each platform |
| `kdev_conventions` | Read these rules in full, including the role/suffix table |
| `kdev_project_info` | See platforms, folders and recorded versions |
| `kdev_list_features` | See every feature, its tier and which platforms implement it |
| `kdev_where` | Find a class or test case id on every platform (handles Dart snake_case and Jest file names) |
| `kdev_check_names` | Check class names before creating files |
| `kdev_check` | Check the finished code on every platform against these rules and the spec |
| `kdev_build` | Package the app (apk / aab / archive / ipa) into `build/kdev/`; ask the user for platforms, debug or release, and type first. Release signing is the user's own: never create keys |
| `kdev_list_modules`, `kdev_create_module` | See or create build-level modules (Gradle library / Swift Package / Dart package / RN local package) |

Run kdev commands from this folder or any folder below it; kdev finds `kdev.json` and resolves every path from here. Without MCP, the CLI does the same: `kdev analyze "<requirement>"`, `kdev spec check <file>`, `kdev check`, `kdev where HomeViewModel`, `kdev where shows_tips_after_refresh`.

## Workflow for a new or changed feature

1. Analyze first: run `kdev_analyze_requirement` (or `kdev analyze`), work through its checklist — relation to existing features, tier, future extension, multiple implementations, platforms — and write the plan as `spec/features/<feature>.yaml`. Validate it with `kdev_validate_plan` and get the user's approval before writing code.
2. On each platform in `kdev.json` (unless the user asked for fewer): create the classes with the spec's names, write the spec's tests first, then implement one layer at a time (data → domain → presentation), running that platform's tests after each layer.
3. Run `kdev_check` (or `kdev check`) when the code is written. Fix every error, and tell the user about the warnings: they point at code that isn't in the approved plan. If the code needs something the spec doesn't have, ask the user first; never change an approved spec just to make the check pass.
4. Don't change versions recorded in `kdev.json` silently.

## Layers

```
presentation → domain ← data
```

- **presentation**: `<Page>Screen`, `<Page>ViewModel`, `<Page>UiState`, optional `<Page>UiAction`.
- **domain**: entities (no suffix, e.g. `Tip`), `<Verb><Object>UseCase`, `<Entity>Repository` (interface only).
- **data**: `<Entity>RepositoryImpl`, `<Entity>RemoteDataSource`, `<Entity>LocalDataSource`, `<Entity>Dto`, `<Entity>Mapper`.

Rules:

1. Domain imports no UI, network or database library.
2. A ViewModel never calls a DataSource directly; it goes through a Repository (or a UseCase).
3. A Screen only talks to its own ViewModel.
4. Every remote response goes through a Dto and a Mapper, even if the fields match the entity.
5. Dependencies are passed in through constructors; classes don't create their own. One file in `app/` decides which implementation is used: `AppContainer`, or the Hilt module `AppModule` on Android.

## Folders

Each platform has `app/` (entry, `AppContainer` / `AppModule`), `core/` (shared code) and `features/<feature>/{presentation,domain,data}/`. Tests mirror the source folders; fakes live in `features/<feature>/fakes/`.

## Tiers: use only the layers a feature needs

| Tier | When | Roles |
|---|---|---|
| T0 | Display only | Screen |
| T1 | UI state, no data | + ViewModel, UiState |
| T2 | Reads/writes data, no business rules | + Repository, data layer |
| T3 | Business rules | + UseCase |

Add a UseCase only if it combines two or more Repositories, holds a business rule (validation, calculation, permission, state transition), or is shared by two or more ViewModels. A UseCase that only forwards one call is over-engineering.

## Same feature, every platform

- Class names are identical on all platforms; file names follow each language (Dart uses snake_case).
- Test case ids from the spec appear verbatim in test names on every platform (`test_<id>` in XCTest, `<id>` in JUnit, `test('<id>')` in Flutter, `it('<id>')` in Jest).

## Versions

`kdev.json` records the SDK, toolchain and library versions each platform was created with. Don't change them silently; if you upgrade one, update `kdev.json` too and say why in the commit.

Full guide: https://github.com/kongxiaoan/kdev/blob/main/docs/guide/architecture.md
