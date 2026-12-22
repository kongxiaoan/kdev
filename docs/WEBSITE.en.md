# Website

English | [简体中文](WEBSITE.md)

The website with kdev's user guide. The source is in `website/`, deployed with GitHub Pages.

## Structure

| File | Content |
|---|---|
| `website/index.html` | The page itself, with the English text in the HTML |
| `website/i18n.js` | The Chinese text. Every element with `data-i18n="key"` needs an entry here |
| `website/app.js` | Language switch, theme switch, copy buttons, tabs, version tables |
| `website/styles.css` | Styles, light and dark |
| `website/blog/*.html` | Long-form articles that work as landing pages for links shared elsewhere. Each has an English page (`<name>.html`) and a Chinese page (`<name>.zh-CN.html`), and reuses `styles.css` |
| `scripts/build-site.js` | Builds into `_site/`: copies `website/` and the images it uses from `assets/`, and generates `versions.json` from `templates/*/template.json` |

All images come from `assets/` and the version tables come from each `template.json`, so changing an image or a template version needs no change to the website.

## Preview locally

```bash
node scripts/build-site.js
python3 -m http.server -d _site 8000   # open http://localhost:8000
```

The version tables read `versions.json` with `fetch`, so they don't show when you open `index.html` directly. Use the local server above.

## Editing text

- English: edit `index.html`.
- Chinese: edit the same key in `i18n.js`. When you add an element with `data-i18n`, add both.
- When commands or MCP tools change, update the "Commands" and "AI agents" sections of the website together with the READMEs.

## Deployment

`.github/workflows/pages.yml` builds and deploys the site. CI also builds it, and fails when the page references a file that doesn't exist.

To enable it the first time (needs a repository admin):

1. **For a private repository, check that your plan supports GitHub Pages.** Free accounts can only use Pages with public repositories. Also, the deployed site is public even when the repository is private.
2. In Settings → Pages, set Source to **GitHub Actions**.
3. Run the **Pages** workflow once from Actions. The site is at `https://kongxiaoan.github.io/kdev/`.
4. To deploy automatically on every push to `main`, add a variable `PAGES_ENABLED` with the value `true` under Settings → Secrets and variables → Actions → Variables.
