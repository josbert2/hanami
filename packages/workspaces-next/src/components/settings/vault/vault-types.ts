export interface VaultEntry {
  id: string;
  workspaceId: string | null;
  label: string;
  url: string;
  origin: string;
  username: string;
  env: "local" | "prod";
  notes: string;
  source: "tu" | "claude";
  updatedAt: number;
}

export interface VaultDraft {
  id?: string;
  workspaceId: string | null;
  label: string;
  url: string;
  username: string;
  password: string;
  env: string;
  notes: string;
}

export interface VaultImportResult {
  added: number;
  updated: number;
  skipped: number;
}
