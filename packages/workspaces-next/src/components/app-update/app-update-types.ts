export interface AppUpdateStep {
  id: "pull" | "install" | "build" | "restart";
  label: string;
  state: "pending" | "running" | "done" | "error";
}

export interface AppUpdateProgress {
  state: "idle" | "running" | "restarting" | "done" | "error";
  steps: AppUpdateStep[];
  error: string;
  conflicts: string[];
  head?: string;
  applied?: number;
}

export interface AppUpdateStatus {
  behind: number;
  head: string;
  remoteHead: string;
  upstream: string;
  commits: { sha: string; at: number; author: string; subject: string }[];
  changes: { ui: boolean; server: boolean; dependencies: boolean };
  conflicts: string[];
  progress: AppUpdateProgress;
  // La de «probar el aviso»: no toca git ni reinicia.
  simulated?: boolean;
}
