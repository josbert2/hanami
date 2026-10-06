import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";

const UNREAD_MODES = ["sessions", "dot", "off"] as const;

const unreadModeOf = (value: unknown) => UNREAD_MODES.find((mode) => mode === value) ?? "sessions";

// The sidebar keeps its own copy of these three, read once at startup; it has no action to change them, so they're
// pushed through the store's public setState.
export const syncSidebarPrefs = (values: Record<string, string | number>) => {
  useSidebarPrefsStore.setState({
    appearance: { grouping: values.grouping === "off" ? "off" : "on", compact: String(values.compact ?? "off"), unreadMode: unreadModeOf(values.unreadMode) },
  });
};
