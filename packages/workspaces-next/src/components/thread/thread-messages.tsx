import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Run, Workspace } from "@/api/types";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { formatWhen } from "@/utils/format-when";
import { BackgroundAgentsNote } from "./background-agents-note";
import { HeroEmpty } from "./hero-empty";
import { LiveAnswer } from "./live-answer";
import { PermissionCard } from "./permission-card";
import { COPY_FEEDBACK_MS, OLDER_ROOT_MARGIN_PX, RESUME_GAP_MS, THINKING_GAP_PX, THINKING_PLACE_INTERVAL_MS, THINKING_ROOM_PX, TURN_WINDOW } from "./thread-constants";
import { ResumeIcon } from "./thread-icons";
import { ThreadFind } from "./thread-find";
import { ThreadMinimap } from "./thread-minimap";
import { ThreadSkeleton } from "./thread-skeleton";
import { sessionItemsQuery } from "./thread-queries";
import type { TaskRowData, ThreadItem, ThreadPermission, TraceEntry } from "./thread-types";
import { ThreadTurns, type TurnsContext } from "./thread-turns";
import { useThreadUiStore } from "./thread-ui-store";
import { useRevealMessage } from "./use-reveal-message";
import { useThreadFollow } from "./use-thread-follow";
import { formatGap } from "./utils/format-gap";
import { groupTracesKeeping } from "./utils/group-traces";
import { splitTurns } from "./utils/split-turns";
import { buildTaskList, taskListRows } from "./utils/task-list";
import { unescapeHtml } from "./utils/unescape-html";
import { TASK_TOOLS } from "./utils/tool-status";

interface ThreadMessagesProps {
  workspace: Workspace;
  sessionId: string | null;
  viewKey: string | null;
  items: ThreadItem[];
  run: Run | undefined;
  hasStreaming: boolean;
  planPermissions: ThreadPermission[];
  isEmpty: boolean;
  isLoading: boolean;
  context: Omit<TurnsContext, "taskCard">;
  threadRef: RefObject<HTMLElement | null>;
  thinkingRef: RefObject<HTMLDivElement | null>;
  onChoosePermission: (permissionId: string, choice: string) => void;
  onOpenFile?: (path: string) => void;
  onZoomImage?: (source: string) => void;
}

const LastActivityNote = ({ items }: { items: ThreadItem[] }) => {
  const lastAt = items.reduce((latest, item) => Math.max(latest, item.at ?? 0), 0);
  if (!lastAt || Date.now() - lastAt < RESUME_GAP_MS) return null;
  return (
    <div className="resume-note">
      <ResumeIcon />
      <span>
        Última actividad hace <b>{formatGap(Date.now() - lastAt)}</b> ({formatWhen(lastAt)}). Escribe y retomas donde quedó.
      </span>
    </div>
  );
};

const flashLabel = (button: Element, doneText: string) => {
  const label = button.querySelector("span");
  if (!label) return;
  label.textContent = doneText;
  button.classList.add("is-done");
  window.setTimeout(() => {
    label.textContent = "Copiar";
    button.classList.remove("is-done");
  }, COPY_FEEDBACK_MS);
};

// Code and table cards come from the markdown HTML, so their buttons are handled by delegation, like the legacy.
const handleMarkdownClick = async (target: Element) => {
  const codeButton = target.closest("[data-copy-code]");
  if (codeButton) {
    const code = codeButton.closest(".code-block")?.querySelector("code")?.textContent ?? "";
    await navigator.clipboard.writeText(code).catch(() => {});
    return flashLabel(codeButton, "Copiado");
  }
  const urlButton = target.closest<HTMLElement>("[data-copy-url]");
  if (urlButton) {
    await navigator.clipboard.writeText(urlButton.dataset.copyUrl ?? "").catch(() => {});
    urlButton.classList.add("is-done");
    window.setTimeout(() => urlButton.classList.remove("is-done"), COPY_FEEDBACK_MS);
    return;
  }
  const tableButton = target.closest("[data-copy-table]");
  if (tableButton) {
    const rows = [...(tableButton.closest(".md-table")?.querySelectorAll("tr") ?? [])].map((row) => [...row.children].map((cell) => unescapeHtml(cell instanceof HTMLElement ? (cell.dataset.md ?? cell.textContent ?? "") : "")));
    const markdown = rows.map((row, index) => `| ${row.join(" | ")} |${index === 0 ? `\n|${row.map(() => "---").join("|")}|` : ""}`).join("\n");
    await navigator.clipboard.writeText(markdown).catch(() => {});
    flashLabel(tableButton, "Copiada");
  }
};

// Where the status line sits: right under the last thing in the thread, until the thread fills the view.
const placeThinking = (container: HTMLElement | null, thread: HTMLElement | null, thinking: HTMLElement | null) => {
  if (!container || !thread || !thinking || thinking.hidden) return;
  const last = [...container.children].reverse().find((child) => child instanceof HTMLElement && child.offsetHeight && !child.classList.contains("older-messages"));
  if (!last) return thinking.style.removeProperty("--thinking-top");
  const threadRect = thread.getBoundingClientRect();
  const below = last.getBoundingClientRect().bottom + THINKING_GAP_PX;
  const fits = below + thinking.offsetHeight + THINKING_ROOM_PX <= container.getBoundingClientRect().bottom;
  thinking.classList.toggle("is-inline", fits);
  if (fits) thinking.style.setProperty("--thinking-top", `${Math.round(below - threadRect.top)}px`);
  else thinking.style.removeProperty("--thinking-top");
};

export const ThreadMessages = ({ workspace, sessionId, viewKey, items, run, hasStreaming, planPermissions, isEmpty, isLoading, context, threadRef, thinkingRef, onChoosePermission, onOpenFile, onZoomImage }: ThreadMessagesProps) => {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const isLoadingOlderRef = useRef(false);
  const isLite = useAppearanceStore((state) => state.values.lite === "on");
  // Off, it isn't mounted at all (the CSS used to only hide it, while it kept measuring the thread).
  const isMinimapOn = useAppearanceStore((state) => state.values.minimap !== "off");
  const turnWindow = useThreadUiStore((state) => (viewKey ? state.turnWindow[viewKey] : undefined)) ?? TURN_WINDOW;
  const setTurnWindow = useThreadUiStore((state) => state.setTurnWindow);

  const keptTracesRef = useRef(new Map<string, TraceEntry>());
  const entries = useMemo(() => {
    const { entries: grouped, kept } = groupTracesKeeping(items, keptTracesRef.current);
    keptTracesRef.current = kept;
    return grouped;
  }, [items]);
  const allTurns = useMemo(() => splitTurns(entries).filter((turn) => !(turn.key === "turn-0" && turn.rest.every((entry) => entry.type === "item" && entry.item.kind === "older"))), [entries]);
  // Kept while its rows read the same, so the turns' context (and every memoized row under it) doesn't change per event.
  const taskCardRef = useRef<{ traceId: string | null; rows: TaskRowData[]; signature: string }>({ traceId: null, rows: [], signature: "" });
  const taskCard = useMemo(() => {
    const lastTaskTrace = entries.filter((entry) => entry.type === "trace" && entry.tools.some((tool) => TASK_TOOLS.has(tool.name))).at(-1);
    const next = lastTaskTrace?.type === "trace" ? { traceId: lastTaskTrace.id, rows: taskListRows(buildTaskList(items)) } : { traceId: null, rows: [] };
    const signature = JSON.stringify(next);
    if (signature !== taskCardRef.current.signature) taskCardRef.current = { ...next, signature };
    return taskCardRef.current;
  }, [entries, items]);
  const turns = allTurns.slice(-turnWindow);
  const firstEntry = entries[0];
  const serverHidden = firstEntry?.type === "item" && firstEntry.item.kind === "older" ? firstEntry.item.count : 0;
  const olderCount = allTurns.length - turns.length + serverHidden;
  const renderVersion = useMemo(() => ({ items, hasStreaming, planPermissions, turnWindow }), [items, hasStreaming, planPermissions, turnWindow]);
  const turnsContext = useMemo(() => ({ ...context, taskCard }), [context, taskCard]);

  const { isJumpVisible, jumpToLatest, releaseFollow, keepDistanceFromBottom, onContentGrow } = useThreadFollow({ containerRef, viewKey, renderVersion, isEmpty });

  const loadOlderTurns = useCallback(async () => {
    const container = containerRef.current;
    if (isLoadingOlderRef.current || !container || !viewKey) return;
    isLoadingOlderRef.current = true;
    const fromBottom = container.scrollHeight - container.scrollTop;
    try {
      if (turnWindow >= allTurns.length && firstEntry?.type === "item" && firstEntry.item.kind === "older" && sessionId) {
        await queryClient.fetchQuery(sessionItemsQuery(workspace.id, sessionId, true));
      }
      keepDistanceFromBottom(fromBottom);
      setTurnWindow(viewKey, turnWindow + TURN_WINDOW);
    } finally {
      isLoadingOlderRef.current = false;
    }
  }, [allTurns.length, firstEntry, keepDistanceFromBottom, queryClient, sessionId, setTurnWindow, turnWindow, viewKey, workspace.id]);

  useRevealMessage({ containerRef, sessionId, hasItems: !isEmpty && items.length > 0, olderCount, renderVersion, loadOlderTurns, releaseFollow });

  // Reaching the top adds the previous batch (and, for long sessions the server cut, first fetches the rest). In Modo
  // lite only the button does.
  useEffect(() => {
    const container = containerRef.current;
    const sentinel = container?.querySelector("[data-load-older]");
    if (!container || !sentinel || isLite) return;
    const observer = new IntersectionObserver(
      (records) => {
        if (!records.some((record) => record.isIntersecting)) return;
        observer.disconnect();
        void loadOlderTurns();
      },
      { root: container, rootMargin: `${OLDER_ROOT_MARGIN_PX}px 0px 0px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isLite, loadOlderTurns, olderCount]);

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => placeThinking(containerRef.current, threadRef.current, thinkingRef.current));
    return () => cancelAnimationFrame(frame);
  });
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onScroll = () => placeThinking(container, threadRef.current, thinkingRef.current);
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, [thinkingRef, threadRef]);
  // Things move the thread without a render or a scroll (a smooth scroll cut short, entrance animations, rows that
  // size themselves late), so while Claude works the status line re-checks its place on its own.
  const hasRun = Boolean(run);
  useEffect(() => {
    if (!hasRun) return;
    const timer = window.setInterval(() => placeThinking(containerRef.current, threadRef.current, thinkingRef.current), THINKING_PLACE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasRun, thinkingRef, threadRef]);

  // Each text frame of the live answer: follow the end and move the status line, without re-rendering the thread.
  const placeFrameRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(placeFrameRef.current), []);
  const onLiveGrow = useCallback(() => {
    onContentGrow();
    cancelAnimationFrame(placeFrameRef.current);
    placeFrameRef.current = requestAnimationFrame(() => placeThinking(containerRef.current, threadRef.current, thinkingRef.current));
  }, [onContentGrow, thinkingRef, threadRef]);

  const timeOfMessage = useCallback((userItemId: string) => items.find((item) => item.id === userItemId)?.at ?? null, [items]);

  return (
    <>
      <div
        className="messages"
        id="messages"
        aria-live="polite"
        data-view={viewKey ?? undefined}
        ref={containerRef}
        onClick={(event) => {
          if (!(event.target instanceof Element)) return;
          const fileChip = event.target.closest<HTMLElement>("[data-file-chip]");
          if (fileChip) return onOpenFile?.(fileChip.dataset.fileChip ?? "");
          const zoom = event.target.closest<HTMLElement>("[data-feature-zoom]");
          if (zoom) return onZoomImage?.(zoom.dataset.featureZoom ?? "");
          void handleMarkdownClick(event.target);
        }}
      >
        {isLoading ? (
          <ThreadSkeleton />
        ) : isEmpty ? (
          <HeroEmpty workspace={workspace} />
        ) : (
          <>
            {olderCount ? (
              <div className="older-messages">
                <button type="button" className="older-button" data-load-older="" onClick={() => void loadOlderTurns()}>
                  {olderCount.toLocaleString("es")} mensajes anteriores · Cargar
                </button>
              </div>
            ) : null}
            <ThreadTurns turns={turns} hasLiveRun={Boolean(run)} context={turnsContext} />
            {run ? null : <LastActivityNote items={items} />}
            {run ? null : <BackgroundAgentsNote sessionId={sessionId} />}
            {hasStreaming && run ? <LiveAnswer runId={run.runId} workspaceColor={workspace.color} onGrow={onLiveGrow} /> : null}
            {planPermissions.map((permission) => (
              <PermissionCard key={permission.id} permission={permission} onChoose={onChoosePermission} />
            ))}
          </>
        )}
      </div>
      <ThreadFind containerRef={containerRef} renderVersion={renderVersion} olderCount={olderCount} timeOfMessage={timeOfMessage} onJump={releaseFollow} />
      {isMinimapOn ? <ThreadMinimap containerRef={containerRef} threadRef={threadRef} renderVersion={renderVersion} isEmpty={isEmpty} workspaceColor={workspace.color} olderCount={olderCount} timeOfMessage={timeOfMessage} onJump={releaseFollow} /> : null}
      <button type="button" id="jump-latest" className="jump-latest" hidden={!isJumpVisible} onClick={jumpToLatest}>
        <svg viewBox="0 0 24 24" width="13" height="13">
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
        Ir al final
      </button>
    </>
  );
};
