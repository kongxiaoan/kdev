# @kongpingan/kdev-template-flutter

The Flutter template for [kdev](https://github.com/kongxiaoan/kdev). `kdev create app` uses it to generate `apps/flutter`.

## What it generates

1. **Native folders from the official scaffold.** kdev runs `flutter create apps/flutter --org <org> --project-name <name> --platforms android,ios --no-pub`, so the Android application id and the iOS bundle id are both exactly your app id (`com.example.myshop` → org `com.example`, Dart package `myshop`).
2. **An overlay** that replaces `pubspec.yaml`, `analysis_options.yaml` and `lib/main.dart`, and adds the sample `home` feature laid out by the kdev mobile conventions (three layers + MVVM, the same class names as on Android, iOS and React Native):

```
lib/
  main.dart
  app/
    app.dart                      App (MaterialApp)
    app_container.dart            AppContainer (hand-written DI)
  features/home/
    presentation/
      home_screen.dart            HomeScreen
      home_view_model.dart        HomeViewModel (ChangeNotifier)
      home_ui_state.dart          HomeUiState
    domain/
      tip.dart                    Tip
      tip_repository.dart         TipRepository
    data/
      tip_dto.dart                TipDto
      tip_mapper.dart             TipMapper
      tip_local_data_source.dart  TipLocalDataSource
      tip_repository_impl.dart    TipRepositoryImpl
test/
  features/home/
    presentation/home_view_model_test.dart   shows_tips_after_refresh, shows_error_when_load_fails
    data/tip_mapper_test.dart                maps_text_to_trimmed_body
    fakes/fake_tip_repository.dart           FakeTipRepository
```

The scaffold's `test/widget_test.dart` is removed. The sample data is local, so the app runs without a network or a backend. There are no third-party runtime packages.

## Requirements

- Flutter 3.44 or newer on `PATH` (Dart 3.12+)
- Android: Android Studio or the Android SDK, JDK 17
- iOS: macOS with Xcode

If `flutter` is not installed, kdev skips the scaffold step and prints the `flutter create` command to run later.

## After generating

```sh
cd apps/flutter
flutter pub get
flutter run
flutter test
```

## Versions

| Name | Key | Value | Kind | Reason |
|---|---|---|---|---|
| Flutter SDK | `flutter` | 3.44.1 | toolchain | Current stable release; the template is generated and tested with it. |
| Dart SDK constraint | `dart` | ^3.12.0 | toolchain | Dart version bundled with Flutter 3.44; allows newer 3.x patch and minor releases. |
| Android minSdk | `minSdk` | 24 | platform | Flutter 3.44 default (flutter.minSdkVersion), left as the scaffold sets it. |
| Android compileSdk | `compileSdk` | 36 | platform | Flutter 3.44 default (flutter.compileSdkVersion), left as the scaffold sets it. |
| Android targetSdk | `targetSdk` | 36 | platform | Flutter 3.44 default (flutter.targetSdkVersion), left as the scaffold sets it. |
| iOS deployment target | `iosDeploymentTarget` | 13.0 | platform | Set by flutter create in Flutter 3.44; the lowest iOS version Flutter supports. |
| Android Gradle Plugin | `agp` | 9.0.1 | build | Pinned by flutter create in Flutter 3.44; kept so the Flutter Gradle plugin stays compatible. |
| Kotlin Gradle Plugin | `kotlin` | 2.3.20 | build | Pinned by flutter create in Flutter 3.44 for the Android host app. |
| Gradle | `gradle` | 9.1.0 | build | Gradle wrapper version written by flutter create in Flutter 3.44. |
| flutter_lints | `flutter_lints` | ^6.0.0 | test | Official recommended lint set; same version flutter create adds. |
| flutter_test | `flutter_test` | sdk | test | Ships with the Flutter SDK; no mock framework, tests use hand-written fakes. |

The Android and iOS values come from `flutter create`, so a newer Flutter on your machine may produce newer ones. `kdev.json` records the values listed here.
