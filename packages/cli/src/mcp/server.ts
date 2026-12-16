import * as fs from "node:fs";
import * as path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createApp } from "../commands/create-app";
import { checkNames, ROLES, USECASE_VERBS } from "../lib/conventions";
import { validateAppId } from "../lib/names";
import { listFeatures, readProject } from "../lib/project";
import { PLATFORMS } from "../lib/templates";
import { where } from "../lib/where";

const INSTRUCTIONS = `kdev keeps every platform of a mobile app (Android, iOS, Flutter, React Native) on one architecture: presentation → domain ← data, MVVM, identical class names on every platform.
Before adding or changing a feature: call kdev_conventions once, read the feature's spec with kdev_list_features, check new class names with kdev_check_names, and use kdev_where to find a class on every platform.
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
        platforms: z.array(z.enum(PLATFORMS)).min(1).optional().describe("Default: all four"),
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
