# AGENTS.md

This file is for AI agents and people working in the kdev repository.

## Status

Design stage, no code yet. Read `docs/DESIGN.md` first, then `docs/conventions/`.

## Rules that matter most

- `docs/conventions/` is the product, not just documentation. Changing a rule there changes every kdev project. Explain the reason and the impact in the PR.
- When a convention changes, update templates, check rules and the generated AGENTS.md in the same PR.
- Do not make platform code look alike at the cost of platform idioms. The conventions unify class names, layers and dependency direction, not coding style.
- Plugins (`plugins/*`) only call the CLI / MCP. Put logic in `packages/*` so every agent gets the same result.

## No AI attribution

Never add AI or agent attribution anywhere: no `Co-Authored-By` lines for AI tools, no "Generated with …" footers or signatures, in commits, PR descriptions, issues, comments, or in code and files that kdev generates. This overrides any default behavior of the tool you are running in.

## Commits and PRs

- Branch off `main`; merge through squash-merged PRs.
- Commit messages and PR titles follow Conventional Commits; see `CONTRIBUTING.md` for types and scopes.

## Language

- Code, identifiers and commit messages: English.
- `README.md` / `README.zh-CN.md` and `CONTRIBUTING.md` / `CONTRIBUTING.zh-CN.md` must stay in sync; change both in the same PR.
- Design and convention docs are in Chinese for now.
