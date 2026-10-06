import type { MentorState } from "../agents-types";

export const isMentorState = (value: unknown): value is MentorState =>
  typeof value === "object" &&
  value !== null &&
  "config" in value &&
  typeof value.config === "object" &&
  value.config !== null;
