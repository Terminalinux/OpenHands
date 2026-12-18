import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Check,
  Circle,
  CircleAlert,
  Download,
  FilePenLine,
  Glasses,
  LockKeyhole,
  Pause,
  Play,
  RefreshCw,
  Square,
} from "#/components/brand/icons";
import { StatusGlyph } from "#/components/brand/status-glyph";
import { AgentState } from "#/types/agent-state";
import {
  ProductionCommand,
  ProductionRecord,
  ProductionSnapshot,
  WorkItem,
} from "#/api/production/production.types";
import { DependencyMap } from "./dependency-map";
import { downloadTemplate } from "./plan";

function Assignment({
  item,
  record,
}: {
  item: WorkItem;
  record: ProductionRecord;
}) {
  const { t } = useTranslation();
  const entry = record.progress[item.id];
  const waiting = item.depends_on.filter(
    (id) => record.progress[id]?.status !== "done",
  );
  let status: string | undefined = entry?.status;
  if (status === "running" && record.status === "paused") status = "paused";
  if (status === "queued" && waiting.length) status = "waiting";
  const icon = () => {
    if (status === "done") return <Check size={15} />;
    if (status === "blocked") return <CircleAlert size={15} />;
    if (status === "waiting") return <LockKeyhole size={13} />;
    if (status === "running") return <Circle size={10} fill="currentColor" />;
    return item.id;
  };
  const Icon = item.mode === "review" ? Glasses : FilePenLine;
  return (
    <li
      className="oh-step"
      data-state={status}
      tabIndex={-1}
      id={`oh-step-${item.id}`}
    >
      <div className="oh-marker">{icon()}</div>
      <div className="oh-grow">
        <div className="oh-line oh-wrap">
          <strong className="oh-line">
            <Icon
              size={15}
              aria-label={t(`PRODUCTION$${item.mode.toUpperCase()}`)}
            />
            {item.id} · {item.role}
          </strong>
          <small>{t(`PRODUCTION$${item.mode.toUpperCase()}`)}</small>
          {status && (
            <span className="oh-badge" data-state={status}>
              <StatusGlyph value={status} />
              {t(`PRODUCTION$${status.toUpperCase()}`)}
            </span>
          )}
        </div>
        <p>{item.title}</p>
        {!!item.depends_on.length && (
          <div className="oh-line oh-wrap oh-links">
            {t("PRODUCTION$AFTER")}
            {item.depends_on.map((dep) => (
              <span key={dep} data-ready={!waiting.includes(dep)}>
                {dep} ·{" "}
                {record.plan?.tasks.find((task) => task.id === dep)?.role}
              </span>
            ))}
          </div>
        )}
        {entry && (entry.attempts > 0 || entry.summary) && (
          <details>
            <summary>
              {t("PRODUCTION$EVIDENCE")} · {entry.evidence.length}
            </summary>
            <p>{entry.summary}</p>
            <small>
              {t("PRODUCTION$ATTEMPTS")} · {entry.attempts}
            </small>
            {entry.evidence.length > 0 && (
              <small>
                {" "}
                · {entry.evidence.map((id) => `#${id}`).join(", ")}
              </small>
            )}
          </details>
        )}
      </div>
    </li>
  );
}

export function RunProgress({
  snapshot,
  submit,
  disabled,
  openChat,
  newPlan,
}: {
  snapshot: ProductionSnapshot;
  submit: (command: ProductionCommand) => void;
  disabled: boolean;
  openChat: () => void;
  newPlan: () => void;
}) {
  const { t } = useTranslation();
  const { record, actions, agent_state: agentState } = snapshot;
  const { plan, progress, status, phase } = record;
  const [confirm, setConfirm] = useState(false);
  const [role, setRole] = useState("");
  const done = Object.values(progress).filter(
    (step) => step.status === "done",
  ).length;
  const total = plan?.tasks.length || 0;
  const approval = agentState === AgentState.AWAITING_USER_CONFIRMATION;
  const current = plan?.tasks.find((item) => item.id === record.current_id);
  const completed = ["verified", "deployed", "cancelled"].includes(status);
  return (
    <div className="oh-stack">
      <div className="oh-summary">
        <div className="oh-line oh-wrap">
          <span className="oh-badge" role="status" data-state={status}>
            <StatusGlyph value={status} />
            {t(`PRODUCTION$${status.toUpperCase()}`)}
          </span>
          {!completed && status !== "planning" && (
            <span>{t(`PRODUCTION$${phase.toUpperCase()}`)}</span>
          )}
          {!!total && (
            <span className="oh-count">
              {done} / {total}
            </span>
          )}
        </div>
        {plan && <h3>{plan.goal}</h3>}
        {!!total && (
          <progress max={total} value={done} aria-label={t("COMMON$TASKS")} />
        )}
        {record.reason && (
          <p
            role="status"
            className={status === "blocked" ? "oh-error" : "oh-muted"}
          >
            {record.reason}
          </p>
        )}
        {approval && (
          <button
            className="oh-btn oh-primary"
            onClick={openChat}
            type="button"
          >
            {t("PRODUCTION$APPROVAL")}
          </button>
        )}
        {actions.includes("retry") && phase === "work" && current && (
          <label>
            {t("PRODUCTION$REASSIGN")}
            <input
              placeholder={current.role}
              value={role}
              maxLength={64}
              onChange={(e) => setRole(e.target.value)}
            />
          </label>
        )}
        <div className="oh-line oh-wrap">
          {actions.includes("pause") && (
            <button
              className="oh-btn"
              disabled={disabled}
              type="button"
              onClick={() => submit({ action: "pause" })}
            >
              <Pause size={15} />
              {t("PRODUCTION$PAUSE")}
            </button>
          )}
          {actions.includes("resume") && (
            <button
              className="oh-btn oh-primary"
              disabled={disabled}
              type="button"
              onClick={() => submit({ action: "resume" })}
            >
              <Play size={15} />
              {t("PRODUCTION$RESUME")}
            </button>
          )}
          {actions.includes("retry") && (
            <button
              className="oh-btn oh-primary"
              disabled={disabled}
              type="button"
              onClick={() =>
                submit({
                  action: "retry",
                  role:
                    phase === "work" && current
                      ? role.trim() || undefined
                      : undefined,
                })
              }
            >
              <RefreshCw size={15} />
              {t("PRODUCTION$RETRY")}
            </button>
          )}
          {actions.includes("cancel") && !confirm && (
            <button
              className="oh-btn"
              disabled={disabled}
              type="button"
              onClick={() => setConfirm(true)}
            >
              <Square size={14} />
              {t("PRODUCTION$CANCEL")}
            </button>
          )}
          {completed && (
            <button
              className="oh-btn oh-primary"
              disabled={disabled || !actions.includes("start")}
              type="button"
              onClick={newPlan}
            >
              {t("COMMON$CREATE_A_PLAN")}
            </button>
          )}
          {plan && !!total && (
            <button
              className="oh-icon"
              title={t("PRODUCTION$EXPORT")}
              aria-label={t("PRODUCTION$EXPORT")}
              type="button"
              onClick={() => downloadTemplate(plan)}
            >
              <Download size={17} />
            </button>
          )}
        </div>
        {actions.includes("cancel") && confirm && (
          <div className="oh-stack" role="alert">
            <p>{t("PRODUCTION$CANCEL_HINT")}</p>
            <div className="oh-line">
              <button
                type="button"
                className="oh-btn oh-danger"
                disabled={disabled}
                onClick={() => {
                  submit({ action: "cancel" });
                  setConfirm(false);
                }}
              >
                {t("PRODUCTION$CANCEL")}
              </button>
              <button
                type="button"
                className="oh-btn"
                onClick={() => setConfirm(false)}
              >
                {t("PRODUCTION$BACK")}
              </button>
            </div>
          </div>
        )}
      </div>
      {plan && (
        <DependencyMap
          tasks={plan.tasks}
          record={record}
          onSelect={(id) => document.getElementById(`oh-step-${id}`)?.focus()}
        />
      )}
      {!!total && (
        <ol className="oh-steps">
          {plan?.tasks.map((item) => (
            <Assignment key={item.id} item={item} record={record} />
          ))}
        </ol>
      )}
      {plan && plan.verify && (
        <div className="oh-stack oh-commands">
          {(["verify", "deploy", "smoke"] as const)
            .filter((field) => plan[field])
            .map((field) => {
              const result = [...record.journal]
                .reverse()
                .find((row) => row.kind === field && row.exit_code !== null);
              return (
                <div key={field}>
                  <div className="oh-line">
                    <h3>{t(`PRODUCTION$${field.toUpperCase()}`)}</h3>
                    {result && (
                      <span
                        className="oh-badge"
                        data-state={result.exit_code === 0 ? "done" : "blocked"}
                      >
                        <StatusGlyph
                          value={result.exit_code === 0 ? "done" : "blocked"}
                        />
                        {t("PRODUCTION$EXIT")} {result.exit_code}{" "}
                        {`· #${result.event_id}`}
                      </span>
                    )}
                  </div>
                  <code>{plan[field]}</code>
                </div>
              );
            })}
          <small>
            {t("PRODUCTION$REPAIRS")} · {record.repairs} / {plan.max_repairs}
          </small>
        </div>
      )}
    </div>
  );
}
