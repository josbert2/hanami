import type { ComposerNotice } from "./composer-types";

export const PROMPT_MIN_HEIGHT_PX = 64;
export const PROMPT_MAX_HEIGHT_PX = 220;

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const IMAGE_ATTACHMENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
export const IMAGE_MAX_SIDE_PX = 2400;
export const IMAGE_COMPRESS_ATTEMPTS = 6;
export const IMAGE_COMPRESS_QUALITIES = [0.86, 0.74, 0.62];
export const IMAGE_COMPRESS_SCALE_STEP = 0.75;
export const UPLOAD_RING_RADIUS_PX = 9;
export const UPLOAD_RING_LENGTH_PX = 2 * Math.PI * UPLOAD_RING_RADIUS_PX;
export const UPLOAD_PROGRESS_CAP_PERCENT = 99;

export const PASTE_CARD_MIN_LINES = 8;
export const PASTE_CARD_MIN_CHARS = 800;
export const PASTE_PREVIEW_LINES = 4;
export const PASTE_PREVIEW_LINE_CHARS = 60;
export const PASTE_THOUSAND_CHARS = 1000;
export const ATTACHMENT_TITLE_CHARS = 400;
export const QUOTE_PREVIEW_CHARS = 60;
export const FILE_EXTENSION_CHARS = 4;

export const MENU_LIMIT = 9;
export const MENU_CLOSE_AFTER_BLUR_MS = 120;
export const AGENTS_STALE_MS = 30_000;

export const PICKER_MENU_GAP_PX = 8;
export const PICKER_VIEWPORT_MARGIN_PX = 12;
export const PICKER_METER_STEPS = [1, 2, 3, 4, 5];

export const HISTORY_KEY = "lens-ws-history";
export const HISTORY_MAX = 60;
export const STASH_KEY = "lens-ws-stash";
export const DRAFTS_DB = "lens-ws-drafts";
export const DRAFT_SAVE_MS = 300;
export const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const STASH_MAX = 12;
export const STASH_IMAGE_MAX_CHARS = 800_000;
export const STASH_PREVIEW_CHARS = 80;

export const QUEUE_SEND_DELAY_MS = 350;
export const QUEUES_STORAGE_KEY = "lens-ws-next-composer-queues";
export const BUSY_SEND_STORAGE_KEY = "lens-ws-busy-send-by-session";
// The last sessions that keep their own choice; older ones go back to «Encolar».
export const BUSY_SEND_MAX_SESSIONS = 200;
export const QUEUE_STAGGER_MS = 60;
export const FLAGSHIP_MODEL = "claude-opus-5-5";
export const FLAGSHIP_SWEEP_MS = 2200;

export const CONTEXT_RING_LENGTH_PX = 2 * Math.PI * 7.5;
export const DEFAULT_CONTEXT_WINDOW_TOKENS = 200_000;
export const CONTEXT_HIGH_PERCENT = 85;
export const CONTEXT_MID_PERCENT = 60;
// What a turn costs grows with what it re-reads, not with how full the window is: past these, the meter turns yellow and
// red (and at red asks for a new session), even on a 1M window. A fresh session already starts near 60K (system prompt,
// tools, CLAUDE.md), and a few requests with screenshots or long commands add 100K+, so lower marks fired after three
// messages. 200K is also where Claude Code and t3code start suggesting a compaction.
export const CONTEXT_MID_TOKENS = 200_000;
export const CONTEXT_HIGH_TOKENS = 400_000;
export const COMPACT_SUGGEST_PERCENT = 50;
export const COMPACT_SUGGEST_TOKENS = 400_000;

export const CITE_BUTTON_WIDTH_PX = 90;
export const CITE_BUTTON_EDGE_PX = 8;
export const CITE_BUTTON_RIGHT_OFFSET_PX = 40;
export const CITE_BUTTON_ABOVE_PX = 38;

export const DROPZONE_HIDE_MS = 180;

export const AGENT_AVATAR_RESOLUTION_PX = 40;
export const AGENT_AVATAR_SIZE_PX = 20;
export const STASH_ACTION_ID = "stash";
export const STASH_DEFAULT_BINDING = "Mod+S";
export const COST_DECIMALS = 3;
// AskUserQuestion takes 4 options per question and up to 4 questions: past 3 agents they're split in two questions.
export const MAX_KEYWORD_AGENTS = 8;
// Under this many words, or when it is a question, a keyword match is not worth a question (or a subagent) about agents.
export const KEYWORD_AGENTS_MIN_WORDS = 6;
export const AGENTS_PER_QUESTION = 4;
export const TOKENS_PER_MILLION = 1_000_000;
export const TOKENS_PER_THOUSAND = 1000;

export const EMPTY_MESSAGE_TEXT = "Mira lo que adjunto.";

export const EFFORT_LABELS: Record<string, string> = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };

export const QUICK_ACTIONS = [
  { label: "Levantar servidores", prompt: "Levanta los servidores de desarrollo de este proyecto y dime las URLs." },
  { label: "Bajar cambios", prompt: "Baja los cambios del repo (git pull) y dime qué llegó." },
  { label: "Subir al repo", prompt: "Haz commit de los cambios con un buen mensaje y súbelos al repo." },
  { label: "Correr tests", prompt: "Corre los tests del proyecto y resume lo que falla." },
  { label: "¿Qué cambió?", prompt: "Resume los cambios sin commit que hay en el repo." },
];

export const DEMO_NOTICES: ComposerNotice[] = [
  { id: "demo-offline", icon: "offline", title: "Sin conexión con Lens", text: "reintentando…" },
  { id: "demo-agentation", icon: "agentation", title: "2 anotaciones de Agentation", text: "Claude las toma en cuanto esté libre", dismiss: true },
  { id: "demo-archived", icon: "archived", title: "Esta sesión está archivada", text: "Manda un mensaje para reabrirla", action: "Reabrir" },
  { id: "demo-compact", icon: "compact", title: "Retomar con menos contexto", text: "457K tokens de antes", action: "Compactar", dismiss: true },
];

export const REMOTE_MENU_EDGE_PX = 8;
export const REMOTE_MENU_GAP_PX = 8;
export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const ONE_MINUTE_MS = 60_000;

export const RUN_MODES = [
  { id: "auto", label: "Automático" },
  { id: "fast", label: "Rápido" },
  { id: "normal", label: "Normal" },
  { id: "full", label: "Full" },
  { id: "director", label: "Director" },
  { id: "poteto", label: "Poteto" },
];
export const DEFAULT_RUN_MODE = "normal";
export const FAST_MODE = "fast";
export const AUTO_MODE = "auto";
export const AUTO_MODEL = "auto";
// Resolved by the server per request (model-router.mjs), so board, Agentation and team runs follow it too.
export const AUTO_MODEL_OPTION = { id: AUTO_MODEL, label: "Automático" };
export const FAST_MODEL = "claude-opus-5-5";
export const FAST_EFFORT = "medium";
export const FAST_PREVIOUS_STORAGE_PREFIX = "lens-ws-next-fast-previous:";
export const FLUID_SWEEP_RING_PX = 2;
export const FLUID_SWEEP_GLOW_PX = 10;
export const FLUID_SWEEP_BLUR_PX = 12;
