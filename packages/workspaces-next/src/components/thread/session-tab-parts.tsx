import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { CSSProperties } from "react";
import type { Workspace } from "@/api/types";
import { CrownIcon } from "@/components/icons/status-icons";
import { PixelLoader } from "@/components/loaders";
import { useFavicon } from "@/hooks/use-favicon";
import { botImage, useBot, useBotGroup } from "@/components/bots/bots-query";
import type { SessionTabStatus } from "./use-session-tab-statuses";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
// Ctrl+Alt+1-9: Chrome already takes Ctrl+1-9 and Alt+1-9 switches profiles here.
export const TAB_SHORTCUT_KEYS = IS_MAC ? ["⌘", "⌥"] : ["Ctrl", "Alt"];

// Claude's asterisk: the mark of a workspace that only has its letter (tabs and the sidebar).
export const ClaudeAsterisk = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.2c.5 0 .8.3.9.8l.6 5.6 3.6-4.3c.3-.4.8-.4 1.2-.1.3.3.4.8.1 1.1l-3.2 4.6 5.3-1.6c.5-.1 1 .1 1.1.6.1.5-.1.9-.6 1.1l-5.2 1.9 5.4 1.2c.5.1.8.6.7 1.1-.1.5-.6.7-1.1.6l-5.5-1 3.6 4.1c.3.4.3.9-.1 1.2-.4.3-.9.3-1.2-.1l-3.6-4.2-.4 5.6c0 .5-.4.9-.9.9s-.9-.4-.9-.9l-.4-5.6-3.6 4.2c-.3.4-.8.4-1.2.1-.4-.3-.4-.8-.1-1.2l3.6-4.1-5.5 1c-.5.1-1-.1-1.1-.6-.1-.5.2-1 .7-1.1l5.4-1.2-5.2-1.9c-.5-.2-.7-.6-.6-1.1.1-.5.6-.7 1.1-.6l5.3 1.6-3.2-4.6c-.3-.3-.2-.8.1-1.1.4-.3.9-.3 1.2.1l3.6 4.3.6-5.6c.1-.5.4-.8.9-.8Z" />
  </svg>
);

// The workspace's mark on a tab: its letter in its color, its favicon, the crown, or the bubble of a Consulta. On the
// tab itself (asClaude) a workspace with only its letter wears Claude's asterisk instead.
export const SessionTabIcon = ({ workspace, isLarge = false, asClaude = false }: { workspace: Workspace | undefined; isLarge?: boolean; asClaude?: boolean }) => {
  const favicon = useFavicon(workspace?.id ?? "");
  const size = isLarge ? " is-large" : "";
  const bot = useBot(workspace?.bot);
  const group = useBotGroup(workspace?.bot);
  const face = bot ?? group?.bots[0];
  // Las pestañas de un bot llevan su mascota: se distinguen de las de un workspace.
  if (workspace?.bot)
    return (
      <span className={`tabbar-icon is-bot${size}`} aria-hidden="true">
        {face ? <img src={botImage(face)} alt="" /> : null}
      </span>
    );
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
  if (asClaude)
    return (
      <span className={`tabbar-icon is-claude${size}`} aria-hidden="true">
        <ClaudeAsterisk />
      </span>
    );
  return (
    <span className={`tabbar-icon${size}`} style={workspace ? ({ "--ws": workspace.color } as CSSProperties) : undefined} aria-hidden="true">
      {workspace?.name[0]?.toUpperCase() ?? "?"}
    </span>
  );
};

// The pixel loader while it works; a dot in the state's color (Ajustes → Estados) when it waits, failed or has news.
// What waits for you sits where the close button goes (permiso, pregunta, falló), drawn from the Iconsax set of the
// mockup manual-20261021-pestanas-estados; working spins on the icon instead and unread is a small dot.
export const DONE_CHECK_PATH =
  "M19.9295 5.64928C20.2224 5.35644 20.6972 5.35654 20.9901 5.64928C21.283 5.94217 21.283 6.41693 20.9901 6.70983L9.35043 18.3495C9.05754 18.6424 8.58278 18.6424 8.28988 18.3495L2.99985 13.0594C2.70715 12.7665 2.70702 12.2917 2.99985 11.9989C3.29269 11.7063 3.76755 11.7063 4.06039 11.9989L8.82016 16.7587L19.9295 5.64928Z";

export const STATE_GLYPHS: Partial<Record<SessionTabStatus, string[]>> = {
  approval: [
    "M11.9999 22.7595C10.9099 22.7595 9.8299 22.4395 8.9799 21.8095L4.6799 18.5995C3.5399 17.7495 2.6499 15.9695 2.6499 14.5595V7.11945C2.6499 5.57945 3.7799 3.93945 5.2299 3.39945L10.2199 1.52945C11.2099 1.15945 12.7699 1.15945 13.7599 1.52945L18.7499 3.39945C20.1999 3.93945 21.3299 5.57945 21.3299 7.11945V14.5495C21.3299 15.9695 20.4399 17.7395 19.2999 18.5895L14.9999 21.7995C14.1699 22.4395 13.0899 22.7595 11.9999 22.7595ZM10.7499 2.93945L5.7599 4.80945C4.9099 5.12945 4.1599 6.20945 4.1599 7.12945V14.5595C4.1599 15.5095 4.8299 16.8395 5.5799 17.3995L9.8799 20.6095C11.0299 21.4695 12.9699 21.4695 14.1299 20.6095L18.4299 17.3995C19.1899 16.8295 19.8499 15.5095 19.8499 14.5595V7.11945C19.8499 6.20945 19.0999 5.12945 18.2499 4.79945L13.2599 2.92945C12.5799 2.68945 11.4199 2.68945 10.7499 2.93945Z",
  ],
  question: [
    "M8 22.3194C7.72 22.3194 7.42998 22.2494 7.16998 22.1094C6.59998 21.8094 6.25 21.2094 6.25 20.5694V19.1495C3.23 18.8395 1.25 16.6194 1.25 13.4394V7.43945C1.25 3.99945 3.56 1.68945 7 1.68945H17C20.44 1.68945 22.75 3.99945 22.75 7.43945V13.4394C22.75 16.8794 20.44 19.1894 17 19.1894H13.23L8.96997 22.0295C8.67997 22.2195 8.34 22.3194 8 22.3194ZM7 3.17944C4.42 3.17944 2.75 4.84944 2.75 7.42944V13.4295C2.75 16.0095 4.42 17.6795 7 17.6795C7.41 17.6795 7.75 18.0195 7.75 18.4295V20.5595C7.75 20.6895 7.83 20.7495 7.88 20.7795C7.93001 20.8095 8.03001 20.8395 8.14001 20.7695L12.59 17.8095C12.71 17.7295 12.86 17.6795 13.01 17.6795H17.01C19.59 17.6795 21.26 16.0095 21.26 13.4295V7.42944C21.26 4.84944 19.59 3.17944 17.01 3.17944H7Z",
    "M11.9998 12.1094C11.5898 12.1094 11.2498 11.7694 11.2498 11.3594V11.1494C11.2498 9.98941 12.0998 9.4194 12.4198 9.1994C12.7898 8.9494 12.9098 8.77941 12.9098 8.51941C12.9098 8.01941 12.4998 7.60938 11.9998 7.60938C11.4998 7.60938 11.0898 8.01941 11.0898 8.51941C11.0898 8.92941 10.7498 9.26941 10.3398 9.26941C9.92984 9.26941 9.58984 8.92941 9.58984 8.51941C9.58984 7.18941 10.6698 6.10938 11.9998 6.10938C13.3298 6.10938 14.4098 7.18941 14.4098 8.51941C14.4098 9.65941 13.5698 10.2294 13.2598 10.4394C12.8698 10.6994 12.7498 10.8694 12.7498 11.1494V11.3594C12.7498 11.7794 12.4098 12.1094 11.9998 12.1094Z",
    "M12 14.5996C11.58 14.5996 11.25 14.2596 11.25 13.8496C11.25 13.4396 11.59 13.0996 12 13.0996C12.41 13.0996 12.75 13.4396 12.75 13.8496C12.75 14.2596 12.42 14.5996 12 14.5996Z",
  ],
  error: [
    "M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z",
    "M12 13.75C11.59 13.75 11.25 13.41 11.25 13V8C11.25 7.59 11.59 7.25 12 7.25C12.41 7.25 12.75 7.59 12.75 8V13C12.75 13.41 12.41 13.75 12 13.75Z",
    "M12 17C11.45 17 11 16.55 11 16C11 15.45 11.45 15 12 15C12.55 15 13 15.45 13 16C13 16.55 12.55 17 12 17Z",
  ],
};

export const SessionTabState = ({ status }: { status: SessionTabStatus }) => {
  if (status === "idle") return null;
  return <span className="tabbar-state">{status === "working" ? <PixelLoader className="tabbar-pixels" /> : <i className={`tabbar-dot is-${status}`} aria-hidden="true" />}</span>;
};

// The tab's own tail (Variante 4 of the states): a glyph for what waits for you, a dot for unread, nothing otherwise.
// Agents working where the tab doesn't show a run of its own (subagents in the background, another agent in the
// workspace) spin in their own color, unless something waits for you.
export const TabTailState = ({ status, busyKind = null }: { status: SessionTabStatus; busyKind?: "subagents" | "agents" | null }) => {
  if (status === "working") return <span className="tabbar-tail-state is-working"><i className="tabbar-ring" aria-hidden="true" /></span>;
  if (busyKind && (status === "idle" || status === "unread"))
    return (
      <span className={`tabbar-tail-state is-working is-${busyKind}`} title={busyKind === "subagents" ? "Subagentes trabajando en segundo plano" : "Hay agentes trabajando en este workspace"}>
        <i className="tabbar-ring" aria-hidden="true" />
      </span>
    );
  // Finished and not seen yet: the green check, with a ring that runs out like a timer once it lands.
  if (status === "unread") {
    return (
      <span className="tabbar-tail-state is-unread is-done" title="Hecho">
        <svg className="tabbar-done-timer" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="7.25" pathLength="100" />
        </svg>
        <svg className="tabbar-done-check" viewBox="0 0 24 24" aria-hidden="true">
          <path d={DONE_CHECK_PATH} />
        </svg>
      </span>
    );
  }
  const glyph = STATE_GLYPHS[status];
  if (!glyph) return null;
  return (
    <span className={`tabbar-tail-state is-${status}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {glyph.map((path) => (
          <path key={path.slice(0, 24)} d={path} />
        ))}
      </svg>
    </span>
  );
};

export const TabCloseIcon = () => (
  <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
    {CLOSE_X_PATHS}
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
