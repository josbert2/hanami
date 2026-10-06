import { useParams } from "@tanstack/react-router";

export const useCurrentWorkspaceId = () => useParams({ strict: false }).workspaceId ?? null;
export const useCurrentSessionId = () => useParams({ strict: false }).sessionId ?? null;
