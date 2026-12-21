import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { checkbox, select, Separator } from "@inquirer/prompts";
import { BuildMode, BuildPlan, BuildType, collectOutputs, parseTypes, planBuild } from "../lib/build";
import { display, run, which } from "../lib/exec";
import { readProject } from "../lib/project";
import { Platform, PLATFORM_LABELS, PLATFORMS } from "../lib/templates";

export interface BuildOptions {
  cwd?: string;
  /** android, ios, flutter, rn, a comma-separated list, or all. Asked when omitted and interactive. */
  platforms?: string;
  /** One type for every platform, or platform=type pairs. */
  type?: string;
  release?: boolean;
  debug?: boolean;
  allowProvisioningUpdates?: boolean;
  exportOptions?: string;
  /** Print the commands without running them. */
  dryRun?: boolean;
  interactive?: boolean;
  log?: (line: string) => void;
  /** Send the build tools' output to stderr, keeping stdout for --json. */
  toolOutputToStderr?: boolean;
}

export interface BuildResult {
  root: string;
  mode: BuildMode;
  builds: Array<{
    platform: Platform;
    type: BuildType;
    ok: boolean;
    outputs: string[];
    commands: string[];
    notes: string[];
    error?: string;
  }>;
}

export async function build(opts: BuildOptions): Promise<BuildResult> {
  const log = opts.log ?? ((l: string) => console.log(l));
  const project = readProject(opts.cwd ?? process.cwd());
  if (opts.release && opts.debug) throw new Error("Pass --debug or --release, not both.");
  const mode: BuildMode = opts.release ? "release" : "debug";

  const available = PLATFORMS.filter((p) => project.platforms[p]);
  const platforms = await choosePlatforms(opts.platforms, available, opts.interactive === true);
  const types = parseTypes(opts.type, platforms);

  const ctx = { env: process.env, which };
  const plans = platforms.map((p) =>
    planBuild(project, { platform: p, type: types[p], mode, allowProvisioningUpdates: opts.allowProvisioningUpdates, exportOptions: opts.exportOptions }, ctx),
  );

  // Check everything before building anything, so one run reports every missing piece.
  const problems: string[] = [];
  for (const plan of plans) {
    const missing = [...new Set(plan.tools)].filter((t) => !toolAvailable(t));
    if (missing.length) problems.push(`${label(plan)}: missing ${missing.join(", ")}. ${installHint(missing)}`);
    for (const p of plan.problems) problems.push(`${label(plan)}: ${p}`);
  }
  if (problems.length && !opts.dryRun) throw new Error(`Can't build yet:\n\n${problems.join("\n\n")}`);
  for (const p of problems) log(`! ${p}`);

  const result: BuildResult = { root: project.root, mode, builds: [] };
  for (const plan of plans) {
    log(`\n▸ ${label(plan)}`);
    for (const n of plan.notes) log(`  · ${n}`);
    const commands = plan.steps.map((s) => `cd ${path.relative(project.root, s.cwd) || "."} && ${display(s.command)}`);
    const entry: BuildResult["builds"][number] = { platform: plan.platform, type: plan.type, ok: true, outputs: [], commands, notes: plan.notes };
    result.builds.push(entry);
    if (opts.dryRun) {
      for (const c of commands) log(`  $ ${c}`);
      continue;
    }
    for (const step of plan.steps) {
      for (const [file, content] of Object.entries(step.writeFiles ?? {})) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
      }
      // Only the command is shown; step.env may hold signing passwords.
      log(`  $ ${display(step.command)}`);
      const code = await run(step.command, step.cwd, step.env, opts.toolOutputToStderr === true);
      if (code !== 0) {
        entry.ok = false;
        entry.error = `${display(step.command)} exited with code ${code}`;
        break;
      }
    }
    if (!entry.ok) {
      log(`  ✗ ${entry.error}`);
      continue;
    }
    entry.outputs = collectOutputs(plan);
    if (!entry.outputs.length) {
      entry.ok = false;
      entry.error = `the build finished but no ${plan.type} was found in ${plan.collect.map((c) => c.dir).join(", ")}`;
      log(`  ✗ ${entry.error}`);
    } else {
      for (const o of entry.outputs) log(`  ✓ ${path.relative(process.cwd(), o) || o}`);
    }
  }

  if (!opts.dryRun) {
    const failed = result.builds.filter((b) => !b.ok);
    log(failed.length ? `\n✗ ${failed.length} of ${result.builds.length} builds failed: ${failed.map((b) => b.platform).join(", ")}` : `\n✓ Built ${result.builds.length} package(s) into ${path.join(project.root, "build", "kdev")}`);
  }
  return result;
}

const label = (plan: BuildPlan) => `${PLATFORM_LABELS[plan.platform]} ${plan.type} (${plan.mode})`;

async function choosePlatforms(value: string | undefined, available: Platform[], interactive: boolean): Promise<Platform[]> {
  if (!available.length) throw new Error("kdev.json lists no platforms.");
  if (value?.trim()) {
    if (value.trim().toLowerCase() === "all") return available;
    const list = value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const unknown = list.filter((p) => !(PLATFORMS as readonly string[]).includes(p));
    if (unknown.length) throw new Error(`Unknown platform: ${unknown.join(", ")}. Use ${PLATFORMS.join(", ")} or all.`);
    const absent = list.filter((p) => !available.includes(p as Platform));
    if (absent.length) throw new Error(`${absent.join(", ")} ${absent.length > 1 ? "are" : "is"} not in this project's kdev.json (platforms: ${available.join(", ")}).`);
    return available.filter((p) => list.includes(p));
  }
  if (available.length === 1) return available;
  if (!interactive) throw new Error(`This project has several platforms (${available.join(", ")}). Pass --platform <${available.join("|")}|all>.`);
  const choice = await select<Platform | "all" | "several">({
    message: "Platform to build",
    choices: [
      ...available.map((p) => ({ name: PLATFORM_LABELS[p], value: p })),
      new Separator(),
      { name: `All platforms (${available.map((p) => PLATFORM_LABELS[p]).join(", ")})`, value: "all" as const },
      { name: "Choose several…", value: "several" as const },
    ],
  });
  if (choice === "all") return available;
  if (choice !== "several") return [choice];
  return checkbox({
    message: "Platforms (space to select, enter to confirm)",
    choices: available.map((p) => ({ name: PLATFORM_LABELS[p], value: p })),
    validate: (v) => (v.length ? true : "Pick at least one platform"),
  });
}

function toolAvailable(tool: string): boolean {
  if (!which(tool)) return false;
  // /usr/bin/xcodebuild exists with only the Command Line Tools, but can't build apps.
  if (tool === "xcodebuild") return spawnSync("xcodebuild", ["-version"], { stdio: "ignore" }).status === 0;
  return true;
}

function installHint(tools: string[]): string {
  const hints: Record<string, string> = {
    java: "Install a JDK (17 or later) or set JAVA_HOME; Android Studio ships one.",
    xcodebuild: "Install Xcode from the App Store and run `sudo xcode-select -s /Applications/Xcode.app`.",
    xcodegen: "Install it with `brew install xcodegen`.",
    flutter: "Install Flutter: https://docs.flutter.dev/get-started/install",
  };
  return tools.map((t) => hints[t]).filter(Boolean).join(" ");
}
