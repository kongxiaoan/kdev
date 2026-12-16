import * as fs from "node:fs";
import * as path from "node:path";
import { leftoverTokens, replaceTokens, Tokens } from "./tokens";

const BINARY = new Set([".jar", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".ttf", ".otf", ".zip", ".keystore", ".jks"]);

/** `_dot_gitignore` → `.gitignore` (npm drops dotfiles like .gitignore from packages). */
export function outputName(name: string, tokens: Tokens): string {
  const renamed = name.startsWith("_dot_") ? `.${name.slice("_dot_".length)}` : name;
  return replaceTokens(renamed, tokens);
}

export interface RenderResult {
  files: string[];
  warnings: string[];
}

/** Copies `srcDir` into `destDir`, replacing tokens in paths and text files. Existing files are overwritten. */
export function renderDir(srcDir: string, destDir: string, tokens: Tokens, result: RenderResult = { files: [], warnings: [] }): RenderResult {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const from = path.join(srcDir, entry.name);
    const to = path.join(destDir, outputName(entry.name, tokens));
    if (entry.isDirectory()) {
      renderDir(from, to, tokens, result);
      continue;
    }
    if (entry.name === "_dot_gitkeep") continue;
    if (BINARY.has(path.extname(entry.name).toLowerCase())) {
      fs.copyFileSync(from, to);
    } else {
      const text = replaceTokens(fs.readFileSync(from, "utf8"), tokens);
      const left = leftoverTokens(text);
      if (left.length) result.warnings.push(`${to}: unknown placeholder ${left.join(", ")}`);
      fs.writeFileSync(to, text);
    }
    result.files.push(to);
  }
  return result;
}

/** Deep-merges `patch` into `base`: objects merge key by key, everything else is replaced. */
export function deepMerge(base: unknown, patch: unknown): unknown {
  if (isObject(base) && isObject(patch)) {
    const out: Record<string, unknown> = { ...base };
    for (const [k, v] of Object.entries(patch)) out[k] = deepMerge(base[k], v);
    return out;
  }
  return patch;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function isEmptyDir(dir: string): boolean {
  return !fs.existsSync(dir) || fs.readdirSync(dir).length === 0;
}
