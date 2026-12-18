import * as fs from "node:fs";
import * as path from "node:path";
import { VersionEntry } from "./templates";

export interface PlatformConfig {
  template: string;
  templateVersion: string;
  outputDir: string;
  versions: VersionEntry[];
}

export interface ModuleRecord {
  name: string;
  /** "created", or where `module add` got it from. */
  source: string;
  /** Per platform: module folder (relative to the project root) and the edits that wired it in. */
  platforms: Record<string, { dir: string; edits: import("./edits").Edit[] }>;
}

export interface KdevProject {
  root: string;
  name: string;
  appId: string;
  conventions: number;
  createdWith?: { kdev: string; at: string };
  platforms: Record<string, PlatformConfig>;
  modules?: ModuleRecord[];
}

/** Writes kdev.json back, without the in-memory `root`. */
export function saveProject(project: KdevProject): void {
  const { root, ...config } = project;
  fs.writeFileSync(path.join(root, "kdev.json"), `${JSON.stringify(config, null, 2)}\n`);
}

/** Walks up from `start` to the folder that holds kdev.json. */
export function findProjectRoot(start: string): string | undefined {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, "kdev.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

export function readProject(start: string): KdevProject {
  const root = findProjectRoot(start);
  if (!root) throw new Error(`No kdev.json found in ${path.resolve(start)} or any parent folder. Is this a kdev project?`);
  const config = JSON.parse(fs.readFileSync(path.join(root, "kdev.json"), "utf8"));
  return { root, ...config };
}

export interface FeatureInfo {
  feature: string;
  tier?: string;
  spec?: string;
  platforms: Record<string, boolean>;
}

/** Features from spec/features/*.yaml plus any features/<name>/ folder found on a platform. */
export function listFeatures(project: KdevProject): FeatureInfo[] {
  const byName = new Map<string, FeatureInfo>();
  const get = (name: string) => {
    if (!byName.has(name)) byName.set(name, { feature: name, platforms: {} });
    return byName.get(name)!;
  };

  const specDir = path.join(project.root, "spec", "features");
  if (fs.existsSync(specDir)) {
    for (const file of fs.readdirSync(specDir).filter((f) => /\.ya?ml$/.test(f))) {
      const text = fs.readFileSync(path.join(specDir, file), "utf8");
      const name = /^feature:\s*(\S+)/m.exec(text)?.[1] ?? file.replace(/\.ya?ml$/, "");
      const info = get(name);
      info.tier = /^tier:\s*(\S+)/m.exec(text)?.[1];
      info.spec = path.join("spec", "features", file);
    }
  }

  for (const [platform, cfg] of Object.entries(project.platforms)) {
    for (const dir of featureDirs(path.join(project.root, cfg.outputDir))) {
      for (const name of fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
        get(name).platforms[platform] = true;
      }
    }
  }
  for (const info of byName.values()) {
    for (const platform of Object.keys(project.platforms)) info.platforms[platform] ??= false;
  }
  return [...byName.values()].sort((a, b) => a.feature.localeCompare(b.feature));
}

const SKIP = new Set(["node_modules", "build", ".gradle", ".dart_tool", "Pods", "DerivedData", ".git", ".idea", ".kotlin"]);

/** All `features/` folders under a platform folder (source and test roots). */
function featureDirs(dir: string, depth = 0, found: string[] = []): string[] {
  if (depth > 10 || !fs.existsSync(dir)) return found;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.name === "features") found.push(full);
    else featureDirs(full, depth + 1, found);
  }
  return found;
}
