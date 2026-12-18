import { useProyectosStore } from "@/components/views/proyectos/proyectos-store";
import { TabStripEmber } from "./tab-strip-ember";
import { useBackgroundStore } from "@/live/background-store";
import "@/styles/tabbar-v4.css";
import "@/styles/tabbar-claude.css";

// How long the success sweep takes to cross a tab that just finished (matches its CSS animation).
const JUST_DONE_SWEEP_MS = 1800;
// The tab you are on when it finishes shows the green check and its timer ring this long, then goes back to normal.
const ACTIVE_DONE_MS = 10_000;
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Permission, Run, Session, Workspace } from "@/api/types";
import { useProfileOwnership } from "@/hooks/use-profile-ownership";
import { NEW_SESSION_ACTION_ID, NEW_SESSION_DEFAULT_BINDING } from "@/components/shell/use-new-session-shortcut";
import { bindingLabel } from "@/components/side-panel/utils/binding-label";
import { SessionTabCard } from "./session-tab-card";
import { SessionTabContextMenu, type SessionTabMenuItem } from "./session-tab-context-menu";
import { BOT_DEFAULT_COLOR, botGroupsQuery, botsQuery, GROUP_PREFIX, isGroupRef } from "@/components/bots/bots-query";
import { sessionsQuery } from "@/api/queries";
import { SessionTabGroupEditor } from "./session-tab-group-editor";
import { GroupIconGlyph } from "./session-tab-group-icons";
import { useSplitViewStore } from "./split-view-store";
import { BotIcon, CloseOthersIcon, CloseTabIcon, CodexIcon, CopyIcon, GroupLeaveIcon, GroupNewIcon, LinkIcon, SplitIcon, UnsplitIcon, MoveLeftIcon, MoveRightIcon, NewSessionIcon, ReopenIcon, RenameIcon } from "./session-tab-menu-icons";
import { SessionTabIcon, shortTitle, TAB_SHORTCUT_KEYS, TabTailState, TabChevronIcon, TabCloseIcon, TabPlusIcon, tabNumber } from "./session-tab-parts";
import { SessionTabsMenu } from "./session-tabs-menu";
import { SessionTabsNotice } from "./session-tabs-notice";
import { groupColorValue, joiningGroupOf, TAB_GROUP_COLORS, type TabGroup, useDraftTabsStore, useSessionTabsStore } from "./session-tabs-store";
import {
  MAX_SESSION_TABS,
  SESSION_TAB_CARD_DELAY_MS,
  SESSION_TAB_CARD_WARM_DELAY_MS,
  SESSION_TAB_CARD_WARM_MS,
  SESSION_TAB_CARD_WIDTH_PX,
  SESSION_TAB_CLOSE_MS,
  SESSION_TAB_DRAG_EDGE_PX,
  SESSION_TAB_DRAG_START_PX,
  SESSION_TAB_DRAG_SCROLL_PX,
  SESSION_TAB_FADE_PX,
  SESSION_TAB_TITLE_CHARS,
} from "./thread-constants";
import type { SessionTab } from "./thread-types";
import { useSessionTabShortcuts } from "./use-session-tab-shortcuts";
import { isBusyStatus, SESSION_TAB_STATUS_LABEL, type SessionTabStatus, useSessionTabStatuses } from "./use-session-tab-statuses";
import { TabBeam } from "./tab-beam";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { notify } from "@/components/notify/notify";
import { continueInNewSession } from "@/components/composer/utils/continue-in-new-session";
import { HandToBotDialog } from "./hand-to-bot-dialog";

interface SessionTabsProps {
  workspaces: Workspace[];
  workspaceId: string;
  sessionId: string | null;
  title: string;
  runs: Record<string, Run>;
  permissions: Record<string, Permission>;
  hasViewRun: boolean;
  onNewSession?: () => void;
}

interface ShownTab extends SessionTab {
  key: string;
  isActive: boolean;
  isDraft: boolean;
  // Open from a link or a notice but in another profile's workspace: shown while you look at it, never saved here.
  foreignProfile?: string;
}

interface Overflow {
  isOverflowing: boolean;
  fadeLeft: boolean;
  fadeRight: boolean;
  hiddenKeys: string[];
}

const draftKeyOf = (workspaceId: string) => `draft:${workspaceId}`;
const DRAFT_TITLE = "Nueva sesión";
// Ctrl+Shift+arrows (⌘ on Mac) move the tab; the menu shows the same keys.
const MOVE_MOD = TAB_SHORTCUT_KEYS[0] ?? "Ctrl";
const NO_OVERFLOW: Overflow = { isOverflowing: false, fadeLeft: false, fadeRight: false, hiddenKeys: [] };
const EDGE_SLACK_PX = 4;
const SCROLL_SLACK_PX = 10;
const CARD_GAP_PX = 6;
const CARD_EDGE_PX = 8;
const TAB_MOVE_MS = 240;
const TAB_MOVE_EASE = "cubic-bezier(0.2, 0, 0, 1)";
// Cerrar: la pestaña se encoge y se apaga acelerando (sale), las demás llegan frenando con TAB_MOVE_EASE.
const TAB_CLOSE_EASE = "cubic-bezier(0.4, 0, 1, 1)";
const TAB_CLOSE_SCALE = 0.9;

// El color de grupo más parecido al de un bot (los grupos usan la paleta de Chrome).
const nearestGroupColor = (hex: string) => {
  const rgb = (value: string) => [1, 3, 5].map((index) => Number.parseInt(value.slice(index, index + 2), 16) || 0);
  const [r, g, b] = rgb(hex);
  return TAB_GROUP_COLORS.toSorted((one, two) => {
    const distance = (value: string) => rgb(value).reduce((sum, channel, index) => sum + (channel - [r, g, b][index]!) ** 2, 0);
    return distance(one.value) - distance(two.value);
  })[0]!.id;
};

// A group's chip and menu entries: its name, or its color's name when it has none.
const groupLabel = (group: TabGroup) => group.name.trim() || `Grupo ${TAB_GROUP_COLORS.find((color) => color.id === group.color)?.label.toLowerCase() ?? ""}`.trim();
const groupStyle = (group: TabGroup) => ({ "--group": groupColorValue(group.color) }) as CSSProperties;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sameOverflow = (first: Overflow, second: Overflow) =>
  first.isOverflowing === second.isOverflowing && first.fadeLeft === second.fadeLeft && first.fadeRight === second.fadeRight && first.hiddenKeys.join() === second.hiddenKeys.join();

// Ajustes → Pestañas de sesiones: the sessions you opened, from any workspace, as tabs over the thread. Closing a tab
// only takes it off the strip; the session keeps going in its workspace.
// The narrowest a tab keeps its name at, and the room the "+" and the overflow button take next to the strip.
const TAB_NAMED_MIN_PX = 120;
const TAB_STRIP_EXTRA_PX = 80;
// The states that put a dot on the tab's icon (Variante 4); "unread" is the brighter title instead.
const BADGED_STATUSES = new Set(["working", "approval", "question", "error"]);

// «Terminó sin leer»: the glowing border for the first five minutes, the «Línea abajo» beam for one more, then nothing
// (the brighter title stays until you open it).
const UNREAD_CALM_MS = 5 * 60 * 1000;
const UNREAD_GONE_MS = UNREAD_CALM_MS + 60 * 1000;
const UNREAD_TICK_MS = 5 * 1000;
const UNREAD_SINCE_KEY = "lens-ws-tab-unread-since";
const readUnreadSince = (): Record<string, number> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(UNREAD_SINCE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
};
const saveUnreadSince = (value: Record<string, number>) => {
  try {
    localStorage.setItem(UNREAD_SINCE_KEY, JSON.stringify(value));
  } catch {}
};

export const SessionTabs = ({ workspaces, workspaceId, sessionId, title, runs, permissions, hasViewRun, onNewSession }: SessionTabsProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const stripRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef(new Map<string, HTMLDivElement>());
  const { tabs, lastActiveSessionId } = useSessionTabsStore(useShallow((state) => ({ tabs: state.tabs, lastActiveSessionId: state.lastActiveSessionId })));
  const { rememberTab, closeTab, closeTabs, reopenLast, moveTab, setOrder, showNotice, keepProfileTabs, groupTab, leaveGroup, updateGroup, setTabColor, joinNextTo, ensureBotGroups, pruneBotTabs } = useSessionTabsStore.getState();
  const groups = useSessionTabsStore((state) => state.groups);
  const [groupEditor, setGroupEditor] = useState<{ id: string; x: number; y: number } | null>(null);
  // While dragging: the group the tab would join if dropped now (the pointer over its chip or its tabs).
  const [dropGroupId, setDropGroupId] = useState<string | null>(null);
  const hasClosed = useSessionTabsStore((state) => state.closed.length > 0);
  const ownership = useProfileOwnership();
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  // The tab being dragged: where it was grabbed, where the pointer is and how far it's shifted from its slot. Active
  // only once the pointer has moved a few px, so a plain click still just opens the tab.
  const dragRef = useRef<{ key: string; pointerId: number; startX: number; grab: number; x: number; shift: number; isActive: boolean } | null>(null);
  const settleRef = useRef<{ key: string; left: number } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const refocusRef = useRef<string | null>(null);
  const [closingKey, setClosingKey] = useState<string | null>(null);
  // El cierre en curso: si cierras otra antes de que termine, este se completa al instante y sigue la nueva.
  const pendingCloseRef = useRef<{ key: string; timer: number; finish: () => void } | null>(null);
  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [overflow, setOverflow] = useState(NO_OVERFLOW);
  // Variante 4: when the strip can't give every tab its name, the quiet ones (nothing running, waiting or new) fold
  // down to their icon; the ones with something to say keep their name.
  const [stripWidth, setStripWidth] = useState(0);
  useEffect(() => {
    const bar = stripRef.current?.parentElement;
    if (!bar) return;
    const observer = new ResizeObserver(([entry]) => entry && setStripWidth(entry.contentRect.width));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [card, setCard] = useState<{ key: string; left: number; top: number } | null>(null);
  const [tabMenu, setTabMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  // «Cambiar nombre» (menu or double click): the tab's title turns into a field; Enter saves it as the session's title.
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [handTab, setHandTab] = useState<ShownTab | null>(null);
  const saveTitle = async (tab: ShownTab, title: string) => {
    setRenamingKey(null);
    const next = title.trim();
    if (!next || next === tab.title || !tab.sessionId) return;
    const saved = await sendJson(`/workspaces/${tab.workspaceId}/sessions/${tab.sessionId}`, "PATCH", { title: next }).then(() => true).catch((error: Error) => {
      notify({ kind: "error", title: "No pude cambiar el nombre", body: error.message });
      return false;
    });
    if (saved) {
      queryClient.setQueryData<Session[]>(sessionsQuery(tab.workspaceId).queryKey, (sessions) => sessions?.map((session) => session.sessionId === tab.sessionId ? { ...session, title: next } : session));
      rememberTab({ workspaceId: tab.workspaceId, sessionId: tab.sessionId, title: next });
    }
  };
  // How many tabs the last close took off: the undo in the notice brings them all back.
  const undoCountRef = useRef(1);
  const cardTimerRef = useRef(0);
  const cardWarmUntilRef = useRef(0);
  const [announcement, setAnnouncement] = useState("");
  const previousSessionIdRef = useRef(sessionId);
  const previousWorkspaceIdRef = useRef(workspaceId);
  const drafts = useDraftTabsStore((state) => state.drafts);

  // Only this profile's tabs: a session of another profile's workspace never shows (or stays) in this strip.
  // Bots, proyectos y workspaces son tres barras: en el chat de un bot solo salen pestañas de bots, en un proyecto
  // solo las de proyectos (agrupadas por proyecto) y en un workspace solo las de workspaces.
  const stripOf = (workspace: { bot?: string; project?: unknown } | undefined) => (workspace?.bot ? "bot" : workspace?.project ? "project" : "workspace");
  const currentStrip = stripOf(workspaces.find((workspace) => workspace.id === workspaceId));
  const isBotView = currentStrip === "bot";
  const isProjectView = currentStrip === "project";
  const known = tabs.filter((tab) => {
    const owner = workspaces.find((workspace) => workspace.id === tab.workspaceId);
    return owner && ownership.isOwnWorkspace(tab.workspaceId) && stripOf(owner) === currentStrip;
  });
  // Las pestañas de cada bot van en su grupo (el bot es el grupo; sus chats, las pestañas).
  const botList = useQuery(botsQuery).data?.bots;
  const groupList = useQuery({ ...botGroupsQuery, enabled: isBotView }).data?.groups;
  const botTabsSignature = known.map((tab) => `${tab.sessionId}:${tab.groupId ?? ""}`).join("|");
  // Las pestañas y los grupos de bots y salas que ya no existen se van de la barra (al borrar uno y crear otro,
  // las del viejo seguían ahí).
  const botRefsSignature = workspaces.filter((workspace) => workspace.bot).map((workspace) => `${workspace.id}:${workspace.bot}`).join("|");
  useEffect(() => {
    if (!botList) return;
    const isRoomListReady = Boolean(groupList);
    const isGone = (ref: string) => (isGroupRef(ref) ? isRoomListReady && !groupList?.some((room) => `${GROUP_PREFIX}${room.id}` === ref) : !botList.some((bot) => bot.id === ref));
    const staleWorkspaces = new Set(workspaces.filter((workspace) => workspace.bot && isGone(workspace.bot)).map((workspace) => workspace.id));
    const staleGroups = new Set(groups.map((group) => group.id).filter((id) => (id.startsWith("bot:") ? isGone(id.slice(4)) : id.startsWith(GROUP_PREFIX) && isGone(id))));
    if (staleWorkspaces.size || staleGroups.size) pruneBotTabs(staleWorkspaces, staleGroups);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la firma resume qué workspace es de qué bot
  }, [botList, groupList, botRefsSignature, groups.length]);
  useEffect(() => {
    if (!isBotView || !botList) return;
    const entries = known.flatMap((tab) => {
      const ref = workspaces.find((workspace) => workspace.id === tab.workspaceId)?.bot;
      const bot = botList.find((entry) => entry.id === ref);
      if (bot) return [{ sessionId: tab.sessionId, group: { id: `bot:${bot.id}`, name: bot.name, color: nearestGroupColor(bot.color ?? BOT_DEFAULT_COLOR), useFavicon: true } }];
      const room = isGroupRef(ref) ? groupList?.find((entry) => `${GROUP_PREFIX}${entry.id}` === ref) : undefined;
      return room ? [{ sessionId: tab.sessionId, group: { id: `grupo:${room.id}`, name: room.name, color: "purple", useFavicon: true } }] : [];
    });
    if (entries.length) ensureBotGroups(entries);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la firma resume las pestañas y sus grupos
  }, [isBotView, botList, groupList, botTabsSignature]);
  // Las pestañas de cada proyecto van en su grupo, con el nombre del proyecto: sus chats son las pestañas.
  useEffect(() => {
    if (!isProjectView) return;
    const entries = known.flatMap((tab) => {
      const project = workspaces.find((workspace) => workspace.id === tab.workspaceId && workspace.project);
      return project ? [{ sessionId: tab.sessionId, group: { id: `proyecto:${project.id}`, name: project.name, color: nearestGroupColor(project.color ?? BOT_DEFAULT_COLOR), useFavicon: false } }] : [];
    });
    if (entries.length) ensureBotGroups(entries);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la firma resume las pestañas y sus grupos
  }, [isProjectView, botTabsSignature]);
  const isForeignView = ownership.isReady && !ownership.isOwnWorkspace(workspaceId);
  const foreignProfile = isForeignView ? (ownership.ownerOf(workspaceId)?.name ?? "otro perfil") : undefined;
  const { statusOf, activityOf, lastModifiedOf } = useSessionTabStatuses({ tabs: known, workspaces, activeSessionId: sessionId, runs, permissions });
  const workspaceOf = (tab: SessionTab) => workspaces.find((workspace) => workspace.id === tab.workspaceId);

  let shown: ShownTab[] = known.map((tab) => ({ ...tab, key: tab.sessionId, isActive: tab.sessionId === sessionId && tab.workspaceId === workspaceId, isDraft: false }));
  // Las sesiones nuevas sin mensaje siguen en la barra al cambiar de pestaña, junto a la que las abrió.
  for (const draft of drafts) {
    const owner = workspaces.find((workspace) => workspace.id === draft.workspaceId);
    if (!owner || !ownership.isOwnWorkspace(draft.workspaceId) || stripOf(owner) !== currentStrip) continue;
    const isActive = !sessionId && draft.workspaceId === workspaceId;
    const from = shown.findIndex((tab) => tab.sessionId === draft.after);
    shown.splice(from < 0 ? shown.length : from + 1, 0, { workspaceId: draft.workspaceId, sessionId: "", title: isActive ? title : DRAFT_TITLE, key: draftKeyOf(draft.workspaceId), isActive, isDraft: true });
  }
  // A view that is not a saved tab yet (a new session) shows as the active tab, right after the one you came from.
  if (!shown.some((tab) => tab.isActive)) {
    // Opened from a grouped tab, it goes at the end of that group and joins it (where rememberTab will save it):
    // dropped in the middle of the group without it, it split the group in two.
    const groupId = joiningGroupOf(known, lastActiveSessionId);
    const lastOfGroup = groupId ? shown.findLastIndex((tab) => tab.groupId === groupId) : -1;
    const from = lastOfGroup >= 0 ? lastOfGroup : shown.findIndex((tab) => tab.sessionId === lastActiveSessionId);
    shown.splice(from < 0 ? shown.length : from + 1, 0, { workspaceId, sessionId: sessionId ?? "", title, key: sessionId ?? draftKeyOf(workspaceId), isActive: true, isDraft: !sessionId || isForeignView, foreignProfile, groupId: lastOfGroup >= 0 ? groupId : undefined });
  }
  if (dragOrder) {
    const byKey = new Map(shown.map((tab) => [tab.key, tab]));
    shown = [...dragOrder.map((key) => byKey.get(key)).filter((tab): tab is ShownTab => Boolean(tab)), ...shown.filter((tab) => !dragOrder.includes(tab.key))];
  }
  if (dragKey) shown = shown.map((tab) => (tab.key === dragKey ? { ...tab, groupId: dropGroupId ?? undefined } : tab));
  const activeTab = shown.find((tab) => tab.isActive);
  const rovingKey = focusKey && shown.some((tab) => tab.key === focusKey) ? focusKey : (activeTab?.key ?? null);
  // A tab without a session yet is only "working" when it's the open one starting its run: hasViewRun belongs to the
  // view on screen, not to every draft.
  const statusFor = (tab: ShownTab): SessionTabStatus => (!tab.sessionId ? (hasViewRun && tab.isActive ? "working" : "idle") : statusOf(tab));
  // Agents working where the tab doesn't show it: agents left in the background after the session's turn ended, or a
  // run of the workspace from a session with no tab here (another session, a team agent, a pedido). That tab, or the
  // workspace's tabs, get a blue spinner, so it's visible that something is going on there.
  const background = useBackgroundStore((state) => state.bySession);
  const tabSessionIds = new Set(shown.map((tab) => tab.sessionId).filter(Boolean));
  // Blue: another agent's run in the workspace. Purple: subagents left in the background (this session's, or a session
  // of the workspace with no tab here).
  const busyWorkspaceIds = new Set(Object.values(runs).filter((run) => run.state === "working" && run.source !== "studio" && !(run.sessionId && tabSessionIds.has(run.sessionId))).map((run) => run.workspaceId));
  const subagentWorkspaceIds = new Set(Object.entries(background).filter(([backgroundSessionId]) => !tabSessionIds.has(backgroundSessionId)).map(([, entry]) => entry.workspaceId));
  const busyKindOf = (tab: ShownTab): "subagents" | "agents" | null => {
    if ((tab.sessionId && background[tab.sessionId]?.tasks.length) || (tab.workspaceId && subagentWorkspaceIds.has(tab.workspaceId))) return "subagents";
    return tab.workspaceId && busyWorkspaceIds.has(tab.workspaceId) ? "agents" : null;
  };
  const shownRef = useRef(shown);
  shownRef.current = shown;

  // A tab you're not on that just finished: a success sweep crosses it once (then it stays tinted while unread).
  const previousStatuses = useRef(new Map<string, SessionTabStatus>());
  const [justDoneKeys, setJustDoneKeys] = useState<string[]>([]);
  const [activeDoneKeys, setActiveDoneKeys] = useState<string[]>([]);
  const statusSignature = shown.map((tab) => `${tab.key}:${statusFor(tab)}:${tab.isActive ? 1 : 0}`).join("|");
  // When each tab turned «terminó sin leer» (kept across reloads): after UNREAD_CALM_MS its glowing border calms down
  // to the «Línea abajo» beam. A tab already unread when first seen starts counting then.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), UNREAD_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  const unreadSince = useRef<Record<string, number>>(readUnreadSince());
  useEffect(() => {
    const kept: Record<string, number> = {};
    for (const tab of shownRef.current) if (statusFor(tab) === "unread") kept[tab.key] = unreadSince.current[tab.key] ?? Date.now();
    unreadSince.current = kept;
    saveUnreadSince(kept);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusSignature]);
  const unreadAge = (tab: ShownTab, status: SessionTabStatus) => (status === "unread" ? now - (unreadSince.current[tab.key] ?? now) : 0);
  const isCalmUnread = (tab: ShownTab, status: SessionTabStatus) => unreadAge(tab, status) >= UNREAD_CALM_MS;

  useEffect(() => {
    const finished: string[] = [];
    const finishedHere: string[] = [];
    for (const tab of shownRef.current) {
      const status = statusFor(tab);
      const before = previousStatuses.current.get(tab.key);
      if (before && isBusyStatus(before) && status === "unread" && !tab.isActive) finished.push(tab.key);
      if (before === "working" && !isBusyStatus(status) && status !== "error" && tab.isActive) finishedHere.push(tab.key);
      previousStatuses.current.set(tab.key, status);
    }
    if (finishedHere.length) {
      setActiveDoneKeys((keys) => [...keys, ...finishedHere]);
      window.setTimeout(() => setActiveDoneKeys((keys) => keys.filter((key) => !finishedHere.includes(key))), ACTIVE_DONE_MS);
    }
    if (!finished.length) return;
    setJustDoneKeys((keys) => [...keys, ...finished]);
    // Not cleared on the next change: another tab finishing mid-sweep must not leave this one stuck.
    window.setTimeout(() => setJustDoneKeys((keys) => keys.filter((key) => !finished.includes(key))), JUST_DONE_SWEEP_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusSignature]);

  // Opening the tab that sits on the right of the split view swaps the two: the one you leave takes its place.
  const splitTab = useSplitViewStore((state) => state.other);
  const openTab = useCallback(
    (tab: SessionTab) => {
      const split = useSplitViewStore.getState();
      if (split.other && tab.sessionId === split.other.sessionId && sessionId) split.open({ workspaceId, sessionId, title });
      if (tab.sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: tab.workspaceId, sessionId: tab.sessionId } });
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId: tab.workspaceId } });
    },
    [navigate, workspaceId, sessionId, title],
  );

  // The open session becomes a tab; over the cap the calmest old tab goes (never one working or waiting on you).
  const statusOfRef = useRef(statusOf);
  statusOfRef.current = statusOf;
  useEffect(() => {
    const cameFrom = previousSessionIdRef.current;
    const cameFromWorkspace = previousWorkspaceIdRef.current;
    previousSessionIdRef.current = sessionId;
    previousWorkspaceIdRef.current = workspaceId;
    if (!sessionId) {
      if (ownership.isReady && !isForeignView) useDraftTabsStore.getState().addDraft(workspaceId, useSessionTabsStore.getState().lastActiveSessionId);
      setOpeningKey(draftKeyOf(workspaceId));
      return;
    }
    // Until profiles are known nothing is saved; another profile's session is opened but not added to this strip.
    if (!ownership.isReady || isForeignView) return;
    const isNew = !useSessionTabsStore.getState().tabs.some((tab) => tab.sessionId === sessionId);
    // La sesión nueva ya tiene su primer mensaje: deja de ser borrador y queda como pestaña normal en su lugar.
    if (isNew && !cameFrom && cameFromWorkspace === workspaceId) useDraftTabsStore.getState().removeDraft(workspaceId);
    const evicted = rememberTab({ workspaceId, sessionId, title }, (tab) => {
      const status = statusOfRef.current(tab);
      return isBusyStatus(status) ? null : status === "unread" ? 1 : 0;
    });
    if (isNew && cameFrom) setOpeningKey(sessionId);
    if (evicted) showNotice(`Se cerró «${shortTitle(evicted.title, SESSION_TAB_TITLE_CHARS)}» para dejar espacio (máximo ${MAX_SESSION_TABS}).`);
  }, [rememberTab, showNotice, workspaceId, sessionId, title, ownership.isReady, isForeignView]);

  // Opening a tab of a folded group (from the sidebar, a link or a shortcut) unfolds it.
  const activeGroupId = known.find((tab) => tab.sessionId === sessionId)?.groupId;
  const isActiveGroupFolded = Boolean(activeGroupId && groups.find((group) => group.id === activeGroupId)?.isCollapsed);
  // Folding the group you're in moves you out first; it folds once you've landed outside (opening the other tab takes
  // a moment, and in between the rule above would unfold it again: it took two clicks).
  const [foldingGroupId, setFoldingGroupId] = useState<string | null>(null);
  const unfoldedFor = useRef<string | null | undefined>(sessionId);
  useEffect(() => {
    if (foldingGroupId && activeGroupId !== foldingGroupId) {
      updateGroup(foldingGroupId, { isCollapsed: true });
      setFoldingGroupId(null);
      return;
    }
    // Solo al llegar a otra pestaña: un grupo que plegaste estando dentro (un bot sin otras pestañas) se queda plegado.
    if (activeGroupId && isActiveGroupFolded && activeGroupId !== foldingGroupId && unfoldedFor.current !== sessionId) updateGroup(activeGroupId, { isCollapsed: false });
    unfoldedFor.current = sessionId;
  }, [activeGroupId, isActiveGroupFolded, foldingGroupId, updateGroup, sessionId]);

  // Tabs saved before they were per profile (or whose workspace moved to another profile) go to their profile's list.
  useEffect(() => {
    if (ownership.isReady) keepProfileTabs((tab) => ownership.ownerOf(tab.workspaceId)?.id ?? null);
  }, [ownership, tabs, keepProfileTabs]);

  const scrollIntoView = useCallback((key: string) => {
    const strip = stripRef.current;
    const tab = tabRefs.current.get(key);
    if (!strip || !tab) return;
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < strip.scrollLeft + SCROLL_SLACK_PX) strip.scrollLeft = left - SESSION_TAB_FADE_PX;
    else if (right > strip.scrollLeft + strip.clientWidth - SCROLL_SLACK_PX) strip.scrollLeft = right - strip.clientWidth + SESSION_TAB_FADE_PX;
  }, []);

  const activeKey = activeTab?.key ?? "";
  useEffect(() => {
    if (activeKey) scrollIntoView(activeKey);
  }, [activeKey, scrollIntoView]);

  // Overflow: inactive tabs shrink down to their minimum, then the strip scrolls with a fade and "más · N" appears.
  const measure = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const isOverflowing = strip.scrollWidth > strip.clientWidth + 1;
    const stripRect = strip.getBoundingClientRect();
    const hiddenKeys = [...strip.querySelectorAll<HTMLElement>("[data-tab-key]")]
      .filter((tab) => {
        const rect = tab.getBoundingClientRect();
        return rect.left < stripRect.left + EDGE_SLACK_PX || rect.right > stripRect.right - EDGE_SLACK_PX;
      })
      .map((tab) => tab.dataset.tabKey ?? "");
    const next = { isOverflowing, fadeLeft: strip.scrollLeft > 2, fadeRight: isOverflowing && strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2, hiddenKeys };
    setOverflow((current) => (sameOverflow(current, next) ? current : next));
  }, []);
  useLayoutEffect(measure);

  // Motion: when tabs change places (a drag, a move, joining or leaving a group) each slides from where it was to where
  // it lands instead of jumping. Positions are read after every render; only a new order animates.
  const positionsRef = useRef(new Map<string, number>());
  // Los deslizamientos que lanzó un cierre: el FLIP de abajo no los pisa y un cierre nuevo los corta y sigue desde ahí.
  const slidesRef = useRef(new WeakMap<Element, Animation>());
  const orderRef = useRef("");
  const orderSignature = shown.map((tab) => `${tab.key}:${tab.groupId ?? ""}`).join("|");
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const items = [...strip.querySelectorAll<HTMLElement>("[data-tab-key], [data-group-head]")];
    const keyOf = (element: HTMLElement) => element.dataset.tabKey ?? `group:${element.dataset.groupHead ?? ""}`;
    const before = positionsRef.current;
    const after = new Map(items.map((element) => [keyOf(element), element.offsetLeft]));
    positionsRef.current = after;
    const isNewOrder = orderRef.current !== orderSignature;
    orderRef.current = orderSignature;
    if (!isNewOrder || !before.size || prefersReducedMotion()) return;
    for (const element of items) {
      const from = before.get(keyOf(element));
      const to = after.get(keyOf(element));
      if (from === undefined || to === undefined || Math.abs(from - to) < 1 || element.classList.contains("is-drag-source") || slidesRef.current.get(element)?.playState === "running") continue;
      element.animate([{ transform: `translateX(${from - to}px)` }, { transform: "none" }], { duration: TAB_MOVE_MS, easing: TAB_MOVE_EASE });
    }
  });

  const hideCard = useCallback(() => {
    window.clearTimeout(cardTimerRef.current);
    setCard((current) => {
      if (current) cardWarmUntilRef.current = Date.now() + SESSION_TAB_CARD_WARM_MS;
      return null;
    });
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const onWheel = (event: WheelEvent) => {
      if (strip.scrollWidth <= strip.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      strip.scrollLeft += event.deltaY;
      event.preventDefault();
    };
    const onScroll = () => {
      hideCard();
      measure();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    if (strip.parentElement) observer.observe(strip.parentElement);
    strip.addEventListener("wheel", onWheel, { passive: false });
    strip.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      strip.removeEventListener("wheel", onWheel);
      strip.removeEventListener("scroll", onScroll);
    };
  }, [measure, hideCard]);

  // After a close or a move, the focus stays in the strip (on the tab that took the place, or on the moved one).
  useEffect(() => {
    const key = refocusRef.current;
    const tab = key ? tabRefs.current.get(key) : null;
    if (!key || !tab) return;
    refocusRef.current = null;
    setFocusKey(key);
    tab.focus({ preventScroll: true });
    scrollIntoView(key);
  });

  const isShowingNumbers = useSessionTabShortcuts((number) => {
    const list = shownRef.current;
    const target = number === 9 ? list.at(-1) : list[number - 1];
    if (target && !target.isActive) openTab(target);
  });

  const finishClose = (tab: ShownTab, status: SessionTabStatus, hadFocus: boolean) => {
    setClosingKey(null);
    const next = closeTab(tab.sessionId);
    // Activa al cerrar (no solo al hacer clic): cerrar varias seguidas puede dejar abierta la que venía detrás.
    if (tab.isActive || tab.sessionId === sessionIdRef.current) {
      if (next) openTab(next);
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId: tab.workspaceId } });
    }
    if (hadFocus) refocusRef.current = tab.isActive || tab.sessionId === sessionIdRef.current ? (next?.sessionId || draftKeyOf(next?.workspaceId ?? workspaceId)) : activeKey;
    const name = shortTitle(tab.title, SESSION_TAB_TITLE_CHARS);
    undoCountRef.current = 1;
    showNotice(isBusyStatus(status) ? `«${name}» sigue en marcha; la encuentras en la barra lateral.` : `Quitaste «${name}» de las pestañas; la sesión sigue en la barra lateral.`, true);
  };

  // La pestaña sale del flujo en su sitio (absoluta) y se encoge apagándose; las demás, el «+» y «más» se corren a su
  // lugar con FLIP. Solo transform y opacity, con WAAPI: «Movimiento» apagado (CSS con !important) no lo corta.
  const animateClose = (element: HTMLElement) => {
    const strip = stripRef.current;
    const bar = strip?.parentElement;
    if (!strip || !bar) return;
    const movers = [...strip.querySelectorAll<HTMLElement>("[data-tab-key]:not(.is-closing), [data-group-head]"), ...bar.querySelectorAll<HTMLElement>(":scope > .tabbar-new, :scope > .tabbar-more")].filter((item) => item !== element);
    const first = new Map(movers.map((item) => [item, item.getBoundingClientRect().left]));
    for (const item of movers) slidesRef.current.get(item)?.cancel();
    Object.assign(element.style, { position: "absolute", left: `${element.offsetLeft}px`, top: `${element.offsetTop}px`, width: `${element.offsetWidth}px`, margin: "0", boxSizing: "border-box" });
    element.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `scale(${TAB_CLOSE_SCALE})` }], { duration: SESSION_TAB_CLOSE_MS, easing: TAB_CLOSE_EASE, fill: "forwards" });
    for (const item of movers) {
      const from = (first.get(item) ?? 0) - item.getBoundingClientRect().left;
      if (Math.abs(from) >= 1) slidesRef.current.set(item, item.animate([{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: TAB_MOVE_MS, easing: TAB_MOVE_EASE }));
    }
  };

  const close = (tab: ShownTab) => {
    hideCard();
    const pending = pendingCloseRef.current;
    if (pending?.key === tab.key) return;
    if (pending) {
      window.clearTimeout(pending.timer);
      pendingCloseRef.current = null;
      pending.finish();
    }
    // The new-session page isn't a saved tab: closing it drops it, and if it was open goes back to a neighbor.
    if (tab.isDraft) {
      useDraftTabsStore.getState().removeDraft(tab.workspaceId);
      if (!tab.isActive) return;
      const at = shown.indexOf(tab);
      const neighbor = shown[at + 1] ?? shown[at - 1];
      if (neighbor) openTab(neighbor);
      // El chat nuevo de un bot sin otras pestañas: cerrarlo es salir del bot, a la última pestaña de un workspace.
      else if (isBotView) leaveBot();
      // El chat nuevo de un proyecto sin otras pestañas: cerrarlo vuelve a la página del proyecto.
      else if (isProjectView) {
        useProyectosStore.getState().setOpenId(workspaceId);
        void navigate({ to: "/$view", params: { view: "proyectos" } });
      }
      return;
    }
    const hadFocus = Boolean(tabRefs.current.get(tab.key)?.contains(document.activeElement));
    const status = statusFor(tab);
    if (prefersReducedMotion()) return finishClose(tab, status, hadFocus);
    const element = tabRefs.current.get(tab.key);
    if (element) animateClose(element);
    setClosingKey(tab.key);
    const finish = () => finishClose(tab, status, hadFocus);
    const timer = window.setTimeout(() => {
      pendingCloseRef.current = null;
      finish();
    }, SESSION_TAB_CLOSE_MS);
    pendingCloseRef.current = { key: tab.key, timer, finish };
  };

  const leaveBot = () => {
    const back = tabs.findLast((tab) => {
      const owner = workspaces.find((workspace) => workspace.id === tab.workspaceId);
      return owner && !owner.bot && !owner.project && ownership.isOwnWorkspace(tab.workspaceId);
    });
    if (back) openTab(back);
    else void navigate({ to: "/" });
  };

  const undoClose = () => {
    let tab: SessionTab | null = null;
    for (let count = undoCountRef.current; count > 0; count -= 1) tab = reopenLast() ?? tab;
    undoCountRef.current = 1;
    if (tab) openTab(tab);
  };

  // Cerrar otras / Cerrar las de la derecha: the tab you clicked stays and opens if the active one went with the rest.
  const closeMany = (keep: ShownTab, closing: ShownTab[]) => {
    const ids = closing.filter((tab) => !tab.isDraft).map((tab) => tab.sessionId);
    if (!ids.length) return;
    closeTabs(ids);
    if (closing.some((tab) => tab.isActive)) openTab(keep);
    undoCountRef.current = ids.length;
    showNotice(`Quitaste ${ids.length === 1 ? "1 pestaña" : `${ids.length} pestañas`}; las sesiones siguen en la barra lateral.`, true);
  };

  const copyText = (text: string, done: string) => {
    void navigator.clipboard.writeText(text).then(
      () => showNotice(done),
      () => showNotice("No se pudo copiar."),
    );
  };

  const handOffToCodex = async (tab: ShownTab) => {
    showNotice("Abriendo Codex con el resumen de la sesión…");
    await sendJson(`/workspaces/${tab.workspaceId}/sessions/${tab.sessionId}/handoff`, "POST", { to: "codex" }).catch((error: Error) => {
      notify({ kind: "error", title: "No pude pasar la sesión a Codex", body: error.message });
    });
  };

  const groupOf = (tab: SessionTab) => (tab.groupId ? groups.find((group) => group.id === tab.groupId) : undefined);
  // Like Chrome: folding the group you're in takes you to the nearest tab outside it.
  const toggleGroup = (group: TabGroup) => {
    if (group.isCollapsed) return updateGroup(group.id, { isCollapsed: false });
    if (activeTab?.groupId === group.id) {
      const at = shown.indexOf(activeTab);
      const outside = shown.filter((tab) => tab.groupId !== group.id && !tab.isDraft);
      const landing = outside.find((tab) => shown.indexOf(tab) > at) ?? outside.at(-1);
      // Sin otra pestaña adonde ir (los chats de un bot): se pliega igual y queda a la vista solo la que tienes abierta.
      if (!landing) return updateGroup(group.id, { isCollapsed: true });
      setFoldingGroupId(group.id);
      return openTab(landing);
    }
    updateGroup(group.id, { isCollapsed: true });
  };
  const openGroupEditor = (groupId: string, anchor: Element | undefined) => {
    const rect = anchor?.getBoundingClientRect();
    if (rect) setGroupEditor({ id: groupId, x: rect.left, y: rect.bottom + CARD_GAP_PX });
  };
  const newGroupFor = (tab: ShownTab) => {
    const groupId = groupTab(tab.sessionId);
    // The editor opens under the tab once the chip is drawn, with the name field ready.
    if (groupId) requestAnimationFrame(() => openGroupEditor(groupId, stripRef.current?.querySelector(`[data-group-chip="${groupId}"]`) ?? tabRefs.current.get(tab.key)));
  };
  // Cerrar grupo: its tabs go like «Cerrar otras» (one undo brings them all back); the sessions keep going.
  const closeGroup = (groupId: string) => {
    const inGroup = shown.filter((tab) => tab.groupId === groupId && !tab.isDraft);
    if (!inGroup.length) return;
    const outside = shown.filter((tab) => tab.groupId !== groupId);
    const firstAt = shown.indexOf(inGroup[0] as ShownTab);
    const landing = outside.find((tab) => shown.indexOf(tab) > firstAt) ?? outside.at(-1);
    closeTabs(inGroup.map((tab) => tab.sessionId));
    if (inGroup.some((tab) => tab.isActive)) {
      if (landing) openTab(landing);
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId: inGroup[0]?.workspaceId ?? workspaceId } });
    }
    undoCountRef.current = inGroup.length;
    showNotice(`Cerraste el grupo (${inGroup.length === 1 ? "1 pestaña" : `${inGroup.length} pestañas`}); las sesiones siguen en la barra lateral.`, true);
  };
  // Nueva pestaña en el grupo: a new session in the workspace of the group's first tab, which lands in the group.
  const newTabInGroup = (groupId: string) => {
    const first = shown.find((tab) => tab.groupId === groupId);
    if (!first) return;
    joinNextTo(groupId);
    void navigate({ to: "/w/$workspaceId", params: { workspaceId: first.workspaceId } });
  };

  const menuGroupsFor = (tab: ShownTab): SessionTabMenuItem[][] => {
    const index = shown.indexOf(tab);
    const savedAt = known.findIndex((candidate) => candidate.sessionId === tab.sessionId);
    const others = shown.filter((candidate) => candidate !== tab && !candidate.isDraft);
    const toTheRight = shown.slice(index + 1).filter((candidate) => !candidate.isDraft);
    const link = tab.sessionId ? `${window.location.origin}/w/${tab.workspaceId}/s/${tab.sessionId}` : "";
    const move = (delta: number) => {
      moveTab(tab.sessionId, delta);
      refocusRef.current = tab.key;
    };
    return [
      [
        // The open one says so in the menu's head; another tab can be opened from here.
        ...(tab.isActive ? [] : [{ label: "Abrir", onSelect: () => openTab(tab) }]),
        { label: "Copiar enlace", icon: <LinkIcon />, isDisabled: !link, onSelect: () => copyText(link, "Enlace copiado.") },
        { label: "Copiar título", icon: <CopyIcon />, onSelect: () => copyText(tab.title, "Título copiado.") },
        { label: "Cambiar nombre", icon: <RenameIcon />, isDisabled: tab.isDraft || !tab.sessionId, onSelect: () => setRenamingKey(tab.key) },
      ],
      // Codex picks up the thread in a terminal at the project, with what was asked, the last answers and the files.
      tab.isDraft || !tab.sessionId
        ? []
        : [
            { label: "Seguir en sesión nueva", icon: <NewSessionIcon />, hint: "Gasta menos", onSelect: () => {
                showNotice("Claude está resumiendo esta sesión para seguir en una nueva…");
                void continueInNewSession(tab.workspaceId, tab.sessionId, navigate);
              },
            },
            { label: "Pasar a Codex", icon: <CodexIcon />, hint: "Terminal", onSelect: () => void handOffToCodex(tab) },
            { label: "Pasar a un bot…", icon: <BotIcon />, onSelect: () => setHandTab(tab) },
          ],
      tab.isDraft
        ? []
        : [
            { label: "Mover a la izquierda", icon: <MoveLeftIcon />, keys: [MOVE_MOD, "⇧", "←"], isDisabled: savedAt <= 0, onSelect: () => move(-1) },
            { label: "Mover a la derecha", icon: <MoveRightIcon />, keys: [MOVE_MOD, "⇧", "→"], isDisabled: savedAt < 0 || savedAt >= known.length - 1, onSelect: () => move(1) },
          ],
      tab.isDraft || !tab.sessionId
        ? []
        : [
            { label: "Agregar a grupo nuevo", icon: <GroupNewIcon />, onSelect: () => newGroupFor(tab) },
            ...groups
              .filter((group) => group.id !== tab.groupId && known.some((candidate) => candidate.groupId === group.id))
              .map((group) => ({ label: `Agregar a «${groupLabel(group)}»`, icon: <i className="tabbar-ctx-dot" style={groupStyle(group)} aria-hidden="true" />, onSelect: () => groupTab(tab.sessionId, group.id) })),
            ...(tab.groupId ? [{ label: "Quitar del grupo", icon: <GroupLeaveIcon />, onSelect: () => leaveGroup(tab.sessionId) }] : []),
          ],
      // Vista dividida, like Chrome's: this tab on the right of the open one.
      tab.isDraft || !tab.sessionId
        ? []
        : [
            splitTab?.sessionId === tab.sessionId
              ? { label: "Cerrar la vista dividida", icon: <UnsplitIcon />, onSelect: () => useSplitViewStore.getState().close() }
              : { label: "Abrir en vista dividida", icon: <SplitIcon />, isDisabled: tab.isActive || !sessionId, onSelect: () => useSplitViewStore.getState().open(tab) },
          ],
      [{ label: "Reabrir pestaña cerrada", icon: <ReopenIcon />, isDisabled: !hasClosed, onSelect: undoClose }],
      [
        { label: "Cerrar", icon: <CloseTabIcon />, keys: ["Supr"], isDanger: true, isDisabled: tab.isDraft && shown.length < 2, onSelect: () => close(tab) },
        { label: "Cerrar otras", icon: <CloseOthersIcon />, isDanger: true, isDisabled: !others.length, onSelect: () => closeMany(tab, others) },
        { label: "Cerrar las de la derecha", icon: <MoveRightIcon />, isDanger: true, isDisabled: !toTheRight.length, onSelect: () => closeMany(tab, toTheRight) },
      ],
    ];
  };

  const focusAt = (index: number) => {
    const target = shown[index];
    if (!target) return;
    setFocusKey(target.key);
    tabRefs.current.get(target.key)?.focus();
    scrollIntoView(target.key);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>, tab: ShownTab) => {
    const index = shown.indexOf(tab);
    const isMod = event.ctrlKey || event.metaKey;
    if (isMod && event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      if (tab.isDraft) return;
      const to = Math.max(0, Math.min(known.length - 1, known.findIndex((candidate) => candidate.sessionId === tab.sessionId) + (event.key === "ArrowLeft" ? -1 : 1)));
      moveTab(tab.sessionId, event.key === "ArrowLeft" ? -1 : 1);
      refocusRef.current = tab.key;
      setAnnouncement(`${tab.title}: posición ${to + 1} de ${known.length}`);
      return;
    }
    if (event.altKey || isMod) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAt((index + 1) % shown.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt((index - 1 + shown.length) % shown.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusAt(shown.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!tab.isActive) openTab(tab);
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      close(tab);
    }
  };

  // Drag to reorder, like Chrome: the tab follows the pointer along the strip and the others slide out of its way; Esc
  // puts everything back. Pointer events, not HTML drag: the browser's ghost image floated off the strip.
  const placeDragged = () => {
    const drag = dragRef.current;
    const element = drag?.isActive ? tabRefs.current.get(drag.key) : undefined;
    const strip = stripRef.current;
    if (!drag || !element || !strip) return;
    const rect = element.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    const home = rect.left - drag.shift;
    const left = Math.min(Math.max(drag.x - drag.grab, stripRect.left), stripRect.right - rect.width);
    drag.shift = left - home;
    element.style.transform = `translateX(${drag.shift}px)`;
  };
  const onTabPointerDown = (event: ReactPointerEvent<HTMLDivElement>, tab: ShownTab) => {
    if (event.button !== 0 || tab.isDraft || (event.target instanceof Element && event.target.closest("[data-tab-close]"))) return;
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = { key: tab.key, pointerId: event.pointerId, startX: event.clientX, grab: event.clientX - rect.left, x: event.clientX, shift: 0, isActive: false };
  };
  const moveDrag = (event: PointerEvent) => {
    const drag = dragRef.current;
    const strip = stripRef.current;
    if (!drag || event.pointerId !== drag.pointerId || !strip) return;
    drag.x = event.clientX;
    let order = dragOrder;
    if (!drag.isActive) {
      if (Math.abs(event.clientX - drag.startX) < SESSION_TAB_DRAG_START_PX) return;
      drag.isActive = true;
      hideCard();
      tabRefs.current.get(drag.key)?.setPointerCapture(drag.pointerId);
      order = shown.map((candidate) => candidate.key);
      setDragOrder(order);
      setDragKey(drag.key);
      setDropGroupId(shown.find((candidate) => candidate.key === drag.key)?.groupId ?? null);
    }
    if (!order) return;
    // Its slot is where its middle is, measured against the others' slots (offsetLeft: not thrown off while they slide).
    const width = tabRefs.current.get(drag.key)?.offsetWidth ?? 0;
    const middle = event.clientX - drag.grab + width / 2 - strip.getBoundingClientRect().left + strip.scrollLeft;
    const others = order.filter((key) => key !== drag.key);
    const before = others.find((key) => {
      const element = tabRefs.current.get(key);
      return element ? middle < element.offsetLeft + element.offsetWidth / 2 : false;
    });
    const next = [...others];
    next.splice(before ? next.indexOf(before) : next.length, 0, drag.key);
    if (next.join() !== order.join()) setDragOrder(next);
    // Over a group's chip or between its first and last tab (not counting the dragged one), the tab joins that group.
    const over = groups.find((group) => {
      const head = strip.querySelector(`[data-group-head="${group.id}"]`)?.getBoundingClientRect();
      if (!head) return false;
      const members = shown.filter((tab) => tab.groupId === group.id && tab.key !== drag.key);
      const right = Math.max(head.right, ...members.map((tab) => tabRefs.current.get(tab.key)?.getBoundingClientRect().right ?? 0));
      return event.clientX >= head.left && event.clientX <= right;
    });
    if ((over?.id ?? null) !== dropGroupId) setDropGroupId(over?.id ?? null);
    const stripRect = strip.getBoundingClientRect();
    if (event.clientX < stripRect.left + SESSION_TAB_DRAG_EDGE_PX) strip.scrollLeft -= SESSION_TAB_DRAG_SCROLL_PX;
    else if (event.clientX > stripRect.right - SESSION_TAB_DRAG_EDGE_PX) strip.scrollLeft += SESSION_TAB_DRAG_SCROLL_PX;
    placeDragged();
  };
  const endDrag = (isDropped: boolean) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.isActive) return;
    const element = tabRefs.current.get(drag.key);
    // It glides from under the pointer into its slot (or back to where it was) instead of jumping.
    if (element) {
      settleRef.current = { key: drag.key, left: element.getBoundingClientRect().left };
      element.style.transform = "";
      if (element.hasPointerCapture(drag.pointerId)) element.releasePointerCapture(drag.pointerId);
    }
    const order = dragOrder;
    const joined = dropGroupId;
    setDragOrder(null);
    setDragKey(null);
    setDropGroupId(null);
    if (!isDropped || !order) return;
    const saved = order.filter((key) => known.some((tab) => tab.sessionId === key));
    setOrder(saved, { sessionId: drag.key, groupId: joined ?? undefined });
    const moved = known.find((tab) => tab.sessionId === drag.key);
    if (moved) setAnnouncement(`${moved.title}: posición ${saved.indexOf(drag.key) + 1} de ${saved.length}`);
  };
  // The window listeners are added once and call the latest handlers, which read this render's tabs and order.
  const dragHandlersRef = useRef({ moveDrag, endDrag });
  dragHandlersRef.current = { moveDrag, endDrag };
  useEffect(() => {
    const onMove = (event: PointerEvent) => dragHandlersRef.current.moveDrag(event);
    const onUp = (event: PointerEvent) => dragRef.current?.pointerId === event.pointerId && dragHandlersRef.current.endDrag(event.type === "pointerup");
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || !dragRef.current?.isActive) return;
      event.preventDefault();
      dragHandlersRef.current.endDrag(false);
    };
    const onBlur = () => dragHandlersRef.current.endDrag(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
  // After every render: a new order moves the dragged tab's slot, and it has to stay under the pointer.
  useLayoutEffect(placeDragged);
  useLayoutEffect(() => {
    const settle = settleRef.current;
    settleRef.current = null;
    const element = settle ? tabRefs.current.get(settle.key) : undefined;
    if (!settle || !element || prefersReducedMotion()) return;
    const from = settle.left - element.getBoundingClientRect().left;
    if (Math.abs(from) >= 1) element.animate([{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: TAB_MOVE_MS, easing: TAB_MOVE_EASE });
  });

  const onTabPointerEnter = (tab: ShownTab) => {
    if (dragRef.current?.isActive || isMenuOpen || tabMenu) return;
    window.clearTimeout(cardTimerRef.current);
    cardTimerRef.current = window.setTimeout(
      () => {
        const element = tabRefs.current.get(tab.key);
        if (!element?.isConnected) return;
        const rect = element.getBoundingClientRect();
        setCard({ key: tab.key, left: Math.min(Math.max(CARD_EDGE_PX, rect.left), window.innerWidth - SESSION_TAB_CARD_WIDTH_PX - CARD_EDGE_PX), top: rect.bottom + CARD_GAP_PX });
      },
      Date.now() < cardWarmUntilRef.current ? SESSION_TAB_CARD_WARM_DELAY_MS : SESSION_TAB_CARD_DELAY_MS,
    );
  };

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setIsMenuOpen(false);
    if (restoreFocus) moreRef.current?.focus();
  }, []);

  const cardTab = card ? shown.find((tab) => tab.key === card.key) : undefined;
  const menuTab = tabMenu ? shown.find((tab) => tab.key === tabMenu.key) : undefined;
  // A continuation («Seguir en sesión nueva») says which session it came from, and that one opens from the menu.
  const menuSessions = useQuery({ ...sessionsQuery(menuTab?.workspaceId ?? ""), enabled: Boolean(menuTab?.workspaceId) }).data;
  const parentId = menuSessions?.find((session) => session.sessionId === menuTab?.sessionId)?.parentSessionId;
  const parentTitle = parentId ? (menuSessions?.find((session) => session.sessionId === parentId)?.title ?? "una sesión anterior") : undefined;
  const closeTabMenu = useCallback(() => setTabMenu(null), []);
  const closeGroupEditor = useCallback(() => setGroupEditor(null), []);
  const hiddenCount = overflow.hiddenKeys.length;
  // "+" opens a new session in the active tab's workspace; on another profile's session, in this profile's last tab's.
  const ownHome = isForeignView ? (known.find((tab) => tab.sessionId === lastActiveSessionId) ?? known.at(-1)) : undefined;
  const activeWorkspace = ownHome ? workspaceOf(ownHome) : isForeignView ? undefined : activeTab ? workspaceOf(activeTab) : workspaces.find((workspace) => workspace.id === workspaceId);
  const newSession = () => {
    if (!isForeignView) return onNewSession?.();
    if (activeWorkspace) void navigate({ to: "/w/$workspaceId", params: { workspaceId: activeWorkspace.id } });
  };
  const newLabel = `Nueva sesión en ${activeWorkspace?.name ?? "este workspace"}`;
  const newTip = `${newLabel} · ${bindingLabel(NEW_SESSION_ACTION_ID, NEW_SESSION_DEFAULT_BINDING)}`;
  const stripStyle = { "--fade-l": overflow.fadeLeft ? `${SESSION_TAB_FADE_PX}px` : "0px", "--fade-r": overflow.fadeRight ? `${SESSION_TAB_FADE_PX}px` : "0px" } as CSSProperties;

  return (
    <div className="tabbar">
      <div
        className={`tabbar-tabs${isShowingNumbers ? " show-nums" : ""}${dragKey ? " is-dragging" : ""}`}
        id="session-tabs"
        role="tablist"
        aria-label="Sesiones abiertas"
        aria-orientation="horizontal"
        ref={stripRef}
        style={stripStyle}
        onPointerDown={hideCard}
        onBlur={(event) => {
          if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocusKey(null);
        }}
      >
        {/* Flat and keyed (the chip by its group): a chip that moves with its group keeps its node, so a drop on it lands. */}
        {shown.flatMap((tab, index) => {
          const group = groupOf(tab);
          // Only the group's first tab opens it: a group split for a moment (dragging, a tab being placed) doesn't get a
          // second chip with the same key.
          const isGroupStart = Boolean(group) && shown.findIndex((candidate) => candidate.groupId === tab.groupId) === index;
          const isGroupEnd = Boolean(group) && shown[index + 1]?.groupId !== tab.groupId;
          const groupCount = group ? shown.filter((candidate) => candidate.groupId === group.id).length : 0;
          const firstOfGroup = group ? shown.find((candidate) => candidate.groupId === group.id) : undefined;
          const isDropTarget = Boolean(dragKey && group && dropGroupId === group.id);
          // Chrome's chip before the group's first tab, inside the group's outline: click folds the group, right click
          // opens its editor. Tabs can be dropped on it to join.
          const chip =
            group && isGroupStart ? (
              <span key={`group:${group.id}`} className={`tabbar-group-head${group.isCollapsed ? " is-collapsed" : ""}${isDropTarget ? " is-drop-target" : ""}`} style={groupStyle(group)} data-group-head={group.id}>
                <span className="tabbar-group-ring" aria-hidden="true" />
                <button
                  type="button"
                  className={`tabbar-group${group.isCollapsed ? " is-collapsed" : ""}${group.useFavicon ? " has-icon" : ""}${group.name.trim() ? "" : " is-unnamed"}`}
                  data-group-chip={group.id}
                  aria-expanded={!group.isCollapsed}
                  aria-label={`${groupLabel(group)}, ${groupCount === 1 ? "1 pestaña" : `${groupCount} pestañas`}. ${group.isCollapsed ? "Mostrar" : "Plegar"}; clic derecho para editar`}
                  data-tip={group.isCollapsed ? "Mostrar el grupo" : "Plegar el grupo"}
                  onClick={() => toggleGroup(group)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    hideCard();
                    openGroupEditor(group.id, event.currentTarget);
                  }}
                >
                  {group.useFavicon ? <SessionTabIcon workspace={firstOfGroup ? workspaceOf(firstOfGroup) : undefined} /> : group.icon ? <GroupIconGlyph icon={group.icon} /> : <i className="tabbar-group-dot" />}
                  {group.name.trim() ? <span className="tabbar-group-label">{group.name}</span> : null}
                  <span className="tabbar-group-count" aria-hidden={!group.isCollapsed}>
                    {groupCount}
                  </span>
                </button>
              </span>
            ) : null;
          // A folded group's tabs shrink away (and grow back) instead of vanishing.
          const isFolded = Boolean(group?.isCollapsed) && !tab.isActive;
          const workspace = workspaceOf(tab);
          const status = statusFor(tab);
          const isClosing = closingKey === tab.key;
          const canClose = !tab.isDraft || shown.length > 1 || isBotView || isProjectView;
          const label = [tab.title, workspace?.name, SESSION_TAB_STATUS_LABEL[status], tab.foreignProfile ? `del perfil ${tab.foreignProfile}` : ""].filter(Boolean).join(", ");
          const isCompact = shown.length * TAB_NAMED_MIN_PX > stripWidth - TAB_STRIP_EXTRA_PX && status === "idle" && !tab.isActive && !tab.isDraft;
          const isCalm = isCalmUnread(tab, status);
          const classes = ["tabbar-tab", isCompact ? "is-compact" : "", status === "unread" ? "is-unread" : "", isCalm ? "is-unread-calm" : "", justDoneKeys.includes(tab.key) ? "is-just-done" : "", tab.isDraft ? "is-draft" : "", tab.foreignProfile ? "is-foreign" : "", openingKey === tab.key ? "is-opening" : "", isClosing ? "is-closing" : "", dragKey === tab.key ? "is-drag-source" : "", group ? "in-group" : "", splitTab && sessionId && splitTab.sessionId === tab.sessionId && splitTab.sessionId !== sessionId ? "is-split" : "", isGroupStart ? "is-group-start" : "", isGroupEnd ? "is-group-end" : "", isFolded ? "is-folded" : "", isDropTarget ? "is-drop-target" : "", workspace?.bot ? "is-bot" : "", tab.color && !group ? "has-color" : ""].filter(Boolean).join(" ");
          return [
            chip,
            <div
              key={tab.key}
              ref={(element) => {
                if (element) tabRefs.current.set(tab.key, element);
                else tabRefs.current.delete(tab.key);
              }}
              className={classes}
              role="tab"
              data-tab-key={tab.key}
              aria-selected={tab.isActive}
              aria-label={label}
              aria-keyshortcuts="Delete"
              tabIndex={tab.key === rovingKey && !isFolded ? 0 : -1}
              aria-hidden={isFolded || undefined}
              style={group ? groupStyle(group) : tab.color ? ({ "--group": groupColorValue(tab.color) } as CSSProperties) : undefined}
              onClick={(event) => {
                if (event.target instanceof Element && event.target.closest("[data-tab-close]")) return close(tab);
                if (!tab.isActive) openTab(tab);
              }}
              onMouseDown={(event) => {
                if (event.button === 1) event.preventDefault();
              }}
              onAuxClick={(event) => {
                if (event.button !== 1) return;
                event.preventDefault();
                close(tab);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                hideCard();
                // From the keyboard (menu key, Shift+F10) there is no pointer: the menu opens under the tab.
                const rect = event.currentTarget.getBoundingClientRect();
                const fromKeyboard = event.clientX === 0 && event.clientY === 0;
                setTabMenu({ key: tab.key, x: fromKeyboard ? rect.left : event.clientX, y: fromKeyboard ? rect.bottom + CARD_GAP_PX : event.clientY });
              }}
              onKeyDown={(event) => onTabKeyDown(event, tab)}
              onFocus={() => setFocusKey(tab.key)}
              onPointerEnter={() => onTabPointerEnter(tab)}
              onPointerLeave={hideCard}
              onPointerDown={(event) => onTabPointerDown(event, tab)}
              onAnimationEnd={() => openingKey === tab.key && setOpeningKey(null)}
            >
              <span className="tabbar-hover" aria-hidden="true" />
              {group || tab.color ? <span className="tabbar-group-ring" aria-hidden="true" /> : null}
              {unreadAge(tab, status) >= UNREAD_GONE_MS ? null : <TabBeam status={status} isCalm={isCalm} />}
              {tab.isActive ? <TabStripEmber override={workspace?.tabBackground ?? null} /> : null}
              <span className="tabbar-flare is-left" aria-hidden="true" />
              <span className="tabbar-flare is-right" aria-hidden="true" />
              <span className="tabbar-icw">
                <SessionTabIcon workspace={workspace} asClaude />
                {BADGED_STATUSES.has(status) ? <i className={`tabbar-badge is-${status}`} aria-hidden="true" /> : busyKindOf(tab) === "subagents" ? <i className="tabbar-badge is-working is-subagents" aria-hidden="true" title="Subagentes trabajando en segundo plano" /> : busyKindOf(tab) === "agents" ? <i className="tabbar-badge is-working is-elsewhere" aria-hidden="true" title="Hay agentes trabajando en este workspace" /> : null}
              </span>
              <span className="tabbar-num" aria-hidden="true">
                {tabNumber(index, shown.length)}
              </span>
              {renamingKey === tab.key ? (
                <input
                  className="tabbar-title tabbar-rename"
                  defaultValue={tab.title}
                  aria-label="Nombre de la pestaña"
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  onClick={(event) => event.stopPropagation()}
                  onMouseDown={(event) => event.stopPropagation()}
                  onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === "Enter") void saveTitle(tab, event.currentTarget.value);
                    if (event.key === "Escape") setRenamingKey(null);
                  }}
                  onBlur={(event) => void saveTitle(tab, event.currentTarget.value)}
                />
              ) : (
                <span className="tabbar-title" onDoubleClick={() => !tab.isDraft && tab.sessionId && setRenamingKey(tab.key)}>{tab.title}</span>
              )}
              <span className="tabbar-end">
                <TabTailState status={activeDoneKeys.includes(tab.key) && !isBusyStatus(status) ? "unread" : status} busyKind={busyKindOf(tab)} />
                {canClose ? (
                  <button type="button" className="tabbar-close" data-tab-close="" tabIndex={-1} aria-hidden="true">
                    <TabCloseIcon />
                  </button>
                ) : null}
              </span>
            </div>,
          ];
        })}
      </div>
      <button type="button" className="tabbar-new" id="tab-new" aria-label={newLabel} data-tip={newTip} disabled={isForeignView && !activeWorkspace} onClick={newSession}>
        <TabPlusIcon />
      </button>
      <button
        type="button"
        className="tabbar-more"
        ref={moreRef}
        hidden={!overflow.isOverflowing}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label={`${hiddenCount} ${hiddenCount === 1 ? "pestaña fuera de vista" : "pestañas fuera de vista"}. Ver todas`}
        data-tip={isMenuOpen ? undefined : "Todas las pestañas"}
        onClick={() => {
          hideCard();
          setIsMenuOpen((isOpen) => !isOpen);
        }}
      >
        <span>{hiddenCount}</span>
        <TabChevronIcon />
      </button>
      {isMenuOpen && moreRef.current ? (
        <SessionTabsMenu
          anchor={moreRef.current}
          items={shown.map((tab) => ({ key: tab.key, title: tab.title, workspace: workspaceOf(tab), status: statusFor(tab), isActive: tab.isActive, isHidden: overflow.hiddenKeys.includes(tab.key) }))}
          onPick={(key) => {
            closeMenu(false);
            const tab = shown.find((candidate) => candidate.key === key);
            if (!tab) return;
            refocusRef.current = tab.key;
            if (!tab.isActive) openTab(tab);
          }}
          onClose={closeMenu}
        />
      ) : null}
      {tabMenu && menuTab ? (
        <SessionTabContextMenu
          x={tabMenu.x}
          y={tabMenu.y}
          title={shortTitle(menuTab.title, SESSION_TAB_TITLE_CHARS)}
          icon={<SessionTabIcon workspace={workspaceOf(menuTab)} isLarge asClaude />}
          subtitle={workspaceOf(menuTab)?.name}
          isOpen={menuTab.isActive}
          origin={parentId && parentTitle ? { title: shortTitle(parentTitle, SESSION_TAB_TITLE_CHARS), onOpen: () => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: menuTab.workspaceId, sessionId: parentId } }) } : undefined}
          groups={menuGroupsFor(menuTab)}
          colorRow={menuTab.isDraft || !menuTab.sessionId ? undefined : { colors: TAB_GROUP_COLORS, current: menuTab.color, onPick: (color) => setTabColor(menuTab.sessionId, color) }}
          onClose={closeTabMenu}
        />
      ) : null}
      {groupEditor && groups.some((group) => group.id === groupEditor.id) ? (
        <SessionTabGroupEditor
          group={groups.find((group) => group.id === groupEditor.id) as TabGroup}
          x={groupEditor.x}
          y={groupEditor.y}
          tabCount={shown.filter((tab) => tab.groupId === groupEditor.id).length}
          onNewTab={() => newTabInGroup(groupEditor.id)}
          onCloseGroup={() => closeGroup(groupEditor.id)}
          onClose={closeGroupEditor}
        />
      ) : null}
      <SessionTabCard
        card={
          card && cardTab
            ? {
                ...card,
                title: cardTab.title,
                workspace: workspaceOf(cardTab),
                status: statusFor(cardTab),
                activity: cardTab.isDraft ? "" : activityOf(cardTab),
                lastModified: cardTab.isDraft ? 0 : lastModifiedOf(cardTab),
                number: tabNumber(shown.indexOf(cardTab), shown.length),
                isDraft: cardTab.isDraft,
                foreignProfile: cardTab.foreignProfile,
              }
            : null
        }
      />
      <span className="tabbar-live" aria-live="polite">
        {announcement}
      </span>
      <SessionTabsNotice onUndo={undoClose} />
      {handTab?.sessionId ? (
        <HandToBotDialog
          workspaceId={handTab.workspaceId}
          sessionId={handTab.sessionId}
          title={handTab.title}
          onClose={() => setHandTab(null)}
          onDone={({ botName, workspaceId, sessionId }) => {
            const open = () => (sessionId ? void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } }) : void navigate({ to: "/w/$workspaceId", params: { workspaceId } }));
            notify({ kind: "finished", title: `${botName} se hizo cargo`, body: "Trabaja en una sesión suya con el resumen de esta.", actions: [{ label: "Ver", tone: "primary", run: open }], onOpen: open });
          }}
        />
      ) : null}
    </div>
  );
};
