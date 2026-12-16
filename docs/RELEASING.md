# 发布到 npm

本文写给维护者。

## 包

| 包 | 目录 | 命令 |
|---|---|---|
| `@kongpingan/kdev` | `packages/cli` | `kdev` |

## 第一次发布前

1. 在本机登录 npm 账号：`npm login`，然后用 `npm whoami` 确认是 `kongpingan`。
2. 账号开启双重验证（2FA），发布时会要求输入一次性验证码。
3. 不要把 npm token 写进仓库、`.npmrc` 或任何提交里。以后改成 CI 自动发布时，优先用 npm 的 Trusted Publishing（GitHub Actions OIDC），不需要长期 token；实在要用 token，就用只有发布权限的 granular token，存成 GitHub Actions secret。

## 每次发布

```bash
git switch main && git pull
pnpm install
pnpm build

cd packages/cli
npm version <patch|minor|major>    # 改版本号并打 tag
npm pack --dry-run                  # 检查要发布哪些文件
npm publish                         # 包名带 scope，publishConfig 已设为 public

git push --follow-tags
```

- `prepack` 会自动构建，并把仓库根目录的 `LICENSE` 复制进包里。
- 发布后用 `npx @kongpingan/kdev@<版本> --version` 验证。
- npm 上发布过的版本号不能复用。发错了用 `npm deprecate` 标记，不要依赖 `npm unpublish`。
