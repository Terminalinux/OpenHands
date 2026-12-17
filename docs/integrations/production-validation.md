# Production plan implementation report

The target is the OSS OpenHands 0.62 fork. See the [source audit](production-plan.md) for the exact baselines, upstream ownership boundaries and rejected alternatives. [Operating instructions](production-plans.md) cover settings, permissions and the API.

## Changes and rationale

| Problem in the fork | Idea adapted from Ruflo | What now runs in OpenHands |
| --- | --- | --- |
| Delegating work did not give a conversation an enforceable dependency graph. | Workflow graphs, roles and handoffs | [Models](../../openhands/controller/production/models.py) reject duplicate, missing and cyclic dependencies. The [coordinator](../../openhands/controller/production/coordinator.py) selects ready work and creates [scoped CodeAct specialists](../../openhands/controller/production/specialist.py). A shared workspace has one writer at a time. A reviewer gets the read tool and can request changes. |
| Task messages alone could indicate progress without a checked deliverable. | Runtime-backed completion and bounded recovery | The [run state machine](../../openhands/controller/production/run.py) requires editor evidence, successful command results and, when requested, a separate post-release result. A failed acceptance check supplies a bounded error excerpt to a repair worker. A retry after a failed post-release check only checks the target again. |
| Useful decisions were buried in chat history. | Scoped memory with provenance | The [journal and notes UI](../../frontend/src/components/features/production/journal.tsx) lets the operator cite an actual event, retain a small project note across plans in the same conversation, or remove it from future assignments. [Text checks](../../openhands/controller/production/policy.py) filter likely credentials. A template shares only the task graph. |
| Approval and tool state were hard to correlate across tasks. | Event projections, explicit trust boundaries | [Plan routes](../../openhands/server/routes/production.py) validate the caller and revision. The [controller](../../openhands/controller/agent_controller.py) reuses its own action stream and risk checks. The [socket](../../openhands/server/session/session.py) accepts only a decision for the outstanding action while a plan is active. An uncertain deployment is blocked for inspection. |
| Operators had to open each chat to see progress. | A live view of coordinated work | [Home](../../frontend/src/components/features/production/production-home.tsx) lists real open sessions. [Team](../../frontend/src/routes/production-tab.tsx) combines the task graph, timeline, handoffs, approvals, limits, tokens, costs when known and final commands. It works at desktop and phone widths. |
| Short-lived sandboxes could lose the working tree. | Restartable work with explicit checkpoints | [Docker runtime](../../openhands/runtime/impl/docker/docker_runtime.py) optionally allocates a labelled workspace volume per conversation. Controller state stays in OpenHands storage. The [private launcher](../../scripts/serve_production.py) enables this option and runs a local authenticated model endpoint. |

### Project files and navigation

[Project import](../../frontend/src/components/features/production/project-archive.tsx) sends ZIPs in 4 MiB chunks to a conversation owned by the caller. The [archive reader](../../openhands/controller/production/project.py) validates the index, paths, size and file contents and constructs a fresh tree for Docker. The original archive is never unpacked on the host. A project folder, SHA-256 and file counts persist with the conversation. Final commands use this folder. [Workspace files](../../frontend/src/components/features/production/workspace-files.tsx) provides source inspection on private single-port installations.

The home screen retains the existing repository, chat and history actions. The [conversation store](../../frontend/src/state/conversation-store.ts) no longer seeds an unrelated demonstration plan. The [tab bar](../../frontend/src/components/features/conversation/conversation-tabs/conversation-tabs.tsx) exposes a single button for each tab. The layout uses shared styles in the root bundle because navigating from Home to Team can unload route-specific CSS. The tab content uses localized strings and supports switching between light and dark.

The PR's optional Ruflo MCP preset continues to use the pinned npm package. The plan coordinator is native to OpenHands. It does not require a separate Ruflo installation or send projects to another coordination service.

## Browser and runtime evidence

Chromium loaded the built React client against the Python server, using a real Qwen3 4B Instruct model through llama.cpp and a Docker runtime derived from `ghcr.io/openhands/runtime:0.62-nikolaik`. The first four scenarios used disposable files in one isolated test conversation. Event numbers refer to that conversation.

1. **Draft, implement, review and release.** The model produced an editable two-task proposal. The operator approved it. The developer created `hello.py` (event 15), then the reviewer read it (20). Only then did `test "$(python3 hello.py)" = hello` run (23, exit 0). The release file was absent while approval 25 was outstanding. After a browser confirmation, the deployment copied the file to `/tmp/release` (29, exit 0). The check executed that copy from the release directory (32, exit 0). The source and destination matched. The final status was **Deployed**. This exercise used a sandbox-local target.
2. **Repair.** The assignment deliberately produced `ready` in lowercase. The project check required `READY` and returned exit 1 (45). The coordinator assigned a repair. The worker changed the script (47), the original check ran again (50, exit 0), and the plan ended **Verified**. No deployment was configured.
3. **Controls.** A note citing event 15 survived the next plan. A synthetic credential in a note was rejected. Pausing during inference prevented the delayed edit from being published. The home overview showed the paused assignment, actual counts and session tokens. The plan was inspected at 1400 × 920 and 390 × 844 in dark and light modes.
4. **Restart and handoff recovery.** The API, model and container were stopped. A new runtime reopened the workspace with the first two scripts, note and paused plan. The user resumed it. A new file was created (67), but the small model initially failed to report its outcome. The revised worker distinguishes missing evidence from an invalid handoff. On explicit retry the model read the persisted file (97), attempted a redundant replacement that the editor refused (99), then inspected it again (101). After a correction it reported the work (103). The only accepted edit remained event 67. The complete command returned 0 (105). The run reached **Verified**.

5. **Project import and end-to-end acceptance.** A separate conversation rejected a ZIP with a parent path (HTTP 422). Chromium then sent a 34,603,752-byte example ZIP in nine chunks. The archive hash matched and the three expected files were writable by the sandbox user. The import omitted `.env` and Git metadata. In the new directory, the developer changed the return value from 1 to 42 (11) and the reviewer read the implementation (15). Both workers recovered from an invalid handoff with a correction. A single final command checked the Python value, its type and the SHA-256 of a 33 MiB binary asset (19, exit 0). The run reached **Verified**.

## Validation environment and commands

The validation used Python 3.12, Poetry 2.1.3, Node.js 22.22, npm 10.5.0, Chromium, Docker and two test workers. The model was Qwen3-4B-Instruct-2507 Q4_K_M served by llama.cpp b12903. The tests ran after integrating the UI, controller, persistence and runtime changes. No paid inference endpoint or production account was used.

| Command or scenario | Result |
| --- | --- |
| `poetry install --with dev,test,runtime`, `cd frontend && npm ci` | The existing lockfiles installed successfully. No new application dependency. |
| `poetry run pre-commit run --config dev_config/python/.pre-commit-config.yaml` | Passed, including Ruff, formatting and mypy over the Python package. |
| `poetry run pytest --forked -n 2 -q tests/unit --tb=short --durations=15` | 1,889 passed, 3 skipped. Includes the controller, API, runtime, archive and legacy chat tests. The repository skips two flaky tests and one circular import check for absent source paths. |
| `cd frontend && npm run check-translation-completeness` | All keys complete across 14 locales. |
| `cd frontend && npm run lint` | Type generation, TypeScript, ESLint and Prettier passed. Three existing console warnings in `src/utils/reo.ts`. |
| `cd frontend && npm run build` | Successful SPA production build. Vite warned about bundle size. This fork has no `build:lib` script. |
| `cd frontend && npm test -- --maxWorkers=2 --minWorkers=1 --testTimeout=20000 --hookTimeout=20000` | 643 passed, 25 skipped, 22 todo. Two suites skipped. The run used the default and JSON reporters. |
| `OH_PRODUCTION_E2E_PORT=3000 OH_E2E_CHROMIUM=/usr/bin/chromium poetry run pytest -q tests/e2e/test_production_workspace.py --tb=short` | 1 passed against the installed service in 60.28 seconds. Covered navigation without reloading, a single accessible Team control, panel styling, failed and successful ZIPs, draft preservation, file reading, note storage, phone width and clean removal of the test conversation. |
| Chromium via Playwright against the built application | Real session creation, generation, manual approval, specialist handoff, editor, final checks, recovery, release confirmation, restart, file browsing and notes. |

The final production bundle served the same HTML as the build output. The application, config, plans API and Socket.IO handshake returned HTTP 200 through the computer's non-loopback interface. The private origin was allowed. The loopback inference service returned HTTP 401 without credentials and HTTP 200 with its own private key. The single-port launcher was registered for restart when the computer wakes.

The Docker host uses the VFS storage driver. To fit the local disk, the runtime was derived from the official Linux amd64 image at `sha256:be044585280a14d60fab68a25ec1882b228792ac06585b1b016983ac7003847c`. Its shared dependencies use read-only named volumes. The two Buildx test bases, `php:latest` and `nikolaik/python-nodejs:python3.12-nodejs22`, used local single-layer imports of the upstream filesystems and image configuration. The tests ran actual Docker builds. Tests used a separate temporary home, Git automatic maintenance disabled during fixture copying and `SU_TO_USER=false` inside the test environment. The installed application uses its own private state.

**MCP checks.** The standard `fetch` MCP server initially failed behind the sandbox network proxy. After opting into filtered proxy and CA forwarding, the runtime installed its dependencies and connected. In an isolated non-root Docker container with npm lifecycle scripts disabled, `npx -y --package=@claude-flow/cli@3.88.0 claude-flow mcp start` completed a real STDIO `initialize` handshake and returned 400 entries to `tools/list`. This checks package startup and discovery only. No advertised tools were invoked. Enabling all of them can exceed a compact model's context or provider tool limit. The integration stays optional.

## Operational limits

- The agent workflow is available in local OSS V0 Docker sessions with the standard CodeAct tools. The SDK-based V1 route, SaaS, CLI, other runtimes and replay remain outside this feature.
- Completion means that the specified evidence exists. Commands and acceptance criteria determine what was actually verified. A release to an external service requires that service's target, credentials, trusted release procedure and operator confirmation.
- Specialists run sequentially in the same project. There is no extra distributed scheduler, voting quorum, autonomous background dispatch, cross-project memory or model training. Budget, step, repair and timeout limits remain active.
- Docker is the isolation boundary. The editor restricts lexical paths. Do not grant secrets to an untrusted repository. The private server requires a protected network boundary and should never be placed directly on the public internet.
- This is an owner-only application on a cloud computer. The checks cover the actual app listener. Authentication at the hosted gateway still depends on the owner's session. No external release was attempted.
- The sample deployment uses CPU inference. A model call can take a minute or more under load. A larger provider can be configured in OpenHands.
