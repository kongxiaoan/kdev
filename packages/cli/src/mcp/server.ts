import * as fs from "node:fs";
import * as path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { build } from "../commands/build";
import { createApp } from "../commands/create-app";
import { createModule, listModules } from "../commands/module";
import { buildBrief, validatePlan } from "../lib/analysis";
import { checkNames, ROLES, USECASE_VERBS } from "../lib/conventions";
import { inventory } from "../lib/inventory";
import { checkProject } from "../lib/check";
import { findProjectRoot } from "../lib/project";
import { parseSpec } from "../lib/spec";
import { validateAppId } from "../lib/names";
import { listFeatures, readProject } from "../lib/project";
import { PLATFORMS } from "../lib/templates";
import { where } from "../lib/where";

const INSTRUCTIONS = `kdev keeps every platform of a mobile app (Android, iOS, Flutter, React Native) on one architecture: presentation → domain ← data, MVVM, identical class names on every platform.
For any new requirement or feature request, first run kdev_analyze_requirement, write a plan in its format, check it with kdev_validate_plan, and get the user's approval before writing code.
Otherwise, before changing a feature: call kdev_conventions once, read the feature's spec with kdev_list_features, check new class names with kdev_check_names, and use kdev_where to find a class on every platform.
Tools that read a project take projectDir (any folder inside a kdev project; defaults to the server's working directory).`;

const json = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const fail = (err: unknown) => ({ isError: true, content: [{ type: "text" as const, text: err instanceof Error ? err.message : String(err) }] });

function conventionsText(): string {
  // The same rules a generated project gets in its AGENTS.md.
  let dir = __dirname;
  for (let i = 0; i < 5; i++) {
    const file = path.join(dir, "root-template", "AGENTS.md");
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
    dir = path.dirname(dir);
  }
  return "AGENTS.md not found; see https://github.com/kongxiaoan/kdev/blob/main/docs/conventions/mobile.md";
}

export function buildServer(version: string): McpServer {
  const server = new McpServer({ name: "kdev", version }, { instructions: INSTRUCTIONS });
  const projectDir = z.string().optional().describe("A folder inside the kdev project. Defaults to the working directory.");

  server.registerTool(
    "kdev_conventions",
    {
      title: "kdev conventions",
      description: "The architecture rules every kdev project follows: layers, class suffixes, folders, tiers (when to add a UseCase), tests. Read this before writing code in a kdev project.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => ({
      content: [
        { type: "text" as const, text: conventionsText() },
        { type: "text" as const, text: JSON.stringify({ roles: ROLES, useCaseVerbs: USECASE_VERBS }, null, 2) },
      ],
    }),
  );

  server.registerTool(
    "kdev_project_info",
    {
      title: "Project info",
      description: "Reads kdev.json: app name, app id, platforms with their folders, templates, and the SDK / toolchain / library versions each platform was created with.",
      inputSchema: { projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        return json(readProject(args.projectDir ?? process.cwd()));
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_list_features",
    {
      title: "List features",
      description: "Features defined in spec/features/*.yaml (with their tier) and which platforms already have a features/<name>/ folder.",
      inputSchema: { projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const project = readProject(args.projectDir ?? process.cwd());
        return json({ root: project.root, features: listFeatures(project) });
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_where",
    {
      title: "Where is it",
      description:
        "Finds a class (e.g. HomeViewModel, FakeTipRepository, TipMapperTest) or a snake_case test case id (e.g. shows_tips_after_refresh) on every platform, with its layer and feature. Handles per-platform file naming (Dart snake_case, Jest .test.ts).",
      inputSchema: { name: z.string().min(1).describe("Class name or test case id"), projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const project = readProject(args.projectDir ?? process.cwd());
        const hits = where(project, args.name);
        const missing = Object.keys(project.platforms).filter((p) => !hits.some((h) => h.platform === p));
        return json({ root: project.root, query: args.name, hits, missingOn: missing });
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_check_names",
    {
      title: "Check class names",
      description:
        "Checks proposed class names against kdev's naming rules before you create files: PascalCase, role suffixes and their layer, UseCase verbs, no vague names like Manager/Helper/Service.",
      inputSchema: {
        names: z
          .array(z.object({ name: z.string(), layer: z.enum(["presentation", "domain", "data"]).optional() }))
          .min(1)
          .describe("Classes you plan to create, optionally with the layer folder you plan to put them in"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const issues = checkNames(args.names);
      return json({ ok: !issues.some((i) => i.severity === "error"), issues });
    },
  );

  const loadProject = (dir?: string) => {
    const root = findProjectRoot(dir ?? process.cwd());
    if (!root) return { project: undefined, inv: [] };
    const project = readProject(root);
    return { project, inv: inventory(project) };
  };

  server.registerTool(
    "kdev_analyze_requirement",
    {
      title: "Analyze a requirement",
      description:
        "Start here for any new requirement or feature request in a kdev project. Returns an analysis brief: the architecture in brief, this project's features and classes on every platform, existing code the requirement may touch, a checklist (relation to existing code, tier, future extension, multiple implementations, platforms) and the plan format. Follow it, then check the plan with kdev_validate_plan. Works outside a project too (analysis for a new app).",
      inputSchema: { requirement: z.string().min(1).describe("The requirement, in the user's words"), projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const { project, inv } = loadProject(args.projectDir);
        return { content: [{ type: "text" as const, text: buildBrief(args.requirement, project, inv) }] };
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_validate_plan",
    {
      title: "Validate a plan",
      description:
        "Checks a feature plan (the spec YAML from kdev_analyze_requirement's plan format) against the conventions and the existing project: tier vs. layers, UseCase justification, names, collisions with existing classes, cross-feature dependencies, implementations, test cases. Returns errors/warnings and the files to create on each platform. Fix every error before presenting the plan.",
      inputSchema: { spec: z.string().min(1).describe("The plan as YAML (or JSON)"), projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const { project, inv } = loadProject(args.projectDir);
        return json(validatePlan(parseSpec(args.spec), project, inv));
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_check",
    {
      title: "Check the code",
      description:
        "Checks the finished code on every platform against the architecture and the feature specs: layers, names, dependency direction, use of other features, and whether every class and test case in the spec exists on every platform. Also points out screens, UseCases, Repositories and DataSources that are not in the spec. Run it after implementing a feature, fix every error, and tell the user about the warnings. It doesn't compile the code or judge whether it is correct.",
      inputSchema: {
        projectDir,
        strict: z.boolean().optional().describe("Code outside the spec is an error, and so is a spec that differs from the last git commit. Never edit or commit a spec just to make this pass: ask the user."),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const project = readProject(args.projectDir ?? process.cwd());
        return json({ root: project.root, ...checkProject(project, { strict: args.strict }) });
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerPrompt(
    "analyze_requirement",
    {
      title: "Analyze a requirement with kdev",
      description: "Explain the architecture, analyze a requirement against the existing project, and propose a validated plan before any code is written.",
      argsSchema: { requirement: z.string().describe("The requirement to analyze") },
    },
    ({ requirement }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Analyze this requirement for the current kdev project, then propose a plan. Don't write code yet.

1. Call kdev_analyze_requirement with the requirement and follow the brief it returns.
2. Read the specs of the features it touches (kdev_list_features, kdev_where as needed).
3. Write the spec in the brief's plan format and call kdev_validate_plan; fix every error and re-validate.
4. Present the plan in the brief's order, including the per-platform files from kdev_validate_plan, and ask me to approve it.

Requirement:
${requirement}`,
          },
        },
      ],
    }),
  );

  server.registerTool(
    "kdev_list_modules",
    {
      title: "List modules",
      description: "Build-level modules of the project (Gradle module / Swift Package / Dart package / React Native local package) and their folder on each platform.",
      inputSchema: { projectDir },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        return json(listModules(args.projectDir ?? process.cwd()));
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_create_module",
    {
      title: "Create module",
      description:
        "Creates a build-level module on every platform of the project (or the given ones) and wires it into each app: Android Gradle library, iOS Swift Package via XcodeGen, Flutter Dart package, React Native local package. Confirm the name with the user first. Paths resolve from the folder that holds kdev.json.",
      inputSchema: {
        name: z.string().describe("Module name: lowercase, e.g. payment or user-profile"),
        platforms: z.array(z.enum(PLATFORMS)).optional().describe("Default: all platforms of the project"),
        projectDir,
      },
      annotations: { destructiveHint: false },
    },
    async (args) => {
      try {
        const lines: string[] = [];
        const r = createModule(args.name, { cwd: args.projectDir ?? process.cwd(), platforms: args.platforms, log: (l) => lines.push(l) });
        return json({ ...r, log: lines });
      } catch (err) {
        return fail(err);
      }
    },
  );

  server.registerTool(
    "kdev_create_app",
    {
      title: "Create app",
      description:
        "Creates a new multi-platform kdev project (same as `kdev create app --yes`). Confirm the app name, app id, folder and platforms with the user before calling. Flutter and React Native run their official scaffolds, which can take a few minutes.",
      inputSchema: {
        name: z.string().describe('App name, e.g. "My Shop"'),
        appId: z.string().describe("Reverse-domain app id, e.g. com.example.myshop"),
        dir: z.string().describe("Folder to create; must not exist or be empty. Relative paths resolve from the server's working directory."),
        platforms: z.array(z.enum(PLATFORMS)).min(1).optional().describe("Ask the user: one platform, several, or all. Default when omitted: all four"),
        git: z.boolean().optional().describe("Initialize a git repository (default true)"),
        skipBase: z.boolean().optional().describe("Don't run flutter create / React Native init; report them as steps instead"),
      },
      annotations: { destructiveHint: false, openWorldHint: true },
    },
    async (args) => {
      const err = validateAppId(args.appId);
      if (err) return fail(err);
      try {
        const result = await createApp(
          {
            name: args.name,
            appId: args.appId,
            dir: args.dir,
            platforms: args.platforms?.join(","),
            git: args.git ?? true,
            yes: true,
            skipBase: args.skipBase,
          },
          version,
        );
        return json(result);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "kdev_build",
    {
      title: "Build packages",
      description:
        "Packages the app with each platform's official tool (Gradle, xcodebuild, flutter build) and copies the results to build/kdev/<platform>/<mode>/. Types: android apk|aab, ios archive|ipa, flutter apk|aab|ipa, rn apk|aab|ipa. Release and ipa builds use only the user's own signing (Android keystore via keystore.properties or KDEV_ANDROID_* env vars, Apple team via the project or KDEV_IOS_TEAM_ID); if it isn't set up the tool returns what the user has to provide. Ask the user which platforms, debug or release, and which type before calling. Builds can take several minutes. Use dryRun to see the commands first.",
      inputSchema: {
        platforms: z.array(z.enum(PLATFORMS)).min(1).describe("Platforms to build; must be in kdev.json"),
        release: z.boolean().optional().describe("Release build (default: debug)"),
        type: z.string().optional().describe("One type for every platform (apk, aab, archive, ipa) or pairs like android=aab,ios=ipa. Default: apk, archive for ios"),
        allowProvisioningUpdates: z.boolean().optional().describe("Let xcodebuild fetch provisioning profiles with the user's Apple account. Only if the user agrees."),
        dryRun: z.boolean().optional().describe("Return the commands and any missing setup without building"),
        projectDir,
      },
      annotations: { destructiveHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const lines: string[] = [];
        const r = await build({
          cwd: args.projectDir ?? process.cwd(),
          platforms: args.platforms.join(","),
          type: args.type,
          release: args.release,
          allowProvisioningUpdates: args.allowProvisioningUpdates,
          dryRun: args.dryRun,
          log: (l) => lines.push(l),
        });
        return { ...json({ ...r, log: lines }), isError: r.builds.some((b) => !b.ok) };
      } catch (err) {
        return fail(err);
      }
    },
  );

  return server;
}

export async function startMcpServer(version: string): Promise<void> {
  // stdout carries MCP messages; send every log line to stderr instead.
  process.env.KDEV_MCP = "1";
  console.log = console.error;
  console.info = console.error;
  const server = buildServer(version);
  await server.connect(new StdioServerTransport());
}
