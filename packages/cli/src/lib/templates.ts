import * as fs from "node:fs";
import * as path from "node:path";
import { capture } from "./exec";

export const PLATFORMS = ["android", "ios", "flutter", "rn"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  android: "Android (Kotlin, Jetpack Compose)",
  ios: "iOS (Swift, SwiftUI)",
  flutter: "Flutter (Dart)",
  rn: "React Native (TypeScript)",
};

export const templatePackage = (p: Platform) => `@kongpingan/kdev-template-${p}`;

export interface CommandSpec {
  command: string[];
  tool: string;
}

export interface VersionEntry {
  name: string;
  key: string;
  value: string;
  kind: "platform" | "toolchain" | "build" | "library" | "test";
  reason: string;
}

/** template.json, see docs/TEMPLATES.md §2. */
export interface TemplateManifest {
  schemaVersion: 1;
  platform: Platform;
  displayName: string;
  conventions: number;
  outputDir: string;
  base?: CommandSpec | null;
  remove?: string[];
  mergeJson?: Record<string, unknown>;
  post?: CommandSpec | null;
  executable?: string[];
  nextSteps?: string[];
  versions: VersionEntry[];
  /** Module skeleton and wiring, docs/TEMPLATES.md §8. */
  module?: {
    files: string;
    dir: string;
    edits: import("./edits").Edit[];
    nextSteps?: string[];
  };
}

export interface ResolvedTemplate {
  platform: Platform;
  packageName: string;
  packageVersion: string;
  source: "local" | "npm";
  dir: string;
  manifest: TemplateManifest;
}

/** Looks for the repo's templates/ directory when kdev runs from a source checkout. */
export function findLocalTemplatesRoot(): string | undefined {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, "templates");
    if (fs.existsSync(path.join(candidate, "android", "template.json"))) return candidate;
    dir = path.dirname(dir);
  }
  return undefined;
}

function readTemplate(platform: Platform, dir: string, source: "local" | "npm"): ResolvedTemplate {
  const manifestPath = path.join(dir, "template.json");
  if (!fs.existsSync(manifestPath)) throw new Error(`No template.json in ${dir}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as TemplateManifest;
  if (manifest.schemaVersion !== 1) throw new Error(`${dir}: unsupported template schemaVersion ${manifest.schemaVersion}`);
  if (manifest.platform !== platform) throw new Error(`${dir}: expected a ${platform} template, got ${manifest.platform}`);
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) as { name: string; version: string };
  return { platform, packageName: pkg.name, packageVersion: pkg.version, source, dir, manifest };
}

export function resolveLocalTemplate(platform: Platform, root: string): ResolvedTemplate {
  return readTemplate(platform, path.join(root, platform), "local");
}

/** Downloads `@kongpingan/kdev-template-<platform>@<version>` with `npm pack` and unpacks it into `workDir`. */
export function resolveNpmTemplate(platform: Platform, version: string, workDir: string): ResolvedTemplate {
  const spec = `${templatePackage(platform)}@${version}`;
  const dest = path.join(workDir, platform);
  fs.mkdirSync(dest, { recursive: true });
  const out = capture(["npm", "pack", spec, "--pack-destination", dest, "--json", "--silent"], dest);
  const info = JSON.parse(out) as Array<{ filename: string }>;
  const tarball = path.join(dest, info[0].filename);
  capture(["tar", "-xzf", tarball, "-C", dest], dest);
  return readTemplate(platform, path.join(dest, "package"), "npm");
}
