import type { Permission, Run, SyncStatus } from "@/api/types";
import type { BackgroundTask } from "./background-store";
import type { LensConnection } from "./lens-connections-store";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

export const isSyncStatus = (value: unknown): value is SyncStatus => isRecord(value) && "configured" in value;
export const isRun = (value: unknown): value is Run => isRecord(value) && typeof value.runId === "string" && typeof value.state === "string";
export const isPermission = (value: unknown): value is Permission => isRecord(value) && typeof value.id === "string" && typeof value.runId === "string";
export const listOf = <Item>(value: unknown, isItem: (item: unknown) => item is Item): Item[] => (Array.isArray(value) ? value.filter(isItem) : []);
export const isLensConnection = (value: unknown): value is LensConnection => isRecord(value) && typeof value.workspaceId === "string" && typeof value.origin === "string";
export const isBackgroundTask = (value: unknown): value is BackgroundTask => isRecord(value) && typeof value.id === "string" && typeof value.description === "string";
