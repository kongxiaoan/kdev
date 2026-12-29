import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { listFeatures, readProject } from "../src/lib/project";
import { where } from "../src/lib/where";
import { clientConfig, CLIENTS } from "../src/mcp/clients";
import { buildServer } from "../src/mcp/server";
import { generateProject, templatesReady } from "./helpers";

type TextContent = { type: string; text: string };
const parse = (res: unknown) => JSON.parse(((res as { content: TextContent[] }).content[0]).text);

test("where and listFeatures on a generated project", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    const project = readProject(`${dir}/apps/flutter/lib`);
    assert.equal(project.root, dir);

    const vm = where(project, "HomeViewModel");
    assert.deepEqual(vm.map((h) => h.platform).sort(), ["android", "flutter", "ios", "rn"]);
    assert.ok(vm.find((h) => h.platform === "flutter")!.path.endsWith("home_view_model.dart"));
    assert.ok(vm.every((h) => h.layer === "presentation" && h.feature === "home"));

    const cases = where(project, "shows_tips_after_refresh");
    assert.deepEqual([...new Set(cases.map((h) => h.platform))].sort(), ["android", "flutter", "ios", "rn"]);

    const testFiles = where(project, "HomeViewModelTest");
    assert.ok(testFiles.some((h) => h.path.endsWith("HomeViewModel.test.ts")), "finds the Jest file");

    const features = listFeatures(project);
    assert.deepEqual(features.map((f) => f.feature), ["home"]);
    assert.equal(features[0].tier, "T3");
    assert.ok(Object.values(features[0].platforms).every(Boolean));
  } finally {
    cleanup();
  }
});

test("MCP server lists tools and answers calls", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = buildServer("0.0.0-test");
  const client = new Client({ name: "test", version: "0" });
  try {
    await server.connect(serverSide);
    await client.connect(clientSide);

    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "kdev_analyze_requirement",
      "kdev_build",
      "kdev_check",
      "kdev_check_names",
      "kdev_conventions",
      "kdev_create_app",
      "kdev_create_module",
      "kdev_list_features",
      "kdev_list_modules",
      "kdev_project_info",
      "kdev_validate_plan",
      "kdev_where",
    ]);

    const { prompts } = await client.listPrompts();
    assert.deepEqual(prompts.map((p) => p.name), ["analyze_requirement"]);
    const prompt = await client.getPrompt({ name: "analyze_requirement", arguments: { requirement: "收藏提示" } });
    assert.match((prompt.messages[0].content as TextContent).text, /kdev_analyze_requirement[\s\S]*收藏提示/);

    const brief = await client.callTool({ name: "kdev_analyze_requirement", arguments: { requirement: "Favorite tips", projectDir: dir } });
    assert.match(((brief as { content: TextContent[] }).content[0]).text, /# kdev requirement analysis/);

    const plan = parse(
      await client.callTool({
        name: "kdev_validate_plan",
        arguments: { projectDir: dir, spec: "feature: about\ntier: T0\nreason: static page\nscreens:\n  - name: About\n" },
      }),
    );
    assert.equal(plan.ok, true);
    assert.equal(plan.files.filter((f: { platform: string }) => f.platform === "ios").length, 1);

    const hits = parse(await client.callTool({ name: "kdev_where", arguments: { name: "TipMapper", projectDir: dir } }));
    assert.equal(hits.hits.length, 4);
    assert.deepEqual(hits.missingOn, []);

    const check = parse(await client.callTool({ name: "kdev_check", arguments: { projectDir: dir } }));
    assert.equal(check.ok, true);
    const strict = parse(await client.callTool({ name: "kdev_check", arguments: { projectDir: dir, strict: true } }));
    assert.equal(strict.ok, false, "the project isn't in git");

    const info = parse(await client.callTool({ name: "kdev_project_info", arguments: { projectDir: dir } }));
    assert.equal(info.appId, "com.example.myshop");

    const names = parse(await client.callTool({ name: "kdev_check_names", arguments: { names: [{ name: "OrderHelper" }] } }));
    assert.equal(names.ok, false);

    const missing = (await client.callTool({ name: "kdev_project_info", arguments: { projectDir: "/" } })) as { isError?: boolean };
    assert.equal(missing.isError, true);
  } finally {
    await client.close();
    await server.close();
    cleanup();
  }
});

test("mcp config covers every client", () => {
  for (const c of CLIENTS) {
    assert.match(clientConfig(c, false), /kdev/);
    assert.match(clientConfig(c, true), /@kongpingan\/kdev/);
  }
  assert.match(clientConfig("codex", false), /\[mcp_servers\.kdev\]/);
  assert.match(clientConfig("deepseek", false), /dsh-mcp-client/);
});
