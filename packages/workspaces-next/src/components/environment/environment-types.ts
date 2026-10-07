export type EditorId = "vscode" | "cursor" | "windsurf" | "zed" | "files" | "terminal";

export interface EnvironmentEditor {
  id: EditorId;
  label: string;
  available: boolean;
}

export interface EnvironmentPush {
  upstream: string | null;
  ahead: number;
  behind: number;
  canPush: boolean;
  reason: string | null;
}

export interface EnvironmentChanges {
  files: number;
  tracked: number;
  untracked: number;
  added: number;
  removed: number;
}

interface EnvironmentBase {
  machine: string;
  wsl: string | null;
  path: string;
  folder: string;
  editors: EnvironmentEditor[];
}

export interface GitEnvironment extends EnvironmentBase {
  isGit: true;
  root: string;
  repo: string;
  worktree: { name: string; mainPath: string } | null;
  branch: string | null;
  detached: boolean;
  head: string | null;
  hasRemote: boolean;
  push: EnvironmentPush;
  changes: EnvironmentChanges;
}

export type Environment = GitEnvironment | (EnvironmentBase & { isGit: false });

export interface EnvironmentBranch {
  name: string;
  at: number | null;
  upstream: string | null;
  isCurrent: boolean;
  worktreePath: string | null;
}

export interface EnvironmentWorktree {
  path: string;
  branch: string | null;
  detached: boolean;
  isMain: boolean;
}

export interface BranchList {
  branches: EnvironmentBranch[];
  worktrees: EnvironmentWorktree[];
}

export interface WorktreeSuggestion {
  branch: string;
  path: string;
  from: string | null;
}

export interface CreatedWorktree {
  branch: string;
  path: string;
  repo: string;
}

export type EnvironmentMenu = "editor" | "worktree" | "branch" | "push";
