<div align="center">

<img src="assets/logo.svg" width="96" alt="kdev logo">

# kdev

**One architecture for every server and mobile project — and the tools that keep it that way.**

English | [简体中文](README.zh-CN.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Status](https://img.shields.io/badge/status-design-orange.svg)

</div>

kdev is a CLI and a set of agent plugins. It gives a team's server and mobile projects the same layers and the same names, so you can tell what a class does, which layer it belongs to and which file it lives in from its name alone, whether a person or an AI wrote it.

> **Status: design stage. Nothing is usable yet.** See [docs/DESIGN.md](docs/DESIGN.md) (Chinese).

## Why

- iOS, Android, Flutter and React Native code all look different, so switching platforms means learning the codebase again.
- AI writes code fast. Once there is a lot of it, people lose track of where the logic lives and which layer a bug is in.
- Layering is usually all or nothing: either there is none, or a one-line feature is split into eight classes.

## What it will look like

```bash
# Create a multi-platform app: same structure and names on every platform
kdev create app --name Shop --package com.example.shop --platforms ios,android,flutter,rn

# Create a server project sized to the job
kdev create server --name shop-api --size m

# Add a module, or bring in an existing one
kdev module create payment
kdev module add @acme/kdev-module-login

# Describe a feature; the agent decides how many layers it needs, proposes names, and asks before generating
kdev plan "Order list with pull-to-refresh and a status filter"

# Build and install on a connected phone; publish a build
kdev run --device
kdev publish --channel testflight

# Find a class on every platform; check the project still follows the conventions
kdev where OrderListViewModel
kdev check
```

Running `kdev` with no arguments starts a guided mode, so you don't need to remember any flags.

## The conventions in short

- **Mobile:** three layers (presentation / domain / data) plus MVVM, folders split by feature, identical class names on every platform.
- **Server:** small, medium and large templates that use the same three-layer vocabulary.
- **Only the layers a feature needs:** tiers T0–T3. Layers can be left out, but never reordered or skipped over.

Details: [mobile conventions](docs/conventions/mobile.md) · [server conventions](docs/conventions/server.md) (Chinese for now).

## Agent plugins

kdev will ship plugins for coding agents (Claude Code, Codex, Cursor and others) built on one MCP server, so whatever agent you use plans and generates code the same way.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Commits follow [Conventional Commits](https://www.conventionalcommits.org/).

## License

[Apache-2.0](LICENSE).
