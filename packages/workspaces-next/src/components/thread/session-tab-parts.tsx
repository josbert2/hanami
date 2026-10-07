import type { CSSProperties } from "react";
import type { Workspace } from "@/api/types";
import { CrownIcon } from "@/components/icons/status-icons";
import { PixelLoader } from "@/components/loaders";
import { useFavicon } from "@/hooks/use-favicon";
import type { SessionTabStatus } from "./use-session-tab-statuses";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
// Ctrl+Alt+1-9: Chrome already takes Ctrl+1-9 and Alt+1-9 switches profiles here.
export const TAB_SHORTCUT_KEYS = IS_MAC ? ["⌘", "⌥"] : ["Ctrl", "Alt"];

// The workspace's mark on a tab: its letter in its color, its favicon, the crown, or the bubble of a Consulta.
export const SessionTabIcon = ({ workspace, isLarge = false }: { workspace: Workspace | undefined; isLarge?: boolean }) => {
  const favicon = useFavicon(workspace?.id ?? "");
  const size = isLarge ? " is-large" : "";
  if (workspace?.scratch)
    return (
      <span className={`tabbar-icon is-consulta${size}`} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M7.5 18.5 4 21V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8.5a3 3 0 0 1-3 3Z" />
        </svg>
      </span>
    );
  if (workspace?.icon === "crown")
    return (
      <span className={`tabbar-icon is-crown${size}`} aria-hidden="true">
        <CrownIcon />
      </span>
    );
  if (workspace && workspace.icon !== "letter" && favicon)
    return (
      <span className={`tabbar-icon is-favicon${size}`} aria-hidden="true">
        <img className="workspace-favicon" src={favicon} alt="" />
      </span>
    );
  return (
    <span className={`tabbar-icon${size}`} style={workspace ? ({ "--ws": workspace.color } as CSSProperties) : undefined} aria-hidden="true">
      {workspace?.name[0]?.toUpperCase() ?? "?"}
    </span>
  );
};

// The pixel loader while it works; a dot in the state's color (Ajustes → Estados) when it waits, failed or has news.
export const SessionTabState = ({ status }: { status: SessionTabStatus }) => {
  if (status === "idle") return null;
  return <span className="tabbar-state">{status === "working" ? <PixelLoader className="tabbar-pixels" /> : <i className={`tabbar-dot is-${status}`} aria-hidden="true" />}</span>;
};

export const TabCloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const TabPlusIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const TabChevronIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const TabCheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

// The number Ctrl+Alt+N jumps to: 1–8 by position, 9 always the last one.
export const tabNumber = (index: number, count: number) => (index < 8 ? String(index + 1) : index === count - 1 ? "9" : "");

export const shortTitle = (title: string, max: number) => (title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title);
