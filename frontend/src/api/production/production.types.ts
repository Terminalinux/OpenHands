import { AgentState } from "#/types/agent-state";

export interface WorkItem {
  id: number;
  role: string;
  title: string;
  mode: "edit" | "review";
  depends_on: number[];
}

export interface ProductionPlan {
  goal: string;
  tasks: WorkItem[];
  verify: string;
  deploy: string;
  smoke: string;
  max_repairs: number;
  timeout: number;
}

export type RunStatus =
  | "idle"
  | "planning"
  | "draft"
  | "running"
  | "paused"
  | "blocked"
  | "cancelled"
  | "verified"
  | "deployed";
export type RunPhase =
  | "planning"
  | "work"
  | "repair"
  | "verify"
  | "deploy"
  | "smoke"
  | "complete";

export interface TaskProgress {
  status: "queued" | "running" | "done" | "blocked" | "cancelled";
  attempts: number;
  summary: string;
  evidence: number[];
}

export interface JournalEntry {
  kind: string;
  at: string;
  task_id: number | null;
  detail: string;
  event_id: number | null;
  exit_code: number | null;
}

export interface ProductionNote {
  id: string;
  text: string;
  at: string;
  event_id: number | null;
}

export interface ProductionRecord {
  project?: {
    folder: string;
    sha256: string;
    files: number;
    excluded: number;
  } | null;
  revision: number;
  status: RunStatus;
  phase: RunPhase;
  plan: ProductionPlan | null;
  current_id: number | null;
  progress: Record<number, TaskProgress>;
  repairs: number;
  reason: string;
  journal: JournalEntry[];
  notes: ProductionNote[];
  started_at: string | null;
  ended_at: string | null;
}

export type ProductionCommand =
  | { action: "plan"; goal: string }
  | { action: "start"; plan: ProductionPlan }
  | { action: "pause" | "resume" | "cancel" }
  | { action: "retry"; role?: string }
  | { action: "remember"; text: string; event_id?: number }
  | { action: "forget"; note_id: string };

export interface ProductionSnapshot {
  import_limit_mb?: number | null;
  record: ProductionRecord;
  agent_state: AgentState;
  model: string;
  workspace: string;
  iteration: number;
  limit: number;
  tokens: number | null;
  cost: number | null;
  actions: ProductionCommand["action"][];
}

export interface RunOverview {
  conversation_id: string;
  goal: string;
  status: RunStatus;
  agent_state: AgentState;
  role: string;
  task: string;
  done: number;
  total: number;
  phase: RunPhase;
  tokens: number | null;
  cost: number | null;
  reason: string;
}
