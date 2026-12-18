import { useTranslation } from "react-i18next";
import {
  FileArchive,
  FolderGit2,
  ListChecks,
  MessageSquarePlus,
  Plus,
  Workflow,
} from "lucide-react";
import { useStudioCopy } from "./copy";

export function Dashboard({
  plan,
  chat,
  files,
  repo,
  importPlan,
  pending,
}: {
  plan: () => void;
  chat: () => void;
  files: () => void;
  repo: () => void;
  importPlan: () => void;
  pending: boolean;
}) {
  const c = useStudioCopy();
  const { t } = useTranslation();
  const actions = [
    {
      icon: FolderGit2,
      label: c.git,
      info: c.gitDesc,
      open: repo,
      color: "violet",
    },
    {
      icon: FileArchive,
      label: c.zip,
      info: c.zipDesc,
      open: files,
      color: "cyan",
    },
    {
      icon: ListChecks,
      label: c.import,
      info: c.importDesc,
      open: importPlan,
      color: "pink",
    },
  ];
  return (
    <>
      <section className="st-hero">
        <div className="st-orbit" aria-hidden="true">
          <img
            src="/halo.webp"
            alt=""
            fetchPriority="high"
            width="1536"
            height="1024"
          />
        </div>
        <div className="st-hero-body">
          <div className="st-eyebrow">
            <Workflow />
            {t("PRODUCTION$TEAM")}
          </div>
          <h1>{c.heading}</h1>
          <p>{c.intro}</p>
          <div className="st-hero-actions">
            <button
              type="button"
              className="st-button primary"
              disabled={pending}
              onClick={plan}
            >
              <Plus />
              {pending ? c.loading : c.create}
            </button>
            <button
              type="button"
              className="st-button glass"
              data-testid="launch-new-conversation-button"
              disabled={pending}
              onClick={chat}
            >
              <MessageSquarePlus />
              {c.chat}
            </button>
          </div>
        </div>
      </section>
      <section>
        <div className="st-section-head">
          <h2>{c.quick}</h2>
        </div>
        <div className="st-shortcuts">
          {actions.map(({ icon: Icon, label, info, open, color }) => (
            <button
              className="st-tile-action"
              data-color={color}
              onClick={open}
              type="button"
              key={label}
              disabled={pending}
            >
              <span className="st-tile" data-color={color}>
                <Icon />
              </span>
              <span className="st-label">
                <strong>{label}</strong>
                <small>{info}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
