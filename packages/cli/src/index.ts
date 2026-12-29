#!/usr/bin/env node
import { Command, Option } from "commander";
import { confirm } from "@inquirer/prompts";
import * as path from "node:path";
import { build } from "./commands/build";
import { createApp, CreateAppOptions } from "./commands/create-app";
import { addModule, createModule, listModules, packModule, removeModule } from "./commands/module";
import * as fs from "node:fs";
import { buildBrief, validatePlan } from "./lib/analysis";
import { checkProject } from "./lib/check";
import { checkEnvironment, formatChecks } from "./lib/doctor";
import { inventory } from "./lib/inventory";
import { findProjectRoot, readProject } from "./lib/project";
import { parseSpec } from "./lib/spec";
import { where } from "./lib/where";
import { Client, clientConfig, CLIENTS } from "./mcp/clients";
import { startMcpServer } from "./mcp/server";
// Read at runtime so package.json stays outside rootDir; resolves to packages/cli/package.json.
const { version } = require("../package.json") as { version: string };

const program = new Command();

program
  .name("kdev")
  .description("One architecture for every mobile project: iOS, Android, Flutter and React Native.")
  .version(version, "-v, --version")
  .showHelpAfterError();

/** Registers a command that exists in the design but is not built yet. */
function planned(cmd: Command): Command {
  return cmd.action(() => {
    const name = cmd.parent && cmd.parent !== program ? `${cmd.parent.name()} ${cmd.name()}` : cmd.name();
    console.error(`kdev ${name} is not implemented yet. See https://github.com/kongxiaoan/kdev/blob/main/docs/DESIGN.md`);
    process.exitCode = 1;
  });
}

/**
 * Commands that work on an existing project run from the folder with kdev.json or any folder
 * below it; every path they touch is relative to the kdev.json folder, not to the current folder.
 */
function projectCommand(cmd: Command): Command {
  return cmd.action(() => {
    const name = cmd.parent && cmd.parent !== program ? `${cmd.parent.name()} ${cmd.name()}` : cmd.name();
    const root = findProjectRoot(process.cwd());
    if (!root) {
      console.error(`kdev ${name} runs inside a kdev project: the folder that contains kdev.json, or any folder below it.`);
    } else {
      console.error(`kdev ${name} is not implemented yet (project root: ${root}). See https://github.com/kongxiaoan/kdev/blob/main/docs/DESIGN.md`);
    }
    process.exitCode = 1;
  });
}

// Project
const create = program.command("create").description("Create a project");
create
  .command("app")
  .description("Create a multi-platform mobile app (asks for anything you don't pass)")
  .option("--name <name>", "app name, e.g. \"My Shop\"")
  .option("--app-id <id>", "App ID: Android package name / iOS bundle id, e.g. com.example.myshop")
  .option("--dir <path>", "project directory (default: app name in kebab-case)")
  .option("--platforms <list>", "android, ios, flutter, rn, a comma-separated list, or all (asked if omitted; --yes means all)")
  .option("--no-git", "don't initialize a git repository")
  .option("-y, --yes", "don't ask; use defaults for anything not passed")
  .addOption(new Option("--templates <source>", "where templates come from").choices(["auto", "npm", "local"]).default("auto"))
  .option("--template-dir <path>", "use templates from this directory (a checkout's templates/)")
  .option("--template-version <version>", "npm version or tag of the template packages", "latest")
  .option("--skip-base", "don't run official scaffolds (flutter create, React Native init); print them instead")
  .action(async (opts: CreateAppOptions & { git: boolean }, cmd: Command) => {
    // commander sets git=true by default for --no-git; only treat it as answered when the user passed it.
    const gitGiven = cmd.getOptionValueSource("git") === "cli";
    await createApp({ ...opts, git: gitGiven ? opts.git : undefined }, version);
  });
projectCommand(program.command("upgrade").description("Migrate the project to newer templates and conventions"));

// Structure
const mod = program.command("module").description("Build-level modules on every platform (run from the kdev.json folder or below)");
const moduleTemplateOptions = (c: Command) =>
  c
    .addOption(new Option("--templates <source>", "where module templates come from").choices(["auto", "npm", "local"]).default("auto"))
    .option("--template-dir <path>", "use templates from this directory")
    .option("--template-version <version>", "npm version or tag of the template packages (default: the one the project was created with)")
    .option("--platforms <list>", "only these platforms (comma-separated); default: all platforms of the project");
type ModuleCliOptions = { templates?: "auto" | "npm" | "local"; templateDir?: string; templateVersion?: string; platforms?: string };
const toModuleOptions = (o: ModuleCliOptions) => ({
  templates: o.templates,
  templateDir: o.templateDir,
  templateVersion: o.templateVersion,
  platforms: o.platforms?.split(",").map((s) => s.trim()).filter(Boolean),
});
const printNext = (r: { root: string; nextSteps: Record<string, string[]> }, project = readProject(r.root)) => {
  console.log("\nNext steps:");
  for (const [p, steps] of Object.entries(r.nextSteps)) {
    console.log(`  ${p}:  cd ${path.relative(process.cwd(), path.join(r.root, project.platforms[p].outputDir)) || "."}`);
    for (const s of steps) console.log(`    ${s}`);
  }
};

moduleTemplateOptions(mod.command("create <name>").description("Create a module on every platform and wire it into the app")).action(
  (name: string, o: ModuleCliOptions) => {
    console.log(`Creating module ${name}`);
    const r = createModule(name, toModuleOptions(o));
    printNext(r);
  },
);
moduleTemplateOptions(
  mod.command("add <source>").description("Add a module bundle (from `kdev module pack`): a folder, a git URL or an npm package"),
).action((source: string, o: ModuleCliOptions) => {
  console.log(`Adding module from ${source}`);
  const r = addModule(source, toModuleOptions(o));
  printNext(r);
});
mod
  .command("remove <name>")
  .description("Unwire a module and delete its folders on every platform")
  .option("-y, --yes", "don't ask for confirmation")
  .action(async (name: string, o: { yes?: boolean }) => {
    const { root, modules } = listModules();
    const m = modules.find((x) => x.name === name);
    if (!m) throw new Error(`No module named "${name}". See \`kdev module list\`.`);
    console.log(`This deletes:\n${Object.values(m.platforms).map((p) => `  ${path.join(root, p.dir)}`).join("\n")}`);
    if (!o.yes) {
      if (!process.stdin.isTTY) throw new Error("Pass --yes to remove a module without a prompt.");
      const ok = await confirm({ message: `Remove module ${name}?`, default: false });
      if (!ok) return;
    }
    removeModule(name);
    console.log(`✓ Removed module ${name}`);
  });
mod
  .command("list")
  .description("List modules and where they live on each platform")
  .option("--json", "print JSON")
  .action((o: { json?: boolean }) => {
    const r = listModules();
    if (o.json) return console.log(JSON.stringify(r, null, 2));
    if (!r.modules.length) return console.log("No modules yet. Create one with `kdev module create <name>`.");
    for (const m of r.modules) {
      console.log(`${m.name}${m.source === "created" ? "" : `  (from ${m.source})`}`);
      for (const [p, v] of Object.entries(m.platforms)) console.log(`  ${p.padEnd(8)} ${v.dir}${m.missing.includes(p) ? "  ✗ missing" : ""}`);
    }
  });
mod
  .command("pack <name>")
  .description("Copy a module into a shareable bundle folder for `kdev module add`")
  .option("--out <dir>", "where to write the bundle", ".")
  .action((name: string, o: { out: string }) => {
    const out = packModule(name, o.out, process.cwd(), version);
    console.log(`✓ Packed ${name} → ${out}`);
  });
projectCommand(program.command("add <role> <name>").description("Add a feature, screen, usecase or repository"));
projectCommand(program.command("apply <spec>").description("Generate code on every platform from a feature spec"));

// Run & publish
type BuildCliOptions = {
  platform?: string;
  type?: string;
  debug?: boolean;
  release?: boolean;
  allowProvisioningUpdates?: boolean;
  exportOptions?: string;
  dryRun?: boolean;
  json?: boolean;
};
planned(program.command("devices").description("List connected devices and simulators"));
planned(
  program
    .command("run")
    .description("Build, install and launch on a device or simulator")
    .option("--device [id]", "target device")
    .option("--platform <platform>", "ios or android"),
);
planned(program.command("install <file>").description("Install an apk, aab or ipa on a device"));
program
  .command("build")
  .description("Package the apps: Android apk/aab, iOS archive/ipa, Flutter apk/appbundle/ipa, React Native apk/aab/ipa")
  .option("--platform <list>", "android, ios, flutter, rn, a comma-separated list, or all (asked if omitted)")
  .option("--type <type>", "apk, aab (appbundle), archive or ipa; or per platform, e.g. android=aab,ios=ipa (default: apk on Android-first platforms, archive on iOS)")
  .option("--debug", "debug build (default)")
  .option("--release", "release build, signed with your own key")
  .option("--allow-provisioning-updates", "let xcodebuild fetch provisioning profiles with your Apple account")
  .option("--export-options <plist>", "your own ExportOptions.plist for ipa exports")
  .option("--dry-run", "print the commands without running them")
  .option("--json", "print the result as JSON")
  .action(async (o: BuildCliOptions) => {
    const r = await build({
      platforms: o.platform,
      type: o.type,
      debug: o.debug,
      release: o.release,
      allowProvisioningUpdates: o.allowProvisioningUpdates,
      exportOptions: o.exportOptions,
      dryRun: o.dryRun,
      interactive: process.stdin.isTTY === true && process.stdout.isTTY === true && !o.json,
      log: o.json ? (l) => console.error(l) : undefined,
      toolOutputToStderr: o.json === true,
    });
    if (o.json) console.log(JSON.stringify(r, null, 2));
    if (r.builds.some((b) => !b.ok)) process.exitCode = 1;
  });
planned(program.command("publish").description("Publish a build").option("--channel <channel>", "e.g. testflight, play-internal"));

// Conventions & AI
planned(program.command("plan <request>").description("Let the agent propose tiers, structure and names for a feature"));
program
  .command("where <name>")
  .description("Show where a class or test case id lives on every platform")
  .option("--json", "print JSON")
  .action((name: string, opts: { json?: boolean }) => {
    const project = readProject(process.cwd());
    const hits = where(project, name);
    if (opts.json) {
      console.log(JSON.stringify({ root: project.root, query: name, hits }, null, 2));
      return;
    }
    if (!hits.length) {
      console.log(`Nothing named ${name} in ${project.root}`);
      process.exitCode = 1;
      return;
    }
    for (const h of hits) {
      const where = [h.layer, h.feature && `feature ${h.feature}`].filter(Boolean).join(", ");
      console.log(`${h.platform.padEnd(8)} ${h.path}${h.line ? `:${h.line}` : ""}${where ? `  (${where})` : ""}`);
    }
    const missing = Object.keys(project.platforms).filter((p) => !hits.some((h) => h.platform === p));
    if (missing.length) console.log(`\nnot found on: ${missing.join(", ")}`);
  });
program
  .command("analyze <requirement...>")
  .description("Print a requirement analysis brief (architecture, related code, checklist, plan format) to give to any AI agent")
  .action((parts: string[]) => {
    const requirement = parts.join(" ");
    const root = findProjectRoot(process.cwd());
    const project = root ? readProject(root) : undefined;
    process.stdout.write(buildBrief(requirement, project, project ? inventory(project) : []));
  });
program
  .command("spec")
  .description("Work with feature specs")
  .command("check <file>")
  .description("Validate a feature spec / analysis plan against the conventions and this project")
  .option("--json", "print JSON")
  .action((file: string, opts: { json?: boolean }) => {
    const root = findProjectRoot(process.cwd());
    const project = root ? readProject(root) : undefined;
    const result = validatePlan(parseSpec(fs.readFileSync(file, "utf8")), project, project ? inventory(project) : []);
    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      for (const i of result.issues) console.log(`${i.severity.padEnd(7)} ${i.where}: ${i.message}`);
      for (const action of ["create", "update"] as const) {
        const files = result.files.filter((f) => f.action === action);
        if (!files.length) continue;
        console.log(`\nFiles to ${action === "create" ? "create" : "change"}:`);
        for (const f of files) console.log(`  ${f.platform.padEnd(8)} ${f.path}`);
      }
      console.log(result.ok ? "\n✓ valid" : "\n✗ fix the errors above");
    }
    if (!result.ok) process.exitCode = 1;
  });
projectCommand(program.command("related <target>").description("Show upstream, downstream and tests of a file or class"));
projectCommand(program.command("test [target]").description("Run tests for a class or test case on every platform"));
program
  .command("check")
  .description("Check the code on every platform against the architecture and the feature specs")
  .option("--strict", "fail on code outside the spec, and on specs that differ from the last commit")
  .option("--approved <commit>", "like --strict, but compare the specs with this commit, the one you approved")
  .option("--json", "print JSON")
  .action((opts: { strict?: boolean; approved?: string; json?: boolean }) => {
    const project = readProject(process.cwd());
    const result = checkProject(project, { strict: opts.strict, approved: opts.approved });
    if (opts.json) {
      console.log(JSON.stringify({ root: project.root, ...result }, null, 2));
    } else {
      for (const i of result.issues) {
        console.log(`${i.severity.padEnd(7)} ${i.where}${i.line ? `:${i.line}` : ""}\n        ${i.message}`);
        for (const f of i.files ?? []) console.log(`          ${f}`);
      }
      const count = (s: string) => result.issues.filter((i) => i.severity === s).length;
      const scope = `${result.features} feature(s), ${result.files} files, ${Object.keys(project.platforms).join(", ")}`;
      console.log(`${result.issues.length ? "\n" : ""}${result.ok ? "✓" : "✗"} ${count("error")} error(s), ${count("warning")} warning(s) in ${scope}`);
      if (result.approvedCommit) console.log(`  specs compared with ${result.approvedCommit}`);
    }
    if (!result.ok) process.exitCode = 1;
  });
const mcp = program.command("mcp").description("MCP server for coding agents (Claude Code, Codex, DeepSeek Harness, WorkBuddy …)");
mcp
  .command("serve", { isDefault: true })
  .description("Start the MCP server on stdio (what `kdev mcp` runs)")
  .action(async () => {
    await startMcpServer(version);
  });
mcp
  .command("config <client>")
  .description(`Print setup for an MCP client: ${CLIENTS.join(", ")}`)
  .option("--npx", "launch through npx instead of a global kdev install")
  .action((client: string, opts: { npx?: boolean }) => {
    if (!(CLIENTS as readonly string[]).includes(client)) {
      throw new Error(`Unknown client "${client}". Use one of: ${CLIENTS.join(", ")}`);
    }
    process.stdout.write(clientConfig(client as Client, opts.npx === true));
  });

// Environment
program
  .command("doctor")
  .description("Check the tools each platform needs (in a project: only its platforms)")
  .action(() => {
    const root = findProjectRoot(process.cwd());
    const checks = checkEnvironment(root ? readProject(root) : undefined);
    for (const line of formatChecks(checks)) console.log(line);
    const missing = checks.filter((c) => c.status === "missing").length;
    console.log(missing ? `\n✗ ${missing} to fix` : "\n✓ Ready");
    if (missing) process.exitCode = 1;
  });
planned(program.command("config").description("Show or change configuration"));

program.parseAsync(process.argv).catch((err: unknown) => {
  if (err instanceof Error && err.name === "ExitPromptError") {
    console.error("Cancelled.");
  } else {
    console.error(`\n✗ ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
});
