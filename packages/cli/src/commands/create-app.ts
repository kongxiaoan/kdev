import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { checkbox, confirm, input, select, Separator } from "@inquirer/prompts";
import { display, run, which } from "../lib/exec";
import { defaultAppId, kebabCase, validateAppId, validateAppName } from "../lib/names";
import { deepMerge, isEmptyDir, renderDir } from "../lib/render";
import {
  findLocalTemplatesRoot,
  Platform,
  PLATFORM_LABELS,
  PLATFORMS,
  ResolvedTemplate,
  resolveLocalTemplate,
  resolveNpmTemplate,
} from "../lib/templates";
import { buildTokens, replaceTokens } from "../lib/tokens";

export interface CreateAppOptions {
  name?: string;
  appId?: string;
  dir?: string;
  platforms?: string;
  git?: boolean;
  yes?: boolean;
  templates?: "auto" | "npm" | "local";
  templateDir?: string;
  templateVersion?: string;
  skipBase?: boolean;
}

interface Answers {
  appName: string;
  appId: string;
  dir: string;
  platforms: Platform[];
  git: boolean;
}

/** packages/cli/root-template, found by walking up from the compiled file (dist/ or build-test/). */
function rootTemplateDir(): string {
  let dir = __dirname;
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, "root-template");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  throw new Error("kdev is missing its root-template directory; reinstall kdev.");
}

export interface CreateAppResult {
  projectDir: string;
  appName: string;
  appId: string;
  platforms: Array<{ platform: Platform; outputDir: string; template: string; nextSteps: string[] }>;
  stillToDo: string[];
  warnings: string[];
}

export async function createApp(opts: CreateAppOptions, cliVersion: string): Promise<CreateAppResult | undefined> {
  const interactive = !opts.yes && process.stdin.isTTY === true && process.stdout.isTTY === true;
  const answers = await collectAnswers(opts, interactive);
  const projectDir = path.resolve(answers.dir);

  if (!isEmptyDir(projectDir)) {
    throw new Error(`${projectDir} already exists and is not empty. Choose another directory with --dir.`);
  }

  const templates = await loadTemplates(answers.platforms, opts);
  checkTools(templates, opts.skipBase === true);

  printSummary(answers, projectDir, templates);
  if (interactive && !(await confirm({ message: "Create the project?", default: true }))) {
    console.log("Cancelled.");
    return undefined;
  }

  fs.mkdirSync(projectDir, { recursive: true });
  const rootTokens = buildTokens({ appName: answers.appName, appId: answers.appId, version: cliVersion });
  const warnings: string[] = [];
  renderDir(rootTemplateDir(), projectDir, rootTokens, { files: [], warnings });

  const manual: string[] = [];
  for (const t of templates) {
    console.log(`\n▸ ${t.manifest.displayName}`);
    const outputDir = path.join(projectDir, t.manifest.outputDir);
    const tokens = buildTokens({ appName: answers.appName, appId: answers.appId, version: cliVersion, outputDir: t.manifest.outputDir });
    const sub = (cmd: string[]) => cmd.map((a) => replaceTokens(a, tokens));

    if (t.manifest.base && !opts.skipBase) {
      const cmd = sub(t.manifest.base.command);
      console.log(`  $ ${display(cmd)}`);
      const code = await run(cmd, projectDir);
      if (code !== 0) throw new Error(`${display(cmd)} exited with code ${code}`);
    } else if (t.manifest.base) {
      manual.push(`${display(sub(t.manifest.base.command))}  # official scaffold for ${t.manifest.displayName}; run it in an empty ${t.manifest.outputDir}, then copy kdev's files back in`);
    }

    renderDir(path.join(t.dir, "files"), outputDir, tokens, { files: [], warnings });
    for (const rel of t.manifest.remove ?? []) fs.rmSync(path.join(outputDir, rel), { force: true, recursive: true });
    for (const [rel, patch] of Object.entries(t.manifest.mergeJson ?? {})) {
      const file = path.join(outputDir, rel);
      // The file comes from the official scaffold; without it there is nothing to merge into.
      if (fs.existsSync(file)) mergeJsonFile(file, patch, tokens);
      else warnings.push(`${path.join(t.manifest.outputDir, rel)} not found, skipped merging ${JSON.stringify(patch)}`);
    }
    for (const rel of t.manifest.executable ?? []) {
      const file = path.join(outputDir, rel);
      if (fs.existsSync(file)) fs.chmodSync(file, 0o755);
    }

    if (t.manifest.post) {
      const cmd = sub(t.manifest.post.command);
      if (which(t.manifest.post.tool)) {
        console.log(`  $ ${display(cmd)}`);
        const code = await run(cmd, outputDir);
        if (code !== 0) manual.push(`cd ${t.manifest.outputDir} && ${display(cmd)}  # failed with code ${code}, run it again`);
      } else {
        manual.push(`cd ${t.manifest.outputDir} && ${display(cmd)}  # needs ${t.manifest.post.tool}`);
      }
    }
    console.log(`  ✓ ${t.manifest.outputDir}`);
  }

  writeKdevJson(projectDir, answers, templates, cliVersion);

  if (answers.git) {
    if (which("git")) await run(["git", "init", "-q"], projectDir);
    else manual.push("git init  # git was not found");
  }

  const tokensFor = (t: ResolvedTemplate) =>
    buildTokens({ appName: answers.appName, appId: answers.appId, version: cliVersion, outputDir: t.manifest.outputDir });
  printDone(projectDir, templates, manual, warnings, tokensFor);
  return {
    projectDir,
    appName: answers.appName,
    appId: answers.appId,
    platforms: templates.map((t) => ({
      platform: t.platform,
      outputDir: t.manifest.outputDir,
      template: `${t.packageName}@${t.packageVersion}`,
      nextSteps: (t.manifest.nextSteps ?? []).map((s) => replaceTokens(s, tokensFor(t))),
    })),
    stillToDo: manual,
    warnings,
  };
}

async function collectAnswers(opts: CreateAppOptions, interactive: boolean): Promise<Answers> {
  const fail = (msg: string) => {
    throw new Error(msg);
  };

  let appName = opts.name?.trim();
  if (appName) {
    const err = validateAppName(appName);
    if (err) fail(`--name: ${err}`);
  } else if (interactive) {
    appName = (await input({ message: "App name", default: "My App", validate: (v) => validateAppName(v) ?? true })).trim();
  } else {
    fail("--name is required when not running interactively.");
  }

  let appId = opts.appId?.trim();
  if (appId) {
    const err = validateAppId(appId);
    if (err) fail(`--app-id: ${err}`);
  } else if (interactive) {
    appId = (
      await input({
        message: "App ID (Android package name / iOS bundle id)",
        default: defaultAppId(appName!),
        validate: (v) => validateAppId(v) ?? true,
      })
    ).trim();
  } else {
    appId = defaultAppId(appName!);
  }

  let dir = opts.dir?.trim();
  if (!dir) {
    dir = interactive
      ? (await input({ message: "Project directory", default: kebabCase(appName!), validate: (v) => (v.trim() ? true : "Required") })).trim()
      : kebabCase(appName!);
  }

  let platforms: Platform[];
  if (opts.platforms) {
    platforms = parsePlatforms(opts.platforms);
  } else if (interactive) {
    platforms = await askPlatforms();
  } else {
    platforms = [...PLATFORMS];
  }

  let git = opts.git ?? true;
  if (opts.git === undefined && interactive) git = await confirm({ message: "Initialize a git repository?", default: true });

  return { appName: appName!, appId: appId!, dir, platforms, git };
}

/** One platform by default; "All platforms" or "Choose several…" when you need more. */
async function askPlatforms(): Promise<Platform[]> {
  const choice = await select<Platform | "all" | "several">({
    message: "Platform",
    choices: [
      ...PLATFORMS.map((p) => ({ name: PLATFORM_LABELS[p], value: p })),
      new Separator(),
      { name: "All platforms (Android, iOS, Flutter, React Native)", value: "all" as const },
      { name: "Choose several…", value: "several" as const },
    ],
    default: "android",
  });
  if (choice === "all") return [...PLATFORMS];
  if (choice !== "several") return [choice];
  return checkbox({
    message: "Platforms (space to select, enter to confirm)",
    choices: PLATFORMS.map((p) => ({ name: PLATFORM_LABELS[p], value: p, checked: false })),
    validate: (v) => (v.length ? true : "Pick at least one platform"),
  });
}

export function parsePlatforms(value: string): Platform[] {
  if (value.trim().toLowerCase() === "all") return [...PLATFORMS];
  const list = value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const unknown = list.filter((p) => !(PLATFORMS as readonly string[]).includes(p));
  if (unknown.length) throw new Error(`Unknown platform: ${unknown.join(", ")}. Use ${PLATFORMS.join(", ")} or all.`);
  if (!list.length) throw new Error("--platforms must list at least one platform.");
  return PLATFORMS.filter((p) => list.includes(p));
}

async function loadTemplates(platforms: Platform[], opts: CreateAppOptions): Promise<ResolvedTemplate[]> {
  const mode = opts.templates ?? "auto";
  const localRoot = opts.templateDir ? path.resolve(opts.templateDir) : findLocalTemplatesRoot();
  if ((mode === "local" || opts.templateDir) && !localRoot) throw new Error("No local templates found. Pass --template-dir <path-to-templates>.");
  const useLocal = mode === "local" || Boolean(opts.templateDir) || (mode === "auto" && Boolean(localRoot));

  if (useLocal) {
    console.log(`Using local templates from ${localRoot}`);
    return platforms.map((p) => resolveLocalTemplate(p, localRoot!));
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-templates-"));
  const version = opts.templateVersion ?? "latest";
  console.log(`Downloading templates from npm (${version})…`);
  return platforms.map((p) => resolveNpmTemplate(p, version, workDir));
}

function checkTools(templates: ResolvedTemplate[], skipBase: boolean): void {
  if (skipBase) return;
  const missing = templates.filter((t) => t.manifest.base && !which(t.manifest.base.tool));
  if (!missing.length) return;
  const lines = missing.map((t) => `  - ${t.manifest.displayName} needs \`${t.manifest.base!.tool}\` to create the native project.`);
  throw new Error(
    `Missing tools:\n${lines.join("\n")}\nInstall them, leave those platforms out with --platforms, or pass --skip-base to write only kdev's files and run the official scaffold later.`,
  );
}

function mergeJsonFile(file: string, patch: unknown, tokens: Record<string, string>): void {
  const base = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const rendered = JSON.parse(replaceTokens(JSON.stringify(patch), tokens));
  fs.writeFileSync(file, `${JSON.stringify(deepMerge(base, rendered), null, 2)}\n`);
}

function writeKdevJson(projectDir: string, a: Answers, templates: ResolvedTemplate[], cliVersion: string): void {
  const platforms: Record<string, unknown> = {};
  for (const t of templates) {
    platforms[t.platform] = {
      template: t.packageName,
      templateVersion: t.packageVersion,
      outputDir: t.manifest.outputDir,
      versions: t.manifest.versions,
    };
  }
  const config = {
    name: a.appName,
    appId: a.appId,
    conventions: templates[0]?.manifest.conventions ?? 1,
    createdWith: { kdev: cliVersion, at: new Date().toISOString() },
    platforms,
  };
  fs.writeFileSync(path.join(projectDir, "kdev.json"), `${JSON.stringify(config, null, 2)}\n`);
}

function printSummary(a: Answers, projectDir: string, templates: ResolvedTemplate[]): void {
  console.log("\nkdev will create:");
  console.log(`  App name     ${a.appName}`);
  console.log(`  App ID       ${a.appId}`);
  console.log(`  Directory    ${projectDir}`);
  for (const t of templates) console.log(`  ${t.manifest.displayName.padEnd(12)} ${t.manifest.outputDir}  (${t.packageName}@${t.packageVersion}, ${t.source})`);
  console.log(`  Git          ${a.git ? "yes" : "no"}\n`);
}

function printDone(
  projectDir: string,
  templates: ResolvedTemplate[],
  manual: string[],
  warnings: string[],
  tokensFor: (t: ResolvedTemplate) => Record<string, string>,
): void {
  const rel = path.relative(process.cwd(), projectDir) || ".";
  console.log(`\n✓ Created ${projectDir}\n`);
  if (warnings.length) {
    console.log("Template warnings:");
    for (const w of warnings) console.log(`  ! ${w}`);
    console.log("");
  }
  if (manual.length) {
    console.log(`Still to do (from ${rel}):`);
    for (const m of manual) console.log(`  ${m}`);
    console.log("");
  }
  console.log("Next steps:");
  for (const t of templates) {
    console.log(`  ${t.manifest.displayName}:  cd ${path.join(rel, t.manifest.outputDir)}`);
    for (const s of t.manifest.nextSteps ?? []) console.log(`    ${replaceTokens(s, tokensFor(t))}`);
  }
  console.log("\nVersions used by each platform are recorded in kdev.json.");
}
