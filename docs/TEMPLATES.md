# 模板包约定

[English](TEMPLATES.en.md) | 简体中文

`kdev create app` 生成项目时，各平台的代码来自 npm 上的模板包，做法和 Capacitor 的 `@capacitor/android`、`@capacitor/ios` 一样：模板单独发包，CLI 只负责询问参数、下载模板、替换占位符、写到项目里。

| 平台 | npm 包 | 仓库目录 | 生成到 |
|---|---|---|---|
| Android | `@kongpingan/kdev-template-android` | `templates/android` | `apps/android` |
| iOS | `@kongpingan/kdev-template-ios` | `templates/ios` | `apps/ios` |
| Flutter | `@kongpingan/kdev-template-flutter` | `templates/flutter` | `apps/flutter` |
| React Native | `@kongpingan/kdev-template-rn` | `templates/rn` | `apps/rn` |

## 1. 包结构

```
templates/<platform>/
  package.json      name、version（和 CLI 同版本）、files: ["template.json", "files", "module", "README.md"]
  template.json     模板描述，见第 2 节
  README.md         这个模板生成了什么、需要什么工具（README.zh-CN.md 是中文版）
  files/            要写进 apps/<platform>/ 的文件（覆盖层）
  module/           模块骨架，见第 8 节
```

## 2. template.json

```jsonc
{
  "schemaVersion": 1,
  "platform": "android",            // android | ios | flutter | rn
  "displayName": "Android",
  "conventions": 1,                 // 对应 docs/conventions/mobile.md 的版本
  "outputDir": "apps/android",

  // 可选。生成前先运行的官方脚手架命令，在项目根目录执行。
  // 工具不存在或用户加了 --skip-base 时跳过，并把命令打印成后续步骤。
  "base": {
    "command": ["flutter", "create", "__KDEV_OUTPUT_DIR__", "--org", "__KDEV_APP_ID_ORG__"],
    "tool": "flutter"
  },

  // 可选。覆盖层写完后要删除的文件（相对 outputDir），比如官方脚手架生成的示例测试。
  "remove": ["test/widget_test.dart"],

  // 可选。合并进 outputDir 里已有的 JSON 文件（深合并，对象逐层合并，其他值直接覆盖）。
  "mergeJson": {
    "package.json": { "devDependencies": { "some-lib": "^1.0.0" } }
  },

  // 可选。覆盖层写完后运行的命令，在 outputDir 里执行；工具不存在时跳过并打印。
  "post": { "command": ["xcodegen", "generate"], "tool": "xcodegen" },

  // 可选。需要加可执行权限的文件（相对 outputDir）。
  "executable": ["gradlew"],

  // 生成完成后提示给用户的命令，在 outputDir 里执行。
  "nextSteps": ["./gradlew :app:assembleDebug", "./gradlew test"],

  // 必填。这个模板选定的 SDK、工具链和主要依赖的版本，见第 7 节。
  "versions": [
    { "name": "Android Gradle Plugin", "key": "agp", "value": "9.5.2", "kind": "build", "reason": "..." }
  ]
}
```

`base`、`post` 的命令数组里也可以用占位符。执行顺序：`base` → 写入 `files/` → `remove` → `mergeJson` → `executable` → `post`。

## 3. 占位符

文件内容和文件路径里的占位符都会被替换。以用户输入「应用名 `My Shop`、App ID `com.example.myshop`」为例：

| 占位符 | 值 |
|---|---|
| `__KDEV_APP_NAME__` | `My Shop`（显示名） |
| `__KDEV_NAME_PASCAL__` | `MyShop` |
| `__KDEV_NAME_CAMEL__` | `myShop` |
| `__KDEV_NAME_SNAKE__` | `my_shop` |
| `__KDEV_NAME_KEBAB__` | `my-shop` |
| `__KDEV_APP_ID__` | `com.example.myshop` |
| `__KDEV_APP_ID_PATH__` | `com/example/myshop` |
| `__KDEV_APP_ID_ORG__` | `com.example` |
| `__KDEV_APP_ID_LAST__` | `myshop` |
| `__KDEV_OUTPUT_DIR__` | `apps/android`（只在 `base` 命令里有意义） |
| `__KDEV_VERSION__` | 生成时 kdev CLI 的版本 |

App ID 的规则（CLI 会校验）：至少两段，用 `.` 分隔，每段以小写字母开头，只含小写字母、数字和下划线。这样它同时是合法的 Android 包名、iOS Bundle ID 和 Dart 包名（Flutter 用最后一段作为 Dart 包名）。

不用 `{{ }}` 这类写法，是因为 JSX、Swift、Dart 代码里本来就会出现花括号。

## 4. 文件处理规则

- **以 `_dot_` 开头的文件名**写入时改成以 `.` 开头：`_dot_gitignore` → `.gitignore`。npm 发包时会去掉 `.gitignore` 这类文件，所以模板里所有点开头的文件都这样存。
- **二进制文件**不做占位符替换，原样复制：`.jar .png .jpg .jpeg .gif .webp .ico .ttf .otf .zip .keystore .jks`。
- 目录不能是空的（npm 不保存空目录），需要空目录时放一个 `_dot_gitkeep`。

## 5. 示例功能

每个模板都带同一个示例功能 `home`，用来演示约定，内容在四个平台上完全一致：

- **级别 T3**：读取数据，并且有一条业务规则（隐藏正文为空的提示、其余按标题排序），所以四层都有，作为完整流程的演示：Screen → ViewModel → UseCase → Repository → DataSource。
- **数据来自本地**：`TipLocalDataSource` 返回写死的 `TipDto` 列表，不需要网络和后端，生成后就能运行。

| 层 | 类 | 说明 |
|---|---|---|
| presentation | `HomeScreen` | 标题显示应用名，下面是提示列表；加载中、出错（带重试按钮）、列表三种状态 |
| | `HomeViewModel` | `uiState` + `refresh()`；依赖 `GetTipsUseCase`，不直接调 Repository |
| | `HomeUiState` | `isLoading: Boolean`、`tips: List<Tip>`、`error: String?` |
| domain | `Tip` | `id: String`、`title: String`、`body: String` |
| | `GetTipsUseCase` | 业务规则：过滤掉 `body` 去掉空白后为空的提示，其余按标题排序（不区分大小写）。调用方式按各语言习惯：Kotlin `operator fun invoke`、Swift `callAsFunction`、Dart `call()`、TypeScript `execute()` |
| | `TipRepository` | `getTips(): List<Tip>`（异步） |
| data | `TipDto` | `id`、`title`、`text`（模拟接口字段，和实体字段名不同） |
| | `TipMapper` | `TipDto` → `Tip`：`text` 去掉首尾空白后作为 `body` |
| | `TipLocalDataSource` | `fetchTips()` 返回下面三条 |
| | `TipRepositoryImpl` | 调 `TipLocalDataSource` 并用 `TipMapper` 转换 |
| app | `AppContainer` | 手写依赖注入：创建 `TipLocalDataSource` → `TipRepositoryImpl` → `GetTipsUseCase`，提供 `HomeViewModel`。Android 上是 `AppModule`，一个 Hilt module，把 `TipRepository` 绑定到 `TipRepositoryImpl` |

方法名在四个平台上保持一致：`TipLocalDataSource.fetchTips()`、`TipMapper.toEntity(dto)`、`TipRepository.getTips()`、`HomeViewModel.refresh()`。`AppContainer` 按各平台习惯提供 ViewModel：iOS、Flutter 是 `homeViewModel()`；Android 由 Hilt 提供，`MainActivity` 里调 `hiltViewModel()`；React Native 的 ViewModel 是 hook，所以容器只提供 `getTipsUseCase`，由组件调用 `useHomeViewModel(container.getTipsUseCase)`。

示例数据（`id` / `title` / `text`）：

1. `layers` / `Three layers` / `  Presentation and Data both depend on Domain. Domain depends on nothing.  `
2. `suffix` / `Names tell you where` / `  A class suffix tells you its layer: Screen, ViewModel, UseCase, Repository, DataSource.  `
3. `tiers` / `Only the layers you need` / `  Add a UseCase only when there is a business rule to put in it.  `

测试（测试目录和源码目录一一对应，替身放在 `features/home/fakes/`）：

| 测试类 | 用例 id | 内容 |
|---|---|---|
| `HomeViewModelTest` | `shows_tips_after_refresh` | Fake 返回 2 条，`refresh()` 后 `tips` 有 2 条、`isLoading` 为 false |
| | `shows_error_when_load_fails` | Fake 抛错，`refresh()` 后 `error` 是错误信息、`tips` 为空 |
| `GetTipsUseCaseTest` | `hides_tips_without_body` | Fake 返回一条正文为空白的提示，结果里没有它 |
| | `sorts_tips_by_title` | 标题 `beta`、`Alpha` 排序后 `Alpha` 在前 |
| `TipMapperTest` | `maps_text_to_trimmed_body` | `text` 为 `"  hi  "` 时 `body` 为 `"hi"` |
| `FakeTipRepository` | | 构造时传入要返回的列表或要抛的错误 |

用例 id 在每个平台按[移动端约定第 8.2 节](conventions/mobile.md#8-测试)的写法出现在测试方法名里。

## 6. 给 Agent 的说明（必需）

每个模板的 `files/` 里必须有：

- `AGENTS.md`：开头指向项目根目录的 `../../AGENTS.md`，再写这个平台的目录对照、构建和测试命令（包括按用例 id 只跑一条测试）、在这个平台加功能的步骤、平台特有的写法。
- `CLAUDE.md`：只有一行 `@AGENTS.md`，让 Claude Code 读到同一份内容。

项目根目录的 `AGENTS.md`、`CLAUDE.md`、`.mcp.json` 由 CLI 自带的 `packages/cli/root-template/` 生成。

## 6.1 依赖注入

Android 用 Hilt：这是 Android 官方推荐的做法，Android 开发者本来就熟，漏了绑定编译就会报错。`app/AppModule.kt` 把每个 Repository 接口绑定到它的实现，其他类只要给构造函数加 `@Inject`。

iOS、Flutter、React Native 没有这样公认的标准，用手写的 `AppContainer`。

规则在每个平台都一样：依赖通过构造函数传进来，用哪个实现只由 `app/` 里的一个文件决定。单元测试直接调构造函数、传入 Fake，不启动 Hilt。

## 7. 版本记录

每个模板选定的 SDK、工具链、主要依赖的版本都要记下来，供以后展示和说明。记录放在两个地方，内容必须一致：

1. **`template.json` 的 `versions` 数组**（机器读）。每一项：

   | 字段 | 说明 |
   |---|---|
   | `name` | 显示名，如 `Android Gradle Plugin` |
   | `key` | 稳定的英文标识，如 `agp`、`compileSdk`、`minSdk`、`kotlin` |
   | `value` | 版本或取值，如 `9.5.2`、`37`、`>=3.24.0 <4.0.0` |
   | `kind` | 分类：`platform`（系统版本，如 minSdk、iOS 部署目标）、`toolchain`（语言、SDK、IDE）、`build`（构建工具）、`library`（运行时依赖）、`test`（测试依赖） |
   | `reason` | 为什么选这个版本，一句话，英文 |

2. **模板 `README.md` 里的「Versions」表格**（人读），列同样的内容。

生成项目时，CLI 把每个平台的 `versions` 连同模板包名和模板版本写进项目根目录的 `kdev.json`：

```jsonc
{
  "platforms": {
    "android": {
      "template": "@kongpingan/kdev-template-android",
      "templateVersion": "0.1.0",
      "outputDir": "apps/android",
      "versions": [ /* 原样复制自 template.json */ ]
    }
  }
}
```

这样每个由 kdev 生成的项目，都能查到它当初用的是哪些版本。各模板版本的汇总见 [VERSIONS.md](VERSIONS.md)。

## 8. 模块（`kdev module`）

模块是**工程级**的：每个平台各生成一个独立的构建单元，并接入主工程。

| 平台 | 模块形态 | 默认位置（相对平台目录） | 接入方式 |
|---|---|---|---|
| Android | Gradle library module | `<kebab>/` | `settings.gradle.kts` 里 `include`，`app/build.gradle.kts` 里 `implementation(project(...))` |
| iOS | Swift Package | `Modules/<Pascal>/` | `project.yml` 的 `packages` 加本地包，app target 的 `dependencies` 加 `package` |
| Flutter | Dart package | `packages/<snake>/` | `pubspec.yaml` 的 `dependencies` 加 `path` 依赖 |
| React Native | 本地包 | `modules/<kebab>/` | `package.json` 的 `dependencies` 加 `file:` 依赖 |

### 8.1 template.json 的 `module` 段

```jsonc
"module": {
  "files": "module",                          // 包里的目录，渲染到模块目录
  "dir": "__KDEV_MODULE_KEBAB__",             // 模块目录，相对 outputDir
  "edits": [                                  // 接入主工程的改动，按顺序执行，都必须是幂等的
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

改动类型（`file` 都相对 outputDir）：

| type | 作用 | `module remove` 时 |
|---|---|---|
| `line` | 文件里没有这一行（去掉首尾空白比较）就加上：有 `after` 时插在第一个包含 `after` 文本的行后面，否则追加到文件末尾。找不到 `after` 时报错 | 删掉这一行 |
| `yaml` + `set` | 把路径处的值设为 `value`（保留文件里的注释和格式） | 删掉这个键 |
| `yaml` + `append` | 路径处的列表里没有相同的项就追加 `value`（列表不存在就创建） | 删掉这一项 |
| `json` + `set` | 把路径处的值设为 `value` | 删掉这个键 |

`"keep": true` 表示这是第一次建模块时需要的公共设置（比如声明 library 插件），删除模块时保留。

### 8.2 模块占位符

除了第 3 节的占位符，模块文件和 `module` 段里还可以用（以 `kdev module create user-profile` 为例）：

| 占位符 | 值 |
|---|---|
| `__KDEV_MODULE_NAME__` | `user-profile`（用户输入） |
| `__KDEV_MODULE_PASCAL__` | `UserProfile` |
| `__KDEV_MODULE_CAMEL__` | `userProfile` |
| `__KDEV_MODULE_SNAKE__` | `user_profile` |
| `__KDEV_MODULE_KEBAB__` | `user-profile` |

模块名规则：小写字母开头，只含小写字母、数字、`-`、`_`，不超过 30 个字符，不能是 `app`、`core`、`features`、`test` 等保留名。

### 8.3 模块骨架的内容

每个平台的模块骨架都包含同样的东西：

- 一个公开的标记类型 `<Pascal>Module`，只有一个常量 `name`（值是 `__KDEV_MODULE_NAME__`），用来确认模块已经接好。
- 一条测试 `<Pascal>ModuleTest`，用例 id `exposes_module_name`，断言 `name` 正确。
- 空的 `features/` 目录（放一个 `_dot_gitkeep`），模块里的功能和 app 里一样按 `features/<feature>/{presentation,domain,data}` 分层。
- 一份 `AGENTS.md`：说明这是一个模块、怎么构建和测试它、依赖规则。

依赖规则：app 依赖模块，模块不能依赖 app；模块之间只能依赖对方的 domain 层。

### 8.4 共享模块（`module pack` / `module add`）

`kdev module pack <name>` 把一个模块各平台的目录打成一个**模块包**目录：

```
<name>/
  kdev-module.json      { "name": "<name>", "kdev": "<版本>", "platforms": { "android": "android", "ios": "ios", ... } }
  android/  ios/  flutter/  rn/
```

`kdev module add <source>` 把模块包装进当前项目：`<source>` 可以是本地目录、git 地址或 npm 包。只装当前项目有、模块包里也有的平台，接入步骤用当前项目模板里的 `module.edits`。
