import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { server } from "#/mocks/node";
import ProductionTab from "#/routes/production-tab";
import { useConversationStore } from "#/state/conversation-store";
import { ProductionSnapshot } from "#/api/production/production.types";
import { AgentState } from "#/types/agent-state";
import { WorkspaceFiles } from "#/components/features/production/workspace-files";
import { PlanEditor } from "#/components/features/production/plan-editor";
import {
  addTask,
  emptyPlan,
  hasCycle,
  readTemplate,
  removeTask,
} from "#/components/features/production/plan";
import { layoutGraph } from "#/components/features/production/dependency-map";

const tasks = [
  {
    id: 8,
    title: "Implement parser",
    role: "Backend",
    mode: "edit" as const,
    depends_on: [],
  },
  {
    id: 3,
    title: "Review parser",
    role: "Reviewer",
    mode: "review" as const,
    depends_on: [8],
  },
];

const baseline: ProductionSnapshot = {
  model: "local-model",
  workspace: "/workspace",
  agent_state: AgentState.AWAITING_USER_INPUT,
  record: {
    status: "idle",
    phase: "work",
    current_id: null,
    revision: 9,
    plan: null,
    progress: {},
    repairs: 0,
    reason: "",
    journal: [],
    notes: [],
    started_at: null,
    ended_at: null,
  },
  actions: ["plan", "start", "remember"],
  iteration: 0,
  limit: 80,
  cost: null,
  tokens: null,
};

function mount(snapshot: ProductionSnapshot = baseline) {
  let current = snapshot;
  const onCommand = vi.fn();
  const path = "*/api/conversations/demo/production";
  server.use(
    http.get(path, () => HttpResponse.json(current)),
    http.post(path, async ({ request }) => {
      const data = (await request.json()) as {
        revision: number;
        action: string;
        plan: ProductionSnapshot["record"]["plan"];
      };
      onCommand(data);
      current = {
        ...current,
        record: {
          ...current.record,
          status: "running",
          revision: data.revision + 1,
          plan: data.plan,
          progress: {
            1: { status: "running", attempts: 1, summary: "", evidence: [] },
          },
        },
        agent_state: AgentState.RUNNING,
        actions: ["pause", "cancel", "remember"],
      };
      return HttpResponse.json(current);
    }),
  );
  useConversationStore.setState({
    selectedTab: "production",
    isRightPanelShown: true,
  });
  const Stub = createRoutesStub([
    { path: "/conversations/:conversationId", Component: ProductionTab },
  ]);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <Stub initialEntries={["/conversations/demo"]} />
    </QueryClientProvider>,
  );
  return onCommand;
}

describe("Production plan", () => {
  it("uses dependency edges even if the accepted order is reversed", () => {
    const graph = layoutGraph([...tasks].reverse());
    expect(graph.map((node) => node.item.id)).toEqual([8, 3]);
    expect(graph[1].x).toBeGreaterThan(graph[0].x);
    expect(addTask(tasks, "edit", "Engineer")[2].id).toBe(9);
    expect(removeTask(tasks, 8)[0].depends_on).toHaveLength(0);
    const cyclic = [{ ...tasks[0], depends_on: [3] }, tasks[1]];
    expect(hasCycle(cyclic)).toBe(true);
    expect(layoutGraph(cyclic)).toEqual([]);
  });

  it("imports only tasks and rejects unknown dependencies and oversized files", async () => {
    const file = (value: unknown) =>
      ({ size: 200, text: async () => JSON.stringify(value) }) as File;
    expect(
      await readTemplate(
        file({
          version: 1,
          verify: "invalid",
          deploy: "never",
          tasks: [{ ...tasks[0], command: "invalid" }],
        }),
      ),
    ).toEqual([tasks[0]]);
    await expect(
      readTemplate(file({ version: 1, tasks: [tasks[1]] })),
    ).rejects.toThrow();
    await expect(readTemplate({ size: 65537 } as File)).rejects.toThrow();
  });

  it("imports a project archive without starting a plan or losing the form", async () => {
    const sent = mount({ ...baseline, import_limit_mb: 2 });
    const user = userEvent.setup();
    const chooser = await screen.findByLabelText("PRODUCTION$PROJECT_ZIP");
    await user.type(screen.getByLabelText("PRODUCTION$GOAL"), "Existing code");
    await user.upload(chooser, new File([], "empty.zip"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "PRODUCTION$ZIP_SIZE",
    );
    const path = "*/api/conversations/demo/production";
    const project = {
      folder: "project-000000000001",
      sha256: "a".repeat(64),
      files: 8,
      excluded: 1,
    };
    const uploaded = {
      ...baseline,
      workspace: `/workspace/${project.folder}`,
      record: { ...baseline.record, revision: 10, project },
    };
    const upload = vi.fn();
    server.use(
      http.post(`${path}/project`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        upload(
          params.get("revision"),
          params.get("offset"),
          params.get("total"),
          request.headers.get("content-type"),
        );
        return HttpResponse.json(uploaded);
      }),
      http.get(path, () => HttpResponse.json(uploaded)),
    );
    await user.upload(
      chooser,
      new File(["zip"], "source.zip", { type: "application/zip" }),
    );
    expect(await screen.findByText(project.folder)).toBeInTheDocument();
    expect(upload).toHaveBeenCalledWith("9", "0", "3", "application/zip");
    expect(screen.getByLabelText("PRODUCTION$GOAL")).toHaveValue(
      "Existing code",
    );
    expect(sent).not.toHaveBeenCalled();
  });

  it("starts only an approved plan and sends a revision through the real API hook", async () => {
    const sent = mount();
    const user = userEvent.setup();
    expect(await screen.findByText("local-model")).toBeInTheDocument();
    await user.type(screen.getByLabelText("PRODUCTION$GOAL"), "Parse logs");
    await user.click(screen.getByText("PRODUCTION$ADD"));
    await user.type(
      screen.getByLabelText("PRODUCTION$DELIVERABLE"),
      "Implement parser",
    );
    await user.click(screen.getByText("PRODUCTION$HISTORY"));
    await user.click(screen.getByText("COMMON$PLAN"));
    expect(screen.getByLabelText("PRODUCTION$GOAL")).toHaveValue("Parse logs");
    expect(screen.getByText("PRODUCTION$START")).toBeDisabled();
    await user.type(screen.getByLabelText("PRODUCTION$VERIFY"), "npm test");
    await user.click(screen.getByText("PRODUCTION$RELEASE"));
    expect(screen.getByText("PRODUCTION$START")).toBeDisabled();
    await user.type(screen.getByLabelText("PRODUCTION$DEPLOY"), "./deploy");
    await user.click(screen.getByText("PRODUCTION$RELEASE"));
    await user.click(screen.getByText("PRODUCTION$START"));
    await waitFor(() =>
      expect(sent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "start",
          revision: 9,
          plan: expect.objectContaining({
            goal: "Parse logs",
            deploy: "",
            smoke: "",
            verify: "npm test",
          }),
        }),
      ),
    );
    await user.click(await screen.findByText("PRODUCTION$CANCEL"));
    expect(sent).toHaveBeenCalledTimes(1);
    await user.click(screen.getByText("PRODUCTION$BACK"));
    expect(screen.getByText("PRODUCTION$PAUSE")).toBeInTheDocument();
  });

  it("shows observed exits and pending decisions without inventing a cost", async () => {
    mount({
      ...baseline,
      agent_state: AgentState.AWAITING_USER_CONFIRMATION,
      actions: ["cancel", "remember"],
      record: {
        ...baseline.record,
        status: "running",
        phase: "deploy",
        plan: {
          ...emptyPlan(),
          goal: "Parse logs",
          tasks,
          verify: "pytest",
          deploy: "deploy",
          smoke: "check",
        },
        journal: [
          {
            kind: "verify",
            task_id: null,
            at: "2026-02-01T10:00:00Z",
            detail: "",
            event_id: 33,
            exit_code: 0,
          },
        ],
        progress: Object.fromEntries(
          tasks.map((item) => [
            item.id,
            {
              status: "done",
              attempts: 1,
              summary: item.title,
              evidence: [item.id],
            },
          ]),
        ),
      },
    });
    expect(
      await screen.findByRole("button", { name: "PRODUCTION$APPROVAL" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "AGENT_STATUS$WAITING_FOR_USER_CONFIRMATION",
    );
    expect(screen.getByText(/#33/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByText("PRODUCTION$HISTORY"));
    expect(screen.queryByText(/\$0\.00/)).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "PRODUCTION$REMEMBER" }),
    );
    expect(
      screen.getByRole("button", { name: /#33 · PRODUCTION\$REMOVE/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("PRODUCTION$NOTE")).toHaveValue("");
  });

  it("browses the sandbox through the conversation API without executing file contents", async () => {
    const read = vi.fn();
    const base = "*/api/conversations/demo";
    const source = '<script>alert("example")</script>';
    server.use(
      http.get(`${base}/list-files`, ({ request }) => {
        const path = new URL(request.url).searchParams.get("path");
        return HttpResponse.json(path ? ["src/hello.html"] : ["src/"]);
      }),
      http.get(`${base}/select-file`, ({ request }) => {
        read(new URL(request.url).searchParams.get("file"));
        return HttpResponse.json({ code: source });
      }),
    );
    useConversationStore.setState({
      selectedTab: "vscode",
      isRightPanelShown: true,
    });
    const Stub = createRoutesStub([
      { path: "/conversations/:conversationId", Component: WorkspaceFiles },
    ]);
    const user = userEvent.setup();
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <Stub initialEntries={["/conversations/demo"]} />
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "src/" }));
    await user.click(await screen.findByRole("button", { name: "hello.html" }));
    expect(await screen.findByText(source)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(read).toHaveBeenCalledWith("src/hello.html");
    await user.click(screen.getByRole("button", { name: "PRODUCTION$BACK" }));
    expect(
      await screen.findByRole("button", { name: "hello.html" }),
    ).toBeInTheDocument();
  });

  it("prevents read-only plans from claiming implementation", () => {
    render(
      <PlanEditor
        initial={{
          ...emptyPlan(),
          verify: "npm test",
          goal: "Review",
          tasks: [{ ...tasks[1], depends_on: [] }],
        }}
        canPlan
        disabled={false}
        submit={vi.fn()}
      />,
    );
    expect(screen.getByText("PRODUCTION$NEED_EDITOR")).toBeInTheDocument();
    expect(screen.getByText("PRODUCTION$START")).toBeDisabled();
  });
});
