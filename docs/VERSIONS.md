# 模板版本清单

[English](VERSIONS.en.md) | 简体中文

<!-- 由 scripts/gen_versions.js 根据 templates/*/template.json 生成，不要手改。 -->

kdev 每个平台模板选定的 SDK、工具链和依赖版本。生成项目时，这些记录会原样写进项目的 `kdev.json`。字段含义见 [TEMPLATES.md 第 7 节](TEMPLATES.md#7-版本记录)。选择理由直接取自 `template.json`，统一用英文。

## Android

`@kongpingan/kdev-template-android@0.6.1`

| 名称 | key | 版本 / 取值 | 类别 | 选择理由 |
|---|---|---|---|---|
| Gradle | `gradle` | `9.6.0` | 构建工具 | Gradle version paired with AGP 9.5 and pinned through the wrapper. |
| Android Gradle Plugin | `agp` | `9.5.2` | 构建工具 | Current stable AGP with built-in Kotlin support, so no separate kotlin-android plugin is needed. |
| Kotlin | `kotlin` | `2.2.10` | 语言 / 工具链 | Kotlin version AGP 9.5.2 compiles with; the Compose compiler plugin must match it. |
| KSP | `ksp` | `2.3.16` | 构建工具 | Runs Hilt's code generator; works with the Kotlin support built into AGP 9. |
| JDK | `jdk` | `17+` | 语言 / 工具链 | AGP 9 requires at least JDK 17 to run Gradle; the JDK bundled with Android Studio works. |
| Java bytecode target | `javaTarget` | `11` | 语言 / 工具链 | Android Studio's default for new projects; supported on every device from minSdk up. |
| compileSdk | `compileSdk` | `37.2` | 系统版本 | Android 17 with minor API level 2 (release(37) { minorApiLevel = 2 }); Compose UI 1.13 from the Compose BOM requires compileSdk 37.1 or newer. |
| targetSdk | `targetSdk` | `37` | 系统版本 | Targets the latest platform behavior, as Google Play requires for new apps. |
| minSdk | `minSdk` | `24` | 系统版本 | Android 7.0 covers nearly all active devices and is Android Studio's default. |
| Compose BOM | `composeBom` | `2026.12.00` | 运行时依赖 | Latest stable BOM; keeps all Compose libraries on mutually tested versions. |
| Activity Compose | `activityCompose` | `1.13.0` | 运行时依赖 | Latest stable release; provides setContent and edge-to-edge for ComponentActivity. |
| Lifecycle | `lifecycle` | `2.11.1` | 运行时依赖 | Latest stable release; provides ViewModel, viewModelScope and collectAsStateWithLifecycle. |
| Hilt | `hilt` | `2.61` | 运行时依赖 | Dependency injection recommended by Android; wiring mistakes fail the build instead of the running app. |
| AndroidX Hilt | `androidxHilt` | `1.4.0` | 运行时依赖 | Provides hiltViewModel(), which also works for screens inside a navigation graph. |
| Kotlin Coroutines | `coroutines` | `1.11.0` | 运行时依赖 | Latest stable release; built with Kotlin 2.2, so it works with the Kotlin version above. |
| JUnit | `junit` | `4.13.2` | 测试 | Runner for local JVM unit tests that the Android Gradle Plugin supports out of the box. |
| Kotlin Coroutines Test | `coroutinesTest` | `1.11.0` | 测试 | runTest and test dispatchers for ViewModel tests; same version as coroutines. |

## iOS

`@kongpingan/kdev-template-ios@0.6.1`

| 名称 | key | 版本 / 取值 | 类别 | 选择理由 |
|---|---|---|---|---|
| Xcode | `xcode` | `>=26.0` | 语言 / 工具链 | App Store uploads need the iOS 26 SDK or later; written against Xcode 27.3, the current stable release. |
| Swift language mode | `swiftLanguageMode` | `6` | 语言 / 工具链 | New code starts with full compile-time data-race checking; the sample needs only @MainActor and Sendable. |
| iOS deployment target | `iosDeploymentTarget` | `17.0` | 系统版本 | Lowest iOS version with the Observation framework (@Observable), which the ViewModels use. |
| XcodeGen | `xcodegen` | `>=2.47.0` | 构建工具 | First release whose generated projects open in Xcode 27.2+; enforced by minimumXcodeGenVersion, latest is 2.49.1. |
| Xcode project format | `projectFormat` | `xcode16_0` | 构建工具 | XcodeGen's default format (objectVersion 77); opens in every supported Xcode, no newer project features needed. |
| Unit test framework | `testFramework` | `XCTest` | 测试 | Bundled with Xcode and supports the func test_<case_id>() naming the conventions require. |

## Flutter

`@kongpingan/kdev-template-flutter@0.6.1`

| 名称 | key | 版本 / 取值 | 类别 | 选择理由 |
|---|---|---|---|---|
| Flutter SDK | `flutter` | `3.44.1` | 语言 / 工具链 | Current stable release; the template is generated and tested with it. |
| Dart SDK constraint | `dart` | `^3.12.0` | 语言 / 工具链 | Dart version bundled with Flutter 3.44; allows newer 3.x patch and minor releases. |
| Android minSdk | `minSdk` | `24` | 系统版本 | Flutter 3.44 default (flutter.minSdkVersion), left as the scaffold sets it. |
| Android compileSdk | `compileSdk` | `36` | 系统版本 | Flutter 3.44 default (flutter.compileSdkVersion), left as the scaffold sets it. |
| Android targetSdk | `targetSdk` | `36` | 系统版本 | Flutter 3.44 default (flutter.targetSdkVersion), left as the scaffold sets it. |
| iOS deployment target | `iosDeploymentTarget` | `13.0` | 系统版本 | Set by flutter create in Flutter 3.44; the lowest iOS version Flutter supports. |
| Android Gradle Plugin | `agp` | `9.0.1` | 构建工具 | Pinned by flutter create in Flutter 3.44; kept so the Flutter Gradle plugin stays compatible. |
| Kotlin Gradle Plugin | `kotlin` | `2.3.20` | 构建工具 | Pinned by flutter create in Flutter 3.44 for the Android host app. |
| Gradle | `gradle` | `9.1.0` | 构建工具 | Gradle wrapper version written by flutter create in Flutter 3.44. |
| flutter_lints | `flutter_lints` | `^6.0.0` | 测试 | Official recommended lint set; same version flutter create adds. |
| flutter_test | `flutter_test` | `sdk` | 测试 | Ships with the Flutter SDK; no mock framework, tests use hand-written fakes. |

## React Native

`@kongpingan/kdev-template-rn@0.6.1`

| 名称 | key | 版本 / 取值 | 类别 | 选择理由 |
|---|---|---|---|---|
| React Native | `reactNative` | `0.89.1` | 运行时依赖 | Latest stable release; passed to init with --version so every generated project gets the same version. |
| React | `react` | `19.3.0` | 运行时依赖 | Exact version pinned by the React Native 0.89.1 app template. |
| React Native Community CLI | `rnCli` | `21.1.2` | 构建工具 | Latest stable CLI; pinned in the init command so scaffolding is reproducible, and the template keeps the same version as a dev dependency. |
| Node.js | `node` | `^22.13.0 \|\| ^24.3.0 \|\| >=26.0.0` | 语言 / 工具链 | Engine range required by react-native 0.89.1 (stricter than the scaffold's own >= 22.11.0). |
| TypeScript | `typescript` | `^6.0.3` | 语言 / 工具链 | Version shipped by the React Native 0.89.1 app template with @react-native/typescript-config. |
| react-native-safe-area-context | `safeAreaContext` | `^5.5.2` | 运行时依赖 | Shipped by the React Native app template; App.tsx uses it to keep content out of notches and system bars. |
| Jest | `jest` | `^29.6.3` | 测试 | Test runner shipped by the React Native 0.89.1 app template with @react-native/jest-preset. |
| React Native Testing Library | `testingLibrary` | `14.1.1` | 测试 | Latest stable; its renderHook and act test the useHomeViewModel hook without rendering a screen. |
| test-renderer | `testRenderer` | `1.3.3` | 测试 | Required peer dependency of React Native Testing Library 14 (replaces the deprecated react-test-renderer). |
| Android minSdk | `minSdk` | `24` | 系统版本 | Minimum Android version (7.0) defined by React Native 0.89.1. |
| Android compileSdk | `compileSdk` | `37` | 系统版本 | Defined by the React Native 0.89.1 app template. |
| Android targetSdk | `targetSdk` | `37` | 系统版本 | Defined by the React Native 0.89.1 app template. |
| Kotlin | `kotlin` | `2.3.21` | 语言 / 工具链 | Kotlin version set by the React Native 0.89.1 Android template. |
| Gradle | `gradle` | `9.4.1` | 构建工具 | Gradle wrapper version shipped by the React Native 0.89.1 Android template. |
| iOS deployment target | `iosDeploymentTarget` | `15.1` | 系统版本 | Minimum iOS version supported by React Native 0.89.1 (min_ios_version_supported). |
| iOS dependency manager | `iosDependencyManager` | `Swift Package Manager` | 构建工具 | Default for new React Native 0.87+ apps on macOS; set up by `npx react-native spm add --deintegrate` after npm install. |

