import { appearanceText } from "./read-appearance";

// Ajustes → Avisos del sistema: a system notification only while you aren't looking at the app.
export const desktopNotify = (title: string, body: string, onClick?: () => void) => {
  if (appearanceText("desktopNotify", "off") !== "on" || !("Notification" in window) || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    const notification = new Notification(title, { body, tag: title });
    notification.onclick = () => {
      window.focus();
      onClick?.();
      notification.close();
    };
  } catch {}
};
