import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";
import { createApp } from "../src/commands/create-app";
import { findProjectRoot } from "../src/lib/project";
import { templatesReady } from "./helpers";

test("one platform gets the same project structure as four", { skip: !templatesReady && "templates not found" }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-one-"));
  const dir = path.join(tmp, "doubao");
  const log = console.log;
  console.log = () => {};
  try {
    await createApp({ name: "Doubao", appId: "com.example.doubao", dir, platforms: "android", yes: true, git: false, templates: "local", skipBase: true }, "0.0.0-test");
  } finally {
    console.log = log;
  }
  try {
    assert.deepEqual(fs.readdirSync(dir).sort(), [".gitignore", ".mcp.json", "AGENTS.md", "CLAUDE.md", "README.md", "apps", "kdev.json", "spec"]);
    assert.deepEqual(fs.readdirSync(path.join(dir, "apps")), ["android"]);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, "kdev.json"), "utf8")).platforms), ["android"]);

    // From any folder inside the project, project commands resolve to the kdev.json folder.
    const deep = path.join(dir, "apps", "android", "app", "src", "main");
    assert.equal(findProjectRoot(deep), dir);
    const cli = path.join(__dirname, "..", "..", "dist", "index.js");
    if (fs.existsSync(cli)) {
      const inside = spawnSync(process.execPath, [cli, "module", "list"], { cwd: deep, encoding: "utf8" });
      assert.match(inside.stdout, /No modules yet/);
      const outside = spawnSync(process.execPath, [cli, "module", "list"], { cwd: tmp, encoding: "utf8" });
      assert.match(outside.stderr, /No kdev\.json found/);
      const planned = spawnSync(process.execPath, [cli, "related", "HomeViewModel"], { cwd: deep, encoding: "utf8" });
      assert.ok(planned.stderr.includes(`project root: ${fs.realpathSync(dir)}`), planned.stderr);
      const where = spawnSync(process.execPath, [cli, "where", "HomeViewModel"], { cwd: deep, encoding: "utf8" });
      assert.match(where.stdout, /^android\s+apps\/android\//m);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
