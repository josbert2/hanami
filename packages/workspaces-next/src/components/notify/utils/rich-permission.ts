import type { RichPermission } from "../notify-types";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const textOf = (value: unknown) => (typeof value === "string" ? value : "");

// The server sends the whole permission (workspace, session, input, summary); the shared store only types its ids.
export const toRichPermission = (value: unknown): RichPermission | null => {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.runId !== "string") return null;
  const input = isRecord(value.input) ? value.input : {};
  const firstQuestion = Array.isArray(input.questions) && isRecord(input.questions[0]) ? input.questions[0] : {};
  return {
    id: value.id,
    runId: value.runId,
    workspaceId: textOf(value.workspaceId),
    sessionId: typeof value.sessionId === "string" ? value.sessionId : null,
    toolName: textOf(value.toolName),
    summary: textOf(value.summary),
    command: input.command === undefined || input.command === null ? "" : String(input.command),
    question: textOf(firstQuestion.question),
    canAlwaysAllow: value.canAlwaysAllow === true,
  };
};
