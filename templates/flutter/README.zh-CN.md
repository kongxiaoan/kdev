# @kongpingan/kdev-template-flutter

[English](https://github.com/kongxiaoan/kdev/blob/main/templates/flutter/README.md) | 简体中文

[kdev](https://github.com/kongxiaoan/kdev) 的 Flutter 模板。`kdev create app` 用它生成 `apps/flutter`。

## 生成什么

1. **原生目录来自官方脚手架。** kdev 运行 `flutter create apps/flutter --org <org> --project-name <name> --platforms android,ios --no-pub`，所以 Android 的 application id 和 iOS 的 bundle id 都和你的 App ID 完全一致（`com.example.myshop` → org 是 `com.example`，Dart 包名是 `myshop`）。
2. **覆盖层**：替换 `pubspec.yaml`、`analysis_options.yaml` 和 `lib/main.dart`，并加上按 kdev 移动端约定组织的示例功能 `home`（三层加 MVVM，类名和 Android、iOS、React Native 一致）。示例演示完整流程 `HomeScreen` → `HomeViewModel` → `GetTipsUseCase` → `TipRepository` → `TipLocalDataSource`；`GetTipsUseCase`（`lib/features/home/domain/get_tips_use_case.dart`）放业务规则（隐藏正文为空的提示，按标题排序）：

```
lib/
  main.dart
  app/
    app.dart                      App（MaterialApp）
    app_container.dart            AppContainer（手写依赖注入）
  features/home/
    presentation/
      home_screen.dart            HomeScreen
      home_view_model.dart        HomeViewModel（ChangeNotifier）
      home_ui_state.dart          HomeUiState
    domain/
      tip.dart                    Tip
      get_tips_use_case.dart      GetTipsUseCase
      tip_repository.dart         TipRepository
    data/
      tip_dto.dart                TipDto
      tip_mapper.dart             TipMapper
      tip_local_data_source.dart  TipLocalDataSource
      tip_repository_impl.dart    TipRepositoryImpl
test/
  features/home/
    presentation/home_view_model_test.dart   shows_tips_after_refresh, shows_error_when_load_fails
    domain/get_tips_use_case_test.dart       hides_tips_without_body, sorts_tips_by_title
    data/tip_mapper_test.dart                maps_text_to_trimmed_body
    fakes/fake_tip_repository.dart           FakeTipRepository
```

脚手架自带的 `test/widget_test.dart` 会被删除。示例数据在本地，不需要网络和后端就能运行。运行时没有任何第三方包。

## 环境要求

- `PATH` 里有 Flutter 3.44 或更高版本（Dart 3.12+）
- Android：Android Studio 或 Android SDK，JDK 17
- iOS：macOS 和 Xcode

没有安装 `flutter` 时，kdev 会跳过脚手架这一步，并打印出之后要运行的 `flutter create` 命令。

## 生成之后

```sh
cd apps/flutter
flutter pub get
flutter run
flutter test
```

## 模块

`kdev module create <name>` 用模板的 `module/` 目录，在 `apps/flutter/packages/<snake>/` 添加一个本地 Dart package（以 `user-profile` 为例：`packages/user_profile`，Dart 包名 `user_profile`），并以 `path` 依赖加进 app 的 `pubspec.yaml`：

```
packages/user_profile/
  pubspec.yaml                    name: user_profile，SDK 和 lint 与 app 相同
  lib/
    user_profile.dart             公开 API（导出 src/）
    src/
      user_profile_module.dart    UserProfileModule.name == 'user-profile'
      features/                   功能，分层和命名与 app 相同
  test/user_profile_module_test.dart   exposes_module_name
  AGENTS.md, CLAUDE.md
```

app 用 `package:user_profile/user_profile.dart` 引入它。app 依赖模块，反过来不行；模块之间只能使用对方的 domain 层。创建模块之后：

```sh
cd apps/flutter
flutter pub get
(cd packages/user_profile && flutter test)
flutter analyze   # 检查 app 和它的各个包
```

## 版本

这个模板选定的 SDK、工具链和依赖版本，以及选择理由，见[模板版本清单](https://github.com/kongxiaoan/kdev/blob/main/docs/VERSIONS.md#flutter)。同样的内容也在 `template.json` 的 `versions` 里，并会写进生成项目的 `kdev.json`。

Android 和 iOS 的取值来自 `flutter create`，本机的 Flutter 更新时，生成的值可能也更新。`kdev.json` 记录的是清单里列出的值。
