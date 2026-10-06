import { CHECKPOINT_KEY_CHARS } from "../thread-constants";
import type { Checkpoint } from "../thread-types";

const checkpointTextKey = (text: unknown) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CHECKPOINT_KEY_CHARS);

export const checkpointForText = (checkpoints: Checkpoint[], text: string, sessionId: string | null) => {
  const key = checkpointTextKey(text);
  if (!key) return null;
  return [...checkpoints].reverse().find((checkpoint) => (!checkpoint.sessionId || !sessionId || checkpoint.sessionId === sessionId) && checkpoint.text && key.startsWith(checkpoint.text)) ?? null;
};
