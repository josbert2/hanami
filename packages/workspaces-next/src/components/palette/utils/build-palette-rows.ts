import type { Workspace } from "@/api/types";
import { foldText } from "@/components/composer/utils/fold-text";
import { relativeTime } from "@/utils/relative-time";
import { PALETTE_ARTICLE_LIMIT, PALETTE_RECENT_LIMIT, PALETTE_SEARCH_MIN_CHARS, PALETTE_SESSION_MATCH_LIMIT } from "../palette-constants";
import type { ConversationMatch, PaletteAction, PaletteRow, PaletteSession } from "../palette-types";

interface PaletteSources {
  query: string;
  sessions: PaletteSession[];
  workspaces: Workspace[];
  actions: PaletteAction[];
  matches: ConversationMatch[] | null;
  // Only this workspace's sessions, workspace row and conversation hits; actions stay.
  projectId: string | null;
  openSession: (workspaceId: string, sessionId: string, messageId?: string) => void;
  openWorkspace: (workspaceId: string) => void;
  // Base de conocimiento: the articles that match, when searching.
  articles?: { slug: string; title: string; summary: string; tags: string[] }[];
  openArticle?: (slug: string) => void;
}

const matchesWords = (text: string, words: string[]) => words.every((word) => foldText(text).includes(word));

// Recent sessions (or the ones that match), workspaces, actions and, from two letters on, hits inside the conversations.
export const buildPaletteRows = ({ query, sessions: allSessions, workspaces: allWorkspaces, actions, matches: allMatches, projectId, openSession, openWorkspace, articles = [], openArticle }: PaletteSources): PaletteRow[] => {
  const inProject = <T>(list: T[], workspaceOf: (item: T) => string) => (projectId ? list.filter((item) => workspaceOf(item) === projectId) : list);
  // The server can list a session twice (same id): once is enough, and a repeated key leaves stray rows behind.
  const sessions = inProject(allSessions, (session) => session.workspaceId).filter((session, index, list) => list.findIndex((other) => other.sessionId === session.sessionId) === index);
  const workspaces = allWorkspaces;
  const matches = allMatches && inProject(allMatches, (match) => match.workspaceId);
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const workspaceName = (workspaceId: string) => workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? "";
  const rows: PaletteRow[] = [];
  const shownSections = actions.filter((action) => action.isSection && (!words.length || matchesWords(action.label, words)));
  const pushSections = () => {
    if (!shownSections.length) return;
    rows.push({ kind: "group", label: "Ir a" });
    for (const section of shownSections) rows.push({ kind: "option", key: `section-${section.label}`, icon: "bolt", ...section });
  };
  // Searching, the sections it names come first; with an empty search they wait under the recent sessions.
  if (words.length) pushSections();

  const shownSessions = sessions.filter((session) => !words.length || matchesWords(`${session.title} ${workspaceName(session.workspaceId)}`, words)).slice(0, words.length ? PALETTE_SESSION_MATCH_LIMIT : PALETTE_RECENT_LIMIT);
  if (shownSessions.length) {
    const label = words.length ? "Sesiones" : "Recientes";
    rows.push({ kind: "group", label: projectId ? `${label} en ${workspaceName(projectId)}` : label });
    for (const session of shownSessions) {
      rows.push({ kind: "option", key: `session-${session.sessionId}`, icon: "chat", label: session.title || "Sesión sin título", workspaceId: session.workspaceId, sub: workspaceName(session.workspaceId), meta: relativeTime(session.lastModified), sessionId: session.sessionId, at: session.lastModified, run: () => openSession(session.workspaceId, session.sessionId) });
    }
  }

  const shownWorkspaces = inProject(workspaces, (workspace) => workspace.id).filter((workspace) => words.length && matchesWords(workspace.name, words));
  if (shownWorkspaces.length) {
    rows.push({ kind: "group", label: "Workspaces" });
    for (const workspace of shownWorkspaces) {
      rows.push({ kind: "option", key: `workspace-${workspace.id}`, icon: "folder", label: workspace.name, workspaceId: workspace.id, sub: workspace.displayPath ?? workspace.path, run: () => openWorkspace(workspace.id) });
    }
  }

  const shownActions = actions.filter((action) => !action.isSection && (!words.length || matchesWords(action.label, words)));
  if (shownActions.length) {
    rows.push({ kind: "group", label: "Acciones" });
    for (const action of shownActions) rows.push({ kind: "option", key: `action-${action.label}`, icon: "bolt", ...action });
  }
  if (!words.length) pushSections();

  const shownArticles = words.length && openArticle ? articles.filter((article) => matchesWords(`${article.title} ${article.summary} ${article.tags.join(" ")}`, words)).slice(0, PALETTE_ARTICLE_LIMIT) : [];
  if (shownArticles.length && openArticle) {
    rows.push({ kind: "group", label: "Conocimiento" });
    for (const article of shownArticles) rows.push({ kind: "option", key: `kb-${article.slug}`, icon: "book", label: article.title, sub: article.summary, run: () => openArticle(article.slug) });
  }

  if (matches?.length) {
    rows.push({ kind: "group", label: "En las conversaciones" });
    for (const match of matches) {
      const session = allSessions.find((candidate) => candidate.sessionId === match.sessionId);
      rows.push({
        kind: "option",
        key: `match-${match.sessionId}-${match.messageId}`,
        icon: match.role === "user" ? "you" : "claude",
        label: match.snippet,
        sub: `${session?.title ?? "Sesión"} · ${workspaceName(match.workspaceId)}`,
        meta: relativeTime(match.at),
        workspaceId: match.workspaceId,
        sessionId: match.sessionId,
        messageId: match.messageId,
        at: match.at,
        run: () => openSession(match.workspaceId, match.sessionId, match.messageId),
      });
    }
  } else if (query.length >= PALETTE_SEARCH_MIN_CHARS) rows.push({ kind: "group", label: "En las conversaciones", isPending: true });
  return rows;
};

// The project picker: workspaces that match, the ones with the latest sessions first.
export const buildProjectRows = ({ query, sessions, workspaces, pick }: { query: string; sessions: PaletteSession[]; workspaces: Workspace[]; pick: (workspaceId: string) => void }): PaletteRow[] => {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const lastUsed = new Map<string, number>();
  for (const session of sessions) lastUsed.set(session.workspaceId, Math.max(lastUsed.get(session.workspaceId) ?? 0, session.lastModified ?? 0));
  const shown = workspaces
    .filter((workspace) => !words.length || matchesWords(workspace.name, words))
    .toSorted((a, b) => (lastUsed.get(b.id) ?? 0) - (lastUsed.get(a.id) ?? 0));
  if (!shown.length) return [];
  return [
    { kind: "group", label: "Filtrar por proyecto" },
    ...shown.map((workspace): PaletteRow => {
      const at = lastUsed.get(workspace.id);
      return { kind: "option", key: `project-${workspace.id}`, icon: "folder", label: workspace.name, workspaceId: workspace.id, sub: workspace.displayPath ?? workspace.path, meta: at ? relativeTime(at) : undefined, run: () => pick(workspace.id) };
    }),
  ];
};
