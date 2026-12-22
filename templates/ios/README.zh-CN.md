# @kongpingan/kdev-template-ios

[English](https://github.com/kongxiaoan/kdev/blob/main/templates/ios/README.md) | 简体中文

[kdev](https://github.com/kongxiaoan/kdev) 的 iOS 模板。`kdev create app` 把它写到 `apps/ios/`，然后运行 `xcodegen generate` 生成 Xcode 工程。

## 生成什么

一个按 [kdev 移动端约定](https://github.com/kongxiaoan/kdev/blob/main/docs/conventions/mobile.md)组织的 SwiftUI 应用：三层（presentation、domain、data）加 MVVM，类名和 Android、Flutter、React Native 模板完全一致。

```
apps/ios/
  project.yml                      XcodeGen 配置（.xcodeproj 是生成的，不提交）
  <App>/
    app/                           <App>App（@main）, AppContainer（手写依赖注入）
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

`<App>` 是应用名的 PascalCase 形式。示例功能 `home` 从 `TipLocalDataSource` 读取三条写死的提示，所以不需要网络和后端就能运行。它演示了完整流程 `HomeScreen` → `HomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`；`GetTipsUseCase` 放业务规则（隐藏正文为空的提示，按标题排序）。`HomeViewModel` 是主 actor 上的 `@Observable` 类；`HomeScreen` 有加载中、带重试按钮的出错、列表（可下拉刷新）三种状态。

工程包含一个 app target（Bundle ID 就是你的 App ID，Info.plist 由构建设置生成）、一个由 app 承载的单元测试 target，以及一个负责构建、运行和测试的共享 scheme。测试用 XCTest，按 spec 里的用例 id 命名，例如 `test_shows_tips_after_refresh`。

## 环境要求

- macOS，Xcode 26.0 或更高版本（按 Xcode 27.3 编写）
- [XcodeGen](https://github.com/yonaskolb/XcodeGen) 2.47.0 或更高版本：`brew install xcodegen`

## 开始使用

```sh
cd apps/ios
xcodegen generate                   # 新增、移动或删除文件后要再运行一次
open <App>.xcodeproj
xcodebuild test -scheme <App> -destination 'platform=iOS Simulator,name=iPhone 17'
```

也可以在 Xcode 里按 ⌘U。没有安装 `iPhone 17` 模拟器时，从 `xcrun simctl list devices available` 里选一个。

`.xcodeproj` 在 `.gitignore` 里：`project.yml` 才是唯一来源，构建设置在那里改，然后重新生成。

## 模块

`kdev module create <name>` 用 `module/` 在 `apps/ios/Modules/<Module>/` 添加一个本地 Swift Package（`<Module>` 是模块名的 PascalCase 形式）：

```
Modules/<Module>/
  Package.swift                    library <Module>，测试 target <Module>Tests（iOS 17；macOS 14 供 `swift test` 用）
  Sources/<Module>/
    <Module>Module.swift           公开的标记类型，包含模块名
    features/                      功能，分层和 app 里一样
  Tests/<Module>Tests/             <Module>ModuleTest
  AGENTS.md, CLAUDE.md
```

它还会修改 `project.yml`：把包加到 `packages`，让 app target 依赖它，并让 app 的 scheme 跑它的测试、收集覆盖率。之后运行 `xcodegen generate`，app scheme 的 `xcodebuild test` 就会一起跑模块的测试。app 依赖模块，反过来不行；模块之间只能使用对方的 domain 类型。

## 版本

这个模板选定的 SDK、工具链和依赖版本，以及选择理由，见[模板版本清单](https://github.com/kongxiaoan/kdev/blob/main/docs/VERSIONS.md#ios)。同样的内容也在 `template.json` 的 `versions` 里，并会写进生成项目的 `kdev.json`。
