import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Check,
  Download,
  ImportPlan,
  ListPlus,
  Play,
  Wand2,
  X,
} from "#/components/brand/icons";
import {
  ProductionPlan,
  ProductionCommand,
  WorkItem,
} from "#/api/production/production.types";
import { DependencyMap } from "./dependency-map";
import {
  addTask,
  downloadTemplate,
  emptyPlan,
  hasCycle,
  readTemplate,
  removeTask,
} from "./plan";

interface EditorProps {
  initial: ProductionPlan | null;
  disabled: boolean;
  canPlan: boolean;
  submit: (command: ProductionCommand) => void;
}

export function ItemEditor({
  item,
  tasks,
  change,
  remove,
}: {
  item: WorkItem;
  tasks: WorkItem[];
  change: (patch: Partial<WorkItem>) => void;
  remove: () => void;
}) {
  const { t } = useTranslation();
  const list = useId();
  const peers = tasks.filter((peer) => peer.id !== item.id);
  return (
    <section className="oh-item-editor" id={`oh-editor-${item.id}`}>
      <div className="oh-line">
        <span className="oh-number">{item.id}</span>
        <input
          list={list}
          className="oh-grow"
          aria-label={t("PRODUCTION$ROLE")}
          placeholder={t("PRODUCTION$ROLE")}
          maxLength={64}
          required
          value={item.role}
          onChange={(e) => change({ role: e.target.value })}
        />
        <datalist id={list}>
          {[
            "Developer",
            "Frontend",
            "Backend",
            "Architect",
            "Documentation",
            "Reviewer",
            "Security",
            "DevOps",
          ].map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </datalist>
        <select
          aria-label={t("PRODUCTION$PERMISSIONS")}
          value={item.mode}
          onChange={(e) => change({ mode: e.target.value as WorkItem["mode"] })}
        >
          <option value="edit">{t("PRODUCTION$EDIT")}</option>
          <option value="review">{t("PRODUCTION$REVIEW")}</option>
        </select>
        <button
          className="oh-icon"
          type="button"
          aria-label={t("PRODUCTION$REMOVE")}
          onClick={remove}
        >
          <X size={17} />
        </button>
      </div>
      <textarea
        aria-label={t("PRODUCTION$DELIVERABLE")}
        placeholder={t("PRODUCTION$DELIVERABLE")}
        value={item.title}
        required
        maxLength={600}
        rows={2}
        onChange={(e) => change({ title: e.target.value })}
      />
      {peers.length > 0 && (
        <div className="oh-line oh-wrap oh-deps">
          <span>{t("PRODUCTION$AFTER")}</span>
          {peers.map((peer) => {
            const active = item.depends_on.includes(peer.id);
            return (
              <button
                key={peer.id}
                type="button"
                title={peer.title}
                aria-pressed={active}
                onClick={() =>
                  change({
                    depends_on: active
                      ? item.depends_on.filter((id) => id !== peer.id)
                      : [...item.depends_on, peer.id],
                  })
                }
              >
                {active && <Check size={13} />}
                {peer.id} · {peer.role}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function PlanEditor({
  initial,
  disabled,
  canPlan,
  submit,
}: EditorProps) {
  const { t } = useTranslation();
  const [plan, setPlan] = useState<ProductionPlan>(
    () => initial || emptyPlan(),
  );
  const [release, setRelease] = useState(!!initial?.deploy);
  const [importError, setImportError] = useState(false);
  const [reading, setReading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const update = (patch: Partial<ProductionPlan>) =>
    setPlan((prev) => ({ ...prev, ...patch }));
  const load = async (input: HTMLInputElement) => {
    const selected = input.files?.[0];
    if (!selected) return;
    if (file.current) file.current.value = "";
    setReading(true);
    try {
      update({ tasks: await readTemplate(selected) });
      setImportError(false);
    } catch {
      setImportError(true);
    } finally {
      setReading(false);
    }
  };
  const cycle = hasCycle(plan.tasks);
  const hasEditor = plan.tasks.some((task) => task.mode === "edit");
  const validTasks =
    !cycle &&
    hasEditor &&
    plan.tasks.every((item) => item.role.trim() && item.title.trim());
  const ready =
    plan.goal.trim() &&
    plan.verify.trim() &&
    validTasks &&
    (!release || (plan.deploy.trim() && plan.smoke.trim()));
  return (
    <form
      className="oh-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !disabled) submit({ action: "start", plan });
      }}
    >
      <label>
        {t("PRODUCTION$GOAL")}
        <textarea
          maxLength={4000}
          required
          rows={3}
          placeholder={t("PRODUCTION$GOAL_HINT")}
          value={plan.goal}
          onChange={(e) => update({ goal: e.target.value })}
        />
      </label>
      <div className="oh-line oh-wrap">
        <button
          className="oh-btn"
          type="button"
          disabled={
            disabled ||
            reading ||
            !canPlan ||
            !plan.goal.trim() ||
            plan.tasks.length > 0 ||
            !!plan.verify ||
            release
          }
          onClick={() => submit({ action: "plan", goal: plan.goal })}
        >
          <Wand2 size={16} />
          {t("PRODUCTION$GENERATE")}
        </button>
        <input
          ref={file}
          className="hidden"
          type="file"
          accept=".json,application/json"
          onChange={(e) => load(e.currentTarget)}
          aria-label={t("PRODUCTION$IMPORT")}
        />
        <button
          className="oh-btn"
          disabled={reading}
          type="button"
          onClick={() => file.current?.click()}
        >
          <ImportPlan size={16} />
          {t("PRODUCTION$IMPORT")}
        </button>
        {validTasks && (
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
      {importError && (
        <p className="oh-error" role="alert">
          {t("PRODUCTION$INVALID_TEMPLATE")}
        </p>
      )}
      <div className="oh-line">
        <h3 className="oh-grow">
          {t("COMMON$TASKS")} · {plan.tasks.length}
        </h3>
        <button
          className="oh-btn"
          type="button"
          disabled={plan.tasks.length >= 16}
          onClick={() =>
            update({ tasks: addTask(plan.tasks, "edit", "Developer") })
          }
        >
          <ListPlus size={16} />
          {t("PRODUCTION$ADD")}
        </button>
      </div>
      {!plan.tasks.length && (
        <p className="oh-muted">{t("PRODUCTION$TASK_HINT")}</p>
      )}
      <DependencyMap
        tasks={plan.tasks}
        onSelect={(id) =>
          document
            .getElementById(`oh-editor-${id}`)
            ?.querySelector("input")
            ?.focus()
        }
      />
      {plan.tasks.map((item) => (
        <ItemEditor
          key={item.id}
          item={item}
          tasks={plan.tasks}
          change={(patch) =>
            update({
              tasks: plan.tasks.map((entry) =>
                entry.id === item.id ? { ...entry, ...patch } : entry,
              ),
            })
          }
          remove={() => update({ tasks: removeTask(plan.tasks, item.id) })}
        />
      ))}
      {plan.tasks.length > 0 && !hasEditor && (
        <p role="alert" className="oh-error">
          {t("PRODUCTION$NEED_EDITOR")}
        </p>
      )}
      {cycle && (
        <p className="oh-error" role="alert">
          {t("PRODUCTION$CYCLE")}
        </p>
      )}
      <div className="oh-stack oh-commands">
        <label>
          {t("PRODUCTION$VERIFY")}
          <input
            required
            maxLength={1024}
            value={plan.verify}
            className="oh-shell"
            placeholder="npm test && npm run build"
            onChange={(e) => update({ verify: e.target.value })}
          />
        </label>
        <p className="oh-muted">{t("PRODUCTION$FINAL_HINT")}</p>
        <div className="oh-input-grid">
          <label>
            {t("PRODUCTION$REPAIRS")}
            <input
              type="number"
              min="0"
              max="3"
              required
              value={plan.max_repairs}
              onChange={(e) => update({ max_repairs: Number(e.target.value) })}
            />
          </label>
          <label>
            {t("PRODUCTION$TIMEOUT")}
            <input
              type="number"
              required
              min="10"
              max="1800"
              value={plan.timeout || ""}
              onChange={(e) => update({ timeout: Number(e.target.value) })}
            />
          </label>
        </div>
        <label className="oh-line oh-check">
          <input
            type="checkbox"
            checked={release}
            onChange={(e) => {
              setRelease(e.target.checked);
              if (!e.target.checked) update({ deploy: "", smoke: "" });
            }}
          />
          {t("PRODUCTION$RELEASE")}
        </label>
        {release && (
          <>
            <p className="oh-muted">{t("PRODUCTION$RELEASE_HINT")}</p>
            <label>
              {t("PRODUCTION$DEPLOY")}
              <input
                className="oh-shell"
                required
                maxLength={1024}
                value={plan.deploy}
                onChange={(e) => update({ deploy: e.target.value })}
              />
            </label>
            <label>
              {t("PRODUCTION$SMOKE")}
              <input
                className="oh-shell"
                required
                maxLength={1024}
                value={plan.smoke}
                onChange={(e) => update({ smoke: e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <button
        className="oh-btn oh-primary"
        disabled={disabled || reading || !ready}
        type="submit"
      >
        <Play size={16} />
        {t("PRODUCTION$START")}
      </button>
    </form>
  );
}
