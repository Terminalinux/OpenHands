import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  BookOpen,
  Box,
  GitBranch,
  ListChecks,
  Play,
  Workflow,
} from "lucide-react";
import { useProductionOverview } from "#/hooks/query/use-production";
import { useSettings } from "#/hooks/query/use-settings";
import { useCreateConversation } from "#/hooks/mutation/use-create-conversation";
import { useIsCreatingConversation } from "#/hooks/use-is-creating-conversation";
import { AgentState } from "#/types/agent-state";
import { useProductionTheme } from "./production-theme";

function Workflows() {
  const { t } = useTranslation();
  const overview = useProductionOverview();
  if (overview.isError)
    return (
      <div role="alert" className="oh-line oh-error">
        <AlertCircle size={16} />
        {t("PRODUCTION$UNAVAILABLE")}
        <button
          className="oh-btn"
          type="button"
          onClick={() => overview.refetch()}
        >
          {t("PRODUCTION$RETRY")}
        </button>
      </div>
    );
  if (overview.isPending) return <p role="status">{t("HOME$LOADING")}</p>;
  if (!overview.data?.length) return null;
  return (
    <section className="oh-runs">
      <h2>{t("PRODUCTION$SESSIONS")}</h2>
      {overview.data.map((run) => (
        <Link
          key={run.conversation_id}
          to={`/conversations/${run.conversation_id}`}
          state={{ openProduction: true }}
          className="oh-run"
        >
          <span className="oh-grow">
            <strong>{run.goal}</strong>
            {run.role && (
              <span className="oh-muted">
                {run.role} · {run.task}
              </span>
            )}
            {run.status === "running" && !run.role && (
              <span className="oh-muted">
                {t(`PRODUCTION$${run.phase.toUpperCase()}`)}
              </span>
            )}
            {run.reason && (
              <span title={run.reason} className="oh-muted">
                {run.reason}
              </span>
            )}
            {run.tokens !== null && (
              <small>
                {t("PRODUCTION$TOKENS")} · {run.tokens.toLocaleString()}
                {run.cost !== null &&
                  ` · ${run.cost.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 5 })}`}
              </small>
            )}
          </span>
          <span className="oh-count">
            {run.done} / {run.total}
          </span>
          <span className="oh-badge" data-state={run.status}>
            {run.agent_state === AgentState.AWAITING_USER_CONFIRMATION
              ? t("PRODUCTION$APPROVAL")
              : t(`PRODUCTION$${run.status.toUpperCase()}`)}
          </span>
        </Link>
      ))}
    </section>
  );
}

export function ProductionHome() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const launch = useCreateConversation();
  const isCreating = useIsCreatingConversation();
  const { toggle, tone } = useProductionTheme();
  const launchWorkspace = () =>
    launch.mutate(
      {},
      {
        onSuccess: ({ conversation_id: id }) =>
          navigate(`/conversations/${id}`, { state: { openProduction: true } }),
      },
    );
  return (
    <div className="oh-production oh-home" data-tone={tone}>
      <div className="oh-line oh-home-nav">
        <h1 className="oh-grow">{t("PRODUCTION$WORKSPACE")}</h1>
        <a
          href="https://docs.openhands.dev/"
          target="_blank"
          rel="noopener noreferrer"
          className="oh-icon"
          aria-label={t("HOME$GUIDE_MESSAGE_TITLE")}
          title={t("HOME$GUIDE_MESSAGE_TITLE")}
        >
          <BookOpen size={17} />
        </a>
        {toggle}
      </div>
      <section className="oh-hero">
        <div className="oh-intro">
          <div className="oh-line oh-accent">
            <Workflow size={19} />
            {t("PRODUCTION$TEAM")}
          </div>
          <h2>{t("PRODUCTION$TITLE")}</h2>
          <p>{t("PRODUCTION$INTRO")}</p>
          <div className="oh-line oh-wrap">
            <button
              type="button"
              className="oh-btn oh-primary"
              disabled={isCreating || launch.isSuccess}
              onClick={launchWorkspace}
            >
              <Play size={16} />{" "}
              {launch.isPending ? t("HOME$LOADING") : t("COMMON$CREATE_A_PLAN")}
            </button>
            <Link to="/settings" className="oh-link">
              <Box size={16} />
              {settings?.LLM_MODEL || t("COMMON$LANGUAGE_MODEL_LLM")}
            </Link>
          </div>
          {launch.error && (
            <span role="alert" className="oh-error">
              {launch.error.message}
            </span>
          )}
        </div>
        <div aria-hidden className="oh-diagram">
          <svg
            viewBox="0 0 243 152"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M29 76h19c24 0 14-45 38-45h28m-85 45h19c24 0 14 45 38 45h28m12-90h16c26 0 16 45 41 45h30m-87 45h16c26 0 16-45 41-45h30" />
            <circle cx="118" cy="31" r="8" />
            <circle cx="118" cy="121" r="8" />
            <circle cx="118" cy="31" r="2" fill="currentColor" />
            <circle cx="118" cy="121" r="2" fill="currentColor" />
          </svg>
          <span>
            <GitBranch size={22} />
          </span>
          <span>
            <ListChecks size={24} />
          </span>
        </div>
      </section>
      <Workflows />
    </div>
  );
}
