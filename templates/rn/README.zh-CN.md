# @kongpingan/kdev-template-rn

[English](https://github.com/kongxiaoan/kdev/blob/main/templates/rn/README.md) | 简体中文

`kdev create app` 的 React Native 模板。它生成 `apps/rn`：由官方 React Native Community CLI 创建的应用，加上 kdev 的三层 MVVM 结构和示例功能 `home`。示例演示完整流程 `HomeScreen` → `useHomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`；`GetTipsUseCase` 放业务规则（隐藏正文为空的提示，按标题排序）。

## 生成什么

1. **基础工程：** 在项目根目录运行官方脚手架：

   ```sh
   npx --yes @react-native-community/cli@21.1.2 init <NamePascal> \
     --directory apps/rn --package-name <app.id> --version 0.89.1 \
     --pm npm --skip-install --skip-git-init
   ```

   这一步有意不安装依赖和 iOS 包、不初始化 git：生成更快，也更适合离线环境，依赖在后面的步骤里安装。

2. **覆盖层（`files/`）：**

   ```
   App.tsx                         创建 AppContainer，显示 HomeScreen
   jest.config.js                  只把 *.test.ts(x) 当作测试
   src/app/AppContainer.ts         手写依赖注入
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

3. **清理：** 删除脚手架自带的 `__tests__/App.test.tsx`。

4. **合并 `package.json`：** 把 `@testing-library/react-native` 和它的 peer 依赖 `test-renderer` 加为开发依赖，用来测试 `useHomeViewModel` 这个 hook。

在 React Native 里 ViewModel 是一个 hook，所以叫 `useHomeViewModel`，文件仍然是 `HomeViewModel.ts`。hook 只能在组件里运行，所以 `AppContainer` 提供 ViewModel 的依赖（`getTipsUseCase`），由 `App.tsx` 调用 `useHomeViewModel(container.getTipsUseCase)`，再把结果传给 `HomeScreen`。

Jest 默认的 `testMatch` 会把 `__tests__/` 下的所有文件都当成测试，`fakes/FakeTipRepository.ts` 也会被运行。覆盖层里的 `jest.config.js` 把测试限定为 `__tests__/**/*.test.[jt]s(x)`。

## 模块

`kdev module create <name>` 把 `module/` 渲染到 `apps/rn/modules/<kebab>/`，这是一个本地 npm 包：

```
package.json                     @<app-kebab>/<kebab>，private，main/types -> src/index.ts
src/index.ts                     公开 API；导出 <Pascal>Module
src/<Pascal>Module.ts            标记，包含模块名
src/features/                    模块里的功能，分层和 app 相同
__tests__/<Pascal>Module.test.ts exposes_module_name
AGENTS.md, CLAUDE.md
```

包名带上应用名（`@my-shop/user-profile`），不会和 npm 上的包重名。接入只改一处：在 app 的 `dependencies` 里加 `"@<app-kebab>/<kebab>": "file:modules/<kebab>"`。`npm install` 会把它链接进 `node_modules`，app 用 `@my-shop/user-profile` 引入它。

不需要构建步骤，也不需要额外配置：Metro 和 Jest 会沿着符号链接找到 TypeScript 源码，用 app 的 Babel 配置转换；`tsconfig.json` 已经包含 `modules/`；app 的 Jest `testMatch` 会跑模块的测试。`react` 和 `react-native` 是 peer 依赖，所以模块用的是 app 里唯一的那一份。

创建模块之后，在 `apps/rn` 下运行：

```sh
npm install
npx tsc --noEmit
npm test -- modules/<kebab>
```

## 环境要求

- Node.js `^22.13.0 || ^24.3.0 || >=26.0.0` 和 npm
- Android：JDK 17+，Android SDK（compileSdk 37）
- iOS（仅 macOS）：支持以 iOS 15.1+ 为部署目标的 Xcode

详见 React Native 的[环境搭建](https://reactnative.dev/docs/set-up-your-environment)指南。

## 生成之后

在 `apps/rn` 下运行：

```sh
npm install
npx react-native spm add --deintegrate   # iOS：把依赖切换到 Swift Package Manager
npm run android
npm run ios
npm test
```

想继续用 CocoaPods 的话，跳过 `spm` 那一步，改为运行 `cd ios && bundle install && bundle exec pod install`。

## 版本

这个模板选定的 SDK、工具链和依赖版本，以及选择理由，见[模板版本清单](https://github.com/kongxiaoan/kdev/blob/main/docs/VERSIONS.md#react-native)。同样的内容也在 `template.json` 的 `versions` 里，并会写进生成项目的 `kdev.json`。
