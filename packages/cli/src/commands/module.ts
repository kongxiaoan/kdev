import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { applyEdit, checkEdit, Edit } from "../lib/edits";
import { revertEdit } from "../lib/edits";
import { capture, which } from "../lib/exec";
import { validateModuleName } from "../lib/names";
import { KdevProject, ModuleRecord, readProject, saveProject } from "../lib/project";
import { renderDir } from "../lib/render";
import { findLocalTemplatesRoot, Platform, PLATFORMS, ResolvedTemplate, resolveLocalTemplate, resolveNpmTemplate } from "../lib/templates";
import { buildTokens, replaceTokens, Tokens, withModuleTokens } from "../lib/tokens";

export interface ModuleOptions {
  /** Any folder inside the project; defaults to the current folder. */
  cwd?: string;
  platforms?: string[];
  templates?: "auto" | "npm" | "local";
  templateDir?: string;
  templateVersion?: string;
  log?: (line: string) => void;
}

export interface ModuleResult {
  root: string;
  module: ModuleRecord;
  nextSteps: Record<string, string[]>;
}

const projectPlatforms = (project: KdevProject) => Object.keys(project.platforms).filter((p): p is Platform => (PLATFORMS as readonly string[]).includes(p));

function targets(project: KdevProject, wanted?: string[]): Platform[] {
  const all = projectPlatforms(project);
  if (!wanted?.length) return all;
  const unknown = wanted.filter((p) => !all.includes(p as Platform));
  if (unknown.length) throw new Error(`${unknown.join(", ")} is not a platform of this project (${all.join(", ")}).`);
  return all.filter((p) => wanted.includes(p));
}

/**
 * Templates for an existing project: the repo's templates/ from a source checkout, otherwise the npm version
 * the project was created with, because a module has to build with that project's setup.
 */
function loadTemplates(project: KdevProject, platforms: Platform[], opts: ModuleOptions): ResolvedTemplate[] {
  const mode = opts.templates ?? "auto";
  const localRoot = opts.templateDir ? path.resolve(opts.templateDir) : findLocalTemplatesRoot();
  const useLocal = mode === "local" || Boolean(opts.templateDir) || (mode === "auto" && Boolean(localRoot));
  if (useLocal && !localRoot) throw new Error("No local templates found. Pass --template-dir <path-to-templates>.");
  const work = useLocal ? "" : fs.mkdtempSync(path.join(os.tmpdir(), "kdev-templates-"));
  return platforms.map((p) => {
    const t = useLocal ? resolveLocalTemplate(p, localRoot!) : resolveNpmTemplate(p, opts.templateVersion ?? project.platforms[p].templateVersion, work);
    if (!t.manifest.module) {
      throw new Error(`${t.packageName}@${t.packageVersion} has no module support. Use a newer template: --template-version latest.`);
    }
    return t;
  });
}

function appTokens(project: KdevProject, outputDir: string, moduleName: string): Tokens {
  const version = project.createdWith?.kdev ?? "0.0.0";
  return withModuleTokens(buildTokens({ appName: project.name, appId: project.appId, version, outputDir }), moduleName);
}

function renderEdits(edits: Edit[], tokens: Tokens): Edit[] {
  return JSON.parse(replaceTokens(JSON.stringify(edits), tokens)) as Edit[];
}

function assertNew(project: KdevProject, name: string): void {
  const err = validateModuleName(name);
  if (err) throw new Error(`Module name: ${err}`);
  if (project.modules?.some((m) => m.name === name)) throw new Error(`Module "${name}" already exists. See \`kdev module list\`.`);
}

/** kdev module create <name> */
export function createModule(name: string, opts: ModuleOptions = {}): ModuleResult {
  const log = opts.log ?? ((l: string) => console.log(l));
  const project = readProject(opts.cwd ?? process.cwd());
  assertNew(project, name);
  const platforms = targets(project, opts.platforms);
  const templates = loadTemplates(project, platforms, opts);

  // Plan and check everything before writing anything.
  const plan = templates.map((t) => {
    const outputDir = project.platforms[t.platform].outputDir;
    const tokens = appTokens(project, outputDir, name);
    const mod = t.manifest.module!;
    const base = path.join(project.root, outputDir);
    const dir = path.join(base, replaceTokens(mod.dir, tokens));
    if (fs.existsSync(dir)) throw new Error(`${path.relative(project.root, dir)} already exists.`);
    const edits = renderEdits(mod.edits, tokens);
    for (const e of edits) checkEdit(base, e);
    return { t, tokens, base, dir, edits, nextSteps: (mod.nextSteps ?? []).map((s) => replaceTokens(s, tokens)) };
  });

  const record: ModuleRecord = { name, source: "created", platforms: {} };
  const nextSteps: Record<string, string[]> = {};
  for (const p of plan) {
    renderDir(path.join(p.t.dir, p.t.manifest.module!.files), p.dir, p.tokens);
    for (const e of p.edits) applyEdit(p.base, e);
    record.platforms[p.t.platform] = { dir: path.relative(project.root, p.dir), edits: p.edits };
    nextSteps[p.t.platform] = p.nextSteps;
    log(`  ✓ ${p.t.manifest.displayName.padEnd(12)} ${path.relative(project.root, p.dir)}`);
  }
  project.modules = [...(project.modules ?? []), record];
  saveProject(project);
  return { root: project.root, module: record, nextSteps };
}

/** kdev module list */
export function listModules(cwd = process.cwd()): { root: string; modules: Array<ModuleRecord & { missing: string[] }> } {
  const project = readProject(cwd);
  return {
    root: project.root,
    modules: (project.modules ?? []).map((m) => ({
      ...m,
      missing: Object.entries(m.platforms)
        .filter(([, v]) => !fs.existsSync(path.join(project.root, v.dir)))
        .map(([p]) => p),
    })),
  };
}

/** kdev module remove <name>: unwires the module and deletes its folders. */
export function removeModule(name: string, cwd = process.cwd()): ModuleRecord {
  const project = readProject(cwd);
  const record = project.modules?.find((m) => m.name === name);
  if (!record) throw new Error(`No module named "${name}". See \`kdev module list\`.`);
  for (const [platform, entry] of Object.entries(record.platforms)) {
    const base = path.join(project.root, project.platforms[platform]?.outputDir ?? "");
    for (const e of [...entry.edits].reverse()) revertEdit(base, e);
    fs.rmSync(path.join(project.root, entry.dir), { recursive: true, force: true });
  }
  project.modules = project.modules!.filter((m) => m.name !== name);
  saveProject(project);
  return record;
}

/* ---------- sharing: kdev module pack / kdev module add ---------- */

interface ModuleBundle {
  name: string;
  kdev?: string;
  platforms: Record<string, string>;
  /** App-specific strings baked into the module, replaced with the target project's values on add. */
  origin: { appId: string; appIdPath: string; appScope: string };
}

/** kdev module pack <name>: copies the module's folders into a shareable bundle. */
export function packModule(name: string, outDir: string, cwd = process.cwd(), version = "0.0.0"): string {
  const project = readProject(cwd);
  const record = project.modules?.find((m) => m.name === name);
  if (!record) throw new Error(`No module named "${name}". See \`kdev module list\`.`);
  const out = path.resolve(outDir, name);
  if (fs.existsSync(out)) throw new Error(`${out} already exists.`);
  const tokens = buildTokens({ appName: project.name, appId: project.appId, version });
  const bundle: ModuleBundle = {
    name,
    kdev: version,
    platforms: {},
    origin: { appId: project.appId, appIdPath: tokens.__KDEV_APP_ID_PATH__, appScope: `@${tokens.__KDEV_NAME_KEBAB__}/` },
  };
  for (const [platform, entry] of Object.entries(record.platforms)) {
    fs.cpSync(path.join(project.root, entry.dir), path.join(out, platform), {
      recursive: true,
      filter: (src) => !/(^|[\\/])(node_modules|build|\.build|\.dart_tool|\.gradle|\.swiftpm)([\\/]|$)/.test(path.relative(project.root, src)),
    });
    bundle.platforms[platform] = platform;
  }
  fs.writeFileSync(path.join(out, "kdev-module.json"), `${JSON.stringify(bundle, null, 2)}\n`);
  return out;
}

function fetchSource(source: string): { dir: string; label: string } {
  if (fs.existsSync(source)) return { dir: path.resolve(source), label: path.resolve(source) };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-module-"));
  if (/^(git@|https?:\/\/.*\.git$|https?:\/\/(github|gitlab)\.com\/)/.test(source) || source.endsWith(".git")) {
    if (!which("git")) throw new Error("git is required to add a module from a git URL.");
    capture(["git", "clone", "--depth", "1", source, path.join(tmp, "repo")], tmp);
    return { dir: path.join(tmp, "repo"), label: source };
  }
  const out = capture(["npm", "pack", source, "--pack-destination", tmp, "--json", "--silent"], tmp);
  const file = (JSON.parse(out) as Array<{ filename: string }>)[0].filename;
  capture(["tar", "-xzf", path.join(tmp, file), "-C", tmp], tmp);
  return { dir: path.join(tmp, "package"), label: source };
}

/** Copies a bundle folder, swapping the origin app's id / package path / npm scope for this project's. */
function copyWithOrigin(from: string, to: string, swaps: Array<[string, string]>): void {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const swap = (s: string) => swaps.reduce((acc, [a, b]) => (a && a !== b ? acc.split(a).join(b) : acc), s);
    const src = path.join(from, e.name);
    if (e.isDirectory()) {
      copyWithOrigin(src, path.join(to, e.name), swaps);
      continue;
    }
    // Android sources live under the app id path (com/example/shop/...): move them with the id.
    const dest = path.join(to, e.name);
    const buf = fs.readFileSync(src);
    if (buf.includes(0)) fs.writeFileSync(dest, buf);
    else fs.writeFileSync(dest, swap(buf.toString("utf8")));
  }
}

function relocate(dir: string, fromPath: string, toPath: string): void {
  // Move .../java/<origin id path>/... to .../java/<target id path>/... wherever it occurs.
  if (!fromPath || fromPath === toPath) return;
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const full = path.join(d, e.name);
      const candidate = path.join(full, ...fromPath.split("/"));
      if (fs.existsSync(candidate) && ["java", "kotlin"].includes(e.name)) {
        const target = path.join(full, ...toPath.split("/"));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.renameSync(candidate, target);
        // Remove now-empty parent folders of the old path.
        let parent = path.dirname(candidate);
        while (parent !== full && fs.existsSync(parent) && fs.readdirSync(parent).length === 0) {
          fs.rmdirSync(parent);
          parent = path.dirname(parent);
        }
      } else {
        walk(full);
      }
    }
  };
  walk(dir);
}

/** kdev module add <source>: installs a bundle made by `kdev module pack` into this project. */
export function addModule(source: string, opts: ModuleOptions = {}): ModuleResult {
  const log = opts.log ?? ((l: string) => console.log(l));
  const project = readProject(opts.cwd ?? process.cwd());
  const { dir, label } = fetchSource(source);
  const metaPath = path.join(dir, "kdev-module.json");
  if (!fs.existsSync(metaPath)) throw new Error(`${label} is not a kdev module bundle (no kdev-module.json). Create one with \`kdev module pack <name>\`.`);
  const bundle = JSON.parse(fs.readFileSync(metaPath, "utf8")) as ModuleBundle;
  assertNew(project, bundle.name);

  const available = targets(project, opts.platforms).filter((p) => bundle.platforms[p]);
  if (!available.length) throw new Error(`The bundle has none of this project's platforms (${projectPlatforms(project).join(", ")}).`);
  const templates = loadTemplates(project, available, opts);

  const plan = templates.map((t) => {
    const outputDir = project.platforms[t.platform].outputDir;
    const tokens = appTokens(project, outputDir, bundle.name);
    const base = path.join(project.root, outputDir);
    const target = path.join(base, replaceTokens(t.manifest.module!.dir, tokens));
    if (fs.existsSync(target)) throw new Error(`${path.relative(project.root, target)} already exists.`);
    const edits = renderEdits(t.manifest.module!.edits, tokens);
    for (const e of edits) checkEdit(base, e);
    return { t, tokens, base, target, edits, nextSteps: (t.manifest.module!.nextSteps ?? []).map((s) => replaceTokens(s, tokens)) };
  });

  const record: ModuleRecord = { name: bundle.name, source: label, platforms: {} };
  const nextSteps: Record<string, string[]> = {};
  for (const p of plan) {
    const swaps: Array<[string, string]> = [
      [bundle.origin.appIdPath, p.tokens.__KDEV_APP_ID_PATH__],
      [bundle.origin.appId, p.tokens.__KDEV_APP_ID__],
      [bundle.origin.appScope, `@${p.tokens.__KDEV_NAME_KEBAB__}/`],
    ];
    copyWithOrigin(path.join(dir, bundle.platforms[p.t.platform]), p.target, swaps);
    relocate(p.target, bundle.origin.appIdPath, p.tokens.__KDEV_APP_ID_PATH__);
    for (const e of p.edits) applyEdit(p.base, e);
    record.platforms[p.t.platform] = { dir: path.relative(project.root, p.target), edits: p.edits };
    nextSteps[p.t.platform] = p.nextSteps;
    log(`  ✓ ${p.t.manifest.displayName.padEnd(12)} ${path.relative(project.root, p.target)}`);
  }
  const skipped = projectPlatforms(project).filter((p) => !available.includes(p));
  if (skipped.length) log(`  ! the bundle has no ${skipped.join(", ")} version; those platforms were skipped`);
  project.modules = [...(project.modules ?? []), record];
  saveProject(project);
  return { root: project.root, module: record, nextSteps };
}
