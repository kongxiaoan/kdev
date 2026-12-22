# @kongpingan/kdev-template-ios

English | [简体中文](https://github.com/kongxiaoan/kdev/blob/main/templates/ios/README.zh-CN.md)

The iOS template for [kdev](https://github.com/kongxiaoan/kdev). `kdev create app` writes it to `apps/ios/` and then runs `xcodegen generate` to create the Xcode project.

## What it generates

A SwiftUI app laid out by the [kdev mobile conventions](https://github.com/kongxiaoan/kdev/blob/main/docs/conventions/mobile.en.md): three layers (presentation, domain, data) with MVVM, and the same class names as the Android, Flutter and React Native templates.

```
apps/ios/
  project.yml                      XcodeGen spec (the .xcodeproj is generated, not committed)
  <App>/
    app/                           <App>App (@main), AppContainer (hand-written DI)
    features/home/
      presentation/                HomeScreen, HomeViewModel, HomeUiState
      domain/                      Tip, GetTipsUseCase, TipRepository
      data/                        TipDto, TipMapper, TipLocalDataSource, TipRepositoryImpl
    Assets.xcassets/               AppIcon, AccentColor
  <App>Tests/
    features/home/
      presentation/                HomeViewModelTest
      domain/                      GetTipsUseCaseTest
      data/                        TipMapperTest
      fakes/                       FakeTipRepository
```

`<App>` is your app name in PascalCase. The sample `home` feature reads three hard-coded tips from `TipLocalDataSource`, so the app runs without a network or backend. It shows the full flow `HomeScreen` → `HomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`; `GetTipsUseCase` holds the business rule (hide tips without a body, sort by title). `HomeViewModel` is an `@Observable` class on the main actor; `HomeScreen` shows a loading state, an error state with a Retry button, and the list (pull to refresh).

The project has one app target (bundle ID = your App ID, Info.plist generated from build settings), one unit test target hosted by the app, and one shared scheme that builds, runs and tests. Tests use XCTest and are named after the spec case ids, such as `test_shows_tips_after_refresh`.

## Requirements

- macOS with Xcode 26.0 or later (written against Xcode 27.3)
- [XcodeGen](https://github.com/yonaskolb/XcodeGen) 2.47.0 or later: `brew install xcodegen`

## Getting started

```sh
cd apps/ios
xcodegen generate                   # again after adding, moving or removing files
open <App>.xcodeproj
xcodebuild test -scheme <App> -destination 'platform=iOS Simulator,name=iPhone 17'
```

Or press ⌘U in Xcode. If `iPhone 17` isn't installed, pick a simulator from `xcrun simctl list devices available`.

The `.xcodeproj` is in `.gitignore`: `project.yml` is the source of truth, so change build settings there and regenerate.

## Modules

`kdev module create <name>` adds a local Swift Package from `module/` at `apps/ios/Modules/<Module>/` (`<Module>` is the name in PascalCase):

```
Modules/<Module>/
  Package.swift                    library <Module>, test target <Module>Tests (iOS 17, macOS 14 for `swift test`)
  Sources/<Module>/
    <Module>Module.swift           public marker type with the module name
    features/                      features, laid out like the app's
  Tests/<Module>Tests/             <Module>ModuleTest
  AGENTS.md, CLAUDE.md
```

It also edits `project.yml`: the package goes under `packages`, the app target depends on it, and the app scheme runs its tests and gathers its coverage. Run `xcodegen generate` afterwards; the app scheme's `xcodebuild test` then runs the module's tests too. The app depends on modules, never the reverse, and modules use only each other's domain types.

## Versions

| Name | Key | Value | Kind | Reason |
|---|---|---|---|---|
| Xcode | `xcode` | `>=26.0` | toolchain | App Store uploads need the iOS 26 SDK or later; written against Xcode 27.3, the current stable release. |
| Swift language mode | `swiftLanguageMode` | `6` | toolchain | New code starts with full compile-time data-race checking; the sample needs only @MainActor and Sendable. |
| iOS deployment target | `iosDeploymentTarget` | `17.0` | platform | Lowest iOS version with the Observation framework (@Observable), which the ViewModels use. |
| XcodeGen | `xcodegen` | `>=2.47.0` | build | First release whose generated projects open in Xcode 27.2+; enforced by minimumXcodeGenVersion, latest is 2.49.1. |
| Xcode project format | `projectFormat` | `xcode16_0` | build | XcodeGen's default format (objectVersion 77); opens in every supported Xcode, no newer project features needed. |
| Unit test framework | `testFramework` | `XCTest` | test | Bundled with Xcode and supports the func test_<case_id>() naming the conventions require. |
