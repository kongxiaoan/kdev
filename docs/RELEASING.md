# 发布到 npm

本文写给维护者。发布由 GitHub Actions 完成（`.github/workflows/release.yml`），本机不需要登录 npm。

## 包

| 包 | 目录 | 命令 |
|---|---|---|
| `@kongpingan/kdev` | `packages/cli` | `kdev` |

## 每次发布

1. 开 PR 改 `packages/cli/package.json` 里的 `version`，合进 `main`。
2. 在 `main` 上打对应的 tag 并推送：

   ```bash
   git switch main && git pull
   git tag v0.1.0        # 必须和 package.json 里的版本一致
   git push origin v0.1.0
   ```

3. Release workflow 会检查 tag 和版本号是否一致，然后类型检查、构建、发布。
   - 版本号带 `-`（如 `0.2.0-beta.1`）会发到 `next` 标签，不影响 `npm install` 默认装到的版本。
4. 发布后用 `npx @kongpingan/kdev@<版本> --version` 验证。

npm 上发布过的版本号不能复用。发错了用 `npm deprecate` 标记，不要依赖 `npm unpublish`。

## 认证

workflow 运行在 GitHub 的 `npm` 环境（environment）里，支持两种认证方式：

1. **Trusted Publishing（目标方式）**：在 npmjs.com 上给 `@kongpingan/kdev` 配置受信任的发布者：
   - Publisher：GitHub Actions
   - 仓库：`kongxiaoan/kdev`
   - Workflow：`release.yml`
   - Environment：`npm`

   配好后不需要任何长期 token。这个设置要在包已经存在之后才能配，所以第一次发布要用下面的 token。

2. **`NPM_TOKEN`（只用于第一次发布）**：npm granular access token，存成 `npm` 环境里的 secret。第一次发布成功、配好 Trusted Publishing 之后，删掉这个 secret，并在 npmjs.com 上吊销这个 token。

token 不能写进仓库、`.npmrc`、日志或任何提交里。

## npm 页面上的 README

打包时（`prepack`）`scripts/prepare-package.js` 会把仓库根目录的英文 `README.md`、`LICENSE` 和 `assets/` 下的图片复制进包里，并改写 README 里的相对链接：

- 图片改成 jsDelivr 地址，从同一版本的 npm 包里取，所以 GitHub 仓库是否公开都能显示。
- 其他链接改成 GitHub 上对应版本 tag 的地址。仓库公开之前，别人点这些链接会看到 404。

不要手动编辑 `packages/cli/README.md`，它每次打包都会重新生成，也不进 git。
