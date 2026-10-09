import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { readStoredJson } from "@/utils/read-stored-json";
import { AFK_DEFAULT_MINUTES, FAVICON_FALLBACK_STEP_SECONDS, FAVICON_FIRST_STEP_SECONDS, FAVICON_FRAME_MS, FAVICON_PX, FAVICON_TICK_MS, MS_PER_MINUTE, RECENT_RUN_MS } from "./island-constants";
import { useIslandExtrasStore } from "./island-extras-store";
import { drawFaviconBadge, type FaviconBadge } from "./utils/draw-favicon-badge";

interface FaviconLook {
  mochi: string;
  badge?: FaviconBadge;
  title?: string;
  isAnimated?: boolean;
}

type FaviconLookName = "approval" | "question" | "water" | "error" | "working" | "done" | "music" | "afk" | "idle";

const FAVICON_LOOKS: Record<FaviconLookName, FaviconLook> = {
  approval: { mochi: "approval", badge: "#ff5a5f", title: "Pide permiso", isAnimated: true },
  question: { mochi: "question", badge: "#f5a524", title: "Te pregunta", isAnimated: true },
  water: { mochi: "question", badge: "water", title: "Hora de tomar agua" },
  error: { mochi: "error", badge: "#ff5a5f", title: "Se detuvo con un error" },
  working: { mochi: "working", title: "Trabajando", isAnimated: true },
  done: { mochi: "finished", badge: "#3dd68c", title: "Listo", isAnimated: true },
  music: { mochi: "idle", badge: "music" },
  afk: { mochi: "sleeping", title: "", isAnimated: true },
  idle: { mochi: "idle" },
};
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "pointermove"] as const;
const BASE_TITLE = document.title;

// The Linux desktop app (packages/workspaces-linux) mirrors this on its dock icon and tray: the count of things waiting
// for you, an urgent hint while Claude asks, and Mochi in the same mood.
type DesktopAttention = { count: number; isUrgent: boolean; title: string; icon: string };
const desktopBridge = (window as unknown as { workspacesDesktop?: { setAttention?: (attention: DesktopAttention) => void } }).workspacesDesktop;

const endedAtOf = (run: object) => ("endedAt" in run && typeof run.endedAt === "number" ? run.endedAt : 0);

const afkAfterMs = () => {
  const saved = readStoredJson<unknown>("lens-ws-afk", {});
  const minutes = typeof saved === "object" && saved !== null && "minutes" in saved ? Number(saved.minutes) : AFK_DEFAULT_MINUTES;
  return Math.max(1, minutes || AFK_DEFAULT_MINUTES) * MS_PER_MINUTE;
};

const faviconLink = () => {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = Object.assign(document.createElement("link"), { rel: "icon", type: "image/png" });
    document.head.append(link);
  }
  return link;
};

// The tab's icon (and title) is Mochi in the mood of the moment, by priority: permission, question, water, error,
// working (animated), done, music, away (asleep after a while without you), calm. A badge in the corner says what it
// is at a glance. Mount once, anywhere under the router.
export const TabFavicon = () => {
  const queryClient = useQueryClient();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const currentWorkspaceIdRef = useRef(currentWorkspaceId);
  currentWorkspaceIdRef.current = currentWorkspaceId;

  useEffect(() => {
    let lastActivityAt = Date.now();
    const noteActivity = () => {
      lastActivityAt = Date.now();
    };
    for (const type of ACTIVITY_EVENTS) document.addEventListener(type, noteActivity, { passive: true, capture: true });

    const canvas = Object.assign(document.createElement("canvas"), { width: FAVICON_PX, height: FAVICON_PX });
    const link = faviconLink();
    let engine: MochiBotEngine | null = null;
    let engineMochi = "";
    let lookKey = "";
    let frameAt = 0;
    let attentionKey = "";

    const currentLook = (): FaviconLookName => {
      const { runs, finishedRuns, permissions } = useRunsStore.getState();
      const pending = Object.values(permissions);
      if (pending.some((permission) => permission.toolName !== "AskUserQuestion")) return "approval";
      if (pending.length) return "question";
      if (useIslandExtrasStore.getState().water) return "water";
      const recent = Object.values(finishedRuns).filter((run) => Date.now() - endedAtOf(run) < RECENT_RUN_MS);
      if (recent.some((run) => run.state === "error")) return "error";
      if (Object.keys(runs).length) return "working";
      if (recent.some((run) => run.state === "finished")) return "done";
      if (useIslandExtrasStore.getState().music.isPlaying) return "music";
      if (Date.now() - lastActivityAt > afkAfterMs()) return "afk";
      return "idle";
    };

    const paint = () => {
      const library = window.MochiEngine;
      const context = canvas.getContext("2d");
      if (!library || !context) return;
      const lookName = currentLook();
      const look = FAVICON_LOOKS[lookName];
      // Animated looks redraw a few times a second; still ones only when they change.
      const now = performance.now();
      if (lookName === lookKey && (!look.isAnimated || now - frameAt < FAVICON_FRAME_MS)) return;
      engine ??= new library.BotEngine();
      if (engineMochi !== look.mochi) {
        engine.setState(look.mochi, true);
        engineMochi = look.mochi;
        engine.update(FAVICON_FIRST_STEP_SECONDS);
      } else engine.update(Math.min(FAVICON_FIRST_STEP_SECONDS, (now - frameAt) / 1000 || FAVICON_FALLBACK_STEP_SECONDS));
      frameAt = now;
      lookKey = lookName;
      context.clearRect(0, 0, FAVICON_PX, FAVICON_PX);
      engine.draw(context, FAVICON_PX, FAVICON_PX);
      drawFaviconBadge(context, look.badge);
      link.href = canvas.toDataURL("image/png");
      const firstRun = Object.values(useRunsStore.getState().runs)[0];
      const whereId = firstRun?.workspaceId ?? currentWorkspaceIdRef.current;
      const where = queryClient.getQueryData(workspacesQuery.queryKey)?.find((workspace) => workspace.id === whereId)?.name ?? "Workspace";
      const title = lookName === "music" ? useIslandExtrasStore.getState().music.label : look.title;
      document.title = title ? `${title}${where && lookName !== "water" && lookName !== "music" ? ` · ${where}` : ""} — ${BASE_TITLE}` : BASE_TITLE;
      if (desktopBridge?.setAttention) {
        const { finishedRuns, permissions } = useRunsStore.getState();
        const recentEnded = Object.values(finishedRuns).filter((run) => Date.now() - endedAtOf(run) < RECENT_RUN_MS && (run.state === "finished" || run.state === "error")).length;
        const count = Object.keys(permissions).length + recentEnded;
        const isUrgent = lookName === "approval" || lookName === "question";
        const key = `${lookName}|${count}`;
        // Only on a change of mood or count: the animated frames stay in the tab.
        if (key !== attentionKey) {
          attentionKey = key;
          desktopBridge.setAttention({ count, isUrgent, title: document.title, icon: link.href });
        }
      }
    };
    paint();
    const timer = window.setInterval(paint, FAVICON_TICK_MS);
    return () => {
      window.clearInterval(timer);
      for (const type of ACTIVITY_EVENTS) document.removeEventListener(type, noteActivity, { capture: true });
    };
  }, [queryClient]);
  return null;
};
