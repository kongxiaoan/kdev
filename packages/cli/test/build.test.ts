import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";
import { build } from "../src/commands/build";
import { BuildContext, collectOutputs, findAndroidSigning, parseTypes, planBuild, readProperties } from "../src/lib/build";
import { readProject } from "../src/lib/project";
import { generateProject, templatesReady } from "./helpers";

const ctx = (env: NodeJS.ProcessEnv = {}): BuildContext => ({ env, which: () => "/usr/bin/true" });
const SECRET = "s3cret-pass";

function keystore(dir: string, file = "keystore.properties"): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "release.jks"), "not a real keystore");
  fs.writeFileSync(path.join(dir, file), `# test\nstoreFile=release.jks\nstorePassword=${SECRET}\nkeyAlias=upload\nkeyPassword: ${SECRET}\n`);
}

test("parseTypes: defaults, one type, pairs, aliases, errors", () => {
  assert.deepEqual(parseTypes(undefined, ["android", "ios", "flutter", "rn"]), { android: "apk", ios: "archive", flutter: "apk", rn: "apk" });
  assert.deepEqual(parseTypes("aab", ["android", "rn"]), { android: "aab", rn: "aab" });
  assert.deepEqual(parseTypes("appbundle", ["flutter"]), { flutter: "aab" });
  assert.deepEqual(parseTypes("android=aab, ios=ipa", ["android", "ios", "flutter"]), { android: "aab", ios: "ipa", flutter: "apk" });
  assert.throws(() => parseTypes("ipa", ["android", "ios"]), /android can't build "ipa"/);
  assert.throws(() => parseTypes("apk", ["ios"]), /Types for ios: archive, ipa/);
  assert.throws(() => parseTypes("android=aab,ipa", ["android"]), /not both/);
  assert.throws(() => parseTypes("ios=ipa", ["android"]), /not one of the platforms/);
});

test("findAndroidSigning: properties file, env vars, and what's missing", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-sign-"));
  try {
    const none = findAndroidSigning([tmp], {});
    assert.ok("problem" in none && /keystore\.properties/.test(none.problem) && /KDEV_ANDROID_KEYSTORE/.test(none.problem));

    keystore(tmp, "key.properties");
    const fromFile = findAndroidSigning([tmp], {});
    assert.ok(!("problem" in fromFile));
    assert.equal(fromFile.storeFile, path.join(tmp, "release.jks"));
    assert.equal(fromFile.keyPassword, SECRET);
    assert.equal(readProperties(path.join(tmp, "key.properties")).keyAlias, "upload");

    const partial = findAndroidSigning([tmp], { KDEV_ANDROID_KEYSTORE: path.join(tmp, "release.jks") });
    assert.ok("problem" in partial && /KDEV_ANDROID_KEYSTORE_PASSWORD/.test(partial.problem), "env wins over the file and must be complete");

    const env = {
      KDEV_ANDROID_KEYSTORE: path.join(tmp, "release.jks"),
      KDEV_ANDROID_KEYSTORE_PASSWORD: "a",
      KDEV_ANDROID_KEY_ALIAS: "b",
      KDEV_ANDROID_KEY_PASSWORD: "c",
    };
    const fromEnv = findAndroidSigning([tmp], env);
    assert.ok(!("problem" in fromEnv) && fromEnv.keyAlias === "b");

    const missingFile = findAndroidSigning([tmp], { ...env, KDEV_ANDROID_KEYSTORE: path.join(tmp, "nope.jks") });
    assert.ok("problem" in missingFile && /does not exist/.test(missingFile.problem));

    fs.writeFileSync(path.join(tmp, "keystore.properties"), "storeFile=release.jks\n");
    const incomplete = findAndroidSigning([tmp], {});
    assert.ok("problem" in incomplete && /missing storePassword, keyAlias, keyPassword/.test(incomplete.problem));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("planBuild: commands, signing and outputs on every platform", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    const project = readProject(dir);
    const android = path.join(dir, "apps/android");

    const debug = planBuild(project, { platform: "android", mode: "debug" }, ctx());
    assert.deepEqual(debug.problems, []);
    assert.deepEqual(debug.steps[0].command, [path.join(android, "gradlew"), ":app:assembleDebug"]);
    assert.equal(debug.steps[0].env, undefined, "debug builds need no signing");
    assert.equal(debug.outDir, path.join(dir, "build/kdev/android/debug"));

    const unsigned = planBuild(project, { platform: "android", mode: "release", type: "aab" }, ctx());
    assert.equal(unsigned.problems.length, 1);
    assert.match(unsigned.problems[0], /never creates one or falls back to the debug key/);

    keystore(android);
    const release = planBuild(project, { platform: "android", mode: "release", type: "aab" }, ctx());
    assert.deepEqual(release.problems, []);
    assert.equal(release.steps[0].command[1], ":app:bundleRelease");
    assert.equal(release.steps[0].env!["ORG_GRADLE_PROJECT_android.injected.signing.store.file"], path.join(android, "release.jks"));
    assert.equal(release.steps[0].env!["ORG_GRADLE_PROJECT_android.injected.signing.key.password"], SECRET);
    assert.ok(!release.steps[0].command.join(" ").includes(SECRET), "passwords stay off the command line");
    assert.deepEqual(release.collect, [{ dir: path.join(android, "app/build/outputs/bundle/release"), ext: ".aab" }]);

    // Flutter: Android signing from android/key.properties; ipa needs a team.
    keystore(path.join(dir, "apps/flutter/android"), "key.properties");
    const fApk = planBuild(project, { platform: "flutter", mode: "release" }, ctx());
    assert.deepEqual(fApk.steps[0].command, ["flutter", "build", "apk", "--release"]);
    assert.ok(fApk.steps[0].env!["ORG_GRADLE_PROJECT_android.injected.signing.store.password"]);
    assert.deepEqual(fApk.collect, [{ dir: path.join(dir, "apps/flutter/build/app/outputs/flutter-apk"), ext: "-release.apk" }]);
    const fBundle = planBuild(project, { platform: "flutter", mode: "debug", type: "appbundle" }, ctx());
    assert.deepEqual(fBundle.steps[0].command, ["flutter", "build", "appbundle", "--debug"]);
    assert.match(planBuild(project, { platform: "flutter", mode: "release", type: "ipa" }, ctx()).problems[0], /Apple Developer team/);
    const fIpa = planBuild(project, { platform: "flutter", mode: "release", type: "ipa" }, ctx({ KDEV_IOS_TEAM_ID: "ABCDE12345" }));
    assert.match(fIpa.steps[0].command.join(" "), /^flutter build ipa --release --export-options-plist=/);
    const plist = Object.values(fIpa.steps[0].writeFiles!)[0];
    assert.match(plist, /<string>app-store-connect<\/string>/);
    assert.match(plist, /<string>ABCDE12345<\/string>/);

    // iOS: without an .xcodeproj, XcodeGen runs first. create app generates one when xcodegen
    // is installed, so remove it to test the same path on every machine.
    const ios = path.join(dir, "apps/ios");
    fs.rmSync(path.join(ios, "MyShop.xcodeproj"), { recursive: true, force: true });
    const archive = planBuild(project, { platform: "ios", mode: "debug" }, ctx());
    assert.deepEqual(archive.problems, []);
    assert.deepEqual(archive.steps[0].command, ["xcodegen", "generate"]);
    assert.ok(archive.tools.includes("xcodegen") && archive.tools.includes("xcodebuild"));
    const xc = archive.steps[1].command;
    assert.deepEqual(xc.slice(0, 2), ["xcodebuild", "archive"]);
    assert.ok(xc.includes("CODE_SIGNING_ALLOWED=NO"), "a debug archive without a team is unsigned");
    assert.equal(xc[xc.indexOf("-archivePath") + 1], path.join(dir, "build/kdev/ios/debug/MyShop.xcarchive"));
    assert.match(planBuild(project, { platform: "ios", mode: "release" }, ctx()).problems[0], /DEVELOPMENT_TEAM/);

    fs.writeFileSync(path.join(ios, "project.yml"), fs.readFileSync(path.join(ios, "project.yml"), "utf8").replace("CODE_SIGN_STYLE: Automatic", "CODE_SIGN_STYLE: Automatic\n        DEVELOPMENT_TEAM: ZZZZZ99999"));
    const ipa = planBuild(project, { platform: "ios", mode: "release", type: "ipa", allowProvisioningUpdates: true }, ctx());
    assert.deepEqual(ipa.problems, []);
    const [arch, exp] = ipa.steps.slice(1).map((s) => s.command);
    assert.ok(arch.includes("-allowProvisioningUpdates") && !arch.includes("CODE_SIGNING_ALLOWED=NO"));
    assert.ok(!arch.some((a) => a.startsWith("DEVELOPMENT_TEAM=")), "a team from project.yml needs no override");
    assert.deepEqual(exp.slice(0, 2), ["xcodebuild", "-exportArchive"]);
    assert.match(Object.values(ipa.steps[2].writeFiles!)[0], /ZZZZZ99999/);

    // React Native: needs node_modules; ipa builds the ios/ project, apk the android/ one.
    assert.match(planBuild(project, { platform: "rn", mode: "debug" }, ctx()).problems[0], /npm install/);
    fs.mkdirSync(path.join(dir, "apps/rn/node_modules"));
    fs.mkdirSync(path.join(dir, "apps/rn/android"), { recursive: true });
    fs.writeFileSync(path.join(dir, "apps/rn/android/gradlew"), "");
    const rnApk = planBuild(project, { platform: "rn", mode: "debug" }, ctx());
    assert.deepEqual(rnApk.problems, []);
    assert.deepEqual(rnApk.steps[0].command, [path.join(dir, "apps/rn/android/gradlew"), "app:assembleDebug"]);
    fs.mkdirSync(path.join(dir, "apps/rn/ios/MyShop.xcodeproj"), { recursive: true });
    const rnIpa = planBuild(project, { platform: "rn", mode: "debug", type: "ipa" }, ctx({ KDEV_IOS_TEAM_ID: "ABCDE12345" }));
    assert.deepEqual(rnIpa.problems, []);
    assert.ok(rnIpa.steps[0].command.includes("DEVELOPMENT_TEAM=ABCDE12345"));
    assert.match(Object.values(rnIpa.steps[1].writeFiles!)[0], /<string>debugging<\/string>/);

    // Outputs are copied into build/kdev/<platform>/<mode>.
    const apkDir = path.join(android, "app/build/outputs/apk/debug");
    fs.mkdirSync(apkDir, { recursive: true });
    fs.writeFileSync(path.join(apkDir, "app-debug.apk"), "apk");
    fs.writeFileSync(path.join(apkDir, "output-metadata.json"), "{}");
    assert.deepEqual(collectOutputs(debug), [path.join(dir, "build/kdev/android/debug/app-debug.apk")]);
  } finally {
    cleanup();
  }
});

test("build: platform choice, dry run, and no secrets in the log", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    const lines: string[] = [];
    const log = (l: string) => lines.push(l);
    await assert.rejects(build({ cwd: dir, log }), /several platforms .* Pass --platform/);
    await assert.rejects(build({ cwd: dir, platforms: "web", log }), /Unknown platform: web/);
    await assert.rejects(build({ cwd: dir, platforms: "android", release: true, debug: true, log }), /not both/);
    await assert.rejects(build({ cwd: dir, platforms: "android", release: true, log }), /Can't build yet:[\s\S]*keystore\.properties/);

    keystore(path.join(dir, "apps/android"));
    const r = await build({ cwd: path.join(dir, "apps/android/app"), platforms: "android", release: true, type: "aab", dryRun: true, log });
    assert.equal(r.mode, "release");
    assert.deepEqual(r.builds.map((b) => [b.platform, b.type, b.ok]), [["android", "aab", true]]);
    assert.match(r.builds[0].commands[0], /^cd apps\/android && .*gradlew :app:bundleRelease$/);
    assert.ok(!lines.join("\n").includes(SECRET) && !JSON.stringify(r).includes(SECRET), "no password in the log or result");
  } finally {
    cleanup();
  }
});
