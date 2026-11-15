import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import type { Permission, Run } from "@/api/types";
import { appearanceText } from "@/components/notify/utils/read-appearance";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { ClaudeAsterisk } from "@/components/thread/session-tab-parts";
import { useThreadStore } from "@/components/thread/thread-store";
import type { ThreadItem } from "@/components/thread/thread-types";
import { parseUserMessage } from "@/components/thread/utils/parse-user-message";
import { buildTaskList } from "@/components/thread/utils/task-list";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { PINNED_ASK_FALLBACK_HEADER_PX, PINNED_ASK_RING_RADIUS, PINNED_ASK_SPIN_SHARE, PINNED_ASK_TOP_GAP_PX, PINNED_ASK_VIEW_SLACK_PX } from "./island-constants";
import { formatTook } from "./utils/format-took";
import { shortAsk } from "./utils/short-ask";

const RING = 2 * Math.PI * PINNED_ASK_RING_RADIUS;
const NO_ITEMS: ThreadItem[] = [];

interface PinnedView {
  askId: string;
  status: "waiting" | "working" | "done" | "stopped";
  summary: string;
  now: ReactNode;
  mid: ReactNode;
  isSpinning: boolean;
  dash: number;
  // When you sent it: the pill counts the time while Claude works on it.
  startedAt: number | null;
  topPx: number;
}

interface PinnedInputs {
  items: ThreadItem[];
  run: Run | undefined;
  permissions: Record<string, Permission>;
}

type PinnedContent = Omit<PinnedView, "topPx">;

interface ContentCache {
  items: ThreadItem[] | null;
  run: Run | undefined;
  permissions: Record<string, Permission> | null;
  setting: string;
  content: PinnedContent | null;
}

const lastAskIndex = (items: ThreadItem[]) => items.map((item) => item.kind === "text" && item.role === "user").lastIndexOf(true);

// What the pill says depends only on the transcript, the run and the setting: worked out again only when one changed,
// not on every scroll frame or DOM mutation of the streaming answer.
const describeAsk = ({ items, run, permissions }: PinnedInputs, index: number, setting: string): PinnedContent | null => {
  const ask = items[index];
  if (!ask || ask.kind !== "text") return null;

  // The tasks of this ask: new since the message, or still open from before.
  const before = buildTaskList(items.slice(0, index));
  const tasks = buildTaskList(items).filter((task) => {
    const earlier = before.find((candidate) => candidate.id === task.id && candidate.subject === task.subject);
    return !earlier || earlier.status !== "completed";
  });
  if (setting === "tasks" && !tasks.length) return null;
  const isWaiting = Boolean(run) && Object.values(permissions).some((permission) => permission.runId === run?.runId);
  const done = tasks.filter((task) => task.status === "completed").length;
  const current = tasks.find((task) => task.status === "in_progress") ?? tasks.find((task) => task.status !== "completed");
  const after = items.slice(index + 1);
  const pedidos = after.flatMap((item) => (item.kind === "tool" && /anotar_pedido$/.test(item.name ?? "") && item.input?.title ? [item.input.title] : []));
  const summary = pedidos.length ? `${pedidos[0]}${pedidos.length > 1 ? ` y ${pedidos.length - 1} más` : ""}` : shortAsk(parseUserMessage(ask.text).text);
  const isFinished = !run && (!tasks.length || done === tasks.length);
  const lastAt = after.flatMap((item) => (item.at ? [item.at] : [])).at(-1);
  const took = ask.at && lastAt && lastAt > ask.at ? ` en ${formatTook(lastAt - ask.at)}` : "";
  const progress = tasks.length ? <span> · {done} de {tasks.length}</span> : null;

  let now: ReactNode;
  if (isWaiting) now = <><b>Esperando tu permiso</b>{progress}</>;
  else if (run) now = tasks.length ? <><b>{current?.activeForm || current?.subject || "Trabajando"}</b><span> · {Math.min(done + 1, tasks.length)} de {tasks.length}</span></> : <b>Trabajando en</b>;
  else if (isFinished) now = tasks.length ? `${tasks.length === 1 ? "1 tarea lista" : `${tasks.length} tareas listas`}${took}` : `Claude respondió${took}`;
  else now = <>Claude paró{progress}</>;

  const share = tasks.length ? done / tasks.length : isFinished ? 1 : 0;
  const isSpinning = Boolean(run) && !tasks.length;
  const mid = isFinished ? (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" className="pinned-ask-check">
      <path d="m6 12.5 4 4 8-9"></path>
    </svg>
  ) : tasks.length ? (
    <span>{done}</span>
  ) : null;
  return {
    askId: ask.id,
    status: isWaiting ? "waiting" : run ? "working" : isFinished ? "done" : "stopped",
    summary,
    now,
    mid,
    isSpinning,
    dash: (isSpinning ? PINNED_ASK_SPIN_SHARE : share) * RING,
    startedAt: ask.at ?? null,
  };
};

const computeView = (inputs: PinnedInputs, thread: HTMLElement, container: HTMLElement, cache: ContentCache): { content: PinnedContent; topPx: number } | null => {
  const setting = appearanceText("pinnedAsk", "on");
  if (setting === "off" || thread.hidden || thread.classList.contains("is-empty")) return null;
  const isFresh = cache.items === inputs.items && cache.run === inputs.run && cache.permissions === inputs.permissions && cache.setting === setting;
  if (!isFresh) {
    const index = lastAskIndex(inputs.items);
    Object.assign(cache, { ...inputs, setting, content: describeAsk(inputs, index, setting) });
  }
  if (!cache.content) return null;
  const message = container.querySelector(`[data-user-id="${CSS.escape(cache.content.askId)}"]`);
  // Only once the message is above the view: below it (scrolled up past it) the pill would point the wrong way.
  if (!message || message.getBoundingClientRect().bottom > container.getBoundingClientRect().top + PINNED_ASK_VIEW_SLACK_PX) return null;
  const headerHeight = thread.querySelector<HTMLElement>(".thread-header")?.offsetHeight || PINNED_ASK_FALLBACK_HEADER_PX;
  return { content: cache.content, topPx: headerHeight + PINNED_ASK_TOP_GAP_PX };
};

// How long it has been working on it, ticking every second ("1:42").
const Elapsed = ({ since }: { since: number }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const minutes = Math.floor(seconds / 60);
  const label = minutes >= 60 ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}` : `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return <span className="pinned-ask-time">{label}</span>;
};

const CLAUDE_MARK = (
  <span className="pinned-ask-claude">
    <ClaudeAsterisk />
  </span>
);

// Mensaje fijado (Ajustes → Apariencia): once your last message scrolls out of view, a pill floats under the header
// with what you asked in a few words and how far Claude got ("Claude respondió en 42 s"). A click takes you back to
// the message. It portals itself into #thread, so it can be mounted next to the island.
export const PinnedAsk = () => {
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();
  const { runs, permissions } = useRunsStore(useShallow((state) => ({ runs: state.runs, permissions: state.permissions })));
  const run = Object.values(runs).find((candidate) => candidate.workspaceId === workspaceId && (candidate.sessionId ? candidate.sessionId === sessionId : !sessionId));
  const viewKey = sessionId ?? (run ? `run:${run.runId}` : null);
  const items = useThreadStore((state) => (viewKey ? (state.itemsByKey[viewKey] ?? NO_ITEMS) : NO_ITEMS));
  const [thread, setThread] = useState<HTMLElement | null>(null);
  const [view, setView] = useState<(PinnedView & { content: PinnedContent }) | null>(null);
  const contentCacheRef = useRef<ContentCache>({ items: null, run: undefined, permissions: null, setting: "", content: null });
  const inputsRef = useRef<PinnedInputs>({ items, run, permissions });
  inputsRef.current = { items, run, permissions };
  const scheduleRef = useRef<() => void>(() => {});
  // The setting is read on each paint; watching it here repaints the pill the moment Ajustes changes it.
  const setting = useAppearanceStore((state) => state.values.pinnedAsk);

  useEffect(() => {
    const threadElement = document.getElementById("thread");
    const container = document.getElementById("messages");
    if (!threadElement || !container) return;
    setThread(threadElement);
    let frameId = 0;
    const schedule = () => {
      if (frameId) return;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        const next = computeView(inputsRef.current, threadElement, container, contentCacheRef.current);
        // Same words at the same height keep the same state: no re-render.
        setView((current) => (next && current?.content === next.content && current.topPx === next.topPx ? current : next ? { ...next.content, topPx: next.topPx, content: next.content } : null));
      });
    };
    scheduleRef.current = schedule;
    container.addEventListener("scroll", schedule, { passive: true });
    const observer = new MutationObserver(schedule);
    observer.observe(container, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frameId);
      container.removeEventListener("scroll", schedule);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      scheduleRef.current = () => {};
    };
  }, [workspaceId, sessionId]);

  useEffect(() => scheduleRef.current(), [items, run, permissions, setting]);

  if (!thread) return null;
  const goToMessage = () => {
    if (!view) return;
    document.getElementById("messages")?.querySelector(`[data-user-id="${CSS.escape(view.askId)}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  return createPortal(
    <div className="pinned-ask-wrap" hidden={!view} style={view ? { top: view.topPx } : undefined} onClick={goToMessage}>
      {view ? (
        <button type="button" className="pinned-ask" data-status={view.status} aria-label={`Ir a tu mensaje: ${view.summary}`}>
          {/* Mockup manual-20261115-1300-pill-trabajando, A: one glass line — the ring with Claude's mark, what it's
              doing on «your message», the time it's been at it and a round "Ir". */}
          <span className={`pinned-ask-ring${view.isSpinning ? " is-spinning" : ""}`}>
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
              <circle cx="17" cy="17" r="13" className="pinned-ask-track"></circle>
              <circle cx="17" cy="17" r="13" className="pinned-ask-fill" strokeDasharray={`${view.dash} ${RING}`}></circle>
            </svg>
            <span className="pinned-ask-mid">{view.mid ?? CLAUDE_MARK}</span>
          </span>
          <span className="pinned-ask-line">
            {view.status === "working" && view.isSpinning ? (
              <>
                <span className="pinned-ask-now">{view.now}</span>
                <span className="pinned-ask-sum">«{view.summary}»</span>
              </>
            ) : (
              <>
                <span className="pinned-ask-sum">«{view.summary}»</span>
                <span className="pinned-ask-now">· {view.now}</span>
              </>
            )}
          </span>
          {(view.status === "working" || view.status === "waiting") && view.startedAt ? <Elapsed since={view.startedAt} /> : null}
          <span className="pinned-ask-go">
            Ir
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <path d="M12 19V5M6 11l6-6 6 6"></path>
            </svg>
          </span>
        </button>
      ) : null}
    </div>,
    thread,
  );
};
