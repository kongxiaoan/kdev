import * as fs from "node:fs";
import * as path from "node:path";
import { pascalCase } from "./names";
import { KdevProject } from "./project";
import { Platform, PLATFORMS } from "./templates";

export type BuildMode = "debug" | "release";
export type BuildType = "apk" | "aab" | "archive" | "ipa";

/** Package types each platform can produce; the first one is the default. */
export const BUILD_TYPES: Record<Platform, BuildType[]> = {
  android: ["apk", "aab"],
  ios: ["archive", "ipa"],
  flutter: ["apk", "aab", "ipa"],
  rn: ["apk", "aab", "ipa"],
};

const TYPE_ALIASES: Record<string, BuildType> = { appbundle: "aab", bundle: "aab", xcarchive: "archive" };

/** Environment variables kdev reads release signing from. Values are never printed or stored. */
export const ANDROID_SIGNING_ENV = {
  storeFile: "KDEV_ANDROID_KEYSTORE",
  storePassword: "KDEV_ANDROID_KEYSTORE_PASSWORD",
  keyAlias: "KDEV_ANDROID_KEY_ALIAS",
  keyPassword: "KDEV_ANDROID_KEY_PASSWORD",
} as const;
export const IOS_TEAM_ENV = "KDEV_IOS_TEAM_ID";

export interface BuildRequest {
  platform: Platform;
  type?: string;
  mode: BuildMode;
  /** Pass -allowProvisioningUpdates to xcodebuild (lets Xcode fetch profiles with the user's own account). */
  allowProvisioningUpdates?: boolean;
  /** A user-supplied ExportOptions.plist for ipa exports. */
  exportOptions?: string;
}

export interface BuildStep {
  command: string[];
  cwd: string;
  /** Extra environment for this step. Values may be secrets: never print them. */
  env?: Record<string, string>;
  /** Files to write before running the step (e.g. ExportOptions.plist). */
  writeFiles?: Record<string, string>;
}

export interface BuildPlan {
  platform: Platform;
  type: BuildType;
  mode: BuildMode;
  /** Platform folder (absolute). */
  dir: string;
  steps: BuildStep[];
  /** Where the tool leaves its output: matching entries are copied into outDir. */
  collect: { dir: string; ext: string }[];
  /** build/kdev/<platform>/<mode> under the project root (absolute). */
  outDir: string;
  /** Tools that must be on PATH. */
  tools: string[];
  /** Problems found before building: missing files, missing signing. Each is a full explanation. */
  problems: string[];
  notes: string[];
}

export interface BuildContext {
  env: NodeJS.ProcessEnv;
  which: (tool: string) => string | undefined;
}

export function normalizeType(value: string): BuildType | undefined {
  const v = value.trim().toLowerCase();
  if ((["apk", "aab", "archive", "ipa"] as string[]).includes(v)) return v as BuildType;
  return TYPE_ALIASES[v];
}

/**
 * Parses --type: either one type for every platform ("aab") or per-platform pairs
 * ("android=aab,ios=ipa"). Returns the type to use for each requested platform.
 */
export function parseTypes(value: string | undefined, platforms: Platform[]): Record<Platform, BuildType> {
  const out = {} as Record<Platform, BuildType>;
  for (const p of platforms) out[p] = BUILD_TYPES[p][0];
  if (!value?.trim()) return out;

  const parts = value.split(",").map((s) => s.trim()).filter(Boolean);
  const pairs = parts.filter((s) => s.includes("="));
  if (pairs.length && pairs.length !== parts.length) throw new Error(`--type: use one type for every platform, or platform=type pairs, not both: ${value}`);

  const check = (p: Platform, raw: string) => {
    const t = normalizeType(raw);
    if (!t || !BUILD_TYPES[p].includes(t)) {
      throw new Error(`${p} can't build "${raw}". Types for ${p}: ${BUILD_TYPES[p].map(typeLabel(p)).join(", ")}.`);
    }
    out[p] = t;
  };

  if (!pairs.length) {
    if (parts.length !== 1) throw new Error(`--type: one type, or platform=type pairs (e.g. android=aab,ios=ipa): ${value}`);
    for (const p of platforms) check(p, parts[0]);
    return out;
  }
  for (const pair of pairs) {
    const [rawP, rawT] = pair.split("=").map((s) => s.trim());
    const p = rawP.toLowerCase() as Platform;
    if (!(PLATFORMS as readonly string[]).includes(p)) throw new Error(`--type: unknown platform "${rawP}"`);
    if (!platforms.includes(p)) throw new Error(`--type: ${p} is not one of the platforms being built (${platforms.join(", ")})`);
    check(p, rawT ?? "");
  }
  return out;
}

/** Flutter calls an Android App Bundle "appbundle"; show the name each platform's users know. */
const typeLabel = (p: Platform) => (t: BuildType) => (p === "flutter" && t === "aab" ? "appbundle (aab)" : t);

export function planBuild(project: KdevProject, req: BuildRequest, ctx: BuildContext): BuildPlan {
  const cfg = project.platforms[req.platform];
  if (!cfg) {
    throw new Error(`${req.platform} is not in this project's kdev.json (platforms: ${Object.keys(project.platforms).join(", ")}).`);
  }
  const type = req.type ? parseTypes(req.type, [req.platform])[req.platform] : BUILD_TYPES[req.platform][0];
  const plan: BuildPlan = {
    platform: req.platform,
    type,
    mode: req.mode,
    dir: path.join(project.root, cfg.outputDir),
    steps: [],
    collect: [],
    outDir: path.join(project.root, "build", "kdev", req.platform, req.mode),
    tools: [],
    problems: [],
    notes: [],
  };
  if (!fs.existsSync(plan.dir)) {
    plan.problems.push(`${cfg.outputDir} does not exist. Was the ${req.platform} app moved or not created?`);
    return plan;
  }
  switch (req.platform) {
    case "android":
      planGradle(plan, plan.dir, ":app:", ctx, [plan.dir]);
      break;
    case "rn":
      if (!fs.existsSync(path.join(plan.dir, "node_modules"))) {
        plan.problems.push(`${path.join(cfg.outputDir, "node_modules")} is missing. Run \`npm install\` in ${cfg.outputDir} first.`);
      }
      if (type === "ipa") planXcode(plan, path.join(plan.dir, "ios"), pascalCase(project.name), req, ctx, { podsHint: true });
      else planGradle(plan, path.join(plan.dir, "android"), "app:", ctx, [path.join(plan.dir, "android")]);
      break;
    case "ios":
      planXcode(plan, plan.dir, pascalCase(project.name), req, ctx, { xcodegen: true });
      break;
    case "flutter":
      planFlutter(plan, req, ctx);
      break;
  }
  return plan;
}

// ---------------------------------------------------------------- Android (Gradle)

export interface AndroidSigning {
  storeFile: string;
  storePassword: string;
  keyAlias: string;
  keyPassword: string;
  /** Where the values came from, for messages: an env var list or a file path. */
  source: string;
}

/** Reads a Java .properties file (key=value or key: value, # and ! comments). */
export function readProperties(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    const m = /^([^=:\s]+)\s*[=:]\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

/** Files kdev looks for, per Android project folder. Flutter's docs call it key.properties. */
const SIGNING_FILES = ["keystore.properties", "key.properties"];

/**
 * Finds the user's release signing: KDEV_ANDROID_* environment variables first, then
 * keystore.properties / key.properties in the Android project folder. Never generates a key.
 */
export function findAndroidSigning(dirs: string[], env: NodeJS.ProcessEnv): AndroidSigning | { problem: string } {
  const keys = Object.keys(ANDROID_SIGNING_ENV) as (keyof typeof ANDROID_SIGNING_ENV)[];
  const fromEnv = keys.filter((k) => env[ANDROID_SIGNING_ENV[k]]);
  if (fromEnv.length) {
    const missing = keys.filter((k) => !env[ANDROID_SIGNING_ENV[k]]).map((k) => ANDROID_SIGNING_ENV[k]);
    if (missing.length) return { problem: `Release signing is partly set in the environment; also set ${missing.join(", ")}.` };
    const storeFile = path.resolve(env[ANDROID_SIGNING_ENV.storeFile]!);
    if (!fs.existsSync(storeFile)) return { problem: `${ANDROID_SIGNING_ENV.storeFile} points to a file that does not exist: ${storeFile}` };
    return {
      storeFile,
      storePassword: env[ANDROID_SIGNING_ENV.storePassword]!,
      keyAlias: env[ANDROID_SIGNING_ENV.keyAlias]!,
      keyPassword: env[ANDROID_SIGNING_ENV.keyPassword]!,
      source: "KDEV_ANDROID_* environment variables",
    };
  }
  for (const dir of dirs) {
    for (const name of SIGNING_FILES) {
      const file = path.join(dir, name);
      if (!fs.existsSync(file)) continue;
      const p = readProperties(file);
      const missing = ["storeFile", "storePassword", "keyAlias", "keyPassword"].filter((k) => !p[k]);
      if (missing.length) return { problem: `${file} is missing ${missing.join(", ")}.` };
      const storeFile = path.resolve(dir, p.storeFile);
      if (!fs.existsSync(storeFile)) return { problem: `storeFile in ${file} points to a file that does not exist: ${storeFile}` };
      return { storeFile, storePassword: p.storePassword, keyAlias: p.keyAlias, keyPassword: p.keyPassword, source: file };
    }
  }
  return { problem: androidSigningHelp(dirs[0]) };
}

function androidSigningHelp(dir: string): string {
  return [
    "Release builds need your own Android signing key; kdev never creates one or falls back to the debug key.",
    `Provide it in one of two ways:`,
    `  1. ${path.join(dir, "keystore.properties")} (kept out of git by .gitignore):`,
    "       storeFile=/path/to/your-release.jks   # absolute, or relative to this file",
    "       storePassword=…",
    "       keyAlias=…",
    "       keyPassword=…",
    `  2. Environment variables: ${Object.values(ANDROID_SIGNING_ENV).join(", ")}`,
    "No key yet? Create one with `keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload` and keep it safe: you can't update the app without it.",
  ].join("\n");
}

/**
 * Release signing goes to Gradle as the same injected properties Android Studio uses for
 * "Generate Signed App Bundle / APK". They override whatever signingConfig the build script
 * picks (Flutter and React Native scaffolds sign release with the debug key), and they travel
 * as ORG_GRADLE_PROJECT_* environment variables so passwords stay off the command line.
 */
export function injectedSigningEnv(s: AndroidSigning): Record<string, string> {
  return {
    "ORG_GRADLE_PROJECT_android.injected.signing.store.file": s.storeFile,
    "ORG_GRADLE_PROJECT_android.injected.signing.store.password": s.storePassword,
    "ORG_GRADLE_PROJECT_android.injected.signing.key.alias": s.keyAlias,
    "ORG_GRADLE_PROJECT_android.injected.signing.key.password": s.keyPassword,
  };
}

function signingEnv(plan: BuildPlan, dirs: string[], ctx: BuildContext): Record<string, string> | undefined {
  if (plan.mode !== "release") return undefined;
  const s = findAndroidSigning(dirs, ctx.env);
  if ("problem" in s) {
    plan.problems.push(s.problem);
    return undefined;
  }
  plan.notes.push(`Android release signing from ${s.source}`);
  return injectedSigningEnv(s);
}

function planGradle(plan: BuildPlan, gradleDir: string, taskPrefix: string, ctx: BuildContext, signingDirs: string[]): void {
  const wrapper = path.join(gradleDir, process.platform === "win32" ? "gradlew.bat" : "gradlew");
  if (!fs.existsSync(wrapper)) plan.problems.push(`${wrapper} not found: kdev builds with the project's Gradle wrapper.`);
  if (!ctx.env.JAVA_HOME) plan.tools.push("java");
  const variant = plan.mode === "release" ? "Release" : "Debug";
  const task = `${taskPrefix}${plan.type === "aab" ? "bundle" : "assemble"}${variant}`;
  plan.steps.push({ command: [wrapper, task], cwd: gradleDir, env: signingEnv(plan, signingDirs, ctx) });
  const outputs = path.join(gradleDir, "app", "build", "outputs");
  plan.collect.push(plan.type === "aab" ? { dir: path.join(outputs, "bundle", plan.mode), ext: ".aab" } : { dir: path.join(outputs, "apk", plan.mode), ext: ".apk" });
  if (plan.mode === "debug") plan.notes.push("Debug builds are signed with the local debug key, for testing only.");
}

// ---------------------------------------------------------------- Flutter

function planFlutter(plan: BuildPlan, req: BuildRequest, ctx: BuildContext): void {
  plan.tools.push("flutter");
  const flag = `--${plan.mode}`;
  const out = path.join(plan.dir, "build");
  if (plan.type === "ipa") {
    const team = ctx.env[IOS_TEAM_ENV] || teamFromXcodeProject(path.join(plan.dir, "ios", "Runner.xcodeproj"));
    if (!team) {
      plan.problems.push(iosSigningHelp("ios/Runner.xcworkspace in Xcode (Runner target → Signing & Capabilities)"));
      return;
    }
    const plist = req.exportOptions ? path.resolve(req.exportOptions) : path.join(plan.outDir, ".work", "ExportOptions.plist");
    const step: BuildStep = { command: ["flutter", "build", "ipa", flag, `--export-options-plist=${plist}`], cwd: plan.dir };
    if (!req.exportOptions) step.writeFiles = { [plist]: exportOptionsPlist(plan.mode, team) };
    plan.steps.push(step);
    plan.collect.push({ dir: path.join(out, "ios", "ipa"), ext: ".ipa" });
    return;
  }
  const androidDir = path.join(plan.dir, "android");
  plan.steps.push({ command: ["flutter", "build", plan.type === "aab" ? "appbundle" : "apk", flag], cwd: plan.dir, env: signingEnv(plan, [androidDir], ctx) });
  plan.collect.push(
    plan.type === "aab"
      ? { dir: path.join(out, "app", "outputs", "bundle", plan.mode), ext: ".aab" }
      : { dir: path.join(out, "app", "outputs", "flutter-apk"), ext: `-${plan.mode}.apk` },
  );
}

// ---------------------------------------------------------------- Xcode (iOS app, React Native iOS)

/** The first DEVELOPMENT_TEAM set in an .xcodeproj, or in an XcodeGen project.yml. */
export function teamFromXcodeProject(xcodeproj: string, projectYml?: string): string | undefined {
  const pbx = path.join(xcodeproj, "project.pbxproj");
  if (fs.existsSync(pbx)) {
    const m = /DEVELOPMENT_TEAM = "?([A-Z0-9]{10})"?;/.exec(fs.readFileSync(pbx, "utf8"));
    if (m) return m[1];
  }
  if (projectYml && fs.existsSync(projectYml)) {
    const m = /DEVELOPMENT_TEAM:\s*"?([A-Z0-9]{10})"?/.exec(fs.readFileSync(projectYml, "utf8"));
    if (m) return m[1];
  }
  return undefined;
}

function iosSigningHelp(where: string): string {
  return [
    "Signed iOS builds need your Apple Developer team; kdev uses the certificates and provisioning profiles already in your Keychain / Xcode and never creates or downloads keys.",
    "Set the team in one of these ways:",
    `  - in ${where}`,
    `  - as DEVELOPMENT_TEAM under the app target's settings in project.yml (iOS app, then kdev regenerates the project)`,
    `  - with the ${IOS_TEAM_ENV} environment variable`,
    "If Xcode has never signed this app on this Mac, open it once in Xcode, or pass --allow-provisioning-updates to let xcodebuild fetch profiles with your Apple account.",
  ].join("\n");
}

/** ExportOptions.plist for `xcodebuild -exportArchive` (Xcode 15.3+ method names). */
export function exportOptionsPlist(mode: BuildMode, team: string): string {
  const method = mode === "release" ? "app-store-connect" : "debugging";
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>${method}</string>
  <key>teamID</key>
  <string>${team}</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>destination</key>
  <string>export</string>
</dict>
</plist>
`;
}

function planXcode(plan: BuildPlan, iosDir: string, scheme: string, req: BuildRequest, ctx: BuildContext, opts: { xcodegen?: boolean; podsHint?: boolean }): void {
  plan.tools.push("xcodebuild");
  const xcodeproj = path.join(iosDir, `${scheme}.xcodeproj`);
  const workspace = path.join(iosDir, `${scheme}.xcworkspace`);
  if (opts.xcodegen && !fs.existsSync(xcodeproj)) {
    plan.tools.push("xcodegen");
    plan.steps.push({ command: ["xcodegen", "generate"], cwd: iosDir });
  } else if (!fs.existsSync(xcodeproj)) {
    plan.problems.push(`${xcodeproj} not found.`);
    return;
  }
  if (opts.podsHint && fs.existsSync(path.join(iosDir, "Podfile")) && !fs.existsSync(workspace)) {
    plan.problems.push(`${path.join(iosDir, "Podfile")} exists but ${workspace} doesn't. Run \`pod install\` in ${iosDir} first.`);
  }
  const container = fs.existsSync(workspace) ? ["-workspace", workspace] : ["-project", xcodeproj];

  const envTeam = ctx.env[IOS_TEAM_ENV];
  const team = envTeam || teamFromXcodeProject(xcodeproj, opts.xcodegen ? path.join(iosDir, "project.yml") : undefined);
  const signed = plan.type === "ipa" || plan.mode === "release";
  if (signed && !team) {
    plan.problems.push(iosSigningHelp(opts.xcodegen ? "project.yml" : `${path.relative(path.dirname(iosDir), xcodeproj)} in Xcode (app target → Signing & Capabilities)`));
    return;
  }

  const configuration = plan.mode === "release" ? "Release" : "Debug";
  const archiveDir = plan.type === "ipa" ? path.join(plan.outDir, ".work") : plan.outDir;
  const archive = path.join(archiveDir, `${scheme}.xcarchive`);
  const settings: string[] = [];
  if (envTeam) settings.push(`DEVELOPMENT_TEAM=${envTeam}`);
  if (!team) {
    // A debug archive without a team: build it unsigned so the build itself can be checked.
    settings.push("CODE_SIGNING_ALLOWED=NO");
    plan.notes.push("No Apple team set: the debug archive is unsigned. It checks that the app builds but can't be installed on a device.");
  }
  const provisioning = req.allowProvisioningUpdates ? ["-allowProvisioningUpdates"] : [];
  plan.steps.push({
    command: ["xcodebuild", "archive", ...container, "-scheme", scheme, "-configuration", configuration, "-destination", "generic/platform=iOS", "-archivePath", archive, ...provisioning, ...settings],
    cwd: iosDir,
  });

  if (plan.type === "archive") {
    plan.collect.push({ dir: plan.outDir, ext: ".xcarchive" });
    return;
  }
  const plist = req.exportOptions ? path.resolve(req.exportOptions) : path.join(plan.outDir, ".work", "ExportOptions.plist");
  const exportStep: BuildStep = {
    command: ["xcodebuild", "-exportArchive", "-archivePath", archive, "-exportPath", plan.outDir, "-exportOptionsPlist", plist, ...provisioning],
    cwd: iosDir,
  };
  if (!req.exportOptions) exportStep.writeFiles = { [plist]: exportOptionsPlist(plan.mode, team!) };
  plan.steps.push(exportStep);
  plan.collect.push({ dir: plan.outDir, ext: ".ipa" });
}

// ---------------------------------------------------------------- Results

/** Copies matching outputs into plan.outDir (skips ones already there). Returns absolute paths. */
export function collectOutputs(plan: BuildPlan): string[] {
  const found: string[] = [];
  fs.mkdirSync(plan.outDir, { recursive: true });
  for (const c of plan.collect) {
    if (!fs.existsSync(c.dir)) continue;
    for (const name of fs.readdirSync(c.dir).filter((n) => n.endsWith(c.ext)).sort()) {
      const src = path.join(c.dir, name);
      const dest = path.join(plan.outDir, name);
      if (path.resolve(src) !== path.resolve(dest)) {
        fs.rmSync(dest, { recursive: true, force: true });
        fs.cpSync(src, dest, { recursive: true });
      }
      found.push(dest);
    }
  }
  return found;
}
