import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { notifySettingsQuery } from "./notify-queries";
import { runKeyedAction, setNotificationPreferences } from "./notify";
import { useNotifyStore } from "./notify-store";
import { Toast } from "./toast";
import { useLiveNotifications } from "./use-live-notifications";
import { isTyping } from "./utils/is-typing";
import { DESKTOP_NOTIFY_DEFAULT } from "./notify-constants";
import { appearanceText } from "./utils/read-appearance";

const NUMBER_KEY = /^[1-9]$/;

// Ask once, on the first click anywhere: browsers only allow the prompt after a user gesture.
const useAskNotificationPermission = () => {
  useEffect(() => {
    const ask = () => {
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    };
    document.addEventListener("pointerdown", ask, { once: true });
    return () => document.removeEventListener("pointerdown", ask);
  }, []);
};

const useNumberKeys = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || !NUMBER_KEY.test(event.key)) return;
      if (isTyping(document.activeElement)) return;
      if (runKeyedAction(Number(event.key) - 1)) event.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};

const useNotificationSettings = () => {
  const settings = useQuery(notifySettingsQuery);
  useEffect(() => {
    if (settings.data) setNotificationPreferences({ ...settings.data.notifications, desktop: appearanceText("desktopNotify", DESKTOP_NOTIFY_DEFAULT) === "on" });
  }, [settings.data]);
};

// Mount once inside the router: the corner toasts, the number keys, the settings and the live run/permission notices.
export const NotificationHost = () => {
  useAskNotificationPermission();
  useNumberKeys();
  useNotificationSettings();
  useLiveNotifications();
  const { toasts, keyedId, hasToastStack } = useNotifyStore(useShallow((state) => ({ toasts: state.toasts, keyedId: state.keyedIds[0] ?? null, hasToastStack: state.hasToastStack })));
  if (!hasToastStack) return null;
  return createPortal(
    <div id="toast-stack" className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <Toast key={toast.renderKey} notice={toast} isKeyed={toast.id === keyedId} />
      ))}
    </div>,
    document.body,
  );
};
