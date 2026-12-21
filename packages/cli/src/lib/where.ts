import * as fs from "node:fs";
import * as path from "node:path";
import { classify, Layer } from "./conventions";
import { snakeCase } from "./names";
import { KdevProject } from "./project";

export interface WhereHit {
  platform: string;
  path: string;
  kind: "source" | "test" | "fake" | "test-case";
  layer?: Layer;
  feature?: string;
  line?: number;
}

const SKIP_DIRS = new Set(["node_modules", "build", ".gradle", ".dart_tool", "Pods", "DerivedData", ".git", ".idea", ".kotlin", ".cxx"]);
const SOURCE_EXT = /\.(kt|swift|dart|ts|tsx)$/;

function* walk(dir: string): Generator<string> {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(full);
    else if (SOURCE_EXT.test(e.name)) yield full;
  }
}

function placement(file: string): { layer?: Layer; feature?: string } {
  const parts = file.split(path.sep);
  const i = parts.lastIndexOf("features");
  const feature = i >= 0 ? parts[i + 1] : undefined;
  const layer = (["presentation", "domain", "data"] as Layer[]).find((l) => parts.includes(l));
  return { layer, feature };
}

/** File base names a class may have on each platform. */
function fileNames(name: string): Set<string> {
  const names = new Set([name, snakeCase(name)]);
  if (name.endsWith("Test")) names.add(`${name.slice(0, -4)}.test`); // Jest: HomeViewModel.test.ts
  return names;
}

/**
 * Finds a class (by file name, following each platform's file naming) or a test case id
 * (snake_case, by searching test files) across every platform of the project.
 */
export function where(project: KdevProject, query: string): WhereHit[] {
  const hits: WhereHit[] = [];
  const isCaseId = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(query);
  const wanted = fileNames(query);

  for (const [platform, cfg] of Object.entries(project.platforms)) {
    const base = path.join(project.root, cfg.outputDir);
    for (const file of walk(base)) {
      const rel = path.relative(project.root, file);
      const stem = path.basename(file).replace(SOURCE_EXT, "");
      if (isCaseId) {
        if (!/test/i.test(rel)) continue;
        const lines = fs.readFileSync(file, "utf8").split("\n");
        const pattern = new RegExp(`\\b(test_)?${escapeRegExp(query)}\\b`);
        const idx = lines.findIndex((l) => pattern.test(l));
        if (idx >= 0) hits.push({ platform, path: rel, kind: "test-case", line: idx + 1, ...placement(file) });
      } else if (wanted.has(stem)) {
        const c = classify(query);
        hits.push({ platform, path: rel, kind: c.kind, ...placement(file) });
      }
    }
  }
  return hits;
}

/** Escapes text for use inside a RegExp. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
