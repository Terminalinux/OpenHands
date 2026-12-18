import { useTranslation } from "react-i18next";
import { StatusGlyph } from "#/components/brand/status-glyph";
import { ConversationStatus } from "#/types/conversation-status";
import { getConversationStatusLabel } from "#/utils/utils";
import { I18nKey } from "#/i18n/declaration";

const colors: Record<ConversationStatus, string> = {
  STOPPED: "text-[#a5acc4]",
  RUNNING: "text-[#6beac5]",
  STARTING: "text-[#80ddff]",
  ERROR: "text-[#ff9caf]",
  ARCHIVED: "text-[#baadff]",
};

export function ConversationStatusIndicator({
  conversationStatus,
}: {
  conversationStatus: ConversationStatus;
}) {
  const { t } = useTranslation();
  const label = t(getConversationStatusLabel(conversationStatus) as I18nKey);
  return (
    <span
      role="img"
      title={label}
      aria-label={label}
      className={colors[conversationStatus]}
    >
      <StatusGlyph value={conversationStatus} size={16} />
    </span>
  );
}
