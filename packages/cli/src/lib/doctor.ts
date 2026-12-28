import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { readProperties } from "./build";
import { KdevProject } from "./project";
import { Platform, PLATFORM_LABELS, PLATFORMS } from "./templates";
import { installHint, toolAvailable } from "./tools";

export interface DoctorCheck {
  name: string;
  status: "ok" | "missing" | "skipped";
  /** What was found, or what to do about it. */
  detail: string;
  neededBy: Platform[];
}

/** The machine as the checks see it; tests pass a fake one. */
export interface Machine {
  env: NodeJS.ProcessEnv;
  platform: NodeJS.Platform;
  nodeVersion: string;
  home: string;
  available: (tool: string) => boolean;
  exists: (file: string) => boolean;
}

export const thisMachine = (): Machine => ({
  env: process.env,
  platform: process.platform,
  nodeVersion: process.versions.node,
  home: os.homedir(),
  available: toolAvailable,
  exists: fs.existsSync,
});

const MIN_NODE = 22;

/** Checks the tools the project's platforms need, or those of every platform outside a project. */
export function checkEnvironment(project?: KdevProject, machine: Machine = thisMachine()): DoctorCheck[] {
  const platforms = PLATFORMS.filter((p) => !project || project.platforms[p]);
  const checks: DoctorCheck[] = [];
  const add = (name: string, neededBy: Platform[], result: Pick<DoctorCheck, "status" | "detail">) => {
    const used = neededBy.filter((p) => platforms.includes(p));
    if (used.length) checks.push({ name, neededBy: used, ...result });
  };
  const tool = (name: string): Pick<DoctorCheck, "status" | "detail"> =>
    machine.available(name) ? { status: "ok", detail: "" } : { status: "missing", detail: installHint([name]) };

  add("Node.js", [...PLATFORMS], checkNode(machine));
  // Flutter and React Native build their Android apps with Gradle too.
  add("JDK", ["android", "flutter", "rn"], checkJdk(machine));
  // Flutter finds the SDK by itself.
  add("Android SDK", ["android", "rn"], checkAndroidSdk(machine, project));
  if (machine.platform === "darwin") {
    add("Xcode", ["ios"], tool("xcodebuild"));
    add("XcodeGen", ["ios"], tool("xcodegen"));
  } else {
    add("Xcode", ["ios"], { status: "skipped", detail: "iOS apps can only be built on a Mac." });
  }
  add("Flutter", ["flutter"], tool("flutter"));
  add("npx", ["rn"], tool("npx"));
  return checks;
}

function checkNode({ nodeVersion }: Machine): Pick<DoctorCheck, "status" | "detail"> {
  if (Number(nodeVersion.split(".")[0]) >= MIN_NODE) return { status: "ok", detail: nodeVersion };
  return { status: "missing", detail: `kdev needs Node.js ${MIN_NODE} or later; this is ${nodeVersion}. Get it from https://nodejs.org` };
}

function checkJdk(machine: Machine): Pick<DoctorCheck, "status" | "detail"> {
  const home = machine.env.JAVA_HOME;
  if (home) {
    const java = path.join(home, "bin", machine.platform === "win32" ? "java.exe" : "java");
    if (machine.exists(java)) return { status: "ok", detail: home };
    // Gradle uses JAVA_HOME first and stops when it is wrong, even with java on PATH.
    return { status: "missing", detail: `JAVA_HOME is ${home}, but there is no JDK there. Fix it or unset it.` };
  }
  return machine.available("java") ? { status: "ok", detail: "java on PATH" } : { status: "missing", detail: installHint(["java"]) };
}

function checkAndroidSdk(machine: Machine, project?: KdevProject): Pick<DoctorCheck, "status" | "detail"> {
  for (const name of ["ANDROID_HOME", "ANDROID_SDK_ROOT"]) {
    const dir = machine.env[name];
    if (!dir) continue;
    if (machine.exists(dir)) return { status: "ok", detail: dir };
    return { status: "missing", detail: `${name} is ${dir}, but that folder doesn't exist.` };
  }
  if (project && sdkInLocalProperties(machine, project)) return { status: "ok", detail: "set in local.properties" };

  const usual = {
    darwin: path.join(machine.home, "Library", "Android", "sdk"),
    win32: path.join(machine.env.LOCALAPPDATA ?? path.join(machine.home, "AppData", "Local"), "Android", "Sdk"),
  }[machine.platform as string] ?? path.join(machine.home, "Android", "Sdk");
  if (machine.exists(usual)) return { status: "missing", detail: `Found an SDK in ${usual}, but Gradle can't see it. Set ANDROID_HOME to that folder.` };
  return { status: "missing", detail: "Install Android Studio (https://developer.android.com/studio), then set ANDROID_HOME to the SDK folder." };
}

/** Android Studio writes the SDK folder into local.properties, which is enough for Gradle. */
function sdkInLocalProperties(machine: Machine, project: KdevProject): boolean {
  const dirs = [project.platforms.android?.outputDir, project.platforms.rn && path.join(project.platforms.rn.outputDir, "android")].filter((d): d is string => Boolean(d));
  return dirs.every((dir) => {
    const file = path.join(project.root, dir, "local.properties");
    // Properties files escape Windows paths: C\:\\Users\\me
    const sdk = machine.exists(file) ? readProperties(file)["sdk.dir"]?.replace(/\\(.)/g, "$1") : undefined;
    return Boolean(sdk && machine.exists(sdk));
  });
}

const MARK = { ok: "✓", missing: "✗", skipped: "-" };

export function formatChecks(checks: DoctorCheck[]): string[] {
  const width = Math.max(...checks.map((c) => c.name.length));
  return checks.map((c) => {
    const why = c.status === "ok" ? "" : `(${c.neededBy.map((p) => PLATFORM_LABELS[p].split(" (")[0]).join(", ")}) `;
    return `${MARK[c.status]} ${c.name.padEnd(width)}  ${why}${c.detail}`.trimEnd();
  });
}
