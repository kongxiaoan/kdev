// Builds docs/VERSIONS.md from templates/*/template.json.
// Usage: node scripts/gen_versions.js          (write)
//        node scripts/gen_versions.js --check  (fail if docs/VERSIONS.md is out of date; used in CI)
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const order = ["android", "ios", "flutter", "rn"];
const kinds = { platform: "系统版本", toolchain: "语言 / 工具链", build: "构建工具", library: "运行时依赖", test: "测试" };
const cell = (s) => String(s).replace(/\\/g, "\\\\").replace(/\|/g, "\\|");

let md = `# 模板版本清单

<!-- 由 scripts/gen_versions.js 根据 templates/*/template.json 生成，不要手改。 -->

kdev 每个平台模板选定的 SDK、工具链和依赖版本。生成项目时，这些记录会原样写进项目的 \`kdev.json\`。字段含义见 [TEMPLATES.md 第 7 节](TEMPLATES.md#7-版本记录)。

`;

for (const platform of order) {
  const dir = path.join(root, "templates", platform);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "template.json"), "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  md += `## ${manifest.displayName}\n\n\`${pkg.name}@${pkg.version}\`\n\n| 名称 | key | 版本 / 取值 | 类别 | 选择理由 |\n|---|---|---|---|---|\n`;
  for (const v of manifest.versions) {
    md += `| ${cell(v.name)} | \`${cell(v.key)}\` | \`${cell(v.value)}\` | ${kinds[v.kind] ?? v.kind} | ${cell(v.reason)} |\n`;
  }
  md += "\n";
}

const out = path.join(root, "docs", "VERSIONS.md");
if (process.argv.includes("--check")) {
  const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (current !== md) {
    console.error("docs/VERSIONS.md is out of date. Run: node scripts/gen_versions.js");
    process.exit(1);
  }
} else {
  fs.writeFileSync(out, md);
  console.log("wrote docs/VERSIONS.md");
}
