import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { productionService } from "#/api/production/production.api";
import { ProductionCommand } from "#/api/production/production.types";
import { productionKey } from "#/hooks/query/use-production";

export function useProductionCommand(id: string, revision: number) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["production-command", id],
    mutationFn: (command: ProductionCommand) =>
      productionService.update(id, revision, command),
    onMutate: async () => {
      await client.cancelQueries({ queryKey: productionKey(id) });
    },
    onSuccess: (snapshot) => {
      client.setQueryData(productionKey(id), snapshot);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["production"] }),
    retry: false,
    meta: { disableToast: true },
  });
}

export function useProjectImport(id: string, revision: number) {
  const client = useQueryClient();
  const [progress, setProgress] = useState(0);
  const mutation = useMutation({
    mutationKey: ["production-import", id],
    mutationFn: (file: File) =>
      productionService.importProject(id, revision, file, setProgress),
    onMutate: async () => {
      setProgress(0);
      await client.cancelQueries({ queryKey: productionKey(id) });
    },
    onSuccess: (snapshot) => {
      client.setQueryData(productionKey(id), snapshot);
      client.invalidateQueries({ queryKey: ["workspace-files", id] });
    },
    onSettled: () => client.invalidateQueries({ queryKey: productionKey(id) }),
    retry: false,
    gcTime: 0,
    meta: { disableToast: true },
  });
  return { ...mutation, progress };
}
