import * as fs from "node:fs";
import * as path from "node:path";
import { checkNames, classify, Layer } from "./conventions";
import { capture } from "./exec";
import { featureFiles, FeatureFile, InventoryFeature, inventory, isTestPath, sourceFiles } from "./inventory";
import { KdevProject } from "./project";
import { declaredClasses, parseSpec } from "./spec";

export interface CheckIssue {
  severity: "error" | "warning";
  rule: "spec" | "layer" | "name" | "dependency" | "tier" | "test" | "platforms";
  /** A file relative to the project root, or the feature the issue is about. */
  where: string;
  line?: number;
  platform?: string;
  message: string;
}

export interface CheckResult {
  ok: boolean;
  issues: CheckIssue[];
  features: number;
  files: number;
}

export interface CheckOptions {
  /** Code outside the spec is an error, and so is a spec that differs from the last commit. */
  strict?: boolean;
}

/** Roles whose appearance outside the spec means the code went beyond the plan. */
const PLANNED_ROLES = new Set(["Screen", "UseCase", "Repository", "RemoteDataSource", "LocalDataSource"]);

/** Blanks out comments and string literals, keeping line numbers. */
export function stripCommentsAndStrings(code: string): string {
  return code.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g,
    (m) => m.replace(/[^\n]/g, " "),
  );
}

/** Which layer a file is in decides which layers of the same feature it may use. */
const FORBIDDEN: Record<Layer, { layers: Layer[]; why: string }> = {
  presentation: { layers: ["data"], why: "Go through a Repository or a UseCase." },
  domain: { layers: ["presentation", "data"], why: "Domain depends on nothing else." },
  data: { layers: ["presentation"], why: "Data only implements what domain declares." },
};

/**
 * Checks the finished code against the conventions and the specs. It works from file locations and
 * the project's own class names, so one implementation covers Kotlin, Swift, Dart and TypeScript.
 */
export function checkProject(project: KdevProject, { strict = false }: CheckOptions = {}): CheckResult {
  const issues: CheckIssue[] = [];
  const add = (i: CheckIssue) => issues.push(i);

  const files = [...featureFiles(project)].map((f) => ({
    ...f,
    code: stripCommentsAndStrings(fs.readFileSync(path.join(project.root, f.path), "utf8")),
  }));
  const features = inventory(project);
  const platforms = Object.keys(project.platforms);

  // Layers and names
  const named = new Set<string>();
  for (const f of files) {
    const c = classify(f.name);
    // Files without a role suffix can be anything (an entity, a small view), so their folder is not judged.
    if (f.layer && c.role !== "Entity" && c.kind === "source" && c.layer !== f.layer) {
      add({ severity: "error", rule: "layer", platform: f.platform, where: f.path, message: `A ${c.role} belongs in ${c.layer}/, not ${f.layer}/.` });
    }
    if (named.has(f.name)) continue;
    named.add(f.name);
    for (const n of checkNames([{ name: f.name }])) add({ severity: n.severity, rule: "name", platform: f.platform, where: f.path, message: `${f.name}: ${n.message}` });
  }

  // Dependencies between layers and features
  for (const platform of platforms) {
    const own = files.filter((f) => f.platform === platform);
    const byName = new Map<string, FeatureFile[]>();
    for (const f of own) if (f.layer) byName.set(f.name, [...(byName.get(f.name) ?? []), f]);
    for (const f of own) if (f.layer) checkDependencies(f, f.layer, byName, add);
  }

  checkSpecs(project, features, files, strict ? "error" : "warning", add);
  if (strict) checkSpecsCommitted(project, add);

  // Platforms: classes that exist on some of a feature's platforms only
  for (const feature of features) {
    const planned = new Set(feature.spec ? declaredClasses(feature.spec).map((c) => c.name) : []);
    for (const c of feature.classes) {
      if (planned.has(c.name) || c.role === "Entity") continue;
      const missing = feature.platforms.filter((p) => !c.platforms.includes(p));
      if (missing.length) add({ severity: "warning", rule: "platforms", where: feature.feature, message: `${c.name} is on ${c.platforms.join(", ")} but not on ${missing.join(", ")}.` });
    }
  }

  issues.sort((a, b) => Number(a.severity === "warning") - Number(b.severity === "warning"));
  return { ok: !issues.some((i) => i.severity === "error"), issues, features: features.length, files: files.length };
}

function checkDependencies(file: FeatureFile & { code: string }, layer: Layer, byName: Map<string, FeatureFile[]>, add: (i: CheckIssue) => void): void {
  const seen = new Set<string>();
  for (const m of file.code.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
    // In React Native a ViewModel is the hook useOrderListViewModel.
    const name = /^use[A-Z]\w*ViewModel$/.test(m[0]) ? m[0].slice(3) : m[0];
    if (name === file.name || seen.has(name)) continue;
    const targets = byName.get(name);
    if (!targets) continue;
    seen.add(name);

    const line = file.code.slice(0, m.index).split("\n").length;
    const report = (message: string) => add({ severity: "error", rule: "dependency", platform: file.platform, where: file.path, line, message });
    const local = targets.find((t) => t.feature === file.feature);
    if (local) {
      const rule = FORBIDDEN[layer];
      if (rule.layers.includes(local.layer!)) report(`${layer} uses ${name}, which is ${local.layer}. ${rule.why}`);
    } else if (classify(name).role !== "Entity" && targets.every((t) => t.layer !== "domain")) {
      report(`Uses ${name} from feature "${targets[0].feature}", which is ${targets[0].layer}. Only another feature's domain can be used.`);
    }
  }
}

function checkSpecs(project: KdevProject, features: InventoryFeature[], files: Array<FeatureFile & { code: string }>, outside: CheckIssue["severity"], add: (i: CheckIssue) => void): void {
  const specDir = path.join(project.root, "spec", "features");
  if (fs.existsSync(specDir)) {
    for (const file of fs.readdirSync(specDir).filter((f) => /\.ya?ml$/.test(f))) {
      try {
        parseSpec(fs.readFileSync(path.join(specDir, file), "utf8"));
      } catch (err) {
        add({ severity: "error", rule: "spec", where: path.join("spec", "features", file), message: `Can't read the spec: ${(err as Error).message.split("\n")[0]}` });
      }
    }
  }

  const testText = new Map<string, string>();
  for (const [platform, cfg] of Object.entries(project.platforms)) {
    const base = path.join(project.root, cfg.outputDir);
    const tests = [...sourceFiles(base)].filter((f) => isTestPath(path.relative(base, f)));
    testText.set(platform, tests.map((f) => fs.readFileSync(f, "utf8")).join("\n"));
  }

  for (const feature of features) {
    const spec = feature.spec;
    if (!spec) {
      add({ severity: outside, rule: "spec", where: feature.feature, message: `No spec in spec/features/${feature.feature}.yaml, so the code can't be compared with a plan.` });
      continue;
    }
    if (!feature.platforms.length) {
      add({ severity: "warning", rule: "spec", where: feature.feature, message: "The spec has no code on any platform yet." });
      continue;
    }

    const declared = declaredClasses(spec);
    const targets = (spec.platforms?.length ? spec.platforms : Object.keys(project.platforms)).filter((p) => project.platforms[p]);
    for (const platform of targets) {
      if (!feature.platforms.includes(platform)) {
        add({ severity: "error", rule: "platforms", platform, where: feature.feature, message: `In the spec, but there is no code for it on ${platform}.` });
        continue;
      }
      const code = files.filter((f) => f.platform === platform && f.feature === feature.feature);
      for (const c of declared) {
        // A class may share a file with another one, e.g. an enum next to its entity.
        const declaration = new RegExp(`\\b(?:class|struct|interface|protocol|enum|object|type|typealias)\\s+${c.name}\\b`);
        if (code.some((f) => f.name === c.name || declaration.test(f.code))) continue;
        add({ severity: "error", rule: "platforms", platform, where: feature.feature, message: `${c.name} is in the spec but missing on ${platform}.` });
      }
      for (const [cls, cases] of Object.entries(spec.tests ?? {})) {
        for (const t of cases ?? []) {
          if (new RegExp(`(?<![A-Za-z0-9_])(?:test_)?${t.id}(?![A-Za-z0-9_])`).test(testText.get(platform) ?? "")) continue;
          add({ severity: "error", rule: "test", platform, where: feature.feature, message: `Test case ${t.id} (${cls}) is in the spec but missing on ${platform}.` });
        }
      }
    }

    const planned = new Set(declared.map((c) => c.name));
    for (const c of feature.classes) {
      if (c.role === "UseCase" && spec.tier !== "T3") {
        add({ severity: "error", rule: "tier", where: feature.feature, message: `The spec says ${spec.tier}, but the code has ${c.name}. Raise the tier to T3 or remove it.` });
      } else if (PLANNED_ROLES.has(c.role) && !planned.has(c.name)) {
        add({ severity: outside, rule: "spec", where: feature.feature, message: `${c.name} (${c.platforms.join(", ")}) is not in the spec. Was it part of the plan?` });
      }
    }
  }
}

/** The committed specs are the approved ones, so an agent can't make the check pass by editing them. */
function checkSpecsCommitted(project: KdevProject, add: (i: CheckIssue) => void): void {
  const git = (...args: string[]) => capture(["git", ...args, "--", "spec/features"], project.root).split("\0").filter(Boolean);
  let changed: string[];
  try {
    changed = [...git("diff", "--name-only", "--relative", "-z", "HEAD"), ...git("ls-files", "--others", "--exclude-standard", "-z")];
  } catch {
    add({ severity: "error", rule: "spec", where: "spec/features", message: "Strict mode compares the specs with the last commit. Put the project in git and commit the approved specs." });
    return;
  }
  for (const where of changed) {
    add({ severity: "error", rule: "spec", where, message: "Differs from the last commit. If the user approved this change, commit it; otherwise restore the file." });
  }
}
