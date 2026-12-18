import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { AlertCircle } from "#/components/brand/icons";
import { StatusGlyph } from "#/components/brand/status-glyph";
import { usePaginatedConversations } from "#/hooks/query/use-paginated-conversations";
import { Studio, type View } from "../studio/studio";
import { emptyPlan } from "./plan";
import { selectArchive, useStudioHost } from "../studio/handoff";
import type { Intent } from "../studio/workspace";
import { RepoConnector } from "../home/repo-connector";
import { TaskSuggestions } from "../home/tasks/task-suggestions";
import { GitRepository } from "#/types/git";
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
            <StatusGlyph
              value={
                run.agent_state === AgentState.AWAITING_USER_CONFIRMATION
                  ? run.agent_state
                  : run.status
              }
            />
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
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const { t } = useTranslation();
  const launch = useCreateConversation();
  const isCreating = useIsCreatingConversation();
  const { tone } = useProductionTheme();
  const [selectedRepo, setSelectedRepo] = useState<GitRepository | null>(null);
  const location = useLocation();
  const [page, setPage] = useState<View>(
    location.state?.studioView === "templates" ? "templates" : "home",
  );
  const history = usePaginatedConversations(20);
  const sessions = (history.data?.pages.flatMap((p) => p.results) ?? []).map(
    (item) => ({
      id: item.conversation_id,
      title: item.title,
      repository: item.selected_repository,
      updated: item.last_updated_at,
    }),
  );
  const open = (request: Intent) => {
    if (
      request.action === "home" ||
      request.action === "sessions" ||
      request.action === "repository"
    ) {
      setPage(request.action);
      return;
    }
    if (request.action === "agents") {
      navigate("/microagent-management");
      return;
    }
    if (request.action === "settings") {
      navigate("/settings");
      return;
    }
    if (isCreating || launch.isPending) return;
    const plan = request.action === "plan" ? request : undefined;
    launch.mutate(
      {},
      {
        onSuccess: ({ conversation_id: id }) => {
          selectArchive(id, plan?.file);
          navigate(`/conversations/${id}`, {
            state: plan
              ? {
                  openProduction: true,
                  studioDraft: plan.brief
                    ? {
                        ...emptyPlan(),
                        goal: plan.brief.goal,
                        tasks: plan.brief.tasks,
                      }
                    : undefined,
                }
              : undefined,
          });
        },
      },
    );
  };
  useStudioHost(open);
  return (
    <Studio
      key={page}
      initialView={page}
      model={settings?.LLM_MODEL}
      configureModel={
        !!settings && !settings.LLM_API_KEY_SET && !settings.LLM_BASE_URL
      }
      busy={isCreating || launch.isPending}
      launch={open}
      error={
        launch.error?.message ||
        (history.isError ? t("PRODUCTION$UNAVAILABLE") : undefined)
      }
      sessions={sessions}
      loadMore={
        history.hasNextPage && !history.isFetchingNextPage
          ? () => history.fetchNextPage()
          : undefined
      }
      openSession={(id) => navigate(`/conversations/${id}`)}
      overview={
        <div className="oh-production st-overview" data-tone={tone}>
          <Workflows />
        </div>
      }
      repository={
        <div className="st-repo">
          <RepoConnector onRepoSelection={setSelectedRepo} />
          <TaskSuggestions filterFor={selectedRepo} />
        </div>
      }
    />
  );
}
