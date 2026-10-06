import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { NotificationPreferences } from "./notify-types";

interface NotifySettings {
  notifications?: Partial<NotificationPreferences>;
}

export const notifySettingsQuery = queryOptions({
  queryKey: ["settings", "notifications"],
  queryFn: ({ signal }) => apiRequest<NotifySettings>("/settings", { signal }).catch((): NotifySettings => ({})),
});
