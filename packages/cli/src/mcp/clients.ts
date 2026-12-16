/** Copy-paste setup for MCP clients, printed by `kdev mcp config <client>`. */

export const CLIENTS = ["claude", "codex", "deepseek", "workbuddy", "generic"] as const;
export type Client = (typeof CLIENTS)[number];

export function launchCommand(useNpx: boolean): string[] {
  return useNpx ? ["npx", "-y", "@kongpingan/kdev", "mcp"] : ["kdev", "mcp"];
}

export function clientConfig(client: Client, useNpx: boolean): string {
  const [command, ...args] = launchCommand(useNpx);
  const argsJson = JSON.stringify(args);
  const shell = [command, ...args].join(" ");
  switch (client) {
    case "claude":
      return `# Claude Code — available in every project:
claude mcp add --scope user kdev -- ${shell}

# Or only for one project: put this in .mcp.json at the project root
# (projects created by kdev already have it).
${JSON.stringify({ mcpServers: { kdev: { command, args } } }, null, 2)}
`;
    case "codex":
      return `# Codex:
codex mcp add kdev -- ${shell}

# Or add to ~/.codex/config.toml:
[mcp_servers.kdev]
command = "${command}"
args = ${argsJson}
`;
    case "deepseek":
      return `# DeepSeek Harness (dsh): save as kdev.cordis.yml, then run
#   dsh web --patch "$PWD/kdev.cordis.yml"
# To keep it, merge the insert into $DSH_HOME/cordis.patch.yml (don't overwrite that file).
- insert:
    - id: kdev
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: kdev
        transport: stdio
        command: ${command}
        args: ${argsJson}
        env: {}
        cwd: !!js process.cwd()
`;
    case "workbuddy":
      return `// WorkBuddy: add the "kdev" entry under "mcpServers" in ~/.workbuddy/.mcp.json
// (keep the entries that are already there), then restart WorkBuddy.
${JSON.stringify({ mcpServers: { kdev: { command, args } } }, null, 2)}
`;
    case "generic":
      return `// Any MCP client that starts stdio servers:
${JSON.stringify({ mcpServers: { kdev: { command, args } } }, null, 2)}
`;
  }
}
