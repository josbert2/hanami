export interface SyncStatus {
  configured: boolean;
  enabled: boolean;
  url: string;
  email: string;
  deviceName: string;
  deviceId: string | null;
  interval: string;
  intervals: string[];
  pending: number;
  running: boolean;
  lastSyncAt: number;
  lastError: string;
}

export interface LiveEvent {
  type: string;
  [field: string]: unknown;
}
