import { spawnSync } from "node:child_process";
import { which } from "./exec";

/** Whether a tool is installed and usable, not just present on PATH. */
export function toolAvailable(tool: string): boolean {
  if (!which(tool)) return false;
  // macOS has stubs for both: /usr/bin/java without a JDK, and /usr/bin/xcodebuild with only the Command Line Tools.
  if (tool === "java" || tool === "xcodebuild") return spawnSync(tool, ["-version"], { stdio: "ignore" }).status === 0;
  return true;
}

const HINTS: Record<string, string> = {
  java: "Install a JDK (17 or later) or set JAVA_HOME; Android Studio ships one.",
  xcodebuild: "Install Xcode from the App Store and run `sudo xcode-select -s /Applications/Xcode.app`.",
  xcodegen: "Install it with `brew install xcodegen`.",
  flutter: "Install Flutter: https://docs.flutter.dev/get-started/install",
  npx: "npx comes with Node.js; reinstall Node.js from https://nodejs.org",
};

export function installHint(tools: string[]): string {
  return tools.map((t) => HINTS[t]).filter(Boolean).join(" ");
}
