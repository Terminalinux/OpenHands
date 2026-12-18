import type { WorkItem } from "#/api/production/production.types";
import { templateTasks } from "../production/plan";
import type { Copy } from "./copy";

export type Brief = { goal: string; tasks: WorkItem[] };
export type Draft = Brief & { id: string; updated: number };
export type Intent =
  | { action: "plan"; brief?: Brief; file?: File }
  | {
      action:
        | "chat"
        | "settings"
        | "agents"
        | "repository"
        | "home"
        | "sessions";
    };
export interface SessionListItem {
  id: string;
  title: string;
  updated: string;
  repository?: string | null;
}
export const protocol = "openhands-studio/1";
export const storeName = "openhands.studio.drafts.v1";
export const limit = 256 * 1024 * 1024;

export function teamTemplates(c: Copy) {
  const task = (
    id: number,
    role: string,
    title: string,
    depends: number[],
    review = false,
  ): WorkItem => ({
    id,
    role,
    title,
    depends_on: depends,
    mode: review ? "review" : "edit",
  });
  return [
    {
      id: "feature",
      label: c.defaultTemplate,
      tasks: [
        task(1, c.developer, c.f1, []),
        task(2, c.qa, c.f2, [1]),
        task(3, c.reviewer, c.f3, [1, 2], true),
      ],
    },
    {
      id: "bug",
      label: c.reviewTemplate,
      tasks: [
        task(1, c.developer, c.b1, []),
        task(2, c.reviewer, c.b2, [1], true),
      ],
    },
    {
      id: "api",
      label: c.apiTemplate,
      tasks: [
        task(1, c.backend, c.a1, []),
        task(2, c.frontend, c.a2, [1]),
        task(3, c.qa, c.a3, [1, 2]),
        task(4, c.reviewer, c.a4, [1, 2, 3], true),
      ],
    },
  ];
}

export function sensitive(brief: Brief) {
  const values = [
    brief.goal,
    ...brief.tasks.flatMap((item) => [item.role, item.title]),
  ];
  return values.some((value) =>
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(gh[pousr]_|github_pat_|sk-(?:proj-)?|xox[bp]-|AKIA)[a-z0-9_-]{12,}|(?:bearer|basic)\s+[a-z0-9._~+/=-]{8,}|(?:password|passwd|api[_-]?key|access[_-]?key|secret|token|authorization)["']?\s*[:=]\s*["']?(?!\$)[^\s"']{4,}|https?:\/\/[^/\s@]+:[^/\s@]+@/i.test(
      value,
    ),
  );
}

// Only goals and a validated dependency graph can cross the boundary. Commands,
// approvals and model settings are always chosen inside the execution workspace.
export function parseBrief(value: unknown): Brief {
  if (
    !value ||
    typeof value !== "object" ||
    !("goal" in value) ||
    typeof value.goal !== "string" ||
    value.goal.length > 4000 ||
    !("tasks" in value) ||
    !Array.isArray(value.tasks)
  )
    throw Error("Invalid project");
  const brief = {
    goal: value.goal,
    tasks: value.tasks.length
      ? templateTasks({ version: 1, tasks: value.tasks })
      : [],
  };
  if (sensitive(brief)) throw Error("Sensitive data");
  return brief;
}
// An explicit recovery download is separate from the task-only template format.
export function saveBrief(brief: Brief) {
  const data = JSON.stringify(
    { format: protocol, ...parseBrief(brief) },
    null,
    2,
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  link.download = "openhands-draft.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function importBrief(file: File): Promise<Brief> {
  if (file.size > 131072) throw new Error("Invalid draft");
  const data = JSON.parse(await file.text());
  if (data?.format === protocol) return parseBrief(data);
  if (file.size > 65536) throw new Error("Invalid template");
  return parseBrief({ goal: "", tasks: templateTasks(data) });
}

export function decodeRequest(data: unknown): Intent | null {
  if (!data || typeof data !== "object" || !("action" in data)) return null;
  const { action } = data;
  if (action === "plan") {
    const file = "file" in data ? data.file : undefined;
    if (
      file !== undefined &&
      (!(file instanceof File) ||
        !file.size ||
        file.size > limit ||
        !/\.zip$/i.test(file.name))
    )
      return null;
    try {
      return {
        action,
        brief:
          "brief" in data && data.brief !== undefined
            ? parseBrief(data.brief)
            : undefined,
        file,
      };
    } catch {
      return null;
    }
  }
  if (
    action === "chat" ||
    action === "settings" ||
    action === "agents" ||
    action === "repository" ||
    action === "home" ||
    action === "sessions"
  )
    return { action };
  return null;
}
export function loadDrafts(): Draft[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storeName) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored
      .flatMap((d) => {
        if (
          !d ||
          typeof d.id !== "string" ||
          !Number.isFinite(d.updated) ||
          !Number.isFinite(new Date(d.updated).getTime())
        )
          return [];
        try {
          return [{ id: d.id, updated: d.updated, ...parseBrief(d) }];
        } catch {
          return [];
        }
      })
      .sort((a, b) => b.updated - a.updated);
  } catch {
    return [];
  }
}
export function formatSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KiB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MiB`;
}
