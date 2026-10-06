export const DEV_PORT = 5180;
export const LEGACY_SERVER_URL = "http://127.0.0.1:4360";
export const LEGACY_STYLESHEETS = ["/styles.css", "/theme-grafito.css", "/theme-palettes.css", "/theme-claro.css", "/edgenotes.css", "/agent-doc.css"];
export const LEGACY_PROXIED_PATHS = ["/api", "/vendor", "/sounds", "/ocio", "/features", ...LEGACY_STYLESHEETS];

export const LIVE_EVENTS_PATH = "/api/events";
export const LIVE_RECONNECT_MIN_MS = 1000;
export const LIVE_RECONNECT_MAX_MS = 15_000;

export const MOCHI_CALM_FRAME_MS = 50;
export const MOCHI_MAX_STEP_SECONDS = 0.05;
export const MOCHI_CALM_STATES = ["sleeping", "idle"];

export const QUERY_STALE_MS = 30_000;
