# __KDEV_APP_NAME__

Created with [kdev](https://github.com/kongxiaoan/kdev) __KDEV_VERSION__.

Every platform in `apps/` uses the same three-layer + MVVM architecture with identical class names, so you can read one platform and know where everything is on the others.

| Path | What |
|---|---|
| `apps/<platform>/` | One app per platform |
| `spec/features/` | One spec per feature, shared by all platforms (tier, classes, test cases) |
| `kdev.json` | App name, App ID, templates and the SDK / tool versions each platform was created with |
| `AGENTS.md` | The architecture rules, for AI coding agents and new teammates |

App ID: `__KDEV_APP_ID__`

Learn the architecture: https://github.com/kongxiaoan/kdev/blob/main/docs/guide/architecture.md
