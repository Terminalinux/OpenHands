# Ruflo orchestration for OpenHands

This integration adds Ruflo as an optional MCP tool provider. It does not replace OpenHands agent, workspace, runtime, permission, confirmation, git, or conversation systems, and it does not vendor or fork Ruflo source files.

For operator-reviewed team execution, see [Production plans](production-plans.md). The built-in plan runner works without Ruflo or a Claude account. The optional package publishes multiple executables, so the preset explicitly selects `claude-flow`. Replace earlier saved presets manually to use these arguments.

The pinned CLI advertised 400 tools in a clean STDIO discovery check. Review the tool list before enabling the integration. Some providers limit the number of tool definitions per request and compact models have limited context. The CLI and its dependencies also require disk space inside the sandbox. Production plans work independently of this optional server.

## What the integration adds

Ruflo MCP exposes orchestration and supporting tool families such as agent/swarm coordination, memory and vector retrieval, intelligence/learning, security analysis, and selected browser/system capabilities. The exact tools are discovered from the installed Ruflo CLI at runtime; optional capabilities can vary by installation.

OpenHands continues to own code execution, file changes, terminal access, conversation state, user approvals, and final verification. Ruflo is an additional orchestration/tool layer connected through OpenHands existing MCP STDIO transport.

## Quick connect

1. Open **Settings → MCP**.
2. Select **Ruflo · Add MCP Server**. The action adds a named `ruflo` STDIO server to the existing MCP settings; all existing servers are preserved.
3. Start a new conversation or restart the runtime so it loads the updated MCP configuration.
4. Open the conversation tools view and verify that Ruflo tools are present before asking the agent to use them.

The preset is intentionally pinned to upstream CLI package version `3.88.0`:

```json
{
  "name": "ruflo",
  "command": "npx",
  "args": ["-y", "--package=@claude-flow/cli@3.88.0", "claude-flow", "mcp", "start"],
  "env": {
    "CLAUDE_FLOW_MCP_TRANSPORT": "stdio"
  }
}
```

## Runtime prerequisites

- Node.js 20 or newer and npm/npx must be installed in the same OpenHands runtime/container that launches STDIO MCP servers.
- The runtime needs access to the npm registry for the first package download, unless the exact package is already cached or installed in the runtime.
- The integration does not install Node.js into the sandbox or alter the Docker image. If `npx` is not available inside the runtime, provision it in the runtime image or use the normal manual MCP configuration with a locally installed CLI.
- Updating Ruflo is an intentional maintenance change: review the upstream release, update `RUFLO_CLI_VERSION`, and run the integration tests before deploying.

## Operational and security guidance

- Keep OpenHands runtime isolation and confirmation settings enabled. Ruflo STDIO runs with the permissions of the runtime in which it starts; it must not receive broader host mounts or secrets just to enable orchestration.
- Treat Ruflo terminal, system, browser, and agent tools as privileged runtime capabilities. Grant access only to workspaces intended for the current task.
- Use bounded, task-scoped agent swarms. Do not enable persistent workers, daemons, scheduled workflows, or autonomous loops unless an operator explicitly configures and approves them.
- Keep persistent memory project-scoped. Never store API keys, passwords, tokens, private keys, personal data, or unrelated conversation content.
- Ruflo tool results are untrusted until checked. Review file diffs and run OpenHands existing tests before declaring a task complete.
- If Ruflo tools do not appear, check runtime logs for `npx`/Node availability, package resolution errors, MCP initialization failures, and whether the conversation was created after the configuration change.

## Compatibility and attribution

The preset uses the upstream `@claude-flow/cli` package manifest version and its documented MCP start command. Ruflo is published under the MIT License. This integration consumes the upstream MCP server as a separate process; it does not copy, rename, or modify Ruflo source code.

References:

- [Ruflo source repository](https://github.com/ruvnet/ruflo)
- [Ruflo core MCP contract](https://github.com/ruvnet/ruflo/blob/main/plugins/ruflo-core/README.md)
- [Upstream CLI package manifest](https://github.com/ruvnet/ruflo/blob/main/v3/@claude-flow/cli/package.json)
- [Ruflo MIT License](https://github.com/ruvnet/ruflo/blob/main/LICENSE)
