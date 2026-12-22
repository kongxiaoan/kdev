# 网站

[English](WEBSITE.en.md) | 简体中文

kdev 的使用说明网站，源码在 `website/`，用 GitHub Pages 部署。

## 结构

| 文件 | 内容 |
|---|---|
| `website/index.html` | 页面本身，英文写在 HTML 里 |
| `website/i18n.js` | 中文文案。每个带 `data-i18n="key"` 的元素都要在这里有对应的 key |
| `website/app.js` | 语言切换、主题切换、复制按钮、标签页、版本表 |
| `website/styles.css` | 样式，浅色 / 深色两套 |
| `website/blog/*.html` | 长文，可作为外部分享的落地页。每篇有英文页（`<name>.html`）和中文页（`<name>.zh-CN.html`），复用 `styles.css` |
| `scripts/build-site.js` | 构建到 `_site/`：复制 `website/`、`assets/` 里用到的图，并根据 `templates/*/template.json` 生成 `versions.json` |

页面上的图都来自 `assets/`，版本表来自模板的 `template.json`，所以改图、改模板版本以后不用再手动改网站。

## 本地预览

```bash
node scripts/build-site.js
python3 -m http.server -d _site 8000   # 打开 http://localhost:8000
```

版本表用 `fetch` 读取 `versions.json`，直接双击打开 `index.html` 时版本表不会显示，要用上面的本地服务器预览。

## 修改文案

- 改英文：直接改 `index.html`。
- 改中文：改 `i18n.js` 里同名的 key。新增带 `data-i18n` 的元素时，两边都要加。
- 命令或 MCP 工具有变化时，同时更新网站的「Commands」「AI agents」两节和 README。

## 部署

`.github/workflows/pages.yml` 负责构建和部署，CI 里也会构建一次网站，页面引用了不存在的文件时会报错。

第一次启用（需要仓库管理员）：

1. **私有仓库要先确认账号套餐支持 GitHub Pages**：免费账号只能给公开仓库开 Pages。另外，就算仓库是私有的，部署出来的网站也是公开可访问的。
2. 仓库 Settings → Pages → Source 选 **GitHub Actions**。
3. 在 Actions 里手动运行一次 **Pages** workflow，网址是 `https://kongxiaoan.github.io/kdev/`。
4. 想让推到 `main` 后自动部署，在 Settings → Secrets and variables → Actions → Variables 里新增变量 `PAGES_ENABLED`，值为 `true`。
