import { useTranslation } from "react-i18next";
import { I18nKey } from "#/i18n/declaration";
import { ArrowDown as ArrowSendIcon } from "#/components/brand/icons";

interface ScrollToBottomButtonProps {
  onClick: () => void;
}

export function ScrollToBottomButton({ onClick }: ScrollToBottomButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="scroll-to-bottom"
      aria-label={t(I18nKey.CHAT_INTERFACE$TO_BOTTOM)}
      className="button-base p-1 hover:bg-neutral-500 cursor-pointer"
    >
      <ArrowSendIcon width={15} height={15} />
    </button>
  );
}
