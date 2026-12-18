import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Blocks, FolderGit2 } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";

export function ConnectToProviderMessage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 justify-between h-full">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-[10px]">
          <FolderGit2 size={23} />
          <span className="leading-5 font-bold text-base text-white">
            {t(I18nKey.COMMON$OPEN_REPOSITORY)}
          </span>
        </div>
        <p>{t("HOME$CONNECT_PROVIDER_MESSAGE")}</p>
      </div>
      <Link
        data-testid="navigate-to-settings-button"
        to="/settings/integrations"
        className="oh-provider-link"
      >
        <Blocks size={18} />
        {t("SETTINGS$NAV_INTEGRATIONS")}
      </Link>
    </div>
  );
}
