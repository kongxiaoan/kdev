# AGENTS.md — iOS app

This folder is the iOS app of a kdev project. **Read `../../AGENTS.md` first**: it holds the rules shared by every platform (layers, names, tiers, tests, workflow). This file only adds what is specific to iOS.

## Where things are

| What | Path |
|---|---|
| Xcode project spec | `project.yml` (XcodeGen). The `.xcodeproj` is generated and not committed |
| Source root | `__KDEV_NAME_PASCAL__/` |
| Entry, DI | `__KDEV_NAME_PASCAL__/app/` → `__KDEV_NAME_PASCAL__App.swift`, `AppContainer.swift` |
| Features | `__KDEV_NAME_PASCAL__/features/<feature>/{presentation,domain,data}/` |
| Unit tests | `__KDEV_NAME_PASCAL__Tests/` (same folders as the source), fakes in `features/<feature>/fakes/` |
| Versions | `project.yml` (deployment target, Swift version) and `../../kdev.json` |

## Commands

```bash
xcodegen generate        # REQUIRED after adding, removing or renaming any file
open __KDEV_NAME_PASCAL__.xcodeproj
xcodebuild test -scheme __KDEV_NAME_PASCAL__ -destination 'platform=iOS Simulator,name=iPhone 17'
xcodebuild test -scheme __KDEV_NAME_PASCAL__ -destination 'platform=iOS Simulator,name=iPhone 17' \
  -only-testing:__KDEV_NAME_PASCAL__Tests/HomeViewModelTest/test_shows_tips_after_refresh   # one test case
xcrun simctl list devices available   # if "iPhone 17" doesn't exist, pick another simulator
```

## Adding a feature here

1. Make sure `../../spec/features/<feature>.yaml` exists and lists the classes and test cases.
2. Create the files in `__KDEV_NAME_PASCAL__/features/<feature>/…` with exactly the class names from the spec; one type per file, file name = type name.
3. Write the tests first: XCTest class `<Class>Test`, methods `func test_<case_id>()`, hand-written `Fake<Class>` doubles. No mocking frameworks.
4. Run `xcodegen generate` so the new files are in the project.
5. Implement data → domain → presentation, running the tests after each layer.
6. Wire the new classes in `app/AppContainer.swift`.

## iOS specifics

- Swift 6 language mode: ViewModels, `AppContainer` and ViewModel tests are `@MainActor`; repositories and data sources are `Sendable`.
- ViewModel: `@Observable final class` with `private(set) var uiState` and `async` actions.
- Repository protocols live in `domain/`, async throwing (`func getTips() async throws -> [Tip]`).
- Domain files import only Foundation: no SwiftUI, UIKit or networking.
