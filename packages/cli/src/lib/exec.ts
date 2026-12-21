import { spawn, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const isWindows = process.platform === "win32";

/** Finds an executable on PATH without running it. */
export function which(tool: string): string | undefined {
  const exts = isWindows ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    for (const ext of exts) {
      const candidate = path.join(dir, tool + ext);
      try {
        fs.accessSync(candidate, fs.constants.X_OK);
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // keep looking
      }
    }
  }
  return undefined;
}

/**
 * Runs a command with inherited stdio. Resolves with the exit code. `env` is added to process.env.
 * `stdoutToStderr` keeps stdout free for machine-readable output (e.g. `--json`).
 */
export function run(command: string[], cwd: string, env?: Record<string, string>, stdoutToStderr = false): Promise<number> {
  return new Promise((resolve, reject) => {
    const [bin, ...args] = command;
    // In MCP mode stdin/stdout carry the protocol: children must not read stdin or write to stdout.
    const stdio = process.env.KDEV_MCP === "1" ? (["ignore", 2, 2] as const) : stdoutToStderr ? (["inherit", 2, 2] as const) : "inherit";
    const child = spawn(bin, args, { cwd, stdio: stdio as never, shell: isWindows, env: env ? { ...process.env, ...env } : process.env });
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
}

/** Runs a command and captures stdout; throws with stderr on failure. */
export function capture(command: string[], cwd: string): string {
  const [bin, ...args] = command;
  const res = spawnSync(bin, args, { cwd, encoding: "utf8", shell: isWindows });
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`${command.join(" ")} failed:\n${res.stderr || res.stdout}`);
  return res.stdout;
}

/** Quotes a command for display in "next steps". */
export function display(command: string[]): string {
  return command.map((a) => (/[^\w@%+=:,./-]/.test(a) ? `'${a.replace(/'/g, "'\\''")}'` : a)).join(" ");
}
