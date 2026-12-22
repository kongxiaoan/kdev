# @kongpingan/kdev-template-rn

English | [简体中文](https://github.com/kongxiaoan/kdev/blob/main/templates/rn/README.zh-CN.md)

The React Native template for `kdev create app`. It generates `apps/rn`: an app created by the official React Native Community CLI, with kdev's three-layer MVVM structure and the `home` sample feature on top. The sample shows the full flow `HomeScreen` → `useHomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`; `GetTipsUseCase` holds the business rule (hide tips without a body, sort by title).

## What it generates

1. **Base:** runs the official scaffold from the project root:

   ```sh
   npx --yes @react-native-community/cli@21.1.2 init <NamePascal> \
     --directory apps/rn --package-name <app.id> --version 0.89.1 \
     --pm npm --skip-install --skip-git-init
   ```

   Dependencies, iOS packages and git are left out on purpose: generation stays fast and offline-friendly, and you install them in the next steps.

2. **Overlay (`files/`):**

   ```
   App.tsx                         creates AppContainer, shows HomeScreen
   jest.config.js                  only *.test.ts(x) files are tests
   src/app/AppContainer.ts         hand-written dependency injection
   src/features/home/
     presentation/  HomeScreen.tsx, HomeViewModel.ts (useHomeViewModel), HomeUiState.ts
     domain/        Tip.ts, GetTipsUseCase.ts, TipRepository.ts
     data/          TipDto.ts, TipMapper.ts, TipLocalDataSource.ts, TipRepositoryImpl.ts
   __tests__/features/home/
     presentation/  HomeViewModel.test.ts   shows_tips_after_refresh, shows_error_when_load_fails
     domain/        GetTipsUseCase.test.ts  hides_tips_without_body, sorts_tips_by_title
     data/          TipMapper.test.ts       maps_text_to_trimmed_body
     fakes/         FakeTipRepository.ts
   ```

3. **Cleanup:** removes the scaffold's `__tests__/App.test.tsx`.

4. **`package.json` merge:** adds `@testing-library/react-native` and its peer `test-renderer` as dev dependencies, used to test the `useHomeViewModel` hook.

In React Native the ViewModel is a hook, so it is named `useHomeViewModel`; the file is still `HomeViewModel.ts`. A hook can only run inside a component, so `AppContainer` provides the ViewModel's dependency (`getTipsUseCase`) and `App.tsx` calls `useHomeViewModel(container.getTipsUseCase)` and passes the result to `HomeScreen`.

The default Jest `testMatch` treats every file under `__tests__/` as a test, which would run `fakes/FakeTipRepository.ts`. The overlay's `jest.config.js` limits tests to `__tests__/**/*.test.[jt]s(x)`.

## Modules

`kdev module create <name>` renders `module/` into `apps/rn/modules/<kebab>/`, a local npm package:

```
package.json                     @<app-kebab>/<kebab>, private, main/types -> src/index.ts
src/index.ts                     public API; exports <Pascal>Module
src/<Pascal>Module.ts            marker with the module name
src/features/                    the module's features, same layers as the app
__tests__/<Pascal>Module.test.ts exposes_module_name
AGENTS.md, CLAUDE.md
```

The package is named after the app (`@my-shop/user-profile`) so it never collides with a registry package. It is wired in with one edit: `"@<app-kebab>/<kebab>": "file:modules/<kebab>"` in the app's `dependencies`. `npm install` links it into `node_modules`, and the app imports it as `@my-shop/user-profile`.

There is no build step and no extra config: Metro and Jest follow the symlink to the TypeScript sources and transform them with the app's Babel config, `tsconfig.json` already includes `modules/`, and the app's Jest `testMatch` runs the module's tests. `react` and `react-native` are peer dependencies, so the module uses the app's single copy.

After creating a module, run in `apps/rn`:

```sh
npm install
npx tsc --noEmit
npm test -- modules/<kebab>
```

## Requirements

- Node.js `^22.13.0 || ^24.3.0 || >=26.0.0` and npm
- Android: JDK 17+, Android SDK (compileSdk 37)
- iOS (macOS only): Xcode that supports iOS 15.1+ deployment

See the React Native [environment setup](https://reactnative.dev/docs/set-up-your-environment) guide.

## After generating

Run in `apps/rn`:

```sh
npm install
npx react-native spm add --deintegrate   # iOS: switch dependencies to Swift Package Manager
npm run android
npm run ios
npm test
```

To stay on CocoaPods instead of Swift Package Manager, skip the `spm` step and run `cd ios && bundle install && bundle exec pod install`.

## Versions

| Name | Key | Value | Kind | Reason |
|---|---|---|---|---|
| React Native | `reactNative` | `0.89.1` | library | Latest stable release; passed to init with --version so every generated project gets the same version. |
| React | `react` | `19.3.0` | library | Exact version pinned by the React Native 0.89.1 app template. |
| React Native Community CLI | `rnCli` | `21.1.2` | build | Latest stable CLI; pinned in the init command so scaffolding is reproducible, and the template keeps the same version as a dev dependency. |
| Node.js | `node` | `^22.13.0 \|\| ^24.3.0 \|\| >=26.0.0` | toolchain | Engine range required by react-native 0.89.1 (stricter than the scaffold's own >= 22.11.0). |
| TypeScript | `typescript` | `^6.0.3` | toolchain | Version shipped by the React Native 0.89.1 app template with @react-native/typescript-config. |
| react-native-safe-area-context | `safeAreaContext` | `^5.5.2` | library | Shipped by the React Native app template; App.tsx uses it to keep content out of notches and system bars. |
| Jest | `jest` | `^29.6.3` | test | Test runner shipped by the React Native 0.89.1 app template with @react-native/jest-preset. |
| React Native Testing Library | `testingLibrary` | `14.1.1` | test | Latest stable; its renderHook and act test the useHomeViewModel hook without rendering a screen. |
| test-renderer | `testRenderer` | `1.3.3` | test | Required peer dependency of React Native Testing Library 14 (replaces the deprecated react-test-renderer). |
| Android minSdk | `minSdk` | `24` | platform | Minimum Android version (7.0) defined by React Native 0.89.1. |
| Android compileSdk | `compileSdk` | `37` | platform | Defined by the React Native 0.89.1 app template. |
| Android targetSdk | `targetSdk` | `37` | platform | Defined by the React Native 0.89.1 app template. |
| Kotlin | `kotlin` | `2.3.21` | toolchain | Kotlin version set by the React Native 0.89.1 Android template. |
| Gradle | `gradle` | `9.4.1` | build | Gradle wrapper version shipped by the React Native 0.89.1 Android template. |
| iOS deployment target | `iosDeploymentTarget` | `15.1` | platform | Minimum iOS version supported by React Native 0.89.1 (min_ios_version_supported). |
| iOS dependency manager | `iosDependencyManager` | `Swift Package Manager` | build | Default for new React Native 0.87+ apps on macOS; set up by `npx react-native spm add --deintegrate` after npm install. |
