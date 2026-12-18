import {
  ProductionPlan,
  ProductionRecord,
  WorkItem,
} from "#/api/production/production.types";

// Both the list and the graph must describe the same dependency and pause state.
export function assignmentState(item: WorkItem, record: ProductionRecord) {
  const waiting = item.depends_on.filter(
    (id) => record.progress[id]?.status !== "done",
  );
  const status = record.progress[item.id]?.status;
  if (status === "running" && record.status === "paused")
    return { status: "paused", waiting };
  if (status === "queued" && waiting.length)
    return { status: "waiting", waiting };
  return { status, waiting };
}

export const emptyPlan = (): ProductionPlan => ({
  goal: "",
  tasks: [],
  verify: "",
  deploy: "",
  smoke: "",
  max_repairs: 1,
  timeout: 600,
});

export function addTask(
  tasks: WorkItem[],
  mode: WorkItem["mode"],
  role: string,
) {
  const used = new Set(tasks.map((item) => item.id));
  let id = Math.max(0, ...used) + 1;
  if (id > 9999) {
    id = 1;
    while (used.has(id)) id += 1;
  }
  return [
    ...tasks,
    {
      id,
      role,
      mode,
      title: "",
      depends_on: tasks.length ? [tasks[tasks.length - 1].id] : [],
    },
  ];
}

export function removeTask(tasks: WorkItem[], id: number) {
  return tasks
    .filter((item) => item.id !== id)
    .map((item) => ({
      ...item,
      depends_on: item.depends_on.filter((dep) => dep !== id),
    }));
}

export function hasCycle(tasks: WorkItem[]) {
  const seen = new Set<number>();
  const stack = new Set<number>();
  const byId = new Map(tasks.map((item) => [item.id, item]));
  const visit = (id: number): boolean => {
    if (stack.has(id)) return true;
    if (seen.has(id)) return false;
    const task = byId.get(id);
    if (!task) return true;
    stack.add(id);
    if (task.depends_on.some(visit)) return true;
    stack.delete(id);
    seen.add(id);
    return false;
  };
  return tasks.some((task) => visit(task.id));
}

// Share only the graph. Commands, approvals, notes, run data and the previous goal stay behind.
export function downloadTemplate(plan: ProductionPlan) {
  const data = JSON.stringify({ version: 1, tasks: plan.tasks }, null, 2);
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "viaib-plan.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function templateTasks(value: {
  version?: number;
  tasks?: unknown;
}): WorkItem[] {
  const invalid = new Error("Invalid template");
  if (
    value?.version !== 1 ||
    !Array.isArray(value.tasks) ||
    !value.tasks.length ||
    value.tasks.length > 16
  )
    throw invalid;
  const tasks: WorkItem[] = value.tasks.map((item: WorkItem) => {
    if (
      !Number.isSafeInteger(item.id) ||
      item.id < 1 ||
      item.id > 9999 ||
      !["edit", "review"].includes(item.mode) ||
      typeof item.title !== "string" ||
      !item.title.trim() ||
      item.title.length > 600 ||
      typeof item.role !== "string" ||
      !item.role.trim() ||
      item.role.length > 64 ||
      !Array.isArray(item.depends_on) ||
      !item.depends_on.every(Number.isSafeInteger) ||
      new Set(item.depends_on).size !== item.depends_on.length
    )
      throw invalid;
    const { id, title, role, mode } = item;
    return { id, title, role, mode, depends_on: item.depends_on };
  });
  if (
    new Set(tasks.map((task) => task.id)).size !== tasks.length ||
    hasCycle(tasks)
  )
    throw invalid;
  return tasks;
}

export async function readTemplate(file: File): Promise<WorkItem[]> {
  const invalid = new Error("Invalid template");
  if (file.size > 65536) throw invalid;
  return templateTasks(JSON.parse(await file.text()));
}
