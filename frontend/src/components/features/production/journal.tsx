import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BookmarkPlus, Search, Trash2 } from "#/components/brand/icons";
import { StatusGlyph } from "#/components/brand/status-glyph";
import {
  ProductionCommand,
  ProductionSnapshot,
} from "#/api/production/production.types";

export function Journal({
  snapshot,
  cite,
}: {
  snapshot: ProductionSnapshot;
  cite: (id: number) => void;
}) {
  const { record } = snapshot;
  const { t } = useTranslation();
  const [filter, setFilter] = useState("");
  const [task, setTask] = useState("");
  const entries = record.journal.filter((entry) => {
    const text = `${entry.detail} ${entry.kind} ${t(`PRODUCTION$${entry.kind.toUpperCase()}`)} #${entry.event_id}`;
    return (
      (!task || String(entry.task_id) === task) &&
      text.toLowerCase().includes(filter.trim().toLowerCase())
    );
  });
  const end = record.ended_at ? Date.parse(record.ended_at) : Date.now();
  const seconds = record.started_at
    ? Math.max(0, Math.floor((end - Date.parse(record.started_at)) / 1000))
    : 0;
  return (
    <div className="oh-stack">
      <div className="oh-line oh-wrap oh-muted">
        {record.started_at && (
          <span>
            {t("PRODUCTION$DURATION")} · {Math.floor(seconds / 60)}:
            {String(seconds % 60).padStart(2, "0")}
          </span>
        )}
        <span>
          {t("PRODUCTION$ITERATIONS")} · {snapshot.iteration} / {snapshot.limit}
        </span>
        {snapshot.tokens !== null && (
          <span>
            {t("PRODUCTION$TOKENS")} · {snapshot.tokens.toLocaleString()}
          </span>
        )}
        {snapshot.cost !== null && (
          <span>
            {snapshot.cost.toLocaleString(undefined, {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 5,
            })}
          </span>
        )}
      </div>
      <div className="oh-line">
        <Search size={16} />
        <input
          type="search"
          className="oh-grow"
          placeholder={t("PRODUCTION$FILTER")}
          aria-label={t("PRODUCTION$FILTER")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <select
          value={task}
          aria-label={t("COMMON$TASKS")}
          onChange={(e) => setTask(e.target.value)}
        >
          <option value="">{t("COMMON$TASKS")}</option>
          {record.plan?.tasks.map((item) => (
            <option key={item.id} value={item.id}>
              {item.id} · {item.role}
            </option>
          ))}
        </select>
      </div>
      {!entries.length && (
        <p className="oh-muted">{t("PRODUCTION$NO_EVENTS")}</p>
      )}
      <ol className="oh-history">
        {entries.map((entry, i) => (
          <li key={`${entry.at}-${i}`}>
            <time
              dateTime={entry.at}
              title={new Date(entry.at).toLocaleString()}
            >
              {new Date(entry.at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </time>
            <div className="oh-grow">
              <strong>{t(`PRODUCTION$${entry.kind.toUpperCase()}`)}</strong>
              {entry.task_id !== null && <small> · {entry.task_id}</small>}
              {entry.event_id !== null && (
                <small>{` · #${entry.event_id}`}</small>
              )}
              {entry.exit_code !== null && (
                <span
                  data-state={entry.exit_code === 0 ? "done" : "blocked"}
                  className="oh-badge ms-2"
                >
                  <StatusGlyph
                    value={entry.exit_code === 0 ? "done" : "blocked"}
                  />
                  {t("PRODUCTION$EXIT")} {entry.exit_code}
                </span>
              )}
              {entry.detail && <p>{entry.detail}</p>}
            </div>
            {entry.event_id !== null &&
              snapshot.actions.includes("remember") && (
                <button
                  className="oh-icon"
                  type="button"
                  title={t("PRODUCTION$REMEMBER")}
                  aria-label={t("PRODUCTION$REMEMBER")}
                  onClick={() => cite(entry.event_id as number)}
                >
                  <BookmarkPlus size={16} />
                </button>
              )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Notes({
  snapshot,
  submit,
  disabled,
  source,
  clear,
}: {
  snapshot: ProductionSnapshot;
  submit: (command: ProductionCommand, success: () => void) => void;
  disabled: boolean;
  source: number | undefined;
  clear: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const { actions, record } = snapshot;
  return (
    <div className="oh-stack">
      <p className="oh-muted">{t("PRODUCTION$NOTE_HINT")}</p>
      <form
        className="oh-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled && text.trim())
            submit(
              { action: "remember", text: text.trim(), event_id: source },
              () => {
                setText("");
                clear();
              },
            );
        }}
      >
        <label>
          {t("PRODUCTION$NOTE")}
          <textarea
            rows={3}
            value={text}
            maxLength={800}
            required
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="oh-line">
          <button
            className="oh-btn oh-primary"
            disabled={disabled || !actions.includes("remember") || !text.trim()}
            type="submit"
          >
            {t("PRODUCTION$REMEMBER")}
          </button>
          {source !== undefined && (
            <button type="button" className="oh-btn" onClick={clear}>
              #{source} · {t("PRODUCTION$REMOVE")}
            </button>
          )}
        </div>
      </form>
      <ul className="oh-history">
        {record.notes.map((note) => (
          <li key={note.id}>
            <div className="oh-grow">
              <small>
                {new Date(note.at).toLocaleString()}
                {note.event_id !== null && ` · #${note.event_id}`}
              </small>
              <p>{note.text}</p>
            </div>
            <button
              type="button"
              className="oh-icon"
              disabled={disabled || !actions.includes("forget")}
              aria-label={t("PRODUCTION$REMOVE")}
              onClick={() =>
                submit({ action: "forget", note_id: note.id }, () => {})
              }
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
