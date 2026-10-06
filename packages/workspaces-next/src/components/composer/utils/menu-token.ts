import type { MenuToken } from "../composer-types";

const MENU_TRIGGER = /(?:^|\s)(?:(@)([^\s@]*)|\/([^\s/]*))$/;

export const menuTokenAt = (text: string, caret: number): MenuToken | null => {
  const match = MENU_TRIGGER.exec(text.slice(0, caret));
  if (!match) return null;
  return match[1] ? { kind: "at", query: match[2] ?? "" } : { kind: "slash", query: match[3] ?? "" };
};
