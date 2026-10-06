import type { Choice, MentorMode, MentorSchedule, TriggerFlag } from "./agents-types";

export const AGENTS_MODE_KEY = "lens-ws-agents-mode";
export const AGENT_DOC_SELECTED_KEY = "lens-ws-agent-doc";
export const AGENT_DOC_COLLAPSED_KEY = "lens-ws-agent-doc-collapsed";
export const CURRENT_WORKSPACE_KEY = "lens-ws-current";

export const MENTOR_ID = "mentor";
export const NEW_CATEGORY_VALUE = "__new";

export const TOOL_CHOICES: Choice[] = [
  { value: "Read", label: "Leer archivos" },
  { value: "Grep", label: "Buscar en el código" },
  { value: "Glob", label: "Buscar archivos" },
  { value: "Bash", label: "Terminal" },
  { value: "Edit", label: "Editar" },
  { value: "Write", label: "Crear archivos" },
  { value: "WebSearch", label: "Buscar en la web" },
  { value: "WebFetch", label: "Abrir páginas" },
  { value: "TodoWrite", label: "Lista de tareas" },
];

export const MODEL_CHOICES: Choice[] = [
  { value: "inherit", label: "El de la sesión" },
  { value: "haiku", label: "Haiku" },
  { value: "sonnet", label: "Sonnet" },
  { value: "opus", label: "Opus" },
];

export const TRIGGER_CHOICES: { value: TriggerFlag; label: string }[] = [
  { value: "images", label: "Adjuntas imágenes" },
  { value: "pdfs", label: "Adjuntas PDFs" },
  { value: "filesChanged", label: "Claude cambia archivos" },
  { value: "always", label: "Siempre" },
];

export const CATEGORY_OF: Record<string, string> = {
  disenador: "Diseño",
  "mockups-en-variantes": "Diseño",
  "estados-de-pantalla": "Diseño",
  responsive: "Diseño",
  motion: "Diseño",
  "de-captura-a-mockup": "Diseño",
  "critico-de-diseno": "Diseño",
  "cazador-de-referencias": "Diseño",
  copy: "Diseño",
  revisor: "Código",
  seguridad: "Código",
  tester: "Código",
  explorador: "Código",
  depurador: "Código",
  investigador: "Código",
  "commits-pr": "Código",
  "motion-para-video": "Video",
  "riser-editor": "Video",
  "riser-motion": "Video",
  "riser-audio": "Video",
  "riser-qc": "Video",
  "orquestador-davinci-vfx": "Video",
  "gestor-de-pedidos": "Pedidos",
  "lector-imagenes": "Apoyo",
};
export const CATEGORY_ORDER = ["Diseño", "Código", "Video", "Pedidos", "Apoyo"];
export const FALLBACK_CATEGORY = "Otros";
export const UNKNOWN_CATEGORY_RANK = 99;

export const SLASH_ITEMS = [
  { icon: "text", label: "Texto", hint: "", template: "" },
  {
    icon: "shield",
    label: "Regla que no se negocia",
    hint: "!",
    template: "Regla que no se negocia: ",
  },
  { icon: "list", label: "Lista", hint: "", template: "- " },
  { icon: "file", label: "Leer un archivo antes", hint: "@", template: "Antes de empezar, lee @" },
  { icon: "book", label: "Usar una skill", hint: "", template: "Usa la skill " },
] as const;

export const SCHEDULE_LABELS: { value: MentorSchedule; label: string; note: string }[] = [
  { value: "manual", label: "Manual", note: "Solo cuando aprietes «Analizar ahora»." },
  {
    value: "session-end",
    label: "Al terminar una sesión",
    note: "Un minuto y medio después de que termine una corrida de Workspaces, con lo nuevo.",
  },
  { value: "nightly", label: "Cada noche", note: "A las 03:00, solo con sesiones nuevas." },
];

export const MODE_LABELS: { value: MentorMode; label: string; hint: string }[] = [
  { value: "ask", label: "Pide tu aprobación", hint: "Todo llega como sugerencia. Recomendado." },
  {
    value: "memory",
    label: "Aplica solo la memoria",
    hint: "Las instrucciones siguen pidiendo aprobación.",
  },
  { value: "auto", label: "Aplica todo solo", hint: "Puedes deshacer desde el historial." },
];

export const AUTHOR_LABELS: Record<string, string> = {
  tu: "Tú",
  mentor: "Mentor",
  base: "Lens Workspaces",
};

export const AGENT_LIST_STALE_MS = 30_000;
export const LIB_EDITOR_SAVE_DELAY_MS = 350;
export const PROMPT_SAVE_DELAY_MS = 1200;
export const USAGE_RETRY_MS = 6000;
export const USAGE_MAX_RETRIES = 8;
export const MENTOR_POLL_MS = 3000;
export const TRAIN_POLL_MS = 3000;
export const TRAIN_OFFERS_SHOWN = 3;
export const WATCH_NAMES_SHOWN = 8;
export const TRIGGER_KEYWORDS_SHOWN = 2;
export const USAGE_DAYS = 7;
export const SPARK_MIN_PERCENT = 12;
export const SHORT_ID_CHARS = 8;
export const DAY_MS = 86_400_000;
export const LCS_MAX_CELLS = 400_000;
export const CARD_AVATAR_PX = 64;
export const TREE_AVATAR_PX = 22;
export const PAGE_AVATAR_PX = 56;
export const PROP_AVATAR_PX = 16;
export const CUSTOM_COLOR_FALLBACK = "#22c55e";

export const NAME_MAX_CHARS = 48;
export const LABEL_MAX_CHARS = 60;
export const DESCRIPTION_MAX_CHARS = 500;
export const PROMPT_MAX_CHARS = 6000;
export const FACT_MAX_CHARS = 500;
export const MENTOR_MAX_SESSIONS_MIN = 1;
export const MENTOR_MAX_SESSIONS_MAX = 50;
export const MENTOR_TIMEOUT_MIN_SEC = 30;
export const MENTOR_TIMEOUT_MAX_SEC = 900;
export const MENTOR_TIMEOUT_STEP_SEC = 30;

export const EDITOR_FACE_CANVAS_PX = 68;
export const EDITOR_FACE_SIZE = 34;
export const EDITOR_AVATAR_CANVAS_PX = 324;
export const EDITOR_SHAPE_CANVAS_PX = 112;
export const EDITOR_PIXEL_RATIO = 2;
export const EDITOR_AVATAR_CENTER = 81;
export const EDITOR_AVATAR_SCALE = 0.9;
export const ARC_POSITIONS: [number, number][] = [
  [0, 34],
  [70.03, 21.98],
  [132.05, -12.71],
  [178.94, -66.09],
  [205.35, -132.06],
];
export const ARC_FAR_EXTRA_PX = 40;
export const SHAPE_SELECTED_FILL = "#d4d4d8";
export const SHAPE_IDLE_FILL = "#71717a";
export const DEFAULT_SHAPE = "pocket";
export const RING_START_DEG = 207.5;
export const RING_SPIN_DEG_PER_S = 2.9;
export const RING_IMPULSE_DEG_PER_S = 70;
export const RING_DECAY_PER_S = 0.12;
export const RING_RADIUS_PX = 116;
export const MAX_FRAME_S = 0.05;
export const MORPH_S = 0.55;
export const FACE_SWAP_S = 0.3;
export const MIN_SQUEEZE = 0.08;
export const BLINK_MS = 130;
export const MIN_BLINK = 0.1;
export const FIRST_BLINK_MS = 2200;
export const BLINK_GAP_MIN_MS = 2000;
export const BLINK_GAP_RANDOM_MS = 2800;
export const LOOK_EASE_PER_S = 8;
export const LOOK_REACH_PX = 260;
export const LOOK_MAX_X = 2.2;
export const LOOK_MAX_Y = 1.6;
export const FLOAT_PERIOD_MS = 625;
export const FLOAT_AMPLITUDE_PX = 3.2;
export const BREATHE_PERIOD_MS = 476;
export const BREATHE_AMPLITUDE = 0.014;
