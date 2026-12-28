import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";
import { checkEnvironment, formatChecks, Machine } from "../src/lib/doctor";
import { KdevProject } from "../src/lib/project";

/** A Mac with everything installed, before `change` takes something away. */
const machine = (change: Partial<Machine> = {}): Machine => ({
  env: { JAVA_HOME: "/jdk", ANDROID_HOME: "/sdk" },
  platform: "darwin",
  nodeVersion: "22.4.0",
  home: "/home/me",
  available: () => true,
  exists: () => true,
  ...change,
});

const project = (root: string, ...platforms: string[]): KdevProject => ({
  root,
  name: "My Shop",
  appId: "com.example.myshop",
  conventions: 1,
  platforms: Object.fromEntries(platforms.map((p) => [p, { template: "", templateVersion: "", outputDir: `apps/${p}`, versions: [] }])),
});

const statuses = (checks: ReturnType<typeof checkEnvironment>) => Object.fromEntries(checks.map((c) => [c.name, c.status]));
const find = (checks: ReturnType<typeof checkEnvironment>, name: string) => checks.find((c) => c.name === name)!;

test("everything is checked outside a project, and passes when installed", () => {
  const checks = checkEnvironment(undefined, machine());
  assert.deepEqual(checks.map((c) => c.name), ["Node.js", "JDK", "Android SDK", "Xcode", "XcodeGen", "Flutter", "npx"]);
  assert.ok(checks.every((c) => c.status === "ok"));
});

test("in a project only its platforms are checked", () => {
  const names = (...p: string[]) => checkEnvironment(project("/p", ...p), machine()).map((c) => c.name);
  assert.deepEqual(names("ios"), ["Node.js", "Xcode", "XcodeGen"]);
  assert.deepEqual(names("flutter"), ["Node.js", "JDK", "Flutter"]);
  assert.deepEqual(names("rn"), ["Node.js", "JDK", "Android SDK", "npx"]);
});

test("missing tools come with a hint and the platforms that need them", () => {
  const checks = checkEnvironment(undefined, machine({ env: {}, nodeVersion: "20.1.0", available: () => false, exists: () => false }));
  assert.ok(checks.every((c) => c.status === "missing" && c.detail));
  assert.match(find(checks, "Node.js").detail, /22 or later; this is 20\.1\.0/);
  const lines = formatChecks(checks);
  assert.match(lines.find((l) => l.includes("JDK"))!, /^✗ JDK +\(Android, Flutter, React Native\) Install a JDK/);
  assert.match(lines.find((l) => l.includes("XcodeGen"))!, /brew install xcodegen/);
});

test("a wrong JAVA_HOME is reported even with java on PATH", () => {
  const jdk = find(checkEnvironment(undefined, machine({ exists: (f) => !f.startsWith("/jdk") })), "JDK");
  assert.equal(jdk.status, "missing");
  assert.match(jdk.detail, /JAVA_HOME is \/jdk/);
});

test("an SDK that Gradle can't see is pointed out", () => {
  const usual = path.join("/home/me", "Library", "Android", "sdk");
  const sdk = find(checkEnvironment(undefined, machine({ env: {}, exists: (f) => f === usual })), "Android SDK");
  assert.equal(sdk.status, "missing");
  assert.ok(sdk.detail.includes(usual) && sdk.detail.includes("ANDROID_HOME"));
});

test("sdk.dir in local.properties is enough, also when Windows escapes it", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-doctor-"));
  try {
    const dir = path.join(root, "apps", "android");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "local.properties"), "sdk.dir=C\\:\\\\Android\\\\Sdk\n");
    const exists = (f: string) => f === "C:\\Android\\Sdk" || fs.existsSync(f);
    const check = (...p: string[]) => find(checkEnvironment(project(root, ...p), machine({ env: {}, exists })), "Android SDK").status;
    assert.equal(check("android"), "ok");
    assert.equal(check("android", "rn"), "missing", "the React Native app has no local.properties");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("iOS is skipped, not failed, on other systems", () => {
  const s = statuses(checkEnvironment(undefined, machine({ platform: "linux" })));
  assert.equal(s.Xcode, "skipped");
  assert.ok(!("XcodeGen" in s));
  assert.ok(!Object.values(s).includes("missing"));
});
