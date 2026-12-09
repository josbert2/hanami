import type { Workspace } from "@/api/types";

export interface ServerSettings {
  defaults: { model?: string; effort?: string; access?: string };
  agentationWake?: boolean;
  warmSessions?: boolean;
  chromeBrowser?: boolean;
  codeSearch?: { agent: boolean; github: boolean };
  disabledConnectors?: string[];
  rebuildUi?: boolean;
  compactAt?: number;
  archiveIdleHours?: number;
  runBudgetUsd?: number;
  botRoutines?: boolean;
  botRoutineModel?: string;
  lookAroundHour?: number;
}

export interface ServerSettingsChanges {
  defaults?: Partial<ServerSettings["defaults"]>;
  agentationWake?: boolean;
  warmSessions?: boolean;
  chromeBrowser?: boolean;
  codeSearch?: { agent: boolean; github: boolean };
  disabledConnectors?: string[];
  rebuildUi?: boolean;
  compactAt?: number;
  archiveIdleHours?: number;
  runBudgetUsd?: number;
  botRoutines?: boolean;
  botRoutineModel?: string;
  lookAroundHour?: number;
}

export interface SettingsWorkspace extends Workspace {
  model?: string;
  effort?: string;
  access?: string;
  displayPath?: string;
  git?: { branch?: string; dirtyFiles?: number };
}

export interface DbStatus {
  connected: boolean;
  url: string;
  lastSync: number;
  lastError?: string;
  counts: Record<string, number> | null;
}

export interface SeedsExport {
  agents: number;
  prefs: number;
}

export interface SeedsSync extends SeedsExport {
  changed?: boolean;
  stat?: string;
  pushed?: boolean;
  commit?: string;
  branch?: string;
  pushError?: string;
}
