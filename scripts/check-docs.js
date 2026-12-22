// Checks the documentation: every document exists in English and Chinese with the same section
// structure, links between documents work (files and #anchors), and each language links to itself.
// Usage: node scripts/check-docs.js
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "*.md", "website/blog/*.html"], { cwd: root, encoding: "utf8" })
  .split("\n")
  .filter((f) => f && fs.existsSync(path.join(root, f)));

// English only: instructions for agents, and files copied into generated projects.
const englishOnly = (f) =>
  /(^|\/)(AGENTS|CLAUDE)\.md$/.test(f) ||
  f === ".github/PULL_REQUEST_TEMPLATE.md" ||
  f.startsWith("packages/cli/root-template/") ||
  /^templates\/[^/]+\/(files|module)\//.test(f);

const errors = [];
const all = new Set(files);
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

/** Returns { lang, pair } for a document; the pair may not exist. */
function describe(file) {
  const [, base, ext] = /^(.*)(\.md|\.html)$/.exec(file);
  if (base.endsWith(".zh-CN")) return { lang: "zh", pair: base.slice(0, -6) + ext };
  if (base.endsWith(".en")) return { lang: "en", pair: base.slice(0, -3) + ext };
  if (all.has(`${base}.en${ext}`)) return { lang: "zh", pair: `${base}.en${ext}` };
  return { lang: "en", pair: `${base}.zh-CN${ext}` };
}

/** Headings outside code blocks, as { level, text }. */
function headings(file) {
  const text = read(file);
  if (file.endsWith(".html")) return [...text.matchAll(/<h([1-6])[^>]*>(.*?)<\/h\1>/gs)].map((m) => ({ level: Number(m[1]), text: m[2] }));
  const body = text.replace(/^( *)(```|~~~)[\s\S]*?^\1\2 *$/gm, "");
  return [...body.matchAll(/^(#{1,6}) +(.+?) *#*$/gm)].map((m) => ({ level: m[1].length, text: m[2] }));
}

/** GitHub's heading anchors. */
function anchors(file) {
  const seen = new Map();
  const ids = headings(file).map(({ text }) => {
    const slug = text
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
      .replace(/ /g, "-");
    const n = seen.get(slug) ?? 0;
    seen.set(slug, n + 1);
    return n ? `${slug}-${n}` : slug;
  });
  return new Set([...ids, ...[...read(file).matchAll(/\b(?:id|name)="([^"]+)"/g)].map((m) => m[1])]);
}

const own = "https://github.com/kongxiaoan/kdev/";

for (const file of files) {
  const only = englishOnly(file);
  const { lang, pair } = describe(file);
  if (!only) {
    if (!all.has(pair)) errors.push(`${file}: no ${lang === "en" ? "Chinese" : "English"} version (expected ${pair})`);
    else if (lang === "en") {
      const shape = (f) => headings(f).map((h) => h.level).join("");
      if (shape(file) !== shape(pair)) errors.push(`${file} and ${pair} have different sections (heading levels ${shape(file)} vs ${shape(pair)})`);
    }
  }
  const text = read(file)
    .replace(/^( *)(```|~~~)[\s\S]*?^\1\2 *$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/`[^`\n]*`/g, "");
  const links = [...text.matchAll(/\]\(\s*([^)\s]+)[^)]*\)/g), ...text.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  let linksPair = false;
  for (const link of links) {
    let target = link;
    let base = path.posix.dirname(file);
    const blob = new RegExp(`^${own}(?:blob|tree)/main/`);
    if (blob.test(link)) [target, base] = [link.replace(blob, ""), "."];
    else if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(link)) continue;
    // Links in generated projects and on the website resolve somewhere else.
    if (only && !blob.test(link)) continue;
    const [rawPath, hash] = target.split("#");
    const rel = rawPath ? path.posix.normalize(path.posix.join(base, decodeURIComponent(rawPath))) : file;
    const inSite = file.startsWith("website/") && !blob.test(link);
    if (inSite && (rel.startsWith("website/assets/") || rel === "website/")) continue;
    if (!fs.existsSync(path.join(root, rel))) {
      errors.push(`${file}: broken link ${link}`);
      continue;
    }
    if (hash && /\.(md|html)$/.test(rel) && !anchors(rel).has(decodeURIComponent(hash))) errors.push(`${file}: no heading for ${link}`);
    if (rel === pair) linksPair = true;
    else if (rel !== file && all.has(rel) && !englishOnly(rel) && describe(rel).lang !== lang) {
      errors.push(`${file}: links to the ${lang === "en" ? "Chinese" : "English"} version, ${link}; use ${describe(rel).pair}`);
    }
  }
  if (!only && all.has(pair) && !linksPair) errors.push(`${file}: doesn't link to its other language, ${pair}`);
}

if (errors.length) {
  console.error(`${errors.length} documentation problem(s):\n${errors.map((e) => `  ${e}`).join("\n")}`);
  process.exit(1);
}
console.log(`${files.length} documents checked: both languages present, links work`);
