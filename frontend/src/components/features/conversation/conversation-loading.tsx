import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FileArchive, LoaderCircle } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";
import { useConversationStore } from "#/state/conversation-store";
import { useConversationId } from "#/hooks/use-conversation-id";
import { useProductionTheme } from "../production/production-theme";
import { selectedArchive } from "../studio/handoff";

export function ConversationLoading() {
  const { t } = useTranslation();
  const { conversationId } = useConversationId();
  const { selectedTab, agentLoadingStatus } = useConversationStore();
  const { tone } = useProductionTheme();
  const file = selectedTab === "production" && selectedArchive(conversationId);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((performance.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="oh-production oh-runtime" data-tone={tone}>
      <div>
        <img src="/mark.svg" alt="" width="64" height="64" />
        <h2>
          {t(
            selectedTab === "production"
              ? "PRODUCTION$TITLE"
              : I18nKey.WORKSPACE$TITLE,
          )}
        </h2>
        <p role="status">{t(agentLoadingStatus || I18nKey.HOME$LOADING)}</p>
        {file && (
          <div className="oh-line">
            <FileArchive size={17} aria-hidden />
            <span dir="auto">{file.name}</span>
          </div>
        )}
        <small role="timer" className="oh-line">
          <LoaderCircle
            className="motion-safe:animate-spin"
            size={17}
            aria-hidden
          />
          {t("PRODUCTION$DURATION")} · {Math.floor(seconds / 60)}:
          {String(seconds % 60).padStart(2, "0")}
        </small>
      </div>
    </section>
  );
}
