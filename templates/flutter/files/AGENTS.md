# AGENTS.md — Flutter app

This folder is the Flutter app of a kdev project. **Read `../../AGENTS.md` first**: it holds the rules shared by every platform (layers, names, tiers, tests, workflow). This file only adds what is specific to Flutter.

## Where things are

| What | Path |
|---|---|
| Dart package | `pubspec.yaml`, package name `__KDEV_APP_ID_LAST__` (imports are `package:__KDEV_APP_ID_LAST__/...`) |
| Entry, DI | `lib/main.dart`, `lib/app/app.dart`, `lib/app/app_container.dart` |
| Features | `lib/features/<feature>/{presentation,domain,data}/` |
| Unit tests | `test/` (same folders as `lib/`), fakes in `test/features/<feature>/fakes/` |
| Native shells | `android/`, `ios/` (from `flutter create`; app code doesn't go there) |
| Versions | `pubspec.yaml` and `../../kdev.json` |

## Commands

```bash
flutter pub get
flutter analyze
flutter test
flutter test --plain-name shows_tips_after_refresh   # one test case by id
flutter run
```

## Adding a feature here

1. Make sure `../../spec/features/<feature>.yaml` exists and lists the classes and test cases.
2. Create the files in `lib/features/<feature>/…`. **Class names are exactly those in the spec (PascalCase); file names are their snake_case form** (`HomeViewModel` → `home_view_model.dart`). One public class per file.
3. Write the tests first: `<class>_test.dart`, `test('<case_id>', …)`, hand-written `Fake<Class>` doubles. No mocking packages.
4. Implement data → domain → presentation, running `flutter test` after each layer.
5. Wire the new classes in `lib/app/app_container.dart`.

## Flutter specifics

- ViewModel: a `ChangeNotifier` holding an immutable `<Page>UiState` with `copyWith`; screens listen with `ListenableBuilder`.
- Domain files import only `dart:` libraries: no `package:flutter`, no HTTP or storage packages.
- Keep `flutter analyze` clean (`analysis_options.yaml` uses `flutter_lints`).
- Prefer no third-party packages; if you add one, record it in `../../kdev.json` and say why in the commit.
