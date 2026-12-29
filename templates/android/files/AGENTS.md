# AGENTS.md — Android app

This folder is the Android app of a kdev project. **Read `../../AGENTS.md` first**: it holds the rules shared by every platform (layers, names, tiers, tests, workflow). This file only adds what is specific to Android.

## Where things are

| What | Path |
|---|---|
| Source root | `app/src/main/java/__KDEV_APP_ID_PATH__/` (package `__KDEV_APP_ID__`) |
| Entry, DI | `app/` → `MainActivity.kt`, `__KDEV_NAME_PASCAL__Application.kt`, `AppModule.kt` (Hilt) |
| Features | `features/<feature>/{presentation,domain,data}/` |
| Unit tests | `app/src/test/java/__KDEV_APP_ID_PATH__/` (same folders as the source), fakes in `features/<feature>/fakes/`, `testing/MainDispatcherRule.kt` |
| Versions | `gradle/libs.versions.toml` (and recorded in `../../kdev.json`) |

## Commands

```bash
./gradlew :app:assembleDebug                                   # build
./gradlew test                                                 # all unit tests
./gradlew test --tests '*HomeViewModelTest.shows_tips_after_refresh'   # one test case by id
./gradlew :app:installDebug                                    # install on a connected device / emulator
```

## Adding a feature here

1. Make sure `../../spec/features/<feature>.yaml` exists and lists the classes and test cases.
2. Create the files in `features/<feature>/…` with exactly the class names from the spec; one class per file, file name = class name.
3. Write the tests from the spec first (`<Class>Test`, method name = case id), using hand-written `Fake<Class>` doubles. No mocking frameworks.
4. Implement data → domain → presentation, running `./gradlew test` after each layer.
5. Give the new classes an `@Inject` constructor, and the ViewModel `@HiltViewModel`. Bind each new Repository interface to its Impl in `app/AppModule.kt`, and pass the ViewModel to its screen with `hiltViewModel()`. Don't create dependencies inside a class.
6. If the build stops with `[Dagger/MissingBinding]`, the interface it names isn't bound in `AppModule` yet.

## Android specifics

- ViewModel: `androidx.lifecycle.ViewModel` exposing `StateFlow<<Page>UiState>`; screens collect it with `collectAsStateWithLifecycle()`.
- Domain classes are plain Kotlin: no `android.*`, `dagger.*`, Compose, Retrofit or Room imports. `javax.inject.Inject` on a UseCase constructor is the one exception.
- Unit tests call constructors directly with fakes; they don't start Hilt.
- Coroutine tests use `runTest` plus `MainDispatcherRule`.
- Add libraries through `gradle/libs.versions.toml`; if you change a version, update the matching entry in `../../kdev.json` and say why in the commit.
