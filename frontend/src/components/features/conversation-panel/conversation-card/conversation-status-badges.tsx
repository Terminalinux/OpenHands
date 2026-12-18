import { useTranslation } from "react-i18next";
import {
  ArchiveBox,
  CircleAlert as CircleErrorIcon,
} from "#/components/brand/icons";
import { ConversationStatus } from "#/types/conversation-status";
import { I18nKey } from "#/i18n/declaration";

interface ConversationStatusBadgesProps {
  conversationStatus: ConversationStatus;
}

export function ConversationStatusBadges({
  conversationStatus,
}: ConversationStatusBadgesProps) {
  const { t } = useTranslation();

  if (conversationStatus === "ARCHIVED") {
    return (
      <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#2a2a45] text-[#cac4ff] text-xs font-medium rounded-md">
        <ArchiveBox size={14} />
        <span>{t(I18nKey.COMMON$ARCHIVED)}</span>
      </span>
    );
  }

  if (conversationStatus === "ERROR") {
    return (
      <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#3b2034] text-[#ffadc4] text-xs font-medium rounded-md">
        <CircleErrorIcon size={14} />
        <span>{t(I18nKey.COMMON$ERROR)}</span>
      </span>
    );
  }

  return null;
}
