import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";
import { createApp } from "../src/commands/create-app";
import { findLocalTemplatesRoot, PLATFORMS } from "../src/lib/templates";

const root = findLocalTemplatesRoot();
const ready = root !== undefined && PLATFORMS.every((p) => fs.existsSync(path.join(root, p, "template.json")));

test("create app from local templates writes every platform without leftover placeholders", { skip: !ready && "templates not found" }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-create-"));
  const dir = path.join(tmp, "my-shop");
  const log = console.log;
  console.log = () => {};
  try {
    await createApp({ name: "My Shop", appId: "com.example.myshop", dir, yes: true, git: false, templates: "local", skipBase: true }, "0.0.0-test");
  } finally {
    console.log = log;
  }

  const config = JSON.parse(fs.readFileSync(path.join(dir, "kdev.json"), "utf8"));
  assert.equal(config.appId, "com.example.myshop");
  for (const p of PLATFORMS) {
    assert.ok(config.platforms[p].versions.length > 0, `${p} records versions`);
    assert.ok(fs.existsSync(path.join(dir, config.platforms[p].outputDir)), `${p} output exists`);
  }
  assert.ok(fs.existsSync(path.join(dir, ".gitignore")));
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
  fs.rmSync(tmp, { recursive: true, force: true });
});
