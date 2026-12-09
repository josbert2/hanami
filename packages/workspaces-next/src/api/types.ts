export interface SyncStatus {
  configured: boolean;
  enabled: boolean;
  url: string;
  email: string;
  deviceName: string;
  deviceId: string | null;
  interval: string;
  intervals: string[];
  pending: number;
  running: boolean;
  lastSyncAt: number;
  lastError: string;
  remoteWorkspaces: { id: string; name: string }[];
}

export interface SyncDevice {
  id: string;
  name: string;
  lastSeen: number | null;
  isYou: boolean;
  revoked?: boolean;
}

export interface SyncCheckRow {
  group: string;
  label: string;
  local: number;
  server: number;
  pending: number;
  ok: boolean;
}

export interface SyncCheck {
  checkedAt: number;
  ok: boolean;
  rows: SyncCheckRow[];
}

export interface LiveEvent {
  type: string;
  [field: string]: unknown;
}

export interface SignedInAccount {
  email: string;
  name: string;
  organization: string;
  plan: string;
}

export interface Profile {
  id: string;
  name: string;
  color: string;
  account: "main" | "own";
  configDir: string | null;
  workspaceIds: string[] | null;
  description?: string;
  /** File name of the avatar photo (its version too), when the profile has one. */
  photo?: string;
  signedIn: SignedInAccount | null;
  loginCommand: string | null;
}

export interface ProfilesResponse {
  activeId: string;
  profiles: Profile[];
}

export interface Workspace {
  id: string;
  name: string;
  path: string;
  /** The header switch: highlight re-renders on this workspace's pages (Lens). Missing means on. */
  lensScan?: "on" | "off";
  displayPath?: string;
  color: string;
  group?: string;
  icon?: string;
  pinned?: boolean;
  // A project's icon (a Kubai Icons name); empty means the default cube.
  projectIcon?: string;
  projectIconColor?: string;
  sessionCount?: number;
  mochiColor?: string;
  mochiEmote?: string;
  // Accessories, in the order they were put on (old saves may hold a single id).
  mochiOutfit?: string[] | string;
  createdAt?: string;
  lastActivity?: number;
  recentSessions?: { id: string; mtime: number }[];
  archivedSessions?: string[];
  pinnedSessions?: string[];
  snoozedSessions?: Record<string, number>;
  /** Its folder in the «Chats» view (Hanami holds hanami-ui, the web, the docs…); empty means loose. */
  chatGroup?: string;
  /** The repo each chat is about, set by «Nombrar con IA» (its favicon goes on the chat row). */
  sessionRepos?: Record<string, string>;
  neverPause?: boolean;
  // Archived whole: it leaves its group and waits in «Archivados» at the end of the sidebar.
  archived?: boolean;
  autoArchived?: boolean;
  // The "Consultas" workspace (loose sessions, no project): the server marks it when it creates it.
  scratch?: boolean;
  // A throwaway workspace for an «Emular con Claude» from Lens: shown apart, deleted a day after its last activity.
  temporal?: boolean;
  /** Id del bot cuyo chat corre en este workspace (lo deja fuera de la lista de workspaces). */
  bot?: string;
  /** Un proyecto (vista Proyectos): lo que quieres lograr; también lo deja fuera de la lista de workspaces. */
  project?: { goal: string; example?: boolean; folders?: string[] };
  // The page the emulated feature came from.
  origin?: string;
  git?: { branch?: string };
  /** Worktree como Orca: el workspace del proyecto del que cuelga en la barra. */
  worktreeOf?: string;
  /** Su rama y la rama de la que salió (contra la que se cuentan +/−, commits y a la que se fusiona). */
  worktree?: { branch: string; base: string };
  // Its own background for its session tab; without it, Ajustes → Pestañas.
  tabBackground?: TabBackground | null;
}

export interface TabBackground {
  source: "ember" | "gradient" | "solid";
  preset: string;
  gradientType: string;
  gradientPreset: string;
  // The color for "solid".
  color?: string;
}

export interface Session {
  sessionId: string;
  title: string;
  lastModified: number;
  gitBranch?: string;
  // Set when it came from «Seguir en sesión nueva» on that session.
  parentSessionId?: string;
}

export interface Run {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  state: "working" | "approval" | "finished" | "error" | "stopped";
  title?: string;
  activity?: string;
  startedAt?: number;
  /** "studio" for the Estudio's runs, kept apart from the workspace's (runs-store). */
  source?: string;
  /** Set here when a run reaches a final state, for "Listo en 32 s". */
  endedAt?: number;
  /** Lo que lleva el turno: tokens escritos (estimados mientras escribe) y tiempo pensando. */
  tokens?: number;
  thoughtMs?: number;
  thinking?: boolean;
  model?: string;
  mode?: string | null;
  /** What «Automático» chose for this run (model and/or mode). */
  autoModel?: boolean;
  /** The effort «Automático» picked with the model (none for Haiku) and why it picked them. */
  autoEffort?: string | null;
  autoReason?: string | null;
  autoMode?: boolean;
}

export interface Permission {
  id: string;
  runId: string;
  toolName: string;
}

/** A background from the gallery (GET /api/fondos, workspaces/fondos.mjs). */
export interface Fondo {
  id: string;
  group: string;
  label: string;
  image?: string;
  video?: string;
  thumb?: string;
}

export interface FondosResponse {
  fondos: Fondo[];
  groups: { group: string; label: string }[];
  folder: string;
}
