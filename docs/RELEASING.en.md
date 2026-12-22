# Publishing to npm

English | [简体中文](RELEASING.md)

For maintainers. GitHub Actions does the publishing (`.github/workflows/release.yml`), so you don't need to log in to npm on your machine.

## Packages

| Package | Folder | Command |
|---|---|---|
| `@kongpingan/kdev` | `packages/cli` | `kdev` |
| `@kongpingan/kdev-template-android` | `templates/android` | |
| `@kongpingan/kdev-template-ios` | `templates/ios` | |
| `@kongpingan/kdev-template-flutter` | `templates/flutter` | |
| `@kongpingan/kdev-template-rn` | `templates/rn` | |

All five packages share one version number and are released together. The workflow publishes the four templates first, then the CLI. A package whose version is already on npm is skipped.

## Every release

1. Open a PR that sets the `version` of all five packages, and both `version` fields in `server.json` in the repository root, to the same new version. Merge it into `main`.
2. Tag `main` and push the tag:

   ```bash
   git switch main && git pull
   git tag v0.1.0        # must match the version in package.json
   git push origin v0.1.0
   ```

3. The Release workflow checks that the tag matches every package's version, then type-checks, builds, runs the tests and publishes.
   - A version with a `-` (such as `0.2.0-beta.1`) goes to the `next` dist-tag and doesn't change what `npm install` gets by default.
4. Check the release with `npx @kongpingan/kdev@<version> --version`. Stable versions (without `-`) also publish `server.json` to the [official MCP Registry](https://registry.modelcontextprotocol.io), logging in to the `io.github.kongxiaoan` namespace with GitHub OIDC. The Registry checks it against `mcpName` in the CLI's `package.json`.
5. Create a GitHub Release on the same tag with notes in English and Chinese (see the next section). Don't push another tag for the notes: the Release workflow only runs on tag pushes, and creating a Release doesn't publish the packages again.

## Release notes

Every version has notes on GitHub Releases, English first and Chinese second:

- Title: `v<version> · <summary in a few words>`, for example `v0.3.0 · kdev build`.
- Start the body with `**English** · [中文](#中文)`. After the English part, add `---` and then `## 中文`. Both languages say the same thing.
- Write about changes users notice: new commands and MCP tools, behavior changes, template changes and known limits, with links to issues and PRs. Leave out internal refactoring.
- End with the install command and the full changelog link, `https://github.com/kongxiaoan/kdev/compare/v<previous>...v<this version>`.

```bash
gh release create v0.3.0 --verify-tag --title "v0.3.0 · kdev build" --notes-file notes.md
```

Add `--latest=false` when you add notes for an older version, so it isn't marked as Latest.

A version number published to npm can't be reused. If a release is broken, mark it with `npm deprecate`; don't rely on `npm unpublish`.

## Authentication

The workflow runs in the GitHub environment `npm` and supports two ways to authenticate:

1. **Trusted Publishing (the goal):** configure a trusted publisher for `@kongpingan/kdev` on npmjs.com:
   - Publisher: GitHub Actions
   - Repository: `kongxiaoan/kdev`
   - Workflow: `release.yml`
   - Environment: `npm`

   After that no long-lived token is needed. It can only be configured once the package exists, so the first release uses the token below.

2. **`NPM_TOKEN` (first release only):** an npm granular access token, stored as a secret in the `npm` environment. After the first release succeeds and Trusted Publishing is configured, delete the secret and revoke the token on npmjs.com.

Never put a token in the repository, in `.npmrc`, in logs or in any commit.

## The README on npm

When the package is packed (`prepack`), `scripts/prepare-package.js` copies the English `README.md`, the `LICENSE` and the images under `assets/` into the package, and rewrites the relative links in the README:

- Images point to jsDelivr, served from the same version of the npm package, so they show whether or not the GitHub repository is public.
- Other links point to the matching version tag on GitHub.

Don't edit `packages/cli/README.md` by hand. It is regenerated on every pack and isn't in git.

## First release of a new package

The first time a package that doesn't exist on npm is published with a token, it is staged and waits for approval. The account owner approves it with 2FA:

```bash
npm login
npm stage list @kongpingan/kdev-template-android   # get the stage id
npm stage approve <stage-id>                        # asks for 2FA
```

Then configure Trusted Publishing for the package (once per package):

```bash
npm trust github @kongpingan/kdev-template-android --file release.yml --repo kongxiaoan/kdev --env npm --allow-publish
```
