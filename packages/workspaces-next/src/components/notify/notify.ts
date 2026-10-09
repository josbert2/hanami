import { DEFAULT_NOTICE_ID, DEFAULT_PREFERENCES, DESKTOP_NOTIFY_DEFAULT, NOTICE_STYLE_KEY, SWITCHABLE_KINDS, TOAST_LEAVE_MS, TOAST_LIFETIME_MS } from "./notify-constants";
import { useNotifyStore } from "./notify-store";
import type { NotificationPreferences, NotifyAction, NotifyKind, NotifyOptions, ShownNotice } from "./notify-types";
import { playNoticeSound } from "./utils/play-notice-sound";
import { focusApp } from "@/utils/focus-app";
import { appearanceText } from "./utils/read-appearance";

// Notifications: an in-app notice (above the composer, or a toast in the corner), a system notification when Lens
// isn't in front, and Mochi's sound for the moment. What fires is decided by settings.notifications on the server.
let preferences: NotificationPreferences = { ...DEFAULT_PREFERENCES, desktop: appearanceText("desktopNotify", DESKTOP_NOTIFY_DEFAULT) === "on" };
const lifetimeTimers = new Map<string, number>();
const systemNotifications = new Map<string, Notification>();
const keyedActions = new Map<string, NotifyAction[]>();
let nextRenderKey = 0;

export const setNotificationPreferences = (next: Partial<NotificationPreferences>) => {
  preferences = { ...preferences, ...next };
};

const noticeStyle = () => {
  try {
    return localStorage.getItem(NOTICE_STYLE_KEY) === "corner" ? "corner" : "composer";
  } catch {
    return "composer";
  }
};

const isSwitchable = (kind: string): kind is (typeof SWITCHABLE_KINDS)[number] => SWITCHABLE_KINDS.some((candidate) => candidate === kind);

// Notices opened with `keys: true` answer to the number keys; only the oldest one listens (and shows the hints).
export const keyedNoticeId = () => keyedActions.keys().next().value ?? null;

export const runKeyedAction = (actionIndex: number) => {
  const id = keyedNoticeId();
  const action = id === null ? undefined : keyedActions.get(id)?.[actionIndex];
  if (!action || id === null) return false;
  action.run();
  dismissNotification(id);
  return true;
};

const removeComposerNotice = (id: string) => {
  window.clearTimeout(lifetimeTimers.get(id));
  lifetimeTimers.delete(id);
  useNotifyStore.setState((current) => ({ composerNotices: current.composerNotices.filter((notice) => notice.id !== id) }));
};

export const dismissNotification = (id: string) => {
  if (keyedActions.delete(id)) useNotifyStore.setState({ keyedIds: [...keyedActions.keys()] });
  removeComposerNotice(id);
  systemNotifications.get(id)?.close();
  systemNotifications.delete(id);
  const leaving = useNotifyStore.getState().toasts.find((toast) => toast.id === id && !toast.isLeaving);
  if (!leaving) return;
  useNotifyStore.setState((current) => ({ toasts: current.toasts.map((toast) => (toast === leaving ? { ...toast, isLeaving: true } : toast)) }));
  window.setTimeout(() => useNotifyStore.setState((current) => ({ toasts: current.toasts.filter((toast) => toast.renderKey !== leaving.renderKey) })), TOAST_LEAVE_MS);
};

const openSystemNotification = (id: string, title: string, body: string, onOpen?: () => void) => {
  const isAllowed = preferences.desktop !== false && "Notification" in window && Notification.permission === "granted";
  if (!isAllowed) return;
  try {
    const system = new Notification(title, { body: body.replace(/<[^>]+>/g, ""), tag: id, silent: true });
    system.onclick = () => {
      focusApp();
      onOpen?.();
      dismissNotification(id);
    };
    systemNotifications.set(id, system);
  } catch {}
};

export const notify = ({ id = DEFAULT_NOTICE_ID, kind, title, body = "", persistent = false, actions = [], onOpen, keys = false, workspaceId }: NotifyOptions) => {
  const preferenceKey: NotifyKind = kind === "error" ? "finished" : kind;
  // Kinds without their own switch (info, mentor…) always show; only the ones you can turn off are filtered.
  if (isSwitchable(preferenceKey) && !preferences[preferenceKey]) return;
  const isInFront = document.visibilityState === "visible" && document.hasFocus();
  if (preferences.onlyWhenHidden && isInFront) return;
  dismissNotification(id);
  playNoticeSound(kind, preferences.sounds);
  if (!isInFront) openSystemNotification(id, title, body, onOpen);

  if (keys && actions.length) {
    keyedActions.set(id, actions);
    useNotifyStore.setState({ keyedIds: [...keyedActions.keys()] });
  }
  nextRenderKey += 1;
  const shown: ShownNotice = { id, renderKey: nextRenderKey, kind, title, body, actions, keys, isLeaving: false, workspaceId };
  const store = useNotifyStore.getState();
  if (noticeStyle() === "composer" && store.composerSinks > 0) {
    useNotifyStore.setState((current) => ({ composerNotices: [...current.composerNotices.filter((notice) => notice.id !== id), shown] }));
    if (!persistent) lifetimeTimers.set(id, window.setTimeout(() => removeComposerNotice(id), TOAST_LIFETIME_MS));
    return;
  }
  useNotifyStore.setState((current) => ({ toasts: [...current.toasts, shown], hasToastStack: true }));
  if (!persistent) lifetimeTimers.set(id, window.setTimeout(() => dismissNotification(id), TOAST_LIFETIME_MS));
};
