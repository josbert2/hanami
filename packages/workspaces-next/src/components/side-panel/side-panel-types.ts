import type { Workspace } from "@/api/types";

export type SurfaceId =
  | "browser"
  | "terminal"
  | "files"
  | "diff"
  | "agents"
  | "device"
  | "github"
  | "mockups"
  | "references"
  | "history"
  | "music"
  | "water"
  | "video"
  | "bot";
export type Surface = SurfaceId | "menu";

export interface Terminal {
  id: string;
  workspaceId: string;
  command: string;
  status: string;
  urls?: string[];
  output?: string;
}

export interface TerminalsResponse {
  terminals: Terminal[];
  suggestions: string[];
}

export interface FolderEntry {
  name: string;
  type: "dir" | "file";
}

export interface FolderListing {
  path: string;
  entries: FolderEntry[];
}

export interface FileContents {
  text?: string;
  binary?: boolean;
  size?: number;
}

export interface DiffFile {
  file: string;
  add: number;
  del: number;
  untracked?: boolean;
  lines: string[];
}

export interface DiffResponse {
  files: DiffFile[];
  error?: string;
}

export interface GithubWorkflowRun {
  id: number;
  name: string;
  title: string;
  status: string;
  conclusion: string | null;
  url: string;
  branch: string;
  createdAt: string;
}

export interface GithubIssue {
  number: number;
  title: string;
  url: string;
  labels: string[];
  updatedAt: string;
}

export interface GithubPullRequest {
  number: number;
  title: string;
  url: string;
  author: string;
  branch: string;
  isDraft?: boolean;
  updatedAt: string;
}

export interface GithubBranchPr {
  number: number;
  url: string;
  title: string;
  state: string;
  branch: string;
  checks?: string | null;
  reviewComments?: number;
}

export interface GithubData {
  available: boolean;
  repo: { name: string; url: string; defaultBranch: string };
  pr: GithubBranchPr | null;
  runs: GithubWorkflowRun[];
  issues: GithubIssue[];
  prs: GithubPullRequest[];
}

export type GithubResponse = GithubData | { available: false };

export interface PublishFile {
  status: string;
  path: string;
}

export interface PublishStatus {
  branch: string;
  files: PublishFile[];
  upstream: string | null;
  ahead: number;
  behind: number;
  isDefaultBranch: boolean;
}

export interface ReviewComment {
  id: string | number;
  path: string;
  line?: number;
  author: string;
  body: string;
}

export interface Mockup {
  id: string;
  request: string;
  mode: string;
  createdAt: number;
  madeBy?: string;
  workspaceId?: string | null;
  workspaceName?: string;
  isThisProject?: boolean;
}

export interface MockupGroup {
  id: string;
  name: string;
  isCurrent: boolean;
  items: Mockup[];
}

export interface Reference {
  id: number;
  app: string;
  title: string;
  platform: string;
  imageUrl: string;
  thumbUrl: string;
  type?: string;
  flow?: string;
  path?: string;
}

export interface ReferencesResponse {
  references: Reference[];
  queries?: string[];
}

export interface HistoryRun {
  runId?: string;
  title?: string;
  state: string;
  sessionId?: string | null;
  startedAt?: number;
  endedAt?: number;
  files?: number;
  add?: number;
  del?: number;
  costUsd?: number;
}

export interface HistoryCommit {
  sha: string;
  author: string;
  at: number;
  subject: string;
}

export interface HistoryResponse {
  runs: HistoryRun[];
  commits: HistoryCommit[];
}

export interface PanelWorkspace extends Workspace {
  references?: Reference[];
}

export interface KeyAction {
  id: string;
  key: string;
}
