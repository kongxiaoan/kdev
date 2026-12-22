# 发布到 npm

[English](RELEASING.en.md) | 简体中文

本文写给维护者。发布由 GitHub Actions 完成（`.github/workflows/release.yml`），本机不需要登录 npm。

## 包

| 包 | 目录 | 命令 |
|---|---|---|
| `@kongpingan/kdev` | `packages/cli` | `kdev` |
| `@kongpingan/kdev-template-android` | `templates/android` | |
| `@kongpingan/kdev-template-ios` | `templates/ios` | |
| `@kongpingan/kdev-template-flutter` | `templates/flutter` | |
| `@kongpingan/kdev-template-rn` | `templates/rn` | |

五个包版本号保持一致，一起发布。workflow 先发四个模板，再发 CLI；某个包这个版本已经发过就跳过。

## 每次发布

1. 开 PR 把五个包的 `version` 和根目录 `server.json` 里的两处 `version` 改成同一个新版本，合进 `main`。
2. 在 `main` 上打对应的 tag 并推送：

   ```bash
   git switch main && git pull
   git tag v0.1.0        # 必须和 package.json 里的版本一致
   git push origin v0.1.0
   ```

3. Release workflow 会检查 tag 和五个包的版本号是否一致，然后类型检查、构建、跑测试、发布。
   - 版本号带 `-`（如 `0.2.0-beta.1`）会发到 `next` 标签，不影响 `npm install` 默认装到的版本。
4. 发布后用 `npx @kongpingan/kdev@<版本> --version` 验证。正式版（不带 `-`）还会把 `server.json` 发布到 [官方 MCP Registry](https://registry.modelcontextprotocol.io)，用 GitHub OIDC 登录 `io.github.kongxiaoan` 命名空间；Registry 会核对 CLI 包 `package.json` 里的 `mcpName`。
5. 在同一个 tag 上建 GitHub Release，附中英文发布说明（见下一节）。不要为发布说明另打 tag：Release workflow 只由推 tag 触发，建 Release 不会重新发包。

## 发布说明

每个版本都在 GitHub Releases 上有一份发布说明，英文在前、中文在后：

- 标题：`v<版本> · <一句话概括>`，例如 `v0.3.0 · kdev build`。
- 正文开头放 `**English** · [中文](#中文)`，英文写完后用 `---` 分隔，再写 `## 中文`。两种语言内容一致。
- 写用户能感知的变化：新命令和 MCP 工具、行为变化、模板变化、已知限制，附 issue / PR 链接。不写内部重构。
- 结尾放安装命令和完整变更链接 `https://github.com/kongxiaoan/kdev/compare/v<上一版>...v<这一版>`。

```bash
gh release create v0.3.0 --verify-tag --title "v0.3.0 · kdev build" --notes-file notes.md
```

补发旧版本的说明时加 `--latest=false`，免得旧版本被标成 Latest。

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
- 其他链接改成 GitHub 上对应版本 tag 的地址。

不要手动编辑 `packages/cli/README.md`，它每次打包都会重新生成，也不进 git。

## 新包第一次发布

npm 上还不存在的包，第一次用 token 发布时会进入「待批准」（staged）状态，需要账号本人用 2FA 批准：

```bash
npm login
npm stage list @kongpingan/kdev-template-android   # 拿到 stage id
npm stage approve <stage-id>                        # 会要求 2FA
```

批准后再给这个包配置 Trusted Publishing（每个包要单独配）：

```bash
npm trust github @kongpingan/kdev-template-android --file release.yml --repo kongxiaoan/kdev --env npm --allow-publish
```
