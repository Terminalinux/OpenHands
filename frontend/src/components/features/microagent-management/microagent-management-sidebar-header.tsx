import { useTranslation } from "react-i18next";
import { CircleHelp } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";
import { DOCUMENTATION_URL } from "#/utils/constants";

export function MicroagentManagementSidebarHeader() {
  const { t } = useTranslation();

  return (
    <div>
      <h1 className="text-white text-[28px] font-bold">
        {t(I18nKey.MICROAGENT_MANAGEMENT$DESCRIPTION)}
      </h1>
      <p className="text-white text-sm font-normal leading-[20px] pt-2">
        {t(I18nKey.MICROAGENT_MANAGEMENT$USE_MICROAGENTS)}
        <a
          href={DOCUMENTATION_URL.MICROAGENTS.MICROAGENTS_OVERVIEW}
          target="_blank"
          rel="noopener noreferrer"
        >
          <CircleHelp
            size={17}
            className="inline-block ml-1 text-primary"
            aria-label={t(I18nKey.MICROAGENT_MANAGEMENT$DESCRIPTION)}
          />
        </a>
      </p>
    </div>
  );
}
