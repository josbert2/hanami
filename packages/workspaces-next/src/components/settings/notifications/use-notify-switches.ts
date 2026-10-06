import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { setNotificationPreferences } from "@/components/notify/notify";
import { notifySettingsQuery } from "@/components/notify/notify-queries";
import type { NotificationPreferences } from "@/components/notify/notify-types";
import { sendJson } from "@/components/side-panel/utils/send-json";

type NotifySwitchKey = Exclude<keyof NotificationPreferences, "desktop">;

interface NotifySettingsData {
  notifications?: Partial<NotificationPreferences>;
}

const APP_SETTINGS_KEY = ["settings"];

// The data-notify switches: settings.notifications on the server (PATCH /api/settings), on unless saved off, except
// "Solo si Lens no está al frente", which starts off. The switch flips at once, like the legacy.
export const useNotifySwitches = () => {
  const queryClient = useQueryClient();
  const settings = useQuery(notifySettingsQuery);
  const save = useMutation({
    mutationFn: (changes: Partial<NotificationPreferences>) => sendJson<NotifySettingsData>("/settings", "PATCH", { notifications: changes }),
    // The switch already shows the new value; quick toggles would race if each answer overwrote it.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: APP_SETTINGS_KEY, exact: true }),
  });

  const isOn = (key: NotifySwitchKey) => settings.data?.notifications?.[key] ?? key !== "onlyWhenHidden";
  const toggle = (key: NotifySwitchKey) => {
    const next = !isOn(key);
    queryClient.setQueryData(notifySettingsQuery.queryKey, (current: NotifySettingsData | undefined) => ({ ...current, notifications: { ...current?.notifications, [key]: next } }));
    setNotificationPreferences({ [key]: next });
    save.mutate({ [key]: next });
  };
  return { isOn, toggle };
};
