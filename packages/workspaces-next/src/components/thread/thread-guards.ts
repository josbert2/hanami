import type { Checkpoint, IncomingItem, ThreadPermission } from "./thread-types";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

export const isIncomingItem = (value: unknown): value is IncomingItem => isRecord(value) && typeof value.kind === "string" && typeof value.id === "string";
export const isThreadPermission = (value: unknown): value is ThreadPermission => isRecord(value) && typeof value.id === "string" && typeof value.runId === "string" && typeof value.toolName === "string";
export const isCheckpoint = (value: unknown): value is Checkpoint => isRecord(value) && typeof value.id === "string" && typeof value.workspaceId === "string";
export const incomingItemsOf = (value: unknown) => (Array.isArray(value) ? value.filter(isIncomingItem) : []);
export const textOf = (value: unknown) => (typeof value === "string" ? value : "");
