# @kongpingan/kdev-template-android

[English](https://github.com/kongxiaoan/kdev/blob/main/templates/android/README.md) | 简体中文

[kdev](https://github.com/kongxiaoan/kdev) 的 Android 模板。`kdev create app` 把它渲染到 `apps/android/`：一个使用 Jetpack Compose 的单模块 Gradle 工程，按 [kdev 移动端约定](https://github.com/kongxiaoan/kdev/blob/main/docs/conventions/mobile.md)组织。

一般不需要自己安装这个包，kdev 命令行会下载它。

## 生成什么

```
apps/android/
  settings.gradle.kts, build.gradle.kts, gradle.properties
  gradle/libs.versions.toml          版本目录（version catalog）
  gradlew, gradlew.bat, gradle/wrapper/
  app/build.gradle.kts
  app/src/main/java/<App ID 路径>/
    app/                             <Name>Application, MainActivity, AppModule
    features/home/
      presentation/                  HomeScreen, HomeViewModel, HomeUiState
      domain/                        Tip, GetTipsUseCase, TipRepository
      data/                          TipDto, TipMapper, TipLocalDataSource, TipRepositoryImpl
  app/src/test/java/<App ID 路径>/
    features/home/presentation/      HomeViewModelTest
    features/home/domain/            GetTipsUseCaseTest
    features/home/data/              TipMapperTest
    features/home/fakes/             FakeTipRepository
    testing/                         MainDispatcherRule
```

- **示例功能 `home`**（T3 级，完整流程：`HomeScreen` → `HomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`）：从本地数据源读取一个提示列表，有加载中、出错（可重试）、列表三种状态。`GetTipsUseCase` 放业务规则（隐藏正文为空的提示，按标题排序）。kdev 每个平台的模板都有同样的功能、类名和测试用例 id。
- **MVVM + StateFlow**：`HomeViewModel` 继承 `androidx.lifecycle.ViewModel`，对外提供 `uiState: StateFlow<HomeUiState>`；`HomeScreen` 用 `collectAsStateWithLifecycle()` 收集。
- **Hilt**：`AppModule` 把 `TipRepository` 绑定到 `TipRepositoryImpl`；其他类的构造函数加 `@Inject`，`HomeViewModel` 是 `@HiltViewModel`，`MainActivity` 用 `hiltViewModel()` 拿到它。漏了绑定，编译就会报错。单元测试直接调构造函数，不启动 Hilt。
- **测试**：本地 JVM 单元测试，使用 JUnit 4、`kotlinx-coroutines-test` 和手写的 `FakeTipRepository`，不用 mock 框架。

## 环境要求

- JDK 17 或更高版本（Android Studio 自带的 JDK 就行）
- 装好 API 37 的 Android SDK（设置了 `ANDROID_HOME`，或 `local.properties` 里有 `sdk.dir`）
- 用 Android Studio 打开工程时，需要支持 AGP 9.5 的版本（可选）

Gradle 本身由 Gradle wrapper 下载。

## 命令

在 `apps/android/` 下运行：

```sh
./gradlew :app:assembleDebug   # 编译 debug APK
./gradlew test                 # 跑单元测试
```

## 模块

`kdev module create <name>` 把 `module/` 渲染到 `apps/android/<kebab-name>/`：一个 Gradle Android library 模块（namespace 是 `<app id>.<snake_name>`，已启用 Compose 和 Hilt），包含标记对象 `<Pascal>Module`、它的测试 `<Pascal>ModuleTest.exposes_module_name`、一个空的 `features/` 目录（功能的分层和 app 里一样），以及写明构建命令和依赖规则的 `AGENTS.md`。

然后命令行把它接入工程：

- `gradle/libs.versions.toml`：添加 `android-library` 插件（删掉最后一个模块时也保留）
- `build.gradle.kts`：`alias(libs.plugins.android.library) apply false`（同样保留）
- `settings.gradle.kts`：`include(":<kebab-name>")`
- `app/build.gradle.kts`：`implementation(project(":<kebab-name>"))`

模块只用版本目录里已有的库，不会引入新版本。用 `./gradlew :<kebab-name>:test` 测试它。app 依赖模块，反过来不行；模块之间只能依赖对方的 domain 层。

## 版本

这个模板选定的 SDK、工具链和依赖版本，以及选择理由，见[模板版本清单](https://github.com/kongxiaoan/kdev/blob/main/docs/VERSIONS.md#android)。同样的内容也在 `template.json` 的 `versions` 里，并会写进生成项目的 `kdev.json`。

## 许可证

Apache-2.0
