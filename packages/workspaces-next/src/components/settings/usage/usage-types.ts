export interface TokenCounts {
  input?: number;
  output: number;
  cacheRead?: number;
  cacheWrite?: number;
}

export interface UsageDay extends TokenCounts {
  day: string;
}

export interface UsageModel extends TokenCounts {
  model: string;
}

export interface UsageWorkspace extends TokenCounts {
  workspaceId: string;
  name: string;
  color: string;
  costUsd?: number;
}

export interface UsageReport {
  days: UsageDay[];
  models: UsageModel[];
  workspaces: UsageWorkspace[];
  runs: { count: number; costUsd: number; withCost: number };
}

export interface UsageTotals {
  output: number;
  all: number;
}
