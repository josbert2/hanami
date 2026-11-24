import type { SurfaceId } from "@/components/side-panel/side-panel-types";

export const PALETTE_ACTION_ID = "palette";
export const PALETTE_DEFAULT_BINDING = "Mod+K";
export const PALETTE_SESSIONS_FRESH_MS = 30_000;
export const PALETTE_SEARCH_DELAY_MS = 250;
export const PALETTE_SEARCH_MIN_CHARS = 2;
export const PALETTE_RECENT_LIMIT = 8;
export const PALETTE_SESSION_MATCH_LIMIT = 12;

export const PALETTE_SURFACES: [SurfaceId, string][] = [
  ["browser", "Navegador"],
  ["terminal", "Terminal"],
  ["files", "Archivos"],
  ["diff", "Diff"],
  ["github", "GitHub"],
  ["mockups", "Mockups"],
  ["references", "Referencias"],
  ["agents", "Agentes"],
];
// Base de conocimiento articles shown when a search matches them.
export const PALETTE_ARTICLE_LIMIT = 6;
