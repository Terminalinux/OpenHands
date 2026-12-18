import React from "react";
import { convertRawProvidersToList } from "#/utils/convert-raw-providers-to-list";
import { useSettings } from "./query/use-settings";

export const useUserProviders = () => {
  const { data: settings, status } = useSettings();

  const providers = React.useMemo(
    () => convertRawProvidersToList(settings?.PROVIDER_TOKENS_SET),
    [settings?.PROVIDER_TOKENS_SET],
  );

  return {
    providers,
    // Before authentication resolves, the settings query is pending but
    // has not started fetching. Do not show and then detach the Git link.
    isLoadingSettings: status === "pending",
  };
};
