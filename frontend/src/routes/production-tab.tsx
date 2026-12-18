import { useLocation } from "react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocalStorage } from "@uidotdev/usehooks";
import { isAxiosError } from "axios";
import {
  BookOpen,
  Cpu,
  History,
  ListTree,
  RefreshCw,
  Team,
} from "#/components/brand/icons";
import { StatusGlyph } from "#/components/brand/status-glyph";
import {
  selectedArchive,
  forgetArchive,
} from "#/components/features/studio/handoff";
import { AGENT_STATUS_MAP } from "#/utils/status";
import { useProduction } from "#/hooks/query/use-production";
import {
  useProductionCommand,
  useProjectImport,
} from "#/hooks/mutation/use-production-command";
import { useConversationId } from "#/hooks/use-conversation-id";
import { useConversationStore } from "#/state/conversation-store";
import { useProductionTheme } from "#/components/features/production/production-theme";
import { Journal, Notes } from "#/components/features/production/journal";
import { ProjectArchive } from "#/components/features/production/project-archive";
import { PlanEditor } from "#/components/features/production/plan-editor";
import { RunProgress } from "#/components/features/production/run-progress";
import { ProductionCommand } from "#/api/production/production.types";

const sections = [
  { id: "plan", icon: ListTree, label: "COMMON$PLAN" },
  { id: "history", icon: History, label: "PRODUCTION$HISTORY" },
  { id: "notes", icon: BookOpen, label: "PRODUCTION$NOTES" },
];

function ProductionTab() {
  const { t } = useTranslation();
  const { conversationId } = useConversationId();
  const { state } = useLocation();
  const initial = state?.studioDraft;
  const { setHasRightPanelToggled, isRightPanelShown, selectedTab } =
    useConversationStore();
  const [, persist] = useLocalStorage("conversation-right-panel-shown", true);
  const [section, setSection] = useState("plan");
  const [source, setSource] = useState<number>();
  const [editing, setEditing] = useState(false);
  const { tone, toggle } = useProductionTheme();
  const query = useProduction(
    conversationId,
    isRightPanelShown && selectedTab === "production",
  );
  const { data } = query;
  const update = useProductionCommand(
    conversationId,
    data?.record.revision ?? 0,
  );
  const command = (request: ProductionCommand, success?: () => void) =>
    update.mutate(request, {
      onSuccess: () => {
        if (["start", "plan"].includes(request.action)) setEditing(false);
        success?.();
      },
    });
  const errorMessage = (error: unknown) => {
    if (isAxiosError(error)) {
      const detail = error.response?.data?.detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail) && typeof detail[0]?.msg === "string")
        return detail[0].msg;
    }
    return t("PRODUCTION$UNAVAILABLE");
  };
  const upload = useProjectImport(conversationId, data?.record.revision ?? 0);
  const disabled = update.isPending || query.isError || upload.isPending;
  const record = data?.record;
  const firstPlan = record?.status === "idle" ? initial : null;
  useEffect(() => {
    if (record?.project || record?.started_at) forgetArchive(conversationId);
  }, [conversationId, record?.project, record?.started_at]);
  const scroll = useRef<HTMLDivElement>(null);
  // Keep the operator controls in view when moving from the bottom of a
  // long editor to a running plan, without jumping on every poll.
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [section, editing, record?.started_at, record?.status === "draft"]);
  const edit =
    record?.status === "idle" || record?.status === "draft" || editing;
  return (
    <section
      className="oh-production oh-panel"
      data-tone={tone}
      aria-label={t("PRODUCTION$TITLE")}
    >
      <header className="oh-stack">
        <div className="oh-line">
          <Team className="oh-accent" size={20} />
          <h2 className="oh-grow">{t("PRODUCTION$TITLE")}</h2>
          <button
            className="oh-icon"
            onClick={() => query.refetch()}
            type="button"
            disabled={query.isFetching}
            title={t("PRODUCTION$REFRESH")}
            aria-label={t("PRODUCTION$REFRESH")}
          >
            <RefreshCw size={16} />
          </button>
          {toggle}
        </div>
        {data && (
          <div className="oh-line oh-wrap oh-subline">
            <span className="oh-line">
              <Cpu size={15} />
              {data.model}
            </span>
            <span>{data.workspace}</span>
            <span className="oh-badge" data-state={data.agent_state}>
              <StatusGlyph value={data.agent_state} />
              {t(AGENT_STATUS_MAP[data.agent_state])}
            </span>
          </div>
        )}
        <nav className="oh-line" aria-label={t("PRODUCTION$TAB")}>
          {sections.map(({ id, icon: Icon, label }) => (
            <button
              className="oh-line"
              type="button"
              key={id}
              aria-pressed={section === id}
              onClick={() => setSection(id)}
            >
              <Icon size={15} />
              {t(label)}
            </button>
          ))}
        </nav>
      </header>
      <div className="oh-scroll" ref={scroll}>
        {query.isPending && <p role="status">{t("HOME$LOADING")}</p>}
        {query.error && (
          <p className="oh-error" role="alert">
            {errorMessage(query.error)}
          </p>
        )}
        {update.error && (
          <div role="alert" className="oh-line oh-error">
            <span className="oh-grow">{errorMessage(update.error)}</span>
            <button
              type="button"
              className="oh-btn"
              onClick={() => update.reset()}
            >
              {t("PRODUCTION$BACK")}
            </button>
          </div>
        )}
        {data && record && (
          <>
            <div hidden={section !== "plan"}>
              {edit && (
                <>
                  {editing && (
                    <button
                      type="button"
                      className="oh-btn"
                      onClick={() => setEditing(false)}
                    >
                      {t("PRODUCTION$BACK")}
                    </button>
                  )}
                  {!data.actions.includes("start") && (
                    <p className="oh-muted">{t("PRODUCTION$BUSY")}</p>
                  )}
                  {record.status === "draft" && record.reason && (
                    <p className="oh-error" role="alert">
                      {record.reason}
                    </p>
                  )}
                  <ProjectArchive
                    snapshot={data}
                    chosen={selectedArchive(conversationId)}
                    upload={upload}
                    disabled={disabled || !data.actions.includes("start")}
                    errorMessage={errorMessage}
                  />
                  <PlanEditor
                    key={record.started_at || "new"}
                    initial={
                      record.status === "draft" ? record.plan : firstPlan
                    }
                    disabled={disabled || !data.actions.includes("start")}
                    canPlan={data.actions.includes("plan")}
                    submit={command}
                  />
                </>
              )}
              {!edit && (
                <RunProgress
                  snapshot={data}
                  submit={command}
                  disabled={disabled}
                  newPlan={() => setEditing(true)}
                  openChat={() => {
                    setHasRightPanelToggled(false);
                    persist(false);
                  }}
                />
              )}
            </div>
            {section === "history" && (
              <Journal
                snapshot={data}
                cite={(id) => {
                  setSource(id);
                  setSection("notes");
                }}
              />
            )}
            <div hidden={section !== "notes"}>
              <Notes
                snapshot={data}
                submit={command}
                disabled={disabled}
                source={source}
                clear={() => setSource(undefined)}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default ProductionTab;
