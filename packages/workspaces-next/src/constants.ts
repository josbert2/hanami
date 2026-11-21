export const APP_PORT = 5180;
export const DEV_PORT = 5181;
export const VIEW_PREFETCH_TIMEOUT_MS = 3000;
export const LEGACY_SERVER_URL = "http://127.0.0.1:4360";
export const LEGACY_STYLESHEETS = ["/styles.css", "/theme-grafito.css", "/theme-palettes.css", "/theme-claro.css", "/edgenotes.css", "/agent-doc.css"];
export const LEGACY_PROXIED_PATHS = ["/api", "/vendor", "/gather", "/sounds", "/ocio", "/features", "/mochi.html", "/mochi-showcase.js", "/mochi-showcase.css", "/mochi-extras.js", "/mochi-pet.js", ...LEGACY_STYLESHEETS];

export const LIVE_EVENTS_PATH = "/api/events";
export const LIVE_RECONNECT_MIN_MS = 1000;
// El servidor es local: tras un reinicio vuelve en segundos, así que no se espera más de 3 s entre intentos.
export const LIVE_RECONNECT_MAX_MS = 3000;

export const MOCHI_CALM_FRAME_MS = 50;
// Modo lite: every Mochi, calm or not, is drawn about once a second.
export const MOCHI_LITE_FRAME_MS = 1000;
export const MOCHI_MAX_STEP_SECONDS = 0.05;
export const MOCHI_CALM_STATES = ["sleeping", "idle"];
// When a run finishes its Mochi dances this long instead of the engine's roll (Ajustes → Mochi).
export const MOCHI_DANCE_MS = 4500;

export const QUERY_STALE_MS = 30_000;

export const LOGIN_BUBBLE_MS = 2600;
export const LOGIN_LEAVE_MS = 900;
export const LOGIN_MOOD_RESET_MS = 1800;
export const LOGIN_POKE_RESET_MS = 1400;
export const DEFAULT_SYNC_URL = "https://sync.josbert.dev";

export const FINISHED_VISIBLE_MS = 8000;
export const AUTO_PAUSE_MS = 60 * 60 * 1000;
export const CLOCK_TICK_MS = 60_000;
export const UNREAD_GRACE_MS = 1500;
export const DEFAULT_CATEGORIES = ["En curso", "En pausa", "Terminados"];
export const BOTTOM_CATEGORIES = ["En pausa", "Terminados"];
export const PINNED_GROUP = "Fijados";
export const ARCHIVED_GROUP = "Archivados";
// «Archivados» starts closed; this key in collapsedGroups means it was opened.
export const ARCHIVED_OPEN_KEY = "Archivados:abierto";
export const UNGROUPED_GROUP = "Proyectos";
export const LOADER_PIXELS = 9;
export const WORKSPACE_MOCHI_TINT = 0.45;
export const SESSIONS_SHOWN = 6;
export const SYNC_ARRIVED_NOTICE_GAP_MS = 60_000;

export const PREFS_MIRROR_DELAY_MS = 1500;
export const PREFS_KEY_PREFIX = "lens-ws-";
export const PREFS_SENT_FLAG_KEY = "lens-ws-prefs-sent-v2";
export const PREFS_RESTORED_FLAG_KEY = "lens-ws-prefs-restored";
export const SETTINGS_SECTION_STORAGE_KEY = "lens-ws-settings-section";
export const PLAN_DONE_LINGER_MS = 4000;

// Nala, the desktop cat: her engine is served at /nala/ (vite.config.ts) and runs in the corner iframe.
export const NALA_FRAME_URL = "/nala/src/renderer/rincon.html";
export const NALA_SINCE_URL = "/nala/juntos.json";
export const NALA_SPRITE_URL = "/nala/assets/sprites/v4/cat.png";
export const NALA_SPRITE_META_URL = "/nala/assets/sprites/v4/cat.json";
export const NALA_HIDDEN_KEY = "lens-nala-hidden";
// Written by her engine (rincon-shim.js), same origin as the app.
export const NALA_DIARY_KEY = "nala-diario";
export const NALA_TOTALS_KEY = "nala-totales";
export const NALA_MENU_EDGE_PX = 8;
export const NALA_LIVE_POLL_MS = 1000;
export const NALA_PORTRAIT_PX = 96;
export const NALA_TIMELINE_CHIPS = 12;
export const NALA_TIMELINE_LEVELS_PX = [28, 64, 100];
export const NALA_MESSAGES_SHOWN = 8;
export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;
