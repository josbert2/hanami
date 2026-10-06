import { VITE_DEFAULT_PORT_MARK } from "../side-panel-constants";
import type { Terminal } from "../side-panel-types";

// The preview follows the first local URL a terminal prints (Vite's 5173 last: Laravel serves the real app).
export const autoPreviewUrl = (terminals: Terminal[]) => {
  const urls = terminals.flatMap((terminal) => terminal.urls ?? []);
  return urls.find((candidate) => !candidate.includes(VITE_DEFAULT_PORT_MARK)) ?? urls[0] ?? null;
};
