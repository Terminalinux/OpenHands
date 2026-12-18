import { useTranslation } from "react-i18next";
import {
  Check,
  Cloud,
  Download,
  FileArchive,
  ListPlus,
  Save,
  Unlink,
  Workflow,
} from "#/components/brand/icons";
import { ItemEditor } from "../production/plan-editor";
import {
  addTask,
  downloadTemplate,
  emptyPlan,
  hasCycle,
  removeTask,
} from "../production/plan";
import { DependencyMap } from "../production/dependency-map";
import { useStudioCopy } from "./copy";
import { sensitive, type Brief } from "./workspace";
import { useProductionTheme } from "../production/production-theme";

export interface EditorProps {
  brief: Brief;
  file?: File;
  onChange: (next: Brief) => void;
  onSave: () => void;
  onTransfer: () => void;
  onAttach: () => void;
  onRemoveFile: () => void;
  saved: boolean;
  busy: boolean;
}
export function DraftEditor({
  brief,
  file,
  onChange,
  onSave,
  onTransfer,
  onAttach,
  onRemoveFile,
  saved,
  busy,
}: EditorProps) {
  const { t } = useTranslation();
  const c = useStudioCopy();
  const { tone } = useProductionTheme();
  const { goal, tasks } = brief;
  const cycle = hasCycle(tasks);
  const bad =
    !!tasks.length &&
    (cycle ||
      !tasks.some((i) => i.mode === "edit") ||
      tasks.some((i) => !i.role.trim() || !i.title.trim()));
  const secrets = sensitive(brief);
  const invalid = bad || secrets || (!goal.trim() && !tasks.length);
  const patch = (change: Partial<Brief>) => onChange({ ...brief, ...change });
  return (
    <div className="st-draft">
      <div className="oh-production oh-panel st-draft-main" data-tone={tone}>
        <label>
          {t("PRODUCTION$GOAL")}
          <textarea
            value={goal}
            rows={3}
            maxLength={4000}
            onChange={(e) => patch({ goal: e.target.value })}
            placeholder={t("PRODUCTION$GOAL_HINT")}
          />
        </label>
        <div className="st-row">
          <button className="st-button" type="button" onClick={onAttach}>
            <FileArchive />
            {file?.name || c.attach}
          </button>
          {file && (
            <button
              type="button"
              className="st-icon"
              aria-label={c.detach}
              onClick={onRemoveFile}
            >
              <Unlink />
            </button>
          )}
        </div>
        <div className="st-row">
          <h3 className="st-grow">
            {c.taskCount} · {tasks.length}
          </h3>
          <button
            className="st-button"
            type="button"
            disabled={tasks.length >= 16}
            onClick={() =>
              patch({ tasks: addTask(tasks, "edit", c.developer) })
            }
          >
            <ListPlus />
            {c.add}
          </button>
        </div>
        {!tasks.length && <p className="st-hint">{c.planHint}</p>}
        <DependencyMap
          tasks={tasks}
          onSelect={(id) =>
            document
              .getElementById(`oh-editor-${id}`)
              ?.querySelector("input")
              ?.focus()
          }
        />
        {tasks.map((task) => (
          <ItemEditor
            key={task.id}
            item={task}
            tasks={tasks}
            change={(change) =>
              patch({
                tasks: tasks.map((i) =>
                  i.id === task.id ? { ...i, ...change } : i,
                ),
              })
            }
            remove={() => patch({ tasks: removeTask(tasks, task.id) })}
          />
        ))}
      </div>
      <aside className="st-actions">
        <span className="st-tag">
          <Workflow />
          {c.local}
        </span>
        <p>{c.planWarning}</p>
        {(secrets || bad) && (
          <p role="alert" className="st-error">
            {secrets ? c.privateText : c.invalidGraph}
          </p>
        )}
        <button
          type="button"
          disabled={busy || invalid}
          className="st-button primary"
          onClick={onTransfer}
        >
          <Cloud />
          {busy ? c.loading : c.transfer}
        </button>
        <button
          type="button"
          disabled={invalid || saved}
          className="st-button"
          onClick={onSave}
        >
          {saved ? <Check /> : <Save />}
          {saved ? c.saved : c.save}
        </button>
        <button
          type="button"
          disabled={invalid || !tasks.length}
          className="st-button"
          title={c.scope}
          onClick={() => downloadTemplate({ ...emptyPlan(), ...brief })}
        >
          <Download />
          {c.download}
        </button>
        <small>{c.scope}</small>
        <small>{c.draftInfo}</small>
      </aside>
    </div>
  );
}
