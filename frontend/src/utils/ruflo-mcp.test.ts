import { describe, expect, it } from "vitest";
import {
  createRufloMcpServer,
  isRufloMcpServer,
  RUFLO_CLI_VERSION,
} from "./ruflo-mcp";

describe("Ruflo MCP preset", () => {
  it("uses the pinned upstream CLI over STDIO", () => {
    expect(createRufloMcpServer()).toEqual({
      name: "ruflo",
      command: "npx",
      args: [
        "-y",
        `--package=@claude-flow/cli@${RUFLO_CLI_VERSION}`,
        "claude-flow",
        "mcp",
        "start",
      ],
      env: { CLAUDE_FLOW_MCP_TRANSPORT: "stdio" },
    });
    expect(RUFLO_CLI_VERSION).toBe("3.88.0");
  });

  it("recognizes existing Ruflo servers without matching unrelated ones", () => {
    expect(isRufloMcpServer({ name: "ruflo" })).toBe(true);
    expect(isRufloMcpServer({ name: " Ruflo " })).toBe(true);
    expect(isRufloMcpServer({ name: "other-server" })).toBe(false);
    expect(isRufloMcpServer({})).toBe(false);
  });
});
