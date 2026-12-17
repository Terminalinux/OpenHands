# Production plans in OpenHands

[Русская инструкция](production-plans.ru.md) · [Design and comparison with Ruflo](production-plan.md) · [Optional Ruflo MCP](ruflo.md)

This feature runs in the OSS 0.62 web application, inside a live **V0 CodeAct conversation with Docker**. It uses the model selected in OpenHands. Normal chats continue to use the original agent. The owner of a workspace must explicitly approve a plan before any specialist runs. The optional Ruflo connection is independent.

## Run a project

1. Open an existing project conversation, or connect a repository and branch on the home screen. Choose **Team** in the conversation toolbar. **Create a plan** on the home screen opens a fresh sandbox.
2. Describe observable acceptance criteria. **Draft with AI** makes one planning request while the task list is empty. Alternatively add the tasks yourself or import a version 1 JSON template. Review each deliverable, role and dependency. A role is an instruction for a separate CodeAct instance. The permissions menu limits what that instance can do.
3. Give implementation tasks **Edit files** access. Include the test code in those deliverables. A **Read-only review** can inspect files and request corrections. Add dependencies to pass specific summaries to downstream workers. Click a node in the dependency map to inspect it. The queue selects the first ready task in display order. A conversation has a single writer to prevent conflicting edits in its shared checkout.
4. Enter a trusted command that covers the entire project, for example `npm ci && npm run lint && npm test && npm run build` for a repository with those scripts. It runs from the project directory inside the sandbox, in a fresh Bash process with `-e` and `pipefail`. Use a noninteractive command that returns nonzero on failure. The allowed timeout is 10–1,800 seconds. The model cannot submit or change these commands.
5. For a real release, enable **Include deployment**. Set the deployment command and a check of the actual target, for example `./ops/release.sh` and `curl --fail --silent --show-error "$RELEASE_URL/health"` if those resources exist. Check that the post-release command identifies the intended build, not just a healthy older service. Configure least-privilege credentials via your release system. Never put tokens in text fields.
6. Select **Approve and start plan**. Track progress, changes and actual tool results in **Team**, **Changes**, **Terminal** and chat. Open **Timeline** for elapsed time, per-task activity, event IDs, retries and command exit codes. Token usage, iteration limits and provider-reported costs cover the conversation. Unavailable costs are omitted.
7. Inspect the actual changes before approving publication in chat. Approval is tied to the pending event. Rejecting it blocks progress. A failed post-deployment check can be retried independently. An interrupted or timed-out release with no conclusive result requires manual inspection of the target. Nothing performs an automatic rollback.

## Import a project from ZIP

Choose **Create a plan** and wait for the sandbox. In **Team**, select **Import project ZIP** before drafting or starting a plan. The button is available in a new Docker session with no selected Git repository. Administrators can disable ZIP import by restricting upload types. The smaller of the configured file limit and 256 MiB applies. An upload is scoped to the owner of the conversation and does not run code or publish anything. A fresh conversation is required for a second project.

Use a trusted archive without secrets. Use stored or deflated files, with no encryption, ZIP64 or split volumes. The server limits expanded files to 512 MiB, the directory index to 8 MiB and the entry count to 30,000. Unsafe paths and collisions are rejected. The server omits links, special files, repository metadata, dependency directories such as `node_modules` and `.venv`, and common credential paths. Filtering by name cannot detect arbitrary credentials inside source code.

The original ZIP is temporary. The displayed SHA-256 refers to those original bytes. Check the file and exclusion counts. OpenHands constructs a new directory of regular files inside the sandbox and removes one common outer directory when present. Specialists and final commands use that project directory as their root. The **Code** tab can inspect files from the workspace root. Keep a separate copy or commit reviewed changes before deleting the conversation.

## Interpreting evidence

| State | What has happened |
| --- | --- |
| Draft | No worker or command has run for this draft. |
| Running | An approved graph is being executed under the controller's existing budget and iteration limits. |
| Paused | No new work will be dispatched. A tool already in progress may finish. A restarted session must be resumed explicitly. |
| Blocked | A person must inspect the failed step. The panel shows the reason and applicable controls. |
| Cancelled | The rest of the plan was cancelled. Any changes and external side effects remain. |
| Verified | Every implementation task produced a runtime diff, each review read a file, the workers reported completion and the operator's final check returned zero. |
| Deployed | Verification, explicitly approved publication and the target check all returned zero in that order. |

These labels attest to observed results. The coverage of the commands, external deployment state and fitness for use still depend on the operator's acceptance criteria. An incomplete test command can miss defects. Use a release process that verifies release identity and rejects a dirty or unexpected build. Avoid concurrent manual changes to a workspace while its plan runs.

A specialist can use the editor and report an outcome. The coordinator filters decoded tools as well as their model-facing schemas. There are no model-triggered shell, MCP, browser or notebook calls inside an assignment. Read-only review findings trigger a repair followed by a fresh review. A failed final check can trigger a repair followed by the entire check again. Both use the same limit of 0–3 automatic repairs. Approval rejections, environment problems and exhausted budgets stop further dispatch. **Retry** is an explicit operator decision and can extend a reached controller limit through the native OpenHands flow. A failed release needs a new verification and approval before it can be attempted again.

The workspace path restriction is a lexical guard. Docker remains the isolation boundary. Do not mount sensitive directories, the Docker socket, or other projects in a sandbox. Running a project command can execute code from the repository, including code just written by the agents. Grant capabilities accordingly. Use trusted projects and scoped, short-lived credentials.

## Memory and reuse

To start with a reviewable three-task plan, download the [English](templates/production.en.json) or [Russian](templates/production.ru.json) template using **Download raw file** in GitHub. Connect the project, open **Team** and choose **Import template**. This replaces the editable task list. The developer implements the feature, the quality engineer writes acceptance scenarios without running commands, and the reviewer inspects both. Add a goal, a project-wide final check and any release commands before approval. The template contains no commands or authorizations.

**Memory** stores up to 12 operator-written notes of 800 characters each in the conversation's existing state. The bookmark on an event records a reference and opens an empty note. Planning and subsequent assignments receive the saved notes. Removing a note affects future prompts. It cannot revoke a provider request already sent. Common credentials and configured secret values are rejected as a precaution. Never rely on pattern matching to detect every secret.

Templates download only task IDs, roles, deliverables, permissions and dependency edges. Review these strings before sharing. Imports have a 64 KiB limit. Goals, commands, decisions, memory and run state are excluded. The panel tracks one current plan per conversation. Earlier tool events remain in the conversation history when you start a new plan.

## Installation

Use Python 3.12, Poetry, Node 22, npm 10.5.0, Docker and the committed lockfiles. See [Development](../../Development.md). Run from the repository root.

```sh
poetry install --with dev,test,runtime
(cd frontend && npm ci && npm run build)
export ENABLE_V1=0
export RUNTIME=docker
export SANDBOX_RUNTIME_CONTAINER_IMAGE=ghcr.io/openhands/runtime:0.62-nikolaik
export SANDBOX_RUNTIME_BINDING_ADDRESS=127.0.0.1
export INIT_GIT_IN_EMPTY_WORKSPACE=true
export DISABLE_ANALYTICS=true
poetry run uvicorn openhands.server.listen:app --host 127.0.0.1 --port 3000
```

Open the local server and configure a tool-capable model. Keep the standard editor, shell and finish tools enabled. The OSS service is single-user. Keep it private behind authentication. Run one API process with the standalone conversation manager. Set `PERMITTED_CORS_ORIGINS` to the exact permitted origins for HTTP and Socket.IO. To disable the feature set `ENABLE_PRODUCTION_PLANS=false`. The server exposes the UI capability only for eligible OSS Docker installations. CLI, replay and V1 do not run the coordinator.

### Local model option

For a machine without a hosted model key, install a trusted llama.cpp server and a compatible instruct GGUF with tool calling. The optional launcher takes care of a random local bearer token, owner-readable state, model endpoint and server lifecycle. It preserves existing user settings. The API and model bind to loopback by default.

```sh
poetry run python scripts/serve_production.py \
  --state-dir /absolute/private/openhands-state \
  --llama-server /absolute/path/to/llama-server \
  --model /absolute/path/to/Qwen3-4B-Instruct-2507-Q4_K_M.gguf \
  --image ghcr.io/openhands/runtime:0.62-nikolaik
```

Use `--private-origin https://your-authenticated-host.example` only behind an access-controlled proxy that supports WebSockets. This binds the application to all interfaces. The model stays on loopback. The launcher opts into separate Docker workspace volumes and removal of stopped containers. Files in `/workspace` persist across session restarts. System-level package installations outside the workspace are ephemeral. Deleting a conversation also deletes its managed workspace volume. Back up work in Git or export files first. `--volumes-file` accepts a comma-separated list of read-only Docker mounts for shared dependencies. A local CA bundle can be supplied via `--ca-bundle`.

### Private single-port installations

The launcher uses the normal VS Code integration on a local installation. When `--private-origin` or a read-only dependency volume file is set, it sets `SANDBOX_ENABLE_VSCODE=false`. The **Code** tab then lists the workspace and opens source files read-only using OpenHands' existing file routes. Opening a file never renders its HTML. Use **Changes** for diffs and the conversation menu to download the workspace. Hosted access to an application on another port still requires separate forwarding.

For managed Docker installations the launcher respects the existing Docker client configuration. `--ca-bundle /etc/ssl/certs/ca-certificates.crt` mounts the host's combined trust bundle read-only. `--volumes-file` is optional and takes a comma-separated list of read-only mounts for image dependencies already present on the Docker host. It is unnecessary with the official image above. Keep application state, model files and credentials outside the source tree. The local provider requires a llama.cpp build with the chat template, API key file, flash attention and Q8 cache options in the launcher.

The launcher starts a single loopback model process and a single OpenHands web process. The default provider is configured only when creating the settings file. Changing the model or endpoint later requires updating LLM settings in the UI. The local provider has one inference slot. Multiple sessions can wait for that slot. If a deployment command is still running when a server restarts, inspect the target before starting another release. Workspace volumes persist files, while a process started during a deployment cannot survive the destruction of its container.

## API and storage

- `GET /api/production` lists the caller's live plans without starting sandboxes.
- `GET /api/conversations/{id}/production` returns the record, model, directory, agent state, session metrics and allowed operations.
- `POST /api/conversations/{id}/production` takes the displayed revision plus one of `plan`, `start`, `pause`, `resume`, `cancel`, `retry`, `remember` or `forget`. A conflict returns 409. Reload and inspect the latest state before submitting again. Deploy approvals use OpenHands' standard event channel.
- `POST /api/conversations/{id}/production/project` accepts an `application/zip` chunk up to 4 MiB. Supply the displayed `revision`, a per-upload random 32-character lowercase hexadecimal `token`, the byte `offset` and the full byte count `total` as query parameters. Send in order from offset zero. A successful partial upload returns JSON null. The final response is the updated snapshot. Restart from offset zero after interruption.
- The controller checkpoints a bounded journal and plan in `State.extra_data` under `production_plan_v1`. The normal EventStream holds the actual file actions and command outputs. There is no parallel provider, worker service or cross-project memory database.

See [the typed contract](../../frontend/src/api/production/production.types.ts), [coordinator](../../openhands/controller/production/coordinator.py) and [regression tests](../../tests/unit/controller/test_production.py).
