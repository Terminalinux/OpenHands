import { useMemo } from "react";
import { Link, Outlet, redirect, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { House } from "#/components/brand/icons";
import { useConfig } from "#/hooks/query/use-config";
import { Route } from "./+types/settings";
import OptionService from "#/api/option-service/option-service.api";
import { queryClient } from "#/query-client-config";
import { GetConfigResponse } from "#/api/option-service/option.types";
import { SAAS_NAV_ITEMS, OSS_NAV_ITEMS } from "#/constants/settings-nav";
import { useStudioCopy } from "#/components/features/studio/copy";
import { useProductionTheme } from "#/components/features/production/production-theme";
import "#/components/features/settings/studio-settings.css";
import { SettingsLayout } from "#/components/features/settings/settings-layout";

const SAAS_ONLY_PATHS = [
  "/settings/user",
  "/settings/billing",
  "/settings/credits",
  "/settings/api-keys",
];

export const clientLoader = async ({ request }: Route.ClientLoaderArgs) => {
  const url = new URL(request.url);
  const { pathname } = url;

  let config = queryClient.getQueryData<GetConfigResponse>(["config"]);
  if (!config) {
    config = await OptionService.getConfig();
    queryClient.setQueryData<GetConfigResponse>(["config"], config);
  }

  const isSaas = config?.APP_MODE === "saas";

  if (!isSaas && SAAS_ONLY_PATHS.includes(pathname)) {
    // if in OSS mode, do not allow access to saas-only paths
    return redirect("/settings");
  }

  return null;
};

function SettingsScreen() {
  const { t } = useTranslation();
  const { data: config } = useConfig();
  const location = useLocation();

  const isSaas = config?.APP_MODE === "saas";

  // Navigation items configuration
  const navItems = useMemo(() => {
    const items = [];
    if (isSaas) {
      items.push(...SAAS_NAV_ITEMS);
    } else {
      items.push(...OSS_NAV_ITEMS);
    }
    return items;
  }, [isSaas]);

  const current = navItems.find((item) => item.to === location.pathname);
  const { tone, toggle } = useProductionTheme();
  const c = useStudioCopy();

  return (
    <main
      data-testid="settings-screen"
      className="oh-settings"
      data-tone={tone}
    >
      <SettingsLayout navigationItems={navItems}>
        <header className="oh-pref-header">
          <span className="oh-pref-symbol">{current?.icon}</span>
          <h1>{t(current?.text ?? "SETTINGS$NAV_LLM")}</h1>
          <Link
            to="/"
            className="oh-toolbar-icon"
            aria-label={c.home}
            title={c.home}
          >
            <House size={18} />
          </Link>
          {toggle}
        </header>
        <div
          className="oh-pref-content custom-scrollbar-always"
          key={location.pathname}
        >
          <Outlet />
        </div>
      </SettingsLayout>
    </main>
  );
}

export default SettingsScreen;
