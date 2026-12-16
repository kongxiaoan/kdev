// Runs on `npm pack` / `npm publish` (prepack) inside packages/cli.
// Copies LICENSE, the root README and its images into the package, and
// rewrites relative links so they work on npmjs.com:
//   images -> jsDelivr, served from this exact npm version
//   other  -> GitHub, at this version's tag
const fs = require("node:fs");
const path = require("node:path");

const pkgDir = process.cwd();
const root = path.resolve(pkgDir, "../..");
const pkg = require(path.join(pkgDir, "package.json"));
const repo = "https://github.com/kongxiaoan/kdev";
const ref = `v${pkg.version}`;
const imageBase = `https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/`;
const linkBase = `${repo}/blob/${ref}/`;

fs.copyFileSync(path.join(root, "LICENSE"), path.join(pkgDir, "LICENSE"));

const assetsOut = path.join(pkgDir, "assets");
fs.rmSync(assetsOut, { recursive: true, force: true });
fs.cpSync(path.join(root, "assets"), assetsOut, { recursive: true });

const isRelative = (url) => !/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(url);
const isImage = (url) => /\.(?:svg|png|jpe?g|gif|webp)$/i.test(url.split(/[?#]/)[0]);
const rewrite = (url) => {
  if (!isRelative(url)) return url;
  const clean = url.replace(/^\.\//, "");
  return (isImage(clean) ? imageBase : linkBase) + clean;
};

let readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
readme = readme
  .replace(/(\]\()([^)\s]+)(\))/g, (_, a, url, b) => a + rewrite(url) + b)
  .replace(/((?:src|href)=")([^"]+)(")/g, (_, a, url, b) => a + rewrite(url) + b);
fs.writeFileSync(path.join(pkgDir, "README.md"), readme);

console.log(`prepared README, LICENSE and assets for ${pkg.name}@${pkg.version}`);
