import { strict as assert } from "node:assert";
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
  assert.ok(r.has("warning", /SyncTipsUseCase \(android\) is not in the spec/));
  assert.ok(r.has("warning", /SyncTipsUseCase is on android but not on/));
});

test("a UseCase in a T2 feature, a vague name and an unreadable spec are errors", { skip }, async () => {
  const r = await checkAfter((f) => {
    const spec = f("spec/features/home.yaml");
    fs.writeFileSync(spec, fs.readFileSync(spec, "utf8").replace("tier: T3", "tier: T2"));
    write(f(`${HOME.rn}/data/TipManager.ts`), "export class TipManager {}\n");
    write(f("spec/features/broken.yaml"), "feature: [\n");
  });
  assert.ok(r.has("error", /The spec says T2, but the code has GetTipsUseCase/));
  assert.ok(r.has("error", /TipManager: "Manager" doesn't say which layer/));
  assert.ok(r.has("error", /broken\.yaml: Can't read the spec/));
});
