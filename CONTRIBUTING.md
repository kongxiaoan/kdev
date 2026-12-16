# Contributing to kdev

English | [简体中文](CONTRIBUTING.zh-CN.md)

Thanks for your interest. kdev is in the design stage, so the most useful contributions right now are comments on the design and the conventions.

## Before you start

- Read [docs/DESIGN.md](docs/DESIGN.md) and [docs/conventions/](docs/conventions/).
- For anything bigger than a typo, open an issue first and agree on the approach.
- Changes to `docs/conventions/` change the rules for every kdev project. Explain why and what it affects.

## Workflow

1. Fork the repo and branch off `main`: `feat/module-add`, `fix/where-dart-paths`, `docs/server-tiers`.
2. Keep each pull request to one topic.
3. Open a pull request and fill in the template. Pull requests are squash-merged.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<body>

<footer>
```

- **type:** `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`
- **scope (optional):** `cli`, `core`, `check`, `mcp`, `agent`, `plugin`, `template-ios`, `template-android`, `template-flutter`, `template-rn`, `template-server`, `conventions`
- **subject:** imperative mood, lower case, no period, 72 characters at most
- **breaking changes:** add `!` after the type or scope, and a `BREAKING CHANGE:` footer

Examples:

```
feat(cli): add `module add` command
fix(template-flutter): use snake_case file names for view models
docs(conventions)!: require Mapper for every remote data source
```

## No AI attribution

Commits, pull requests, issues and comments must not carry AI or agent attribution. Do not add `Co-Authored-By` lines for AI tools, "Generated with …" footers, or similar signatures. You may use any tools you like, but you are the author and you are responsible for what you submit.

## Language

- Code, identifiers and commit messages: English.
- `README.md` and `README.zh-CN.md` must stay in sync. If you change one, change the other in the same pull request.
- Design and convention docs are in Chinese for now. English versions are welcome.

## Code of Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
