# Template packages

English | [简体中文](TEMPLATES.md)

When `kdev create app` generates a project, each platform's code comes from a template package on npm, the way Capacitor uses `@capacitor/android` and `@capacitor/ios`. Templates are published as separate packages; the CLI only asks for the options, downloads the templates, replaces placeholders and writes the files into the project.

| Platform | npm package | Folder in this repository | Generated into |
|---|---|---|---|
| Android | `@kongpingan/kdev-template-android` | `templates/android` | `apps/android` |
| iOS | `@kongpingan/kdev-template-ios` | `templates/ios` | `apps/ios` |
| Flutter | `@kongpingan/kdev-template-flutter` | `templates/flutter` | `apps/flutter` |
| React Native | `@kongpingan/kdev-template-rn` | `templates/rn` | `apps/rn` |

## 1. Package structure

```
templates/<platform>/
  package.json      name, version (same as the CLI), files: ["template.json", "files", "module", "README.md"]
  template.json     the template manifest, see section 2
  README.md         what this template generates and which tools it needs (README.zh-CN.md: Chinese)
  files/            files written into apps/<platform>/ (the overlay)
  module/           the module skeleton, see section 8
```

## 2. template.json

```jsonc
{
  "schemaVersion": 1,
  "platform": "android",            // android | ios | flutter | rn
  "displayName": "Android",
  "conventions": 1,                 // the version of docs/conventions/mobile.en.md it follows
  "outputDir": "apps/android",

  // Optional. The official scaffold command to run first, from the project root.
  // Skipped when the tool is missing or the user passes --skip-base; the command is then printed as a next step.
  "base": {
    "command": ["flutter", "create", "__KDEV_OUTPUT_DIR__", "--org", "__KDEV_APP_ID_ORG__"],
    "tool": "flutter"
  },

  // Optional. Files to delete after the overlay is written (relative to outputDir), such as the scaffold's sample test.
  "remove": ["test/widget_test.dart"],

  // Optional. Merged into JSON files that already exist in outputDir (deep merge: objects merge level by level, other values are replaced).
  "mergeJson": {
    "package.json": { "devDependencies": { "some-lib": "^1.0.0" } }
  },

  // Optional. A command to run in outputDir after the overlay is written; skipped and printed when the tool is missing.
  "post": { "command": ["xcodegen", "generate"], "tool": "xcodegen" },

  // Optional. Files that need execute permission (relative to outputDir).
  "executable": ["gradlew"],

  // Commands shown to the user when generation is done; run them in outputDir.
  "nextSteps": ["./gradlew :app:assembleDebug", "./gradlew test"],

  // Required. The SDK, toolchain and main dependency versions this template picks, see section 7.
  "versions": [
    { "name": "Android Gradle Plugin", "key": "agp", "value": "9.5.2", "kind": "build", "reason": "..." }
  ]
}
```

Placeholders also work in the command arrays of `base` and `post`. The order is: `base` → write `files/` → `remove` → `mergeJson` → `executable` → `post`.

## 3. Placeholders

Placeholders are replaced in file contents and in file paths. For the app name `My Shop` and the app ID `com.example.myshop`:

| Placeholder | Value |
|---|---|
| `__KDEV_APP_NAME__` | `My Shop` (display name) |
| `__KDEV_NAME_PASCAL__` | `MyShop` |
| `__KDEV_NAME_CAMEL__` | `myShop` |
| `__KDEV_NAME_SNAKE__` | `my_shop` |
| `__KDEV_NAME_KEBAB__` | `my-shop` |
| `__KDEV_APP_ID__` | `com.example.myshop` |
| `__KDEV_APP_ID_PATH__` | `com/example/myshop` |
| `__KDEV_APP_ID_ORG__` | `com.example` |
| `__KDEV_APP_ID_LAST__` | `myshop` |
| `__KDEV_OUTPUT_DIR__` | `apps/android` (only meaningful in the `base` command) |
| `__KDEV_VERSION__` | The version of the kdev CLI that generated the project |

App ID rules (checked by the CLI): at least two segments separated by `.`; each segment starts with a lowercase letter and contains only lowercase letters, digits and underscores. That makes it a valid Android package name, iOS bundle ID and Dart package name at once (Flutter uses the last segment as the Dart package name).

We don't use a syntax like `{{ }}` because JSX, Swift and Dart code already contains curly braces.

## 4. How files are handled

- **File names that start with `_dot_`** are written with a leading `.` instead: `_dot_gitignore` → `.gitignore`. npm drops files such as `.gitignore` when publishing, so every dotfile in a template is stored this way.
- **Binary files** are copied as they are, without replacing placeholders: `.jar .png .jpg .jpeg .gif .webp .ico .ttf .otf .zip .keystore .jks`.
- Folders can't be empty (npm doesn't keep empty folders). Put a `_dot_gitkeep` in a folder that has to be empty.

## 5. The sample feature

Every template ships the same sample feature, `home`, which demonstrates the conventions. Its content is identical on all four platforms:

- **Tier T3:** it reads data and has one business rule (hide tips without a body, sort the rest by title), so it has every layer and shows the full flow: Screen → ViewModel → UseCase → Repository → DataSource.
- **Local data:** `TipLocalDataSource` returns a hard-coded list of `TipDto`, so the app runs right after generation, without a network or a backend.

| Layer | Class | Notes |
|---|---|---|
| presentation | `HomeScreen` | The app name as the title, then the list of tips. Three states: loading, error (with a retry button), list |
| | `HomeViewModel` | `uiState` + `refresh()`; depends on `GetTipsUseCase` and doesn't call the Repository directly |
| | `HomeUiState` | `isLoading: Boolean`, `tips: List<Tip>`, `error: String?` |
| domain | `Tip` | `id: String`, `title: String`, `body: String` |
| | `GetTipsUseCase` | The business rule: drop tips whose `body` is empty after trimming, sort the rest by title (case-insensitive). Called the way each language prefers: Kotlin `operator fun invoke`, Swift `callAsFunction`, Dart `call()`, TypeScript `execute()` |
| | `TipRepository` | `getTips(): List<Tip>` (async) |
| data | `TipDto` | `id`, `title`, `text` (stands in for API fields; the names differ from the entity's) |
| | `TipMapper` | `TipDto` → `Tip`: `text` is trimmed and becomes `body` |
| | `TipLocalDataSource` | `fetchTips()` returns the three tips below |
| | `TipRepositoryImpl` | Calls `TipLocalDataSource` and converts with `TipMapper` |
| app | `AppContainer` | Hand-written dependency injection: creates `TipLocalDataSource` → `TipRepositoryImpl` → `GetTipsUseCase` and provides `HomeViewModel`. On Android it is `AppModule`, a Hilt module that binds `TipRepository` to `TipRepositoryImpl` |

Method names are the same on all four platforms: `TipLocalDataSource.fetchTips()`, `TipMapper.toEntity(dto)`, `TipRepository.getTips()`, `HomeViewModel.refresh()`. `AppContainer` provides the ViewModel in each platform's usual way: `homeViewModel()` on iOS and Flutter. On Android, Hilt provides it and `MainActivity` calls `hiltViewModel()`. In React Native the ViewModel is a hook, so the container only provides `getTipsUseCase` and the component calls `useHomeViewModel(container.getTipsUseCase)`.

Sample data (`id` / `title` / `text`):

1. `layers` / `Three layers` / `  Presentation and Data both depend on Domain. Domain depends on nothing.  `
2. `suffix` / `Names tell you where` / `  A class suffix tells you its layer: Screen, ViewModel, UseCase, Repository, DataSource.  `
3. `tiers` / `Only the layers you need` / `  Add a UseCase only when there is a business rule to put in it.  `

Tests (the test folders mirror the source folders; fakes go in `features/home/fakes/`):

| Test class | Case id | Content |
|---|---|---|
| `HomeViewModelTest` | `shows_tips_after_refresh` | The fake returns 2 tips; after `refresh()`, `tips` has 2 items and `isLoading` is false |
| | `shows_error_when_load_fails` | The fake throws; after `refresh()`, `error` is the message and `tips` is empty |
| `GetTipsUseCaseTest` | `hides_tips_without_body` | The fake returns a tip whose body is blank; the result doesn't contain it |
| | `sorts_tips_by_title` | With the titles `beta` and `Alpha`, `Alpha` comes first |
| `TipMapperTest` | `maps_text_to_trimmed_body` | When `text` is `"  hi  "`, `body` is `"hi"` |
| `FakeTipRepository` | | Takes the list to return or the error to throw in its constructor |

Case ids appear in each platform's test method names as described in [mobile conventions, section 8.2](conventions/mobile.en.md#82-names-and-locations).

## 6. Instructions for agents (required)

The `files/` folder of every template must contain:

- `AGENTS.md`: starts by pointing to `../../AGENTS.md` in the project root, then gives this platform's folder map, build and test commands (including how to run one test by its case id), the steps to add a feature on this platform, and platform-specific patterns.
- `CLAUDE.md`: a single line, `@AGENTS.md`, so Claude Code reads the same content.

The `AGENTS.md`, `CLAUDE.md` and `.mcp.json` in the project root come from `packages/cli/root-template/`, which ships with the CLI.

## 6.1 Dependency injection

Android uses Hilt: it is what Android recommends and what Android developers already know, and a missing binding fails the build. `app/AppModule.kt` binds each Repository interface to its implementation; every other class only needs an `@Inject` constructor.

iOS, Flutter and React Native have no comparable standard, so they use a hand-written `AppContainer`.

The rule is the same everywhere: classes get their dependencies through the constructor, and one file in `app/` decides which implementation is used. Unit tests call the constructors directly with fakes and don't start Hilt.

## 7. Version records

Every SDK, toolchain and main dependency version a template picks is recorded, so it can be displayed and explained later. The record is kept in two places that must match:

1. **The `versions` array in `template.json`** (for machines). Each entry has:

   | Field | Meaning |
   |---|---|
   | `name` | Display name, e.g. `Android Gradle Plugin` |
   | `key` | A stable English identifier, e.g. `agp`, `compileSdk`, `minSdk`, `kotlin` |
   | `value` | A version or value, e.g. `9.5.2`, `37`, `>=3.24.0 <4.0.0` |
   | `kind` | `platform` (OS versions such as minSdk or the iOS deployment target), `toolchain` (language, SDK, IDE), `build` (build tools), `library` (runtime dependencies), `test` (test dependencies) |
   | `reason` | Why this version was chosen: one sentence, in English |

2. **The "Versions" table in the template's `README.md`** (for people), with the same content.

When a project is generated, the CLI writes each platform's `versions`, together with the template's package name and version, into `kdev.json` in the project root:

```jsonc
{
  "platforms": {
    "android": {
      "template": "@kongpingan/kdev-template-android",
      "templateVersion": "0.1.0",
      "outputDir": "apps/android",
      "versions": [ /* copied as is from template.json */ ]
    }
  }
}
```

So every project generated by kdev can tell which versions it started with. All templates' versions are listed in [VERSIONS.en.md](VERSIONS.en.md).

## 8. Modules (`kdev module`)

Modules are **build-level**: each platform gets its own build unit, wired into the main app.

| Platform | Module | Default location (relative to the platform folder) | Wired in through |
|---|---|---|---|
| Android | Gradle library module | `<kebab>/` | `include` in `settings.gradle.kts`, `implementation(project(...))` in `app/build.gradle.kts` |
| iOS | Swift Package | `Modules/<Pascal>/` | A local package under `packages` in `project.yml`, and a `package` in the app target's `dependencies` |
| Flutter | Dart package | `packages/<snake>/` | A `path` dependency under `dependencies` in `pubspec.yaml` |
| React Native | Local package | `modules/<kebab>/` | A `file:` dependency under `dependencies` in `package.json` |

### 8.1 The `module` section of template.json

```jsonc
"module": {
  "files": "module",                          // folder in the package, rendered into the module folder
  "dir": "__KDEV_MODULE_KEBAB__",             // the module folder, relative to outputDir
  "edits": [                                  // changes that wire it into the app; run in order, and each must be idempotent
    { "file": "settings.gradle.kts", "type": "line", "line": "include(\":__KDEV_MODULE_KEBAB__\")" },
    { "file": "app/build.gradle.kts", "type": "line", "after": "dependencies {", "line": "    implementation(project(\":__KDEV_MODULE_KEBAB__\"))" },
    { "file": "gradle/libs.versions.toml", "type": "line", "after": "[plugins]", "line": "android-library = { id = \"com.android.library\", version.ref = \"agp\" }", "keep": true },
    { "file": "project.yml", "type": "yaml", "set": ["packages", "__KDEV_MODULE_PASCAL__"], "value": { "path": "Modules/__KDEV_MODULE_PASCAL__" } },
    { "file": "project.yml", "type": "yaml", "append": ["targets", "__KDEV_NAME_PASCAL__", "dependencies"], "value": { "package": "__KDEV_MODULE_PASCAL__" } },
    { "file": "package.json", "type": "json", "set": ["dependencies", "@__KDEV_NAME_KEBAB__/__KDEV_MODULE_KEBAB__"], "value": "file:modules/__KDEV_MODULE_KEBAB__" }
  ],
  "nextSteps": ["./gradlew :__KDEV_MODULE_KEBAB__:test"]
}
```

Edit types (every `file` is relative to outputDir):

| type | What it does | On `module remove` |
|---|---|---|
| `line` | Adds the line if the file doesn't have it (compared after trimming): after the first line that contains the `after` text, or at the end of the file without `after`. Fails if `after` isn't found | Deletes the line |
| `yaml` + `set` | Sets the value at the path to `value` (keeps the file's comments and formatting) | Deletes the key |
| `yaml` + `append` | Appends `value` to the list at the path unless an equal item exists (creates the list if needed) | Deletes the item |
| `json` + `set` | Sets the value at the path to `value` | Deletes the key |

`"keep": true` marks shared setup needed by the first module (such as declaring the library plugin). It stays when a module is removed.

### 8.2 Module placeholders

Besides the placeholders in section 3, module files and the `module` section can use these (for `kdev module create user-profile`):

| Placeholder | Value |
|---|---|
| `__KDEV_MODULE_NAME__` | `user-profile` (as entered) |
| `__KDEV_MODULE_PASCAL__` | `UserProfile` |
| `__KDEV_MODULE_CAMEL__` | `userProfile` |
| `__KDEV_MODULE_SNAKE__` | `user_profile` |
| `__KDEV_MODULE_KEBAB__` | `user-profile` |

Module name rules: starts with a lowercase letter; only lowercase letters, digits, `-` and `_`; at most 30 characters; not a reserved name such as `app`, `core`, `features` or `test`.

### 8.3 What the module skeleton contains

The skeleton has the same parts on every platform:

- A public marker type, `<Pascal>Module`, with a single constant `name` (the value of `__KDEV_MODULE_NAME__`), to confirm the module is wired in.
- One test, `<Pascal>ModuleTest`, with the case id `exposes_module_name`, which checks `name`.
- An empty `features/` folder (with a `_dot_gitkeep`). Features in a module are layered like in the app: `features/<feature>/{presentation,domain,data}`.
- An `AGENTS.md` that says this is a module, how to build and test it, and the dependency rules.

Dependency rules: the app depends on modules, modules never depend on the app, and modules may only depend on each other's domain layer.

### 8.4 Sharing modules (`module pack` / `module add`)

`kdev module pack <name>` puts a module's folders from every platform into one **bundle** folder:

```
<name>/
  kdev-module.json      { "name": "<name>", "kdev": "<version>", "platforms": { "android": "android", "ios": "ios", ... } }
  android/  ios/  flutter/  rn/
```

`kdev module add <source>` installs a bundle into the current project. `<source>` can be a local folder, a git URL or an npm package. Only platforms that both the project and the bundle have are installed, using `module.edits` from the project's own templates.
