# 参与贡献 kdev

[English](CONTRIBUTING.md) | 简体中文

感谢关注。kdev 目前处于设计阶段，现在最有用的贡献是对设计和约定提意见。

## 开始之前

- 先读 [docs/DESIGN.md](docs/DESIGN.md) 和 [docs/conventions/](docs/conventions/)。
- 除了改错别字，都请先开 issue，对齐做法后再动手。
- 改 `docs/conventions/` 就是改所有 kdev 项目的规则，请写清楚理由和影响。

## 流程

1. Fork 仓库，从 `main` 开分支：`feat/module-add`、`fix/where-dart-paths`、`docs/server-tiers`。
2. 一个 PR 只做一件事。
3. 提 PR 时填好模板。PR 用 squash 方式合并。

## 提交信息

遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：

```
<type>(<scope>): <subject>

<body>

<footer>
```

- **type**：`feat`、`fix`、`docs`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`
- **scope（可选）**：`cli`、`core`、`check`、`mcp`、`agent`、`plugin`、`template-ios`、`template-android`、`template-flutter`、`template-rn`、`template-server`、`conventions`
- **subject**：英文祈使句，小写开头，结尾不加句号，不超过 72 个字符
- **不兼容改动**：在 type 或 scope 后加 `!`，并在 footer 写 `BREAKING CHANGE:`

例子：

```
feat(cli): add `module add` command
fix(template-flutter): use snake_case file names for view models
docs(conventions)!: require Mapper for every remote data source
```

## 不标 AI 署名

commit、PR、issue 和评论里都不能带 AI 或 Agent 署名：不加 AI 工具的 `Co-Authored-By` 行，不加「Generated with …」之类的落款或签名。用什么工具不限，但作者是你，提交的内容由你负责。

## 语言

- 代码、标识符、提交信息：英文。
- `README.md` 和 `README.zh-CN.md` 要保持同步，改一份就在同一个 PR 里改另一份。
- 设计和约定文档目前用中文，欢迎补英文版。

## 行为准则

本项目遵循[行为准则](CODE_OF_CONDUCT.md)。
