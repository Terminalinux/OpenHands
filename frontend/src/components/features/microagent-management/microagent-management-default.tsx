import { useTranslation } from "react-i18next";
import { Bot } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";

export function MicroagentManagementDefault({
  children,
}: React.PropsWithChildren) {
  const { t } = useTranslation();

  return (
    <div className="oh-agent-start">
      <span className="oh-agent-symbol">
        <Bot size={38} strokeWidth={1.5} />
      </span>
      <h1>{t(I18nKey.MICROAGENT_MANAGEMENT$READY_TO_ADD_MICROAGENT)}</h1>
      <p>
        {t(
          I18nKey.MICROAGENT_MANAGEMENT$OPENHANDS_CAN_LEARN_ABOUT_REPOSITORIES,
        )}
      </p>
      {children}
    </div>
  );
}
