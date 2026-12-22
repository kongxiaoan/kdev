# Contributing to kdev

English | [简体中文](CONTRIBUTING.zh-CN.md)

Thanks for your interest. kdev is an early preview. The most useful contributions right now are trying it on a real project, reporting what breaks, and comments on the design and the conventions. Issues labeled [good first issue](https://github.com/kongxiaoan/kdev/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are a good place to start.

## Before you start

- Read [docs/DESIGN.en.md](docs/DESIGN.en.md) and the [mobile conventions](docs/conventions/mobile.en.md).
- For anything bigger than a typo, open an issue first and agree on the approach.
- Changes to `docs/conventions/` change the rules for every kdev project. Explain why and what it affects.

## Workflow

1. Fork the repo and branch off `main`: `feat/module-add`, `fix/where-dart-paths`, `docs/tier-rules`.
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
- **scope (optional):** `cli`, `core`, `check`, `mcp`, `agent`, `plugin`, `template-ios`, `template-android`, `template-flutter`, `template-rn`, `conventions`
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
- Every document exists in English and Chinese. If you change one, change the other in the same pull request, and link to documents in the same language. `node scripts/check-docs.js` checks this, in CI too.

## Code of Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
