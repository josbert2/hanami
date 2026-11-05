export interface EnvEntry {
  id: string;
  workspaceId: string | null;
  path: string;
  /** «archivo»: a key or file uploaded by hand (its bytes go as base64 inside the ciphertext). */
  kind: "env" | "archivo";
  mime: string | null;
  variables: number;
  bytes: number;
  hash: string | null;
  device: string;
  updatedAt: number;
}

export interface EnvsStatus {
  hasPassphrase: boolean;
  isUnlocked: boolean;
  envs: EnvEntry[];
}

export type FoundEnvState = "nuevo" | "igual" | "cambio";

export interface FoundEnv {
  path: string;
  bytes: number;
  savedId: string | null;
  state: FoundEnvState;
}

export interface RestoreResult {
  path: string;
  written: boolean;
  backup: string | null;
}
