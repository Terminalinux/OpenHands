import { useQuery } from "@tanstack/react-query";
import { productionService } from "#/api/production/production.api";
import { useConfig } from "./use-config";
import { USE_V1_CONVERSATION_API } from "#/utils/feature-flags";

export function useProductionEnabled() {
  const { data } = useConfig();
  return data?.APP_MODE === "oss" && !!data.FEATURE_FLAGS?.PRODUCTION_PLANS;
}

export function useProductionHome() {
  return useProductionEnabled() && !USE_V1_CONVERSATION_API();
}

export const productionKey = (id: string) => ["production", id] as const;

export function useProductionOverview() {
  return useQuery({
    queryKey: ["production", "overview"],
    queryFn: ({ signal }) => productionService.overview(signal),
    refetchInterval: 15000,
    retry: 1,
    meta: { disableToast: true },
  });
}

export function useProduction(id: string, enabled: boolean) {
  return useQuery({
    queryKey: productionKey(id),
    queryFn: ({ signal }) => productionService.get(id, signal),
    enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.record.status;
      if (
        !status ||
        ["running", "planning", "paused"].includes(status) ||
        query.state.data?.agent_state === "loading"
      )
        return 2000;
      return 15000;
    },
    retry: false,
    gcTime: 0,
    meta: { disableToast: true },
  });
}
