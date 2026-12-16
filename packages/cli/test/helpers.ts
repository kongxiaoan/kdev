import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createApp } from "../src/commands/create-app";
import { findLocalTemplatesRoot, PLATFORMS } from "../src/lib/templates";

const root = findLocalTemplatesRoot();
export const templatesReady = root !== undefined && PLATFORMS.every((p) => fs.existsSync(path.join(root, p, "template.json")));

/** Generates "My Shop" from the local templates (no official scaffolds) into a temp folder. */
export async function generateProject(): Promise<{ dir: string; cleanup: () => void }> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kdev-test-"));
  const dir = path.join(tmp, "my-shop");
  const log = console.log;
  console.log = () => {};
  try {
    await createApp({ name: "My Shop", appId: "com.example.myshop", dir, yes: true, git: false, templates: "local", skipBase: true }, "0.0.0-test");
  } finally {
    console.log = log;
  }
  return { dir, cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}
