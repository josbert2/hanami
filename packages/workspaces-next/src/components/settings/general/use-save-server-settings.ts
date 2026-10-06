import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { serverSettingsQuery } from "./general-queries";
import type { ServerSettings, ServerSettingsChanges } from "./general-types";

// Like the legacy saveSettings: PATCH merges on the server and what comes back is the new truth; a failure keeps the old.
export const useSaveServerSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ServerSettingsChanges) => sendJson<ServerSettings>("/settings", "PATCH", changes),
    onMutate: (changes) => {
      queryClient.setQueryData(serverSettingsQuery.queryKey, (current) =>
        current ? { ...current, ...changes, defaults: { ...current.defaults, ...changes.defaults } } : current,
      );
    },
    onSuccess: (settings) => queryClient.setQueryData(serverSettingsQuery.queryKey, settings),
    onError: () => void queryClient.invalidateQueries({ queryKey: serverSettingsQuery.queryKey }),
  });
};
