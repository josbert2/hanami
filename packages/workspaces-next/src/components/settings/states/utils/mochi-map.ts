import type { MochiChoice } from "../states-types";

const toChoice = (value: unknown): MochiChoice | null => {
  if (!value || typeof value !== "object") return null;
  const entries = Object.fromEntries(Object.entries(value));
  const choice: MochiChoice = {};
  if (typeof entries.anim === "string") choice.anim = entries.anim;
  if (typeof entries.color === "string") choice.color = entries.color;
  return choice;
};

export const mochiMap = (source: Record<string, unknown>): Record<string, MochiChoice> =>
  Object.fromEntries(Object.entries(source).flatMap(([key, value]) => {
    const choice = toChoice(value);
    return choice ? [[key, choice]] : [];
  }));
