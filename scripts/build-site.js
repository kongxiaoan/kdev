// Builds the GitHub Pages site into _site/: website/ + the images it uses + versions.json
// generated from templates/*/template.json.
// Usage: node scripts/build-site.js [outDir]
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const out = path.resolve(root, process.argv[2] || "_site");

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, "website"), out, { recursive: true });
fs.mkdirSync(path.join(out, "assets"), { recursive: true });
fs.copyFileSync(path.join(root, "assets", "logo.svg"), path.join(out, "assets", "logo.svg"));
fs.cpSync(path.join(root, "assets", "diagrams"), path.join(out, "assets", "diagrams"), { recursive: true });

const versions = ["android", "ios", "flutter", "rn"].map((platform) => {
  const dir = path.join(root, "templates", platform);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "template.json"), "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  return { platform, displayName: manifest.displayName, package: pkg.name, version: pkg.version, versions: manifest.versions };
});
fs.writeFileSync(path.join(out, "versions.json"), JSON.stringify(versions, null, 2));
fs.writeFileSync(path.join(out, ".nojekyll"), "");

// Fail the build if the page references an image that wasn't copied.
const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
const refs = [...html.matchAll(/(?:src|href|data-src-(?:en|zh))="((?:assets|styles|app|i18n)[^"]*)"/g)].map((m) => m[1]);
const missing = refs.filter((r) => !fs.existsSync(path.join(out, r)));
if (missing.length) {
  console.error(`Missing files referenced by index.html: ${missing.join(", ")}`);
  process.exit(1);
}
// Every translatable element needs a Chinese string.
const sandbox = { window: {} };
new Function("window", fs.readFileSync(path.join(root, "website", "i18n.js"), "utf8"))(sandbox.window);
const zh = sandbox.window.KDEV_ZH || {};
const keys = [...new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]))];
const untranslated = keys.filter((k) => !(k in zh));
if (untranslated.length) {
  console.error(`Missing Chinese strings in website/i18n.js: ${untranslated.join(", ")}`);
  process.exit(1);
}

console.log(`Built ${path.relative(root, out)}/ (${refs.length} local references checked)`);
