import { ANSI_PATTERN } from "../side-panel-constants";

export const cleanOutput = (text: string) =>
  text.replace(ANSI_PATTERN, "").replace(/\r(?!\n)/g, "\n");
