# AGENTS.md — __KDEV_MODULE_NAME__ module (Flutter)

This folder is the `__KDEV_MODULE_NAME__` module of the Flutter app: a local Dart package named `__KDEV_MODULE_SNAKE__`. The app depends on it through a `path` dependency in `../../pubspec.yaml`. **Read `../../AGENTS.md` first** (Flutter specifics) and `../../../../AGENTS.md` (rules shared by every platform).

## Where things are

| What | Path |
|---|---|
| Public API | `lib/__KDEV_MODULE_SNAKE__.dart` (the only file other code imports: `package:__KDEV_MODULE_SNAKE__/__KDEV_MODULE_SNAKE__.dart`) |
| Module marker | `lib/src/__KDEV_MODULE_SNAKE___module.dart` (`__KDEV_MODULE_PASCAL__Module.name`) |
| Features | `lib/src/features/<feature>/{presentation,domain,data}/` |
| Unit tests | `test/` (same folders as `lib/src/`) |

## Commands

Run from the Flutter app folder (`apps/flutter`):

```bash
flutter pub get                                   # in the app: resolves this package too
cd packages/__KDEV_MODULE_SNAKE__ && flutter test   # this module's tests
flutter analyze                                   # in the app: also analyzes this package
```

## Rules

- Features follow the same layers and naming as the app: class names exactly as in the spec (PascalCase), file names in snake_case, one public class per file, tests first with hand-written fakes.
- Export what other code may use from `lib/__KDEV_MODULE_SNAKE__.dart`; keep the rest in `lib/src/`.
- Dependencies: the app depends on this module; this module never imports the app (`package:__KDEV_APP_ID_LAST__/...`). Another module may use only this module's domain layer, and this module only another module's domain layer.
- Prefer no third-party packages; if you add one, record it in `../../../../kdev.json` and say why in the commit.
