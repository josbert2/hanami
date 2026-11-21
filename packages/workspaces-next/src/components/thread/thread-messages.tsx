import { useDelegationsAfterTurn } from "./bot-delegation-cards";
import { isBunkerPath } from "@/components/views/bunker/bunker-constants";
import { BunkerHero } from "./bunker-hero";
import { useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, createRef, memo, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Run, Workspace } from "@/api/types";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { formatWhen } from "@/utils/format-when";
import { BackgroundAgentsNote } from "./background-agents-note";
import { HeroEmpty } from "./hero-empty";
import { BotBoard } from "@/components/bots/bot-board";
import { BotIntro } from "@/components/bots/bot-intro";
import { BotGroupIntro } from "@/components/bots/bot-group-intro";
import { botImage, isGroupRef, useBot } from "@/components/bots/bots-query";
import { LiveAnswer } from "./live-answer";
import { PermissionCard } from "./permission-card";
import { COPY_FEEDBACK_MS, OLDER_ROOT_MARGIN_PX, RESUME_GAP_MS, THINKING_GAP_PX, THINKING_PLACE_INTERVAL_MS, THINKING_ROOM_PX, TURN_WINDOW } from "./thread-constants";
import { ResumeIcon } from "./thread-icons";
import { ThreadFind } from "./thread-find";
import { ThreadMinimap } from "./thread-minimap";
import { ThreadPaneContext } from "./thread-pane-context";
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
    // A thin time divider across the thread (mockup manual-20261115-1400-aviso-retomar A), the hint below it.
    <div className="resume-note">
      <div className="resume-note-line">
        <span>
          <ResumeIcon />
          Última actividad hace <b>{formatGap(Date.now() - lastAt)}</b> · {formatWhen(lastAt)}
        </span>
      </div>
      <small>Escribe y retomas donde quedó.</small>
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
    const code = codeButton.closest(".code-block, .mermaid-card")?.querySelector("code")?.textContent ?? "";
    await navigator.clipboard.writeText(code).catch(() => {});
    return flashLabel(codeButton, "Copiado");
  }
  const mermaidView = target.closest<HTMLElement>("[data-mermaid-show]");
  const mermaidCard = target.closest<HTMLElement>(".mermaid-card");
  if (mermaidView && mermaidCard) {
    mermaidCard.dataset.view = mermaidView.dataset.mermaidShow ?? "diagram";
    for (const button of mermaidCard.querySelectorAll("[data-mermaid-show]")) button.classList.toggle("is-on", button === mermaidView);
    return;
  }
  if (target.closest("[data-mermaid-zoom]") && mermaidCard) return void mermaidCard.classList.toggle("is-zoomed");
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

// What the find bar, the minimap and "Ir al final" need from the thread on screen. They stay single (one Ctrl+F, one
// rail) and follow whichever pooled thread is active.
interface PaneTools {
  containerRef: RefObject<HTMLDivElement | null>;
  renderVersion: unknown;
  olderCount: number;
  isEmpty: boolean;
  workspaceColor: string | undefined;
  timeOfMessage: (userItemId: string) => number | null;
  isJumpVisible: boolean;
  jumpToLatest: () => void;
  releaseFollow: () => void;
}

interface ToolsStore {
  get: () => PaneTools | null;
  set: (tools: PaneTools) => void;
  subscribe: (listener: () => void) => () => void;
}

const createToolsStore = (): ToolsStore => {
  let tools: PaneTools | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => tools,
    set: (next) => {
      if (tools && Object.keys(next).every((key) => tools?.[key as keyof PaneTools] === next[key as keyof PaneTools])) return;
      tools = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

interface ThreadPaneProps extends ThreadMessagesProps {
  isActive: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  tools: ToolsStore;
}

// A hidden thread keeps its DOM, scroll and state but leaves layout, focus and the accessibility tree.
const HIDDEN_STYLE: CSSProperties = { display: "none" };

// One session's conversation. Several stay mounted (see ThreadMessages): only the active one has the #messages id,
// takes keys and places the status line; a hidden one keeps its last props, so it doesn't render until it's back.
const ThreadPane = memo(({ workspace, sessionId, viewKey, items, run, hasStreaming, planPermissions, isEmpty, isLoading, context, threadRef, thinkingRef, onChoosePermission, onOpenFile, onZoomImage, isActive, containerRef, tools }: ThreadPaneProps) => {
  const queryClient = useQueryClient();
  const isLoadingOlderRef = useRef(false);
  const isActiveRef = useRef(isActive);
  useLayoutEffect(() => {
    isActiveRef.current = isActive;
  });
  const isLite = useAppearanceStore((state) => state.values.lite === "on");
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
  const turns = useMemo(() => allTurns.slice(-turnWindow), [allTurns, turnWindow]);
  const firstEntry = entries[0];
  const serverHidden = firstEntry?.type === "item" && firstEntry.item.kind === "older" ? firstEntry.item.count : 0;
  const olderCount = allTurns.length - turns.length + serverHidden;
  const renderVersion = useMemo(() => ({ items, hasStreaming, planPermissions, turnWindow }), [items, hasStreaming, planPermissions, turnWindow]);
  const turnsContext = useMemo(() => ({ ...context, taskCard }), [context, taskCard]);

  const { isJumpVisible, jumpToLatest, releaseFollow, keepDistanceFromBottom, onContentGrow } = useThreadFollow({ containerRef, viewKey, renderVersion, isEmpty, isActive });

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
  }, [allTurns.length, containerRef, firstEntry, keepDistanceFromBottom, queryClient, sessionId, setTurnWindow, turnWindow, viewKey, workspace.id]);

  useRevealMessage({ containerRef, sessionId, hasItems: !isEmpty && items.length > 0, olderCount, renderVersion, loadOlderTurns, releaseFollow, isActive });

  // Reaching the top adds the previous batch (and, for long sessions the server cut, first fetches the rest). In Modo
  // lite only the button does. A hidden thread never reaches it.
  useEffect(() => {
    const container = containerRef.current;
    const sentinel = container?.querySelector("[data-load-older]");
    if (!container || !sentinel || isLite || !isActive) return;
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
  }, [containerRef, isActive, isLite, loadOlderTurns, olderCount]);

  // The status line is one for the whole thread: only the thread on screen places it.
  const place = useCallback(() => {
    if (isActiveRef.current) placeThinking(containerRef.current, threadRef.current, thinkingRef.current);
  }, [containerRef, thinkingRef, threadRef]);
  useLayoutEffect(() => {
    if (!isActive) return;
    const frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  });
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("scroll", place, { passive: true });
    return () => container.removeEventListener("scroll", place);
  }, [containerRef, place]);
  // Things move the thread without a render or a scroll (a smooth scroll cut short, entrance animations, rows that
  // size themselves late), so while Claude works the status line re-checks its place on its own.
  const hasRun = Boolean(run);
  useEffect(() => {
    if (!hasRun || !isActive) return;
    const timer = window.setInterval(place, THINKING_PLACE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasRun, isActive, place]);

  // Each text frame of the live answer: follow the end and move the status line, without re-rendering the thread.
  const placeFrameRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(placeFrameRef.current), []);
  const onLiveGrow = useCallback(() => {
    if (!isActiveRef.current) return;
    onContentGrow();
    cancelAnimationFrame(placeFrameRef.current);
    placeFrameRef.current = requestAnimationFrame(place);
  }, [onContentGrow, place]);

  const timeOfMessage = useCallback((userItemId: string) => items.find((item) => item.id === userItemId)?.at ?? null, [items]);

  useLayoutEffect(() => {
    if (isActive) tools.set({ containerRef, renderVersion, olderCount, isEmpty, workspaceColor: workspace.color, timeOfMessage, isJumpVisible, jumpToLatest, releaseFollow });
  }, [containerRef, isActive, isEmpty, isJumpVisible, jumpToLatest, olderCount, releaseFollow, renderVersion, timeOfMessage, tools, workspace.color]);

  const paneInfo = useMemo(() => ({ isActive, workspaceId: workspace.id }), [isActive, workspace.id]);
  // En el chat de un bot, su mascota acompaña cada respuesta (CSS lee --bot-img).
  const bot = useBot(workspace.bot);
  const delegationsAfter = useDelegationsAfterTurn(sessionId, turns.map((turn) => turn.user?.item.at));
  const botStyle = bot ? ({ "--bot-img": `url("${botImage(bot)}")` } as CSSProperties) : undefined;

  return (
    <ThreadPaneContext.Provider value={paneInfo}>
      <div
        className={workspace.bot ? "messages is-bot" : "messages"}
        id={isActive ? "messages" : undefined}
        aria-live={isActive ? "polite" : undefined}
        inert={!isActive}
        style={isActive ? botStyle : { ...HIDDEN_STYLE, ...botStyle }}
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
          workspace.bot ? (isGroupRef(workspace.bot) ? <BotGroupIntro groupRef={workspace.bot} /> : <BotBoard botId={workspace.bot} />) : isBunkerPath(workspace.path) ? <BunkerHero workspace={workspace} /> : <HeroEmpty workspace={workspace} />
        ) : (
          <>
            {workspace.bot && !olderCount ? isGroupRef(workspace.bot) ? <BotGroupIntro groupRef={workspace.bot} /> : <BotIntro botId={workspace.bot} /> : null}
            {olderCount ? (
              <div className="older-messages">
                <button type="button" className="older-button" data-load-older="" onClick={() => void loadOlderTurns()}>
                  {olderCount.toLocaleString("es")} mensajes anteriores · Cargar
                </button>
              </div>
            ) : null}
            <ThreadTurns turns={turns} hasLiveRun={Boolean(run)} context={turnsContext} afterTurn={delegationsAfter} />
            {run ? null : <LastActivityNote items={items} />}
            {run ? null : <BackgroundAgentsNote sessionId={sessionId} />}
            {hasStreaming && run ? <LiveAnswer runId={run.runId} workspaceColor={workspace.color} onGrow={onLiveGrow} /> : null}
            {planPermissions.map((permission) => (
              <PermissionCard key={permission.id} permission={permission} onChoose={onChoosePermission} />
            ))}
          </>
        )}
      </div>
    </ThreadPaneContext.Provider>
  );
});

// The find bar, the minimap and the jump button, on the active thread.
const ThreadTools = ({ tools, threadRef }: { tools: ToolsStore; threadRef: RefObject<HTMLElement | null> }) => {
  const active = useSyncExternalStore(tools.subscribe, tools.get);
  // Off, it isn't mounted at all (the CSS used to only hide it, while it kept measuring the thread).
  const isMinimapOn = useAppearanceStore((state) => state.values.minimap !== "off");
  const releaseFollow = useCallback(() => tools.get()?.releaseFollow(), [tools]);
  const timeOfMessage = useCallback((userItemId: string) => tools.get()?.timeOfMessage(userItemId) ?? null, [tools]);
  if (!active) return null;
  return (
    <>
      <ThreadFind containerRef={active.containerRef} renderVersion={active.renderVersion} olderCount={active.olderCount} timeOfMessage={timeOfMessage} onJump={releaseFollow} />
      {isMinimapOn ? <ThreadMinimap containerRef={active.containerRef} threadRef={threadRef} renderVersion={active.renderVersion} isEmpty={active.isEmpty} workspaceColor={active.workspaceColor} olderCount={active.olderCount} timeOfMessage={timeOfMessage} onJump={releaseFollow} /> : null}
      <button type="button" id="jump-latest" className="jump-latest" hidden={!active.isJumpVisible} onClick={active.jumpToLatest}>
        <svg viewBox="0 0 24 24" width="13" height="13">
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
        Ir al final
      </button>
    </>
  );
};

// Threads kept mounted: the active one plus the last ones you looked at, so going back to a recent tab shows it at
// once, where you left it, instead of building every row and markdown block again.
const POOL_LIMIT = 4;
const NO_ITEMS: ThreadItem[] = [];

interface PoolEntry {
  slot: number;
  key: string;
  containerRef: RefObject<HTMLDivElement | null>;
  props: ThreadPaneProps;
}

const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((value, index) => value === b[index]);
const sameRecord = (a: object, b: object) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => (a as Record<string, unknown>)[key] === (b as Record<string, unknown>)[key]);
};
// The thread's props come rebuilt on each render of ThreadMain (new arrays, a new context per session): whatever reads
// the same keeps its old object, so going back to a kept thread finds its props unchanged and its rows don't render.
const reuseProps = (previous: ThreadPaneProps | undefined, next: ThreadPaneProps) => {
  if (!previous) return next;
  const merged: Record<string, unknown> = { ...next };
  let isSame = true;
  for (const key of Object.keys(next)) {
    const before = (previous as unknown as Record<string, unknown>)[key];
    const after = merged[key];
    if (before === after) continue;
    if (Array.isArray(before) && Array.isArray(after) && sameList(before, after)) merged[key] = before;
    else if (key === "context" && before && after && sameRecord(before, after)) merged[key] = before;
    else isSame = false;
  }
  return isSame ? previous : (merged as unknown as ThreadPaneProps);
};
// Only a real conversation is worth keeping: a new session's welcome, a run still without a session and the loading
// placeholder hand their pane on to the next view, like the single thread did.
const isKept = (entry: PoolEntry) => Boolean(entry.key) && !entry.key.startsWith("run:") && !entry.props.isEmpty && !entry.props.isLoading;

export const ThreadMessages = (props: ThreadMessagesProps) => {
  const { sessionId, viewKey, isLoading } = props;
  const [tools] = useState(createToolsStore);
  const poolRef = useRef<PoolEntry[]>([]);
  const nextSlotRef = useRef(0);

  // A session loading slowly gets its own pane with the placeholder; until then the last one stays on screen.
  const loadingKey = isLoading && sessionId ? sessionId : null;
  const activeKey = loadingKey ?? viewKey ?? "";
  const pool = poolRef.current;
  const previous = pool.find((entry) => entry.props.isActive);
  let active = pool.find((entry) => entry.key === activeKey);
  if (!active) active = previous && !isKept(previous) ? { ...previous, key: activeKey } : { slot: nextSlotRef.current++, key: activeKey, containerRef: createRef<HTMLDivElement>(), props: undefined as unknown as ThreadPaneProps };
  // Showing the last session while the next one loads: it keeps its own props, not the next one's.
  const isStale = Boolean(sessionId && viewKey && viewKey !== sessionId && !viewKey.startsWith("run:") && !loadingKey);
  const nextProps: ThreadPaneProps = { ...props, ...(loadingKey ? { viewKey: null, items: NO_ITEMS, isEmpty: false } : {}), isActive: true, containerRef: active.containerRef, tools };
  const activeProps = isStale && active.props ? (active.props.isActive ? active.props : { ...active.props, isActive: true }) : reuseProps(active.props, nextProps);
  const activeEntry: PoolEntry = { ...active, props: activeProps };
  const rest = pool
    .filter((entry) => entry.slot !== activeEntry.slot)
    .flatMap((entry) => (!entry.props.isActive ? [entry] : isKept(entry) ? [{ ...entry, props: { ...entry.props, isActive: false } }] : []));
  poolRef.current = [...rest.slice(Math.max(0, rest.length - (POOL_LIMIT - 1))), activeEntry];
  // Rendered by arrival, not recency: moving a mounted thread in the DOM would cost what the pool saves.
  const shown = [...poolRef.current].sort((a, b) => a.slot - b.slot);

  return (
    <>
      {shown.map((entry) => (
        <ThreadPane key={entry.slot} {...entry.props} />
      ))}
      <ThreadTools tools={tools} threadRef={props.threadRef} />
    </>
  );
};
