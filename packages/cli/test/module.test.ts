import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";
import { parse } from "yaml";
import { createApp } from "../src/commands/create-app";
import { addModule, createModule, listModules, packModule, removeModule } from "../src/commands/module";
import { generateProject, templatesReady } from "./helpers";

const quiet = () => {};

async function project(tmp: string, name: string, appId: string): Promise<string> {
  const dir = path.join(tmp, name);
  const log = console.log;
  console.log = quiet;
  try {
    await createApp({ name, appId, dir, yes: true, git: false, templates: "local", skipBase: true }, "0.0.0-test");
  } finally {
    console.log = log;
  }
  // The React Native package.json normally comes from the official scaffold, which tests skip.
  fs.writeFileSync(path.join(dir, "apps/rn/package.json"), JSON.stringify({ name: appId, dependencies: { react: "x" } }, null, 2));
  return dir;
}

const read = (f: string) => fs.readFileSync(f, "utf8");

function leftovers(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.name.includes("__KDEV_") || e.name.startsWith("_dot_")) out.push(f);
      if (e.isDirectory()) walk(f);
      else if (read(f).includes("__KDEV_")) out.push(f);
    }
  };
  walk(dir);
  return out;
}

test("module create / list / pack / remove / add", { skip: !templatesReady && "templates not found" }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-module-"));
  try {
    const shop = await project(tmp, "My Shop", "com.example.myshop");

    // Run from deep inside the project: paths resolve from the kdev.json folder.
    const r = createModule("user-profile", { cwd: path.join(shop, "apps/android/app/src"), templates: "local", log: quiet });
    assert.equal(fs.realpathSync(r.root), fs.realpathSync(shop));
    const dirs = Object.fromEntries(Object.entries(r.module.platforms).map(([p, v]) => [p, v.dir]));
    assert.deepEqual(dirs, {
      android: "apps/android/user-profile",
      ios: "apps/ios/Modules/UserProfile",
      flutter: "apps/flutter/packages/user_profile",
      rn: "apps/rn/modules/user-profile",
    });
    for (const d of Object.values(dirs)) assert.deepEqual(leftovers(path.join(shop, d)), [], `${d} rendered`);
    assert.ok(fs.existsSync(path.join(shop, "apps/android/user-profile/src/main/java/com/example/myshop/user_profile/UserProfileModule.kt")));

    // Wiring on every platform
    const android = (f: string) => read(path.join(shop, "apps/android", f));
    assert.match(android("settings.gradle.kts"), /^include\(":user-profile"\)$/m);
    assert.match(android("app/build.gradle.kts"), /implementation\(project\(":user-profile"\)\)/);
    assert.match(android("build.gradle.kts"), /alias\(libs\.plugins\.android\.library\) apply false/);
    assert.match(android("gradle/libs.versions.toml"), /^android-library = /m);
    const yml = parse(read(path.join(shop, "apps/ios/project.yml")));
    assert.deepEqual(yml.packages.UserProfile, { path: "Modules/UserProfile" });
    assert.ok(yml.targets["My Shop".replace(" ", "")].dependencies.some((d: { package?: string }) => d.package === "UserProfile"));
    assert.match(read(path.join(shop, "apps/ios/project.yml")), /^# XcodeGen spec/m, "comments kept");
    assert.deepEqual(parse(read(path.join(shop, "apps/flutter/pubspec.yaml"))).dependencies.user_profile, { path: "packages/user_profile" });
    const rnDeps = JSON.parse(read(path.join(shop, "apps/rn/package.json"))).dependencies;
    assert.equal(rnDeps["@my-shop/user-profile"], "file:modules/user-profile");

    // Recorded, listed, and not created twice
    assert.deepEqual(listModules(shop).modules.map((m) => m.name), ["user-profile"]);
    assert.throws(() => createModule("user-profile", { cwd: shop, templates: "local", log: quiet }), /already exists/);
    assert.throws(() => createModule("App", { cwd: shop, templates: "local", log: quiet }), /lowercase/);

    // Pack, then remove: wiring undone, shared setup (keep) stays
    const bundle = packModule("user-profile", tmp, shop, "0.0.0-test");
    assert.ok(fs.existsSync(path.join(bundle, "kdev-module.json")));
    removeModule("user-profile", shop);
    assert.doesNotMatch(android("settings.gradle.kts"), /user-profile/);
    assert.doesNotMatch(android("app/build.gradle.kts"), /user-profile/);
    assert.match(android("gradle/libs.versions.toml"), /^android-library = /m, "keep edit stays");
    const yml2 = parse(read(path.join(shop, "apps/ios/project.yml")));
    assert.equal(yml2.packages, undefined);
    assert.equal(parse(read(path.join(shop, "apps/flutter/pubspec.yaml"))).dependencies.user_profile, undefined);
    assert.equal(JSON.parse(read(path.join(shop, "apps/rn/package.json"))).dependencies["@my-shop/user-profile"], undefined);
    for (const d of Object.values(dirs)) assert.ok(!fs.existsSync(path.join(shop, d)), `${d} deleted`);
    assert.deepEqual(listModules(shop).modules, []);

    // Add the bundle to another app: app id, package path and npm scope follow the new app
    const blog = await project(tmp, "Blog", "org.sample.blog");
    addModule(bundle, { cwd: blog, templates: "local", log: quiet });
    const kt = path.join(blog, "apps/android/user-profile/src/main/java/org/sample/blog/user_profile/UserProfileModule.kt");
    assert.ok(fs.existsSync(kt), "android sources moved to the new app id path");
    assert.match(read(kt), /^package org\.sample\.blog\.user_profile/m);
    assert.ok(!fs.existsSync(path.join(blog, "apps/android/user-profile/src/main/java/com")), "old path removed");
    assert.match(read(path.join(blog, "apps/android/user-profile/build.gradle.kts")), /org\.sample\.blog\.user_profile/);
    assert.equal(JSON.parse(read(path.join(blog, "apps/rn/modules/user-profile/package.json"))).name, "@blog/user-profile");
    assert.equal(JSON.parse(read(path.join(blog, "apps/rn/package.json"))).dependencies["@blog/user-profile"], "file:modules/user-profile");
    assert.equal(listModules(blog).modules[0].source, bundle);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("modules use the template version the project was created with", { skip: (!templatesReady && "templates not found") || (process.platform === "win32" && "uses a shell script as npm") }, async () => {
  const { dir, cleanup } = await generateProject();
  const oldPath = process.env.PATH;
  try {
    const file = path.join(dir, "kdev.json");
    const config = JSON.parse(fs.readFileSync(file, "utf8"));
    config.platforms.android.templateVersion = "0.5.0";
    fs.writeFileSync(file, JSON.stringify(config));

    // A stand-in for npm that only reports which package it was asked for.
    const bin = path.join(dir, "bin");
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, "npm"), '#!/bin/sh\necho "asked for $2" >&2\nexit 1\n', { mode: 0o755 });
    process.env.PATH = `${bin}${path.delimiter}${oldPath}`;

    const create = (templateVersion?: string) => () => createModule("payment", { cwd: dir, platforms: ["android"], templates: "npm", templateVersion, log: () => {} });
    assert.throws(create(), /asked for @kongpingan\/kdev-template-android@0\.5\.0/);
    assert.throws(create("latest"), /asked for @kongpingan\/kdev-template-android@latest/);
  } finally {
    process.env.PATH = oldPath;
    cleanup();
  }
});
