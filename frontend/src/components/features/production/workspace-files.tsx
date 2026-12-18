import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  FileText,
  Folder,
  RefreshCw,
} from "#/components/brand/icons";
import ConversationService from "#/api/conversation-service/conversation-service.api";
import { useConversationId } from "#/hooks/use-conversation-id";
import { useConversationStore } from "#/state/conversation-store";
import { useProductionTheme } from "./production-theme";

// Single-port installations cannot route the per-container IDE port. Reuse
// the conversation's existing file API and render source as inert text.
export function WorkspaceFiles() {
  const { t } = useTranslation();
  const { conversationId } = useConversationId();
  const { selectedTab, isRightPanelShown } = useConversationStore();
  const [path, setPath] = useState("");
  const { tone, toggle } = useProductionTheme();
  const folder = !path || path.endsWith("/");
  const parent = path.replace(/[^/]+\/?$/, "");
  const query = useQuery<string[] | string>({
    queryKey: ["workspace-files", conversationId, path, folder],
    queryFn: ({ signal }) => {
      if (!conversationId) throw new Error("Missing conversation");
      if (folder)
        return ConversationService.getFiles(conversationId, path || undefined);
      return ConversationService.readFile(conversationId, path, signal);
    },
    enabled: !!conversationId && isRightPanelShown && selectedTab === "vscode",
    retry: false,
    gcTime: 0,
    meta: { disableToast: true },
  });
  const { data } = query;
  return (
    <section
      className="oh-production oh-panel"
      data-tone={tone}
      aria-label={t("PRODUCTION$FILES")}
    >
      <header className="oh-stack">
        <div className="oh-line">
          {path && (
            <button
              type="button"
              className="oh-icon"
              onClick={() => setPath(parent)}
              aria-label={t("PRODUCTION$BACK")}
              title={t("PRODUCTION$BACK")}
            >
              <ChevronLeft size={17} />
            </button>
          )}
          <h2 className="oh-grow">{path || t("PRODUCTION$FILES")}</h2>
          <button
            type="button"
            className="oh-icon"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
            aria-label={t("PRODUCTION$REFRESH")}
            title={t("PRODUCTION$REFRESH")}
          >
            <RefreshCw size={16} />
          </button>
          {toggle}
        </div>
        <small className="oh-muted pb-3">{t("PRODUCTION$READONLY")}</small>
      </header>
      <div key={path} className="oh-scroll">
        {query.isPending && <p role="status">{t("HOME$LOADING")}</p>}
        {query.isError && (
          <p className="oh-error" role="alert">
            {t(
              folder
                ? "FILE_SERVICE$LIST_FILES_ERROR"
                : "FILE_SERVICE$SELECT_FILE_ERROR",
            )}
          </p>
        )}
        {Array.isArray(data) && !data.length && (
          <p className="oh-muted">{t("PRODUCTION$EMPTY_DIR")}</p>
        )}
        {Array.isArray(data) &&
          data.map((name) => (
            <button
              className="oh-line oh-file"
              type="button"
              key={name}
              onClick={() => setPath(name)}
            >
              {name.endsWith("/") ? (
                <Folder size={17} className="oh-accent" />
              ) : (
                <FileText size={17} />
              )}
              {name.slice(path.length)}
            </button>
          ))}
        {typeof data === "string" && (
          <pre className="oh-code">
            <code>{data}</code>
          </pre>
        )}
      </div>
    </section>
  );
}
