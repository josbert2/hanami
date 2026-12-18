import { TabbarSkeleton } from "@/components/shell/app-skeletons";
import { WelcomeBackground } from "./welcome-background";
import "@/styles/chat-backdrop.css";
import { forkSessionFrom } from "./utils/fork-session-from";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Run } from "@/api/types";
import { ComposerDropzone } from "@/components/composer/composer-dropzone";
import { useComposerDropTarget } from "@/components/composer/use-file-drop";
import { useCurrentSessionId, useCurrentWorkspaceId, useIsSplitPane } from "@/hooks/use-current-workspace";
import { isRun } from "@/live/event-guards";
import { useRunsStore } from "@/live/runs-store";
import { useLiveConnectionStore } from "@/live/live-connection-store";
import { useAppCommand } from "@/stores/app-commands-store";
import { useLiveEvent } from "@/live/use-live-event";
import { ChecklistDock } from "./checklist/checklist-dock";
import { BunkerDock } from "./bunker-dock";
import { isBunkerPath } from "@/components/views/bunker/bunker-constants";
import { useChecklistStore } from "./checklist/checklist-store";
import { TareasDock } from "./checklist/tareas-dock";
import { useSessionChecklists } from "./checklist/use-session-checklists";
import { archiveSessionLists } from "./checklist/checklist-history";
import { PlanView } from "./checklist/plan-view";
import { DiffDialog, type OpenDiff } from "./diff-dialog";
import { EmptyState } from "./empty-state";
import { PermissionDock } from "./permission-dock";
import { QuestionDock } from "./question-dock";
import { ThinkingStatus } from "./thinking-status";
import { type ThreadHeaderActions, ThreadHeader } from "./thread-header";
import { isThreadPermission } from "./thread-guards";
import { ThreadMessages } from "./thread-messages";
import { usePendingPromptStore, withPendingPrompt } from "./pending-prompt-store";
import { SyncToast } from "./sync-toast";
import { readCachedSession } from "./session-cache";
import { SplitPaneHeader } from "./split-pane-header";
import { agentsQuery, answerPermission, checkpointsQuery, sessionItemsQuery } from "./thread-queries";
import { useThreadStore } from "./thread-store";
import { useSessionTabsStore } from "./session-tabs-store";
import type { Checkpoint, ThreadItem, TraceEntry } from "./thread-types";
import { useThreadUiStore } from "./thread-ui-store";
import { useViewRun } from "./use-view-run";
import { checkpointForText } from "./utils/checkpoint-for-text";
import { diffStat } from "./utils/diff-stat";

export interface ThreadMainProps extends ThreadHeaderActions {
  composer?: ReactNode;
  island?: ReactNode;
  sidePanel?: ReactNode;
  onNewWorkspace?: () => void;
  onOpenBoard?: () => void;
  onOpenFile?: (path: string) => void;
  onRewind?: (checkpointId: string, userItemId: string, text: string) => void;
  // Vista dividida: the second thread, drawn next to this one inside <main>.
  splitPane?: ReactNode;
}

const NO_ITEMS: ThreadItem[] = [];
const SKELETON_DELAY_MS = 180;
const DOCK_HIDDEN_TOOLS = ["AskUserQuestion", "ExitPlanMode"];
const NO_CHECKPOINTS: Checkpoint[] = [];
const NO_COMMAND = () => {};
// One function per (checkpoints, session): going back to a recent tab hands its kept thread the same context.
const checkpointLookups = new WeakMap<Checkpoint[], Map<string | null, (text: string) => Checkpoint | null>>();
const checkpointLookup = (checkpoints: Checkpoint[], sessionId: string | null) => {
  let bySession = checkpointLookups.get(checkpoints);
  if (!bySession) checkpointLookups.set(checkpoints, (bySession = new Map()));
  let lookup = bySession.get(sessionId);
  if (!lookup) bySession.set(sessionId, (lookup = (text: string) => checkpointForText(checkpoints, text, sessionId)));
  return lookup;
};

// The open session's thread inside <main>: the empty screen without a workspace, the header, the conversation with its
// live answer, the status line and the permission and question docks. The composer goes in its slot below the docks.
export const ThreadMain = ({ composer, island, sidePanel, splitPane, onNewWorkspace, onOpenBoard, onOpenFile, onRewind, onNewSession, ...headerActions }: ThreadMainProps) => {
  // The split view's second thread: its own header, no composer, and none of the things the open session owns (the
  // plan button, the lists history, the new-session command).
  const isSplit = useIsSplitPane();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();
  const threadRef = useRef<HTMLElement>(null);
  const thinkingRef = useRef<HTMLDivElement>(null);
  const [openDiff, setOpenDiff] = useState<OpenDiff | null>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const fileDrop = useComposerDropTarget();

  const workspaces = useQuery(workspacesQuery);
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  const sessions = useQuery({ ...sessionsQuery(workspaceId ?? ""), enabled: Boolean(workspaceId) });
  useQuery({ ...checkpointsQuery(workspaceId ?? ""), enabled: Boolean(workspace) });
  const agents = useQuery(agentsQuery);
  const { runs, permissions } = useRunsStore(useShallow((state) => ({ runs: state.runs, permissions: state.permissions })));

  const run: Run | undefined = useViewRun(workspaceId, sessionId);
  // A run that ends before it got a session id keeps its thread on screen until you open something else.
  const runKeyRef = useRef<{ workspaceId: string | null; key: string } | null>(null);
  if (!sessionId && run) runKeyRef.current = { workspaceId, key: `run:${run.runId}` };
  if (sessionId || runKeyRef.current?.workspaceId !== workspaceId) runKeyRef.current = null;
  const viewKey = sessionId ?? runKeyRef.current?.key ?? null;
  const isSessionLoaded = useThreadStore((state) => (sessionId ? Boolean(state.loadedKeys[sessionId]) : true));
  const itemsLoad = useQuery({ ...sessionItemsQuery(workspaceId ?? "", sessionId ?? ""), enabled: Boolean(workspace && sessionId && !isSessionLoaded) });
  // Al volver la conexión tras un corte (un reinicio del servidor), el chat abierto se relee entero: lo que pasó
  // mientras tanto no llega por el stream, porque el servidor reiniciado ya no guarda esos eventos.
  const liveStatus = useLiveConnectionStore((state) => state.status);
  const hasOpenedRef = useRef(liveStatus === "open");
  const wasDroppedRef = useRef(false);
  const [isResyncing, setIsResyncing] = useState(false);
  useEffect(() => {
    if (liveStatus !== "open") {
      if (hasOpenedRef.current) wasDroppedRef.current = true;
      return;
    }
    hasOpenedRef.current = true;
    if (!wasDroppedRef.current) return;
    wasDroppedRef.current = false;
    if (!workspace || !sessionId || !useThreadStore.getState().loadedKeys[sessionId]) return;
    setIsResyncing(true);
    void queryClient.fetchQuery({ ...sessionItemsQuery(workspace.id, sessionId, true), staleTime: 0 }).finally(() => setIsResyncing(false));
  }, [liveStatus]);
  // A session on screen, or one opened later, that missed live events while the stream was down is read again whole.
  const isStale = useThreadStore((state) => (sessionId ? Boolean(state.staleKeys[sessionId]) : false));
  useEffect(() => {
    if (!workspace || !sessionId || !isSessionLoaded || !isStale) return;
    void queryClient.fetchQuery({ ...sessionItemsQuery(workspace.id, sessionId, true), staleTime: 0 });
  }, [workspace?.id, sessionId, isSessionLoaded, isStale]);
  // Opening a session whose run is still going: its transcript is read again in full, so whatever happened while the
  // live stream couldn't reach this tab (a dropped connection, the tab asleep) shows up instead of a frozen turn.
  // Only on opening: a run you start here is already followed live, and re-reading the whole session right then made
  // the thread stutter while it glided to your message.
  const liveRunIdRef = useRef(run?.runId);
  liveRunIdRef.current = run?.runId;
  useEffect(() => {
    const liveRunId = liveRunIdRef.current;
    if (!workspace || !sessionId || !liveRunId || !isSessionLoaded) return;
    // A brand-new session you just started opens while its transcript is still unwritten: re-reading it then wiped your
    // first message. Holding that run's prompt means this tab followed it from the start.
    if ((useThreadStore.getState().itemsByKey[sessionId] ?? []).some((item) => item.id === `${liveRunId}-prompt`)) return;
    void queryClient.fetchQuery({ ...sessionItemsQuery(workspace.id, sessionId, true), staleTime: 0 });
  }, [workspace?.id, sessionId, isSessionLoaded]);

  // While a session loads, the thread keeps showing what it showed: no flash of the welcome before the real conversation.
  const shownKeyRef = useRef<string | null>(null);
  if (isSessionLoaded) shownKeyRef.current = viewKey;
  const displayKey = isSessionLoaded ? viewKey : shownKeyRef.current;
  // The placeholder only comes in when the load is slow: a quick one swaps straight to the session, without a flash.
  const [isSlowLoad, setIsSlowLoad] = useState(false);
  useEffect(() => {
    if (!sessionId || isSessionLoaded) return setIsSlowLoad(false);
    const timer = setTimeout(() => setIsSlowLoad(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, [sessionId, isSessionLoaded]);
  // A session opened cold paints its saved copy at once; the server's replaces it when it arrives.
  useEffect(() => {
    if (!workspaceId || !sessionId || isSessionLoaded) return;
    let isCurrent = true;
    void readCachedSession(workspaceId, sessionId).then((cached) => {
      if (isCurrent && cached) useThreadStore.getState().showCached(sessionId, cached);
    });
    return () => {
      isCurrent = false;
    };
  }, [workspaceId, sessionId, isSessionLoaded]);
  const cachedItems = useThreadStore((state) => (sessionId && !isSessionLoaded ? state.cachedByKey[sessionId] : undefined));
  const storeItems = useThreadStore((state) => (displayKey ? (state.itemsByKey[displayKey] ?? NO_ITEMS) : NO_ITEMS));
  const pendingPrompt = usePendingPromptStore((state) => state.pending);
  const shownItems = cachedItems ?? storeItems;
  const items = useMemo(() => withPendingPrompt(shownItems, pendingPrompt, sessionId), [shownItems, pendingPrompt, sessionId]);
  const checklists = useSessionChecklists(items, sessionId);
  // The header's plan button and panel read the session on screen from the checklist store.
  useEffect(() => {
    if (!isSplit) useChecklistStore.getState().setCurrent(sessionId, checklists);
  }, [isSplit, sessionId, checklists]);
  // Every list also goes into the workspace's history (the header's Listas), so a finished one is still there after
  // the next starts. Only once the thread on screen is this session's, not the one kept while it loads.
  const sessionTitle = sessions.data?.find((session) => session.sessionId === sessionId)?.title ?? "";
  useEffect(() => {
    if (!isSplit && workspaceId && sessionId && isSessionLoaded && displayKey === sessionId) archiveSessionLists(workspaceId, sessionId, sessionTitle, checklists);
  }, [isSplit, workspaceId, sessionId, isSessionLoaded, displayKey, sessionTitle, checklists]);
  // Only whether text is streaming: the text itself is read by the live answer and the status line, so a token never
  // re-renders the thread.
  const hasStreaming = useThreadStore((state) => Boolean(run && state.streamingByRun[run.runId]));
  const checkpoints = useThreadStore((state) => (workspaceId ? state.checkpointsByWorkspace[workspaceId] : undefined));
  const sentImages = useThreadStore((state) => state.sentImages);
  const expandedMessages = useThreadUiStore((state) => state.expandedMessages);
  const setToggle = useThreadUiStore((state) => state.setToggle);

  // A new session started over a running one lasts while you stay in the workspace; coming back shows that run again.
  useEffect(() => {
    if (!workspaceId || isSplit) return;
    return () => useThreadStore.getState().forgetNewSession(workspaceId);
  }, [workspaceId, isSplit]);

  // A run started without a session gets its id a moment later: the view follows it to the session's route.
  const viewRunIdRef = useRef<string | null>(null);
  useEffect(() => {
    viewRunIdRef.current = !sessionId && run ? run.runId : null;
  }, [run, sessionId]);
  useLiveEvent("run", (event) => {
    const updated = event.run;
    if (!isRun(updated) || !updated.sessionId || viewRunIdRef.current !== updated.runId) return;
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: updated.workspaceId, sessionId: updated.sessionId } });
  });

  // Source chips ("GitHub +1") open their list; a click anywhere else closes the open ones.
  useEffect(() => {
    if (isSplit) return;
    const onClick = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest("[data-source-chip]") : null;
      for (const open of document.querySelectorAll(".source-chip.is-open")) {
        if (open === button?.parentElement) continue;
        open.classList.remove("is-open");
        open.querySelector("[data-source-chip]")?.setAttribute("aria-expanded", "false");
      }
      const chip = button?.parentElement;
      if (!button || !chip) return;
      const isOpen = !chip.classList.contains("is-open");
      chip.classList.toggle("is-open", isOpen);
      button.setAttribute("aria-expanded", String(isOpen));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [isSplit]);

  const threadPermissions = Object.values(permissions).filter(isThreadPermission);
  const runPermissions = run ? threadPermissions.filter((permission) => permission.runId === run.runId) : [];
  const planPermissions = runPermissions.filter((permission) => permission.toolName === "ExitPlanMode");
  const questionPermissions = runPermissions.filter((permission) => permission.toolName === "AskUserQuestion");
  // The second thread only asks for its own run: the workspace's other permissions already show in the open one.
  const dockPermissions = (isSplit ? runPermissions : threadPermissions.filter((permission) => permission.workspaceId === workspaceId)).filter((permission) => !DOCK_HIDDEN_TOOLS.includes(permission.toolName));
  const isEmpty = isSessionLoaded && !items.some((item) => item.kind !== "usage") && !run && !hasStreaming;
  const session = sessions.data?.find((candidate) => candidate.sessionId === sessionId);
  const savedTabTitle = useSessionTabsStore((state) => state.tabs.find((tab) => tab.workspaceId === workspaceId && tab.sessionId === sessionId)?.title);
  const title = session?.title ?? savedTabTitle ?? run?.title ?? "Nueva sesión";

  const choosePermission = useCallback((permissionId: string, choice: string) => void answerPermission(permissionId, { choice }), []);
  const submitAnswers = useCallback((permissionId: string, answers: Record<string, string>) => void answerPermission(permissionId, { choice: "answer", answers }), []);
  const dismissQuestion = useCallback((permissionId: string) => void answerPermission(permissionId, { choice: "deny" }), []);
  const openRun = useCallback(
    (target: Run) => void (target.sessionId ? navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: target.workspaceId, sessionId: target.sessionId } }) : navigate({ to: "/w/$workspaceId", params: { workspaceId: target.workspaceId } })),
    [navigate],
  );
  const openDiffSheet = useCallback((trace: TraceEntry, file: string | null) => {
    const tools = trace.tools.filter((tool) => diffStat(tool) && tool.status !== "error" && (!file || tool.summary === file));
    if (tools.length) setOpenDiff({ tools, file });
  }, []);
  const toggleMessage = useCallback((itemId: string, isOpen: boolean) => setToggle("expandedMessages", itemId, isOpen), [setToggle]);
  const checkpointFor = checkpointLookup(checkpoints ?? NO_CHECKPOINTS, sessionId);
  const startNewSession = useCallback(() => {
    runKeyRef.current = null;
    if (workspaceId && run && !run.sessionId) useThreadStore.getState().startNewSessionOver(workspaceId, run.runId);
    rerender();
    if (onNewSession) return onNewSession();
    if (workspaceId) void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    document.getElementById("prompt")?.focus();
  }, [navigate, onNewSession, workspaceId, run]);
  useAppCommand("newSession", isSplit ? NO_COMMAND : startNewSession);

  const context = useMemo(
    () => ({
      workspaceColor: workspace?.color,
      imageBase: workspaceId && sessionId ? `/api/workspaces/${workspaceId}/sessions/${sessionId}/image` : null,
      sentImages,
      checkpointFor,
      expandedMessages,
      onToggleMessage: toggleMessage,
      onRewind,
      onFork: workspaceId && sessionId ? (itemId: string, text: string) => void forkSessionFrom(workspaceId, sessionId, itemId, text, navigate) : undefined,
      onOpenBoard,
      agents: agents.data ?? [],
      onOpenDiff: openDiffSheet,
      checklists,
      sessionId,
    }),
    [workspace?.color, workspaceId, sessionId, sentImages, checkpointFor, expandedMessages, toggleMessage, onRewind, navigate, onOpenBoard, agents.data, openDiffSheet, checklists],
  );

  const thread = (
    <section className={`thread${isEmpty && !workspace?.bot ? " is-empty" : ""}${workspace?.bot ? " is-bot" : ""}${isSplit ? " is-split-pane" : ""}`} id={isSplit ? undefined : "thread"} hidden={!workspace} ref={threadRef} {...(isSplit ? {} : fileDrop.dropHandlers)}>
      {/* A bot's chat starts as a conversation already under way: no welcome backdrop, the composer at the bottom. */}
      {isEmpty && workspace && !workspace.bot ? <WelcomeBackground /> : null}
      {isSplit ? null : <ComposerDropzone isShown={fileDrop.isShown} isOn={fileDrop.isOn} />}
      {workspace ? (
        <>
          {isSplit ? (
            <SplitPaneHeader workspace={workspace} title={title} />
          ) : (
            <ThreadHeader
              workspace={workspace}
              workspaces={workspaces.data ?? []}
              sessionId={sessionId}
              title={title}
              runs={runs}
              permissions={permissions}
              hasViewRun={Boolean(run)}
              island={island}
              onNewSession={startNewSession}
              {...headerActions}
            />
          )}
          <ThreadMessages
            workspace={workspace}
            sessionId={sessionId}
            viewKey={cachedItems ? viewKey : displayKey}
            items={items}
            run={run}
            hasStreaming={hasStreaming}
            planPermissions={planPermissions}
            isEmpty={isEmpty}
            isLoading={isSlowLoad && !isSessionLoaded && !cachedItems}
            context={context}
            threadRef={threadRef}
            thinkingRef={thinkingRef}
            onChoosePermission={choosePermission}
            onOpenFile={onOpenFile}
          />
        </>
      ) : null}
      <SyncToast isShown={Boolean(sessionId) && (isResyncing || (liveStatus !== "open" && hasOpenedRef.current) || (!isSessionLoaded && (isSlowLoad || itemsLoad.failureCount > 0)))} isOffline={(liveStatus !== "open" && hasOpenedRef.current) || itemsLoad.failureCount > 0} />
      <ThinkingStatus ref={thinkingRef} run={run} />
      <PermissionDock permissions={dockPermissions} runs={runs} sessions={sessions.data ?? []} viewRunId={run?.runId ?? null} onChoose={choosePermission} onOpenRun={openRun} />
      <QuestionDock questions={questionPermissions} onSubmit={submitAnswers} onDismiss={dismissQuestion} />
      {workspace && !isEmpty && isBunkerPath(workspace.path) ? <BunkerDock workspace={workspace} title={title} items={items} isRunning={Boolean(run)} /> : null}
      {workspace && !isEmpty ? <TareasDock items={items} /> : null}
      {workspace && !isEmpty ? <ChecklistDock checklists={checklists} sessionId={sessionId} /> : null}
      {isSplit ? null : <PlanView />}
      {composer ?? <div data-composer-slot="" />}
    </section>
  );
  if (isSplit) return thread;

  return (
    <main className={`main${splitPane ? " has-split" : ""}`} id="main">
      {/* La bienvenida «Sin workspace» solo cuando la lista llegó de verdad; cargando o sin servidor no se muestra. */}
      <EmptyState isHidden={Boolean(workspace) || !workspaces.isSuccess} onNewWorkspace={onNewWorkspace} />
      {workspaces.isPending ? (
        <section className="thread is-loading">
          <TabbarSkeleton />
        </section>
      ) : null}
      {thread}
      {workspace ? splitPane : null}
      {sidePanel}
      <DiffDialog openDiff={openDiff} onClose={() => setOpenDiff(null)} />
    </main>
  );
};
