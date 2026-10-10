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
  siteName: string | null;
  icon: string | null;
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

export interface LinkedExtension {
  id: string;
  origin: string;
  name: string;
  createdAt: number;
  lastUsedAt: number;
}

export interface VaultSecurity {
  hasPin: boolean;
  isLocked: boolean;
  unlockedUntil: number;
  extensions: LinkedExtension[];
}

export interface PairCode {
  code: string;
  expiresAt: number;
}
