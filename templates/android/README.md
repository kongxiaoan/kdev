# @kongpingan/kdev-template-android

The Android template for [kdev](https://github.com/kongxiaoan/kdev). `kdev create app` renders it into `apps/android/`: a single-module Gradle project with Jetpack Compose, laid out by the [kdev mobile conventions](https://github.com/kongxiaoan/kdev/blob/main/docs/conventions/mobile.md).

You normally don't install this package yourself; the kdev CLI downloads it.

## What it generates

```
apps/android/
  settings.gradle.kts, build.gradle.kts, gradle.properties
  gradle/libs.versions.toml          version catalog
  gradlew, gradlew.bat, gradle/wrapper/
  app/build.gradle.kts
  app/src/main/java/<app id path>/
    app/                             <Name>Application, MainActivity, AppContainer
    features/home/
      presentation/                  HomeScreen, HomeViewModel, HomeUiState
      domain/                        Tip, TipRepository
      data/                          TipDto, TipMapper, TipLocalDataSource, TipRepositoryImpl
  app/src/test/java/<app id path>/
    features/home/presentation/      HomeViewModelTest
    features/home/data/              TipMapperTest
    features/home/fakes/             FakeTipRepository
    testing/                         MainDispatcherRule
```

- **Sample feature `home`** (tier T2): a list of tips read from a local data source, with loading, error (with retry) and list states. The same feature, class names and test case ids exist in every kdev platform template.
- **MVVM with StateFlow**: `HomeViewModel` extends `androidx.lifecycle.ViewModel` and exposes `uiState: StateFlow<HomeUiState>`; `HomeScreen` collects it with `collectAsStateWithLifecycle()`.
- **Manual dependency injection**: `AppContainer` builds `TipLocalDataSource` → `TipRepositoryImpl` and exposes a `ViewModelProvider.Factory` for `HomeViewModel`. No Hilt.
- **Tests**: local JVM unit tests with JUnit 4, `kotlinx-coroutines-test` and a hand-written `FakeTipRepository`. No mocking framework.

## Requirements

- JDK 17 or newer (the JDK bundled with Android Studio works)
- Android SDK with API 37 installed (`ANDROID_HOME` set, or `local.properties` with `sdk.dir`)
- Android Studio with support for AGP 9.5 to open the project (optional)

The Gradle wrapper downloads Gradle itself.

## Commands

Run in `apps/android/`:

```sh
./gradlew :app:assembleDebug   # build the debug APK
./gradlew test                 # run unit tests
```

## Versions

| Name | Key | Value | Kind | Reason |
|---|---|---|---|---|
| Gradle | `gradle` | 9.6.0 | build | Gradle version paired with AGP 9.5 and pinned through the wrapper. |
| Android Gradle Plugin | `agp` | 9.5.2 | build | Current stable AGP with built-in Kotlin support, so no separate kotlin-android plugin is needed. |
| Kotlin | `kotlin` | 2.2.10 | toolchain | Kotlin version AGP 9.5.2 compiles with; the Compose compiler plugin must match it. |
| JDK | `jdk` | 17+ | toolchain | AGP 9 requires at least JDK 17 to run Gradle; the JDK bundled with Android Studio works. |
| Java bytecode target | `javaTarget` | 11 | toolchain | Android Studio's default for new projects; supported on every device from minSdk up. |
| compileSdk | `compileSdk` | 37 | platform | Latest stable Android API, required by current AndroidX libraries. |
| targetSdk | `targetSdk` | 37 | platform | Targets the latest platform behavior, as Google Play requires for new apps. |
| minSdk | `minSdk` | 24 | platform | Android 7.0 covers nearly all active devices and is Android Studio's default. |
| Compose BOM | `composeBom` | 2026.12.00 | library | Latest stable BOM; keeps all Compose libraries on mutually tested versions. |
| Activity Compose | `activityCompose` | 1.13.0 | library | Latest stable release; provides setContent and edge-to-edge for ComponentActivity. |
| Lifecycle | `lifecycle` | 2.11.1 | library | Latest stable release; provides ViewModel, viewModelScope, viewModel() and collectAsStateWithLifecycle. |
| Kotlin Coroutines | `coroutines` | 1.11.0 | library | Latest stable release; built with Kotlin 2.2, so it works with the Kotlin version above. |
| JUnit | `junit` | 4.13.2 | test | Runner for local JVM unit tests that the Android Gradle Plugin supports out of the box. |
| Kotlin Coroutines Test | `coroutinesTest` | 1.11.0 | test | runTest and test dispatchers for ViewModel tests; same version as coroutines. |

The same list is in `template.json` (`versions`) and is copied into the generated project's `kdev.json`.

## License

Apache-2.0
