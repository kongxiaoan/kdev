# AGENTS.md — module `__KDEV_MODULE_NAME__` (Android)

This folder is a Gradle Android library module of the Android app, created by `kdev module create __KDEV_MODULE_NAME__`. **Read `../AGENTS.md` first** (and through it `../../../AGENTS.md`): the layers, names, tiers and test rules there apply here unchanged.

## Where things are

| What | Path |
|---|---|
| Source root | `src/main/java/__KDEV_APP_ID_PATH__/__KDEV_MODULE_SNAKE__/` (package `__KDEV_APP_ID__.__KDEV_MODULE_SNAKE__`) |
| Marker | `__KDEV_MODULE_PASCAL__Module.kt` (`name` constant; tested by `__KDEV_MODULE_PASCAL__ModuleTest.exposes_module_name`) |
| Features | `features/<feature>/{presentation,domain,data}/`, same layers and class names as in the app |
| Unit tests | `src/test/java/__KDEV_APP_ID_PATH__/__KDEV_MODULE_SNAKE__/` (same folders as the source) |
| Build file | `build.gradle.kts`; libraries come from `../gradle/libs.versions.toml` |

## Commands

Run in `apps/android/`:

```bash
./gradlew :__KDEV_MODULE_KEBAB__:test              # this module's unit tests
./gradlew :__KDEV_MODULE_KEBAB__:assembleDebug     # build this module
```

## Wiring and dependency rules

- The module is included in `settings.gradle.kts` and the app depends on it with `implementation(project(":__KDEV_MODULE_KEBAB__"))`. Hilt works here as in the app: `@Inject` constructors and `@HiltViewModel`. Bind the module's Repository interfaces in the app's `app/AppModule.kt`, like the app's own features.
- **app → module only.** This module must never depend on `:app`.
- **Between modules, only the domain layer.** Another module may use this module's `features/*/domain` types (entities, repository interfaces, use cases), never its `data` or `presentation` classes, and the reverse.
- Add libraries through `../gradle/libs.versions.toml`, never with hard-coded versions here.
