export interface AgentAvatar {
  shape: string;
  emotion: string;
  color: string;
}

export interface AgentTriggers {
  always?: boolean;
  images?: boolean;
  pdfs?: boolean;
  filesChanged?: boolean;
  keywords?: string[];
  filePatterns?: string[];
}

export type TriggerFlag = "images" | "pdfs" | "filesChanged" | "always";
export type TriggerList = "keywords" | "filePatterns";

export interface MemoryFact {
  id?: string;
  text: string;
  source?: string;
  sessions?: string[];
  at?: number;
  status?: "pending" | "approved";
  suggestionId?: string;
}

export type ExampleKind = "good" | "bad";
export type ExampleField = "ask" | "answer" | "note";

export interface AgentExample {
  id: string;
  kind: ExampleKind;
  ask: string;
  answer: string;
  note: string;
}

export type AgentScope = "global" | "workspaces";

export interface Agent {
  id: string;
  name: string;
  label?: string;
  description?: string;
  prompt?: string;
  model?: string;
  scope?: AgentScope;
  workspaceIds?: string[];
  tools?: string[];
  skills?: string[];
  skillsOff?: string[];
  avatar: AgentAvatar;
  triggers?: AgentTriggers;
  builtin?: boolean;
  category?: string;
  memory?: MemoryFact[];
  examples?: AgentExample[];
}

export type AgentChanges = Partial<Omit<Agent, "id">>;

export interface AgentVersion {
  id: string;
  n: number;
  prompt: string;
  author?: string;
  at?: number;
  note?: string;
}

export interface EvidenceSession {
  id: string;
  project?: string;
  at?: number;
}

export type SuggestionType = "instructions" | "memory";

export interface AgentSuggestion {
  id: string;
  agentId: string;
  type: SuggestionType;
  status: "pending" | "accepted" | "rejected";
  before?: string;
  after: string;
  reason?: string;
  quote?: string;
  sessionIds?: string[];
  sessions?: EvidenceSession[];
  decidedAt?: number;
}

export interface CommentProposal {
  type: SuggestionType;
  before?: string;
  after: string;
}

export interface AgentComment {
  id: string;
  agentId: string;
  author: string;
  text: string;
  anchor?: string;
  at?: number;
  resolved?: boolean;
  proposal?: CommentProposal;
}

export type MentorSchedule = "manual" | "session-end" | "nightly";
export type MentorMode = "ask" | "memory" | "auto";

export interface MentorConfig {
  enabled: boolean;
  schedule: MentorSchedule;
  watch: "all" | string[];
  mode: MentorMode;
  maxSessions: number;
  timeoutSec: number;
  suggestOnFinish: boolean;
}

export interface MentorAgentStats {
  sessions: number;
  calls: number;
  suggestions: number;
  comments: number;
}

export interface MentorReport {
  at: number;
  sessionsRead: number;
  calls: number;
  suggestions: number;
  applied?: number;
  pendingFiles?: number;
  perAgent?: Record<string, MentorAgentStats>;
  error?: string | null;
}

export interface MentorState {
  config: MentorConfig;
  lastReport: MentorReport | null;
  running: unknown;
  rules?: string;
}

export type MentorConfigChanges = Partial<MentorConfig>;

export interface DryRunCall {
  agentId: string;
  followups: number;
}

export interface DryRunSession {
  id: string;
  project: string;
  calls: DryRunCall[];
}

export interface MentorDryRun {
  filesScanned: number;
  sessions: DryRunSession[];
  calls: number;
  promptChars: number;
}

export interface AgentUsageEntry {
  total: number;
  days: number[];
}

export interface AgentsUsage {
  ready: boolean;
  agents: Record<string, AgentUsageEntry>;
}

export interface AgentSkill {
  name: string;
  folder?: string;
  description?: string;
  path: string;
}

export interface AcceptAllResult {
  failed: { error: string }[];
}

export interface TrainOffer {
  runId: string;
  sessionId: string;
  agentIds: string[];
}

export interface TrainJob {
  id: string;
  state: "running" | "done" | "error";
  error?: string;
  report?: MentorReport;
}

export type AgentsTab = "all" | "global" | "here";
export type AgentsMode = "doc" | "cards";
export type DocSide = "suggestions" | "comments" | "mentor";

export interface Choice {
  value: string;
  label: string;
}
