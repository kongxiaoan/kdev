import * as fs from "node:fs";
import * as path from "node:path";
import { parse } from "yaml";
import { classify, Layer } from "./conventions";
import { pascalCase } from "./names";
import { KdevProject } from "./project";
import { FeatureSpec } from "./spec";

export interface InventoryClass {
  name: string;
  role: string;
  layer?: Layer;
  platforms: string[];
}

export interface InventoryFeature {
  feature: string;
  tier?: string;
  reason?: string;
  spec?: FeatureSpec;
  /** The spec's file, relative to the project root. */
  specFile?: string;
  classes: InventoryClass[];
  platforms: string[];
}

const SKIP = new Set(["node_modules", "build", ".gradle", ".dart_tool", "Pods", "DerivedData", ".git", ".idea", ".kotlin", ".cxx"]);
const SOURCE = /\.(kt|swift|dart|tsx?)$/;
export const isTestPath = (p: string) => /(^|[\\/])(test|tests|__tests__|androidTest|fakes)([\\/]|$)|Tests[\\/]/.test(p);

export function* sourceFiles(dir: string): Generator<string> {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) yield* sourceFiles(full);
    else if (SOURCE.test(e.name)) yield full;
  }
}

/** A production source file under features/<name>/ on one platform. */
export interface FeatureFile {
  platform: string;
  /** Relative to the project root. */
  path: string;
  feature: string;
  /** The layer folder it is in, if any. */
  layer?: Layer;
  /** The class the file is named after. */
  name: string;
}

const LAYERS: string[] = ["presentation", "domain", "data"];

export function* featureFiles(project: KdevProject): Generator<FeatureFile> {
  for (const [platform, cfg] of Object.entries(project.platforms)) {
    const base = path.join(project.root, cfg.outputDir);
    for (const file of sourceFiles(base)) {
      const rel = path.relative(base, file);
      if (isTestPath(rel)) continue;
      const parts = rel.split(path.sep);
      const i = parts.lastIndexOf("features");
      if (i < 0 || parts.length < i + 3) continue;
      const stem = path.basename(file).replace(SOURCE, "");
      yield {
        platform,
        path: path.relative(project.root, file),
        feature: parts[i + 1],
        layer: LAYERS.includes(parts[i + 2]) ? (parts[i + 2] as Layer) : undefined,
        name: stem.includes("_") || /^[a-z]/.test(stem) ? pascalCase(stem) : stem,
      };
    }
  }
}

/** Every feature with its spec and the production classes found under features/<name>/ on each platform. */
export function inventory(project: KdevProject): InventoryFeature[] {
  const features = new Map<string, InventoryFeature>();
  const get = (name: string) => {
    if (!features.has(name)) features.set(name, { feature: name, classes: [], platforms: [] });
    return features.get(name)!;
  };

  const specDir = path.join(project.root, "spec", "features");
  if (fs.existsSync(specDir)) {
    for (const file of fs.readdirSync(specDir).filter((f) => /\.ya?ml$/.test(f))) {
      try {
        const spec = parse(fs.readFileSync(path.join(specDir, file), "utf8")) as FeatureSpec;
        const f = get(spec.feature ?? file.replace(/\.ya?ml$/, ""));
        f.spec = spec;
        f.specFile = `spec/features/${file}`;
        f.tier = spec.tier;
        f.reason = spec.reason;
      } catch {
        // An unreadable spec still shows up through the code below.
      }
    }
  }

  for (const { platform, feature, name } of featureFiles(project)) {
    const f = get(feature);
    if (!f.platforms.includes(platform)) f.platforms.push(platform);
    const c = classify(name);
    let entry = f.classes.find((x) => x.name === name);
    if (!entry) {
      entry = { name, role: c.role, layer: c.layer, platforms: [] };
      f.classes.push(entry);
    }
    if (!entry.platforms.includes(platform)) entry.platforms.push(platform);
  }
  return [...features.values()].sort((a, b) => a.feature.localeCompare(b.feature));
}
