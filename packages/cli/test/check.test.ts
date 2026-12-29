import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { checkProject, stripCommentsAndStrings } from "../src/lib/check";
import { readProject } from "../src/lib/project";
import { generateProject, templatesReady } from "./helpers";

const skip = !templatesReady && "templates not found";
const HOME = {
  android: "apps/android/app/src/main/java/com/example/myshop/features/home",
  ios: "apps/ios/MyShop/features/home",
  flutter: "apps/flutter/lib/features/home",
  rn: "apps/rn/src/features/home",
};

/** Runs the check on a generated project after `change` edited it. */
async function checkAfter(change: (file: (rel: string) => string) => void) {
  const { dir, cleanup } = await generateProject();
  try {
    change((rel) => path.join(dir, rel));
    const result = checkProject(readProject(dir));
    return { ...result, has: (severity: string, text: RegExp) => result.issues.some((i) => i.severity === severity && text.test(`${i.where}:${i.line ?? ""} ${i.message}`)) };
  } finally {
    cleanup();
  }
}

const append = (file: string, text: string) => fs.appendFileSync(file, text);
const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

test("a generated project passes with no issues", { skip }, async () => {
  const r = await checkAfter(() => {});
  assert.deepEqual(r.issues, []);
  assert.equal(r.ok, true);
  assert.equal(r.features, 1);
});

test("a ViewModel that uses a DataSource is an error in every language", { skip }, async () => {
  const r = await checkAfter((f) => {
    append(f(`${HOME.android}/presentation/HomeViewModel.kt`), "\nval x: TipLocalDataSource? = null\n");
    append(f(`${HOME.ios}/presentation/HomeViewModel.swift`), "\nvar x: TipLocalDataSource?\n");
    append(f(`${HOME.flutter}/presentation/home_view_model.dart`), "\nTipLocalDataSource? x;\n");
    append(f(`${HOME.rn}/presentation/HomeViewModel.ts`), "\nlet x: TipLocalDataSource;\n");
  });
  const hits = r.issues.filter((i) => i.rule === "dependency" && /presentation uses TipLocalDataSource, which is data/.test(i.message));
  assert.deepEqual(hits.map((i) => i.platform).sort(), ["android", "flutter", "ios", "rn"]);
  assert.ok(hits.every((i) => i.line! > 1));
  assert.equal(r.ok, false);
});

test("names in comments and strings are not dependencies", { skip }, async () => {
  const r = await checkAfter((f) => append(f(`${HOME.android}/domain/Tip.kt`), '\n// built by TipMapper\n/* TipDto */\nval s = "TipRepositoryImpl"\n'));
  assert.deepEqual(r.issues, []);
  assert.equal(stripCommentsAndStrings('a /* b\nc */ "d" // e\nf'), "a     \n             \nf");
});

test("domain may not use data, and a UseCase may not sit in presentation", { skip }, async () => {
  const r = await checkAfter((f) => {
    append(f(`${HOME.ios}/domain/Tip.swift`), "\nlet dto: TipDto\n");
    fs.renameSync(f(`${HOME.rn}/domain/GetTipsUseCase.ts`), f(`${HOME.rn}/presentation/GetTipsUseCase.ts`));
  });
  assert.ok(r.has("error", /Tip\.swift:\d+ domain uses TipDto/));
  assert.ok(r.has("error", /A UseCase belongs in domain\/, not presentation\//));
});

test("another feature is used only through its domain", { skip }, async () => {
  const about = "apps/android/app/src/main/java/com/example/myshop/features/about/presentation/AboutViewModel.kt";
  const r = await checkAfter((f) => write(f(about), "class AboutViewModel(\n  val ok: TipRepository,\n  val bad: TipRepositoryImpl,\n)\n"));
  const deps = r.issues.filter((i) => i.rule === "dependency");
  assert.equal(deps.length, 1);
  assert.match(deps[0].message, /TipRepositoryImpl from feature "home", which is data/);
  assert.equal(deps[0].line, 3);
});

test("classes and test cases in the spec must exist on every platform", { skip }, async () => {
  const r = await checkAfter((f) => {
    fs.rmSync(f(`${HOME.flutter}/domain/get_tips_use_case.dart`));
    const t = f("apps/ios/MyShopTests/features/home/presentation/HomeViewModelTest.swift");
    fs.writeFileSync(t, fs.readFileSync(t, "utf8").replace("test_shows_tips_after_refresh", "test_something_else"));
  });
  assert.ok(r.has("error", /GetTipsUseCase is in the spec but missing on flutter/));
  assert.ok(r.has("error", /shows_tips_after_refresh \(HomeViewModel\) is in the spec but missing on ios/));
  assert.equal(r.issues.filter((i) => i.severity === "error").length, 2);
});

test("code that goes beyond the spec is pointed out", { skip }, async () => {
  const r = await checkAfter((f) => write(f(`${HOME.android}/domain/SyncTipsUseCase.kt`), "class SyncTipsUseCase\n"));
  assert.equal(r.ok, true);
  assert.ok(r.has("warning", /SyncTipsUseCase is not in spec\/features\/home\.yaml/));
  assert.ok(r.has("warning", /SyncTipsUseCase is on android but not on/));
});

test("a UseCase in a T2 feature, a vague name and an unreadable spec are errors", { skip }, async () => {
  const r = await checkAfter((f) => {
    const spec = f("spec/features/home.yaml");
    fs.writeFileSync(spec, fs.readFileSync(spec, "utf8").replace("tier: T3", "tier: T2"));
    write(f(`${HOME.rn}/data/TipManager.ts`), "export class TipManager {}\n");
    write(f("spec/features/broken.yaml"), "feature: [\n");
  });
  assert.ok(r.has("error", /spec\/features\/home\.yaml says T2, but the code has GetTipsUseCase/));
  assert.ok(r.has("error", /TipManager: "Manager" doesn't say which layer/));
  assert.ok(r.has("error", /broken\.yaml: Can't read the spec/));
});

const git = (dir: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: dir, stdio: "ignore" });

test("strict: code outside the spec, or without one, is an error", { skip }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    write(path.join(dir, HOME.android, "domain/SyncTipsUseCase.kt"), "class SyncTipsUseCase\n");
    write(path.join(dir, HOME.android, "../about/presentation/AboutScreen.kt"), "fun AboutScreen() {}\n");
    git(dir, "init", "-q");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "all");
    const project = readProject(dir);
    assert.equal(checkProject(project).ok, true);
    const strict = checkProject(project, { strict: true });
    assert.equal(strict.ok, false);
    assert.deepEqual(strict.issues.find((i) => /SyncTips/.test(i.message))!.files, [`${HOME.android}/domain/SyncTipsUseCase.kt`]);
    const errors = strict.issues.filter((i) => i.severity === "error").map((i) => i.message);
    assert.equal(errors.length, 2);
    assert.ok(errors.some((m) => /SyncTipsUseCase is not in spec\/features\/home\.yaml/.test(m)));
    assert.ok(errors.some((m) => /No spec in spec\/features\/about\.yaml/.test(m)));
  } finally {
    cleanup();
  }
});

test("strict: the specs must match the last commit, also in a subfolder of the repository", { skip }, async () => {
  const { dir, cleanup } = await generateProject();
  const repo = path.dirname(dir);
  const specs = path.join(dir, "spec/features");
  const strict = () => checkProject(readProject(dir), { strict: true }).issues.filter((i) => i.severity === "error");
  try {
    assert.match(strict()[0].message, /Put the project in git/);
    git(repo, "init", "-q");
    assert.match(strict()[0].message, /Put the project in git/, "no commit yet");
    git(repo, "add", "-A");
    git(repo, "commit", "-qm", "approved");
    assert.deepEqual(strict(), []);

    append(path.join(specs, "home.yaml"), "# edited\n");
    write(path.join(specs, "new.yaml"), "feature: new\ntier: T0\n");
    assert.deepEqual(strict().map((i) => i.where).sort(), ["spec/features/home.yaml", "spec/features/new.yaml"]);
    git(repo, "add", "-A");
    assert.equal(strict().length, 2, "staged is not committed");
    assert.equal(checkProject(readProject(dir)).ok, true, "the default ignores git");
    git(repo, "commit", "-qm", "approved too");
    assert.deepEqual(strict(), []);

    fs.rmSync(path.join(specs, "new.yaml"));
    assert.deepEqual(strict().map((i) => i.where), ["spec/features/new.yaml"]);
  } finally {
    cleanup();
  }
});

test("approved: a spec the agent committed itself is still an error", { skip }, async () => {
  const { dir, cleanup } = await generateProject();
  const check = (approved: string) => checkProject(readProject(dir), { approved });
  try {
    git(dir, "init", "-q");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "approved");
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    append(path.join(dir, "spec/features/home.yaml"), "# edited\n");
    write(path.join(dir, "spec/features/new.yaml"), "feature: new\ntier: T0\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "by the agent");

    assert.equal(checkProject(readProject(dir), { strict: true }).ok, true, "strict alone can't see it");
    const r = check(sha.slice(0, 10));
    assert.equal(r.approvedCommit, sha);
    assert.deepEqual(r.issues.filter((i) => i.severity === "error").map((i) => i.where).sort(), ["spec/features/home.yaml", "spec/features/new.yaml"]);
    assert.match(r.issues[0].message, new RegExp(sha.slice(0, 10)));
    assert.equal(check("HEAD").ok, true);

    git(dir, "tag", "-a", "v1", "-m", "v1", sha);
    assert.equal(check("v1").approvedCommit, sha, "a tag is resolved to its commit");

    for (const bad of ["0123456789", "0123456789".repeat(4), "--output=x", "a b", ""]) {
      const issue = check(bad).issues[0];
      assert.match(issue.message, /Can't find the approved commit/);
      assert.equal(issue.severity, "error");
    }
  } finally {
    cleanup();
  }
});

test("approved: hiding a changed spec from git doesn't help", { skip }, async () => {
  const { dir, cleanup } = await generateProject();
  const errors = () => checkProject(readProject(dir), { approved: "HEAD" }).issues.filter((i) => i.severity === "error").map((i) => i.where);
  try {
    git(dir, "init", "-q");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "approved");
    assert.deepEqual(errors(), []);
    append(path.join(dir, ".git/info/exclude"), "new.yaml\n");
    write(path.join(dir, "spec/features/new.yaml"), "feature: new\ntier: T0\n");
    append(path.join(dir, "spec/features/home.yaml"), "# edited\n");
    git(dir, "update-index", "--assume-unchanged", "spec/features/home.yaml");
    assert.deepEqual(errors().sort(), ["spec/features/home.yaml", "spec/features/new.yaml"]);
  } finally {
    cleanup();
  }
});
