import { focusApp } from "@/utils/focus-app";
import { DESKTOP_NOTIFY_DEFAULT } from "../notify-constants";
import { appearanceText } from "./read-appearance";

// Ajustes → Avisos del sistema: a system notification only while you aren't looking at the app.
export const desktopNotify = (title: string, body: string, onClick?: () => void) => {
  if (appearanceText("desktopNotify", DESKTOP_NOTIFY_DEFAULT) !== "on" || !("Notification" in window) || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    const notification = new Notification(title, { body, tag: title });
    notification.onclick = () => {
      focusApp();
      onClick?.();
      notification.close();
    };
  } catch {}
};
