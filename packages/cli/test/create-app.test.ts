import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { PLATFORMS } from "../src/lib/templates";
import { generateProject, templatesReady } from "./helpers";

test("create app writes every platform, agent docs, and no leftover placeholders", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    const config = JSON.parse(fs.readFileSync(path.join(dir, "kdev.json"), "utf8"));
    assert.equal(config.appId, "com.example.myshop");
    for (const file of [".gitignore", ".mcp.json", "AGENTS.md", "CLAUDE.md", "spec/features/home.yaml"]) {
      assert.ok(fs.existsSync(path.join(dir, file)), `${file} exists`);
    }
    for (const p of PLATFORMS) {
      const out = path.join(dir, config.platforms[p].outputDir);
      assert.ok(config.platforms[p].versions.length > 0, `${p} records versions`);
      assert.ok(fs.existsSync(path.join(out, "AGENTS.md")), `${p} has AGENTS.md`);
      assert.equal(fs.readFileSync(path.join(out, "CLAUDE.md"), "utf8").trim(), "@AGENTS.md");
    }
    assert.ok(fs.existsSync(path.join(dir, "apps/android/app/src/main/java/com/example/myshop")));

    const leftovers: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const f = path.join(d, e.name);
        if (e.name.includes("__KDEV_") || e.name.startsWith("_dot_")) leftovers.push(f);
        if (e.isDirectory()) walk(f);
        else if (!/\.(jar|png|jpg|ico)$/.test(e.name) && fs.readFileSync(f, "utf8").includes("__KDEV_")) leftovers.push(f);
      }
    };
    walk(dir);
    assert.deepEqual(leftovers, []);
  } finally {
    cleanup();
  }
});
