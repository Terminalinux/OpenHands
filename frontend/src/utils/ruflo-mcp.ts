import type { MCPStdioServer } from "#/types/settings";

/** Ruflo CLI version verified against the upstream package manifest. */
export const RUFLO_CLI_VERSION = "3.88.0";
export const RUFLO_MCP_SERVER_NAME = "ruflo";

/** Build the STDIO MCP configuration understood by OpenHands. */
export function createRufloMcpServer(): MCPStdioServer {
  return {
    name: RUFLO_MCP_SERVER_NAME,
    command: "npx",
    args: [
      "-y",
      `--package=@claude-flow/cli@${RUFLO_CLI_VERSION}`,
      "claude-flow",
      "mcp",
      "start",
    ],
    env: { CLAUDE_FLOW_MCP_TRANSPORT: "stdio" },
  };
}

/** Prevent adding a second Ruflo entry through the quick-connect action. */
export function isRufloMcpServer(server: { name?: string }): boolean {
  return server.name?.trim().toLowerCase() === RUFLO_MCP_SERVER_NAME;
}
