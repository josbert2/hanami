import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { Permission, Run, Workspace } from "@/api/types";
import { LOADER_PIXELS } from "@/constants";
import { useFavicon } from "@/hooks/use-favicon";
import { runAttention } from "@/utils/run-attention";
import { useSessionTabsStore } from "./session-tabs-store";
import { SESSION_TAB_SCROLL_PAD_PX } from "./thread-constants";
import { CloseIcon } from "./thread-icons";
import type { SessionTab } from "./thread-types";

interface SessionTabsProps {
  workspaces: Workspace[];
  workspaceId: string;
  sessionId: string | null;
  title: string;
  runs: Record<string, Run>;
  permissions: Record<string, Permission>;
  hasViewRun: boolean;
}

interface ShownTab extends SessionTab {
  isActive: boolean;
  isDraft: boolean;
}

const TAB_FALLBACK_COLOR = "#6b6b6b";

const TabIcon = ({ workspace }: { workspace: Workspace | undefined }) => {
  const favicon = useFavicon(workspace?.id ?? "");
  return (
    <span className="session-tab-icon" style={{ background: `color-mix(in srgb, ${workspace?.color ?? TAB_FALLBACK_COLOR} 24%, #262626)`, color: workspace?.color ?? "var(--dim)" }}>
      {workspace?.name[0]?.toUpperCase() ?? "?"}
      {workspace && workspace.icon !== "letter" && favicon ? <img src={favicon} alt="" /> : null}
    </span>
  );
};

// The sessions you opened, from any workspace, as tabs in the thread header.
export const SessionTabs = ({ workspaces, workspaceId, sessionId, title, runs, permissions, hasViewRun }: SessionTabsProps) => {
  const navigate = useNavigate();
  const stripRef = useRef<HTMLElement>(null);
  const tabs = useSessionTabsStore((state) => state.tabs);
  const rememberTab = useSessionTabsStore((state) => state.rememberTab);
  const closeTab = useSessionTabsStore((state) => state.closeTab);

  useEffect(() => {
    if (sessionId) rememberTab({ workspaceId, sessionId, title });
  }, [rememberTab, workspaceId, sessionId, title]);

  const shown: ShownTab[] = tabs
    .filter((tab) => workspaces.some((workspace) => workspace.id === tab.workspaceId))
    .map((tab) => ({ ...tab, isActive: tab.sessionId === sessionId && tab.workspaceId === workspaceId, isDraft: false }));
  // A view that is not a saved session yet shows as a temporary active tab.
  if (!shown.some((tab) => tab.isActive)) shown.push({ workspaceId, sessionId: "", title, isActive: true, isDraft: true });

  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !active) return;
    const left = active.offsetLeft - strip.offsetLeft;
    if (left < strip.scrollLeft || left + active.offsetWidth > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = left - SESSION_TAB_SCROLL_PAD_PX;
  }, [sessionId, workspaceId]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const onWheel = (event: WheelEvent) => {
      if (strip.scrollWidth <= strip.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      strip.scrollLeft += event.deltaY;
      event.preventDefault();
    };
    strip.addEventListener("wheel", onWheel, { passive: false });
    return () => strip.removeEventListener("wheel", onWheel);
  }, []);

  const openTab = (tab: SessionTab) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: tab.workspaceId, sessionId: tab.sessionId } });
  const close = (tab: SessionTab) => {
    const next = closeTab(tab.sessionId);
    if (tab.sessionId !== sessionId) return;
    if (next) openTab(next);
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
  };
  const statusOf = (tab: ShownTab) => {
    if (tab.isDraft) return hasViewRun ? "working" : "";
    const run = Object.values(runs).find((candidate) => candidate.sessionId === tab.sessionId);
    if (!run) return "";
    return runAttention(run, permissions) ? "approval" : "working";
  };

  return (
    <nav className="session-tabs" id="session-tabs" aria-label="Sesiones abiertas" ref={stripRef}>
      {shown.map((tab) => {
        const workspace = workspaces.find((candidate) => candidate.id === tab.workspaceId);
        const status = statusOf(tab);
        return (
          <div
            key={`${tab.workspaceId}:${tab.sessionId}`}
            className={`session-tab${tab.isDraft ? " is-draft" : ""}`}
            role="tab"
            tabIndex={0}
            aria-selected={tab.isActive}
            data-tab-session={tab.sessionId}
            data-tab-workspace={tab.workspaceId}
            title={`${workspace?.name ?? ""} · ${tab.title}`}
            onClick={(event) => {
              if (tab.isDraft) return;
              if (event.target instanceof Element && event.target.closest("[data-tab-close]")) return close(tab);
              openTab(tab);
            }}
            onAuxClick={(event) => {
              if (event.button !== 1 || tab.isDraft) return;
              event.preventDefault();
              close(tab);
            }}
            onKeyDown={(event) => {
              if (!["Enter", " "].includes(event.key)) return;
              event.preventDefault();
              event.currentTarget.click();
            }}
          >
            <TabIcon workspace={workspace} />
            <span className="session-tab-title">{tab.title}</span>
            {status === "working" ? (
              <span className="pixels session-tab-pixels" aria-label="Trabajando">
                {Array.from({ length: LOADER_PIXELS }, (_, index) => (
                  <i key={index} />
                ))}
              </span>
            ) : status === "approval" ? (
              <span className="session-tab-approval" aria-label="Esperando tu permiso" />
            ) : null}
            {tab.isDraft ? null : (
              <button type="button" className="session-tab-close" data-tab-close="" aria-label="Cerrar pestaña" title="Cerrar pestaña">
                <CloseIcon size={12} />
              </button>
            )}
          </div>
        );
      })}
    </nav>
  );
};
