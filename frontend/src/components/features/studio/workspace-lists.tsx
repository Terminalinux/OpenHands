import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CirclePlus,
  FilePlus2,
  FileText,
  Files,
  GitBranch,
  MessageSquare,
  MessageSquarePlus,
  Sessions,
  Trash2,
  Workflow,
} from "#/components/brand/icons";
import { Badge } from "#/components/brand/badges";
import type { Brief, Draft, SessionListItem } from "./workspace";
import { teamTemplates } from "./workspace";
import { useStudioCopy } from "./copy";

const symbols = ["feature", "bug", "api"] as const;
const colors = ["aqua", "pink", "violet"];
export function TeamList({
  onChoose,
  query = "",
}: {
  onChoose: (b: Brief) => void;
  query?: string;
}) {
  const c = useStudioCopy();
  const list = teamTemplates(c)
    .map((item, i) => ({ ...item, idx: i }))
    .filter((team) =>
      [team.label, ...team.tasks.map((t) => t.role)]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  if (!list.length) return null;
  return (
    <div className="st-list st-teams">
      {list.map((team) => {
        const symbol = symbols[team.idx];
        return (
          <button
            key={team.id}
            className="st-entry"
            type="button"
            onClick={() => onChoose({ goal: "", tasks: team.tasks })}
          >
            <span className="st-tile vi-artwork" data-color={colors[team.idx]}>
              <Badge name={symbol} />
            </span>
            <span className="st-grow st-label">
              <strong>{team.label}</strong>
              <small>{team.tasks.map((t) => t.role).join(" · ")}</small>
            </span>
            <span className="st-meta">
              <Workflow />
              {c.taskCount} · {team.tasks.length}
            </span>
            <span className="st-use">
              <CirclePlus />
              {c.use}
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Day({ stamp }: { stamp: string | number }) {
  const { i18n } = useTranslation();
  if (!Number.isFinite(new Date(stamp).valueOf())) return null;
  return (
    <time dateTime={new Date(stamp).toISOString()}>
      {new Date(stamp).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}
    </time>
  );
}
export function DraftList({
  drafts,
  onEdit,
  onRemove,
  onNew,
}: {
  drafts: Draft[];
  onEdit: (d: Draft) => void;
  onRemove: (d: Draft) => void;
  onNew: () => void;
}) {
  const c = useStudioCopy();
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!drafts.length)
    return (
      <div className="st-empty">
        <Files />
        <strong>{c.emptyDrafts}</strong>
        <p>{c.emptyDraftInfo}</p>
        <button type="button" className="st-button" onClick={onNew}>
          <FilePlus2 />
          {c.create}
        </button>
      </div>
    );
  return (
    <div className="st-list">
      {drafts.map((draft) => (
        <div className="st-entry" key={draft.id}>
          {confirm === draft.id ? (
            <>
              <strong className="st-grow">{c.deleteAsk}</strong>
              <button
                type="button"
                className="st-button"
                onClick={() => setConfirm(null)}
              >
                {c.cancel}
              </button>
              <button
                type="button"
                className="st-button danger"
                onClick={() => {
                  onRemove(draft);
                  setConfirm(null);
                }}
              >
                {c.remove}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="st-entry-body st-grow"
                onClick={() => onEdit(draft)}
              >
                <span className="st-tile" data-color="violet">
                  <FileText />
                </span>
                <span className="st-grow st-label">
                  <strong>{draft.goal || c.emptyGoal}</strong>
                  <small>
                    {c.draft} · {c.taskCount} {draft.tasks.length}
                  </small>
                </span>
                <Day stamp={draft.updated} />
              </button>
              <button
                className="st-icon"
                type="button"
                aria-label={c.remove}
                title={c.remove}
                onClick={() => setConfirm(draft.id)}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
export function SessionList({
  sessions,
  open,
  start,
}: {
  sessions: SessionListItem[];
  open: (id: string) => void;
  start: () => void;
}) {
  const c = useStudioCopy();
  if (!sessions.length)
    return (
      <div className="st-empty">
        <Sessions />
        <strong>{c.noSessions}</strong>
        <p>{c.sessionsInfo}</p>
        <button type="button" className="st-button" onClick={start}>
          <MessageSquarePlus />
          {c.chat}
        </button>
      </div>
    );
  return (
    <div className="st-list">
      {sessions.map((s) => (
        <button
          key={s.id}
          type="button"
          className="st-entry"
          onClick={() => open(s.id)}
        >
          <span className="st-tile" data-color="cyan">
            {s.repository ? <GitBranch /> : <MessageSquare />}
          </span>
          <span className="st-grow st-label">
            <strong>{s.title || s.repository || c.chat}</strong>
            {s.repository && <small>{s.repository}</small>}
          </span>
          <Day stamp={s.updated} />
        </button>
      ))}
    </div>
  );
}
