export type ToolStatus = "running" | "done" | "error";

export interface ToolLocation {
  startLine?: number;
  before?: string;
  after?: string;
}

export interface ToolEdit {
  old_string?: string;
  new_string?: string;
}

export interface ToolInput {
  command?: string;
  description?: string;
  content?: string;
  old_string?: string;
  new_string?: string;
  edits?: ToolEdit[];
  query?: string;
  subagent_type?: string;
  todos?: { content?: string; activeForm?: string; status?: string }[];
  subject?: string;
  activeForm?: string;
  status?: string;
  taskId?: string | number;
  state?: string;
  title?: string;
  note?: string;
  id?: string | number;
  plan?: string;
  questions?: QuestionSpec[];
  [field: string]: unknown;
}

export interface ToolItem {
  kind: "tool";
  id: string;
  name: string;
  summary?: string;
  input?: ToolInput;
  output?: string;
  status: ToolStatus;
  pending?: boolean;
  // While Claude is still writing the input: how much it wrote and the main field so far.
  writing?: { chars: number; preview: string };
  parent?: string;
  location?: ToolLocation;
  children?: ToolItem[];
  at?: number;
}

export interface TextItem {
  kind: "text";
  id: string;
  role: "user" | "assistant";
  text: string;
  at?: number;
  images?: number;
  imageMessage?: string;
  // Lo que gastó la vuelta que termina en esta respuesta (solo el hilo principal; los subagentes van aparte).
  tokens?: TurnTokens;
}

export interface TurnTokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  calls: number;
  model?: string;
}

/** The plan's usage limit cut the run: when it resets (ms, null if unknown) and where to continue it. */
export interface UsageLimit {
  resetsAt: number | null;
  window: string | null;
  workspaceId: string;
  sessionId: string;
}

export interface NoteItem {
  kind: "note";
  id: string;
  text: string;
  isError?: boolean;
  at?: number;
  limit?: UsageLimit;
}

export interface OlderItem {
  kind: "older";
  id: string;
  count: number;
  at?: number;
}

export interface PedidoInItem {
  kind: "pedido-in";
  id: string;
  title: string;
  number?: number | string;
  mode?: string;
  at?: number;
}

export interface ToolResultItem {
  kind: "tool-result";
  id: string;
  isError?: boolean;
  background?: boolean;
  output?: string;
  at?: number;
}

export interface ToolDoneItem {
  kind: "tool-done";
  id: string;
  isError?: boolean;
  at?: number;
}

export interface OtherItem {
  kind: "usage" | "other";
  id: string;
  at?: number;
}

export type ThreadItem = ToolItem | TextItem | NoteItem | OlderItem | PedidoInItem | OtherItem;
export type IncomingItem = ThreadItem | ToolResultItem | ToolDoneItem;

export interface TraceEntry {
  type: "trace";
  id: string;
  tools: ToolItem[];
}

export interface ItemEntry {
  type: "item";
  item: ThreadItem;
}

export type ThreadEntry = TraceEntry | ItemEntry;

export interface ThreadTurn {
  key: string;
  user: ItemEntry | null;
  rest: ThreadEntry[];
}

export interface DiffLine {
  text: string;
  tone: "add" | "del";
}

export interface FileDiff {
  file: string;
  name: string;
  add: number;
  del: number;
  lines: DiffLine[];
}

export interface DiffRow {
  tone: "add" | "del" | "ctx" | "gap";
  text: string;
}

export interface CodeToken {
  text: string;
  kind: "" | "c" | "s" | "n" | "k" | "f";
}

export interface ShellToken {
  text: string;
  kind: "" | "op" | "cmd" | "str" | "flag" | "path" | "space";
}

export interface TaskDetail {
  label: string;
  meta?: string;
}

export interface AgentAvatar {
  shape?: string;
  emotion?: string;
  color?: string;
}

export interface LibraryAgent {
  id: string;
  name: string;
  avatar?: AgentAvatar;
}

export type TaskRowStatus = "pending" | "running" | "done" | "failed";

export interface TaskRowData {
  key: string;
  label: string;
  amount?: string;
  status: TaskRowStatus;
  step: number;
  details: TaskDetail[];
  agent?: LibraryAgent;
}

export interface QuestionOption {
  label: string;
  description?: string;
}

export interface QuestionSpec {
  question: string;
  header?: string;
  multiSelect?: boolean;
  options: QuestionOption[];
}

export interface ThreadPermission {
  id: string;
  runId: string;
  toolName: string;
  workspaceId?: string;
  sessionId?: string | null;
  summary?: string;
  cwd?: string;
  canAlwaysAllow?: boolean;
  alwaysLabel?: string;
  input?: ToolInput;
}

export interface Checkpoint {
  id: string;
  workspaceId: string;
  sessionId?: string | null;
  text?: string;
}

export interface ParsedUserMessage {
  text: string;
  quotes: string[];
  files: string[];
  references: string[];
  snippets: { label: string; text: string }[];
  /** What you marked in a checklist, as it went to Claude ("- [x] …" / "- [ ] … — lo desmarqué"). */
  checklist: { text: string; isDone: boolean }[];
  imageCount: number;
  fromBoard: boolean;
}

export interface StreamClock {
  born: number[];
  last: number;
}

export interface StreamAppearance {
  streamMotion: string;
  streamColor: string;
  streamCustom: string;
  streamSpeed: number;
  streamSettle: number;
  streamBlur: string;
  streamBlurPx: number;
  streamIntensity: number;
  streamUnit: string;
  streamDot: string;
  minimap: string;
}

export interface EmptySuggestion {
  path: string;
  name: string;
  displayPath: string;
  sessions: number;
  lastActivity: number | null;
}

export interface SessionTab {
  workspaceId: string;
  sessionId: string;
  title: string;
  // The tab group it belongs to (session-tabs-store.ts); its tabs always sit next to each other.
  groupId?: string;
  // Su color, elegido en el menú de la pestaña (uno de TAB_GROUP_COLORS); sin él, la de siempre.
  color?: string;
}

export interface GithubRun {
  status?: string;
  conclusion?: string | null;
  url?: string;
  name?: string;
  title?: string;
}

export interface GithubSummary {
  available: boolean;
  repo?: { name: string; url: string };
  pr?: { number: number; url: string; title: string; state: string; checks?: string | null; reviewComments?: number } | null;
  runs?: GithubRun[];
}
