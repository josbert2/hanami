import { DESKTOP_NOTIFY_DEFAULT } from "@/components/notify/notify-constants";

export const APPEARANCE_STORAGE_KEY = "lens-ws-appearance";
export const THEME_STORAGE_KEY = "lens-ws-theme";
export const ACCENT_STORAGE_KEY = "lens-ws-accent";
export const SESSION_STYLE_STORAGE_KEY = "lens-ws-session-style";
export const CURRENT_WORKSPACE_STORAGE_KEY = "lens-ws-current";

export const PERCENT = 100;
export const SECOND_MS = 1000;

export const DEFAULT_THEME = "grafito";
export const DEFAULT_ACCENT = "lima";
export const DEFAULT_WORKSPACE_COLOR = "#3b9eff";

// Same object as the legacy APPEARANCE_DEFAULTS: what isn't stored is this, and only what differs gets saved.
export const APPEARANCE_DEFAULTS = {
  scheme: "dark",
  panel: 220,
  compact: "off",
  contrast: 100,
  glass: 80,
  glassMode: "off",
  tabsEmber: "off",
  tabsEmberOpacity: 60,
  tabsEmberOptions: "",
  tabsEmberCover: "glass-fade",
  tabsEmberCoverStrength: 55,
  tabsEmberGradient: "none",
  tabsEmberGradientA: "#FF4F9A",
  tabsEmberGradientB: "#3B9EFF",
  tabsEmberGradientAngle: 90,
  tabsEmberGradientBlend: "color",
  tabsEmberGradientStrength: 80,
  tabsEmberBlur: 0,
  tabsBgSource: "ember",
  welcomeAsciiOn: "off",
  welcomeAscii: "",
  welcomeAsciiOpacity: 100,
  welcomeAsciiTemplates: "",
  tabsSolidColor: "#7B3DFF",
  // The tab bar's dark strip (and the track around the tabs, a shade darker); "" follows the theme.
  tabsBarColor: "",
  // Borde animado del composer (border-beam): "off", "md" (a beam going round), "line" (along the foot) or "pulse-inner".
  // Fondo del chat: an image behind the whole thread ("off" or a CHAT_BACKDROPS id), how strong it shows and the
  // overlay on top so the text stays readable.
  chatBg: "off",
  // Barra lateral: "workspaces" (por categoría) o "chats" (todas las sesiones sueltas en una lista).
  sidebarView: "workspaces",
  // Vista «Chats sueltos»: días sin uso tras los que un chat deja de listarse (0 = nunca) y si se ve el favicon.
  chatsMaxAgeDays: 0,
  chatsFavicon: "on",
  chatBgOpacity: 70,
  chatBgOverlay: "dim",
  chatBgOverlayStrength: 50,
  // With chatBg "random": every how many minutes the backdrop changes.
  chatBgEvery: 10,
  composerBeam: "off",
  composerBeamColors: "colorful",
  // "on": the beam follows the run (works, waits, ends well or with an error); "off": always on.
  composerBeamReact: "on",
  // The same beam on each tab, following its run ("on" / "off"); uses the composer beam's colors.
  tabsBeam: "off",
  // How a tab that finished unseen shows it until you open it: "none", "green" (the tinted tab with its light), "beam"
  // (the green beam) or "fluid" (a fluid gradient crossing it left to right).
  tabsFinish: "none",
  tabsGradientType: "AURORA",
  tabsGradientPreset: "",
  tabsGradientSpeed: 40,
  glassVideo: "",
  glassTint: 62,
  diff: "classic",
  motion: "on",
  grouping: "on",
  font: "sfpro",
  size: 13,
  mono: "menlo",
  wrap: "off",
  leading: "normal",
  monoSize: 13,
  loader: "px-spiral",
  loaderColor: "indigo",
  typeAdvanced: "off",
  streamMotion: "shimmer",
  streamColor: "workspace",
  streamCustom: "#3b9eff",
  streamSpeed: 20,
  streamSettle: 870,
  streamBlur: "off",
  streamBlurPx: 0,
  streamIntensity: 1,
  streamUnit: "word",
  streamDot: "off",
  sounds: "on",
  soundVolume: 60,
  soundStyle: "suave",
  soundFinished: "on",
  soundAttention: "on",
  soundError: "on",
  soundPedido: "on",
  soundSend: "off",
  soundHidden: "off",
  soundUi: "on",
  soundKitFinished: "landed",
  soundKitAttention: "beacon",
  soundKitError: "buzz",
  soundKitPedido: "perk",
  soundKitSend: "toss",
  minimap: "on",
  usageBar: "off",
  islandOthers: "on",
  islandCompact: "off",
  islandPlace: "header",
  islandSize: "m",
  mochiCompanion: "crystal",
  mochiCompanionPreset: "plasma",
  mochiCompanionWhen: "always",
  mochiCompanionStateColor: "on",
  mochiCompanionSize: "m",
  mochiCompanionMochi: "over",
  mochiCompanionTune: "",
  mochiCompanionIntensity: 100,
  mochiCompanionCrystal: "",
  mochiCompanionThreads: "",
  mochiCompanionAurora: "",
  mochiCompanionOrb: "",
  mochiOutfits: "on",
  mochiDance: "on",
  mochiUpload: "on",
  mochiGreeting: "on",
  mochiPet: "on",
  // The pet's accessories (mochi-extras ids, comma separated, one per slot), picked in Ajustes → Mochi.
  mochiPetOutfits: "",
  // Mochi's transition when switching profile (Ajustes → Mochi): salto, portal, mudanza or off, over a solid color or a Fondos background.
  profileTransition: "portal",
  profileTransitionFill: "solid",
  unreadMode: "sessions",
  pinnedAsk: "on",
  sessionTabs: "off",
  // Navigation: "sidebar" (no rail, sections at the sidebar's foot and in Ctrl K, like T3 Code) or "rail".
  navStyle: "sidebar",
  // With session tabs on, the sidebar narrows to the Mochis (the tabs already say where you are).
  sidebarMini: "on",
  // Ctrl+B or the header button: the sidebar hidden altogether.
  sidebarHidden: "off",
  desktopNotify: DESKTOP_NOTIFY_DEFAULT,
  autoArchiveDays: 0,
  archiveOnMerge: "on",
  readingFont: "inter",
  composerFont: "ui",
  readingSize: 15,
  stateUnify: "on",
  statePalette: "grafito",
  stateColors: "",
  // Modo lite (Ajustes → Apariencia → Movimiento): the overrides below, with what they replaced kept in liteBackup.
  lite: "off",
  liteBackup: "",
  stateLoaders: "",
  stateMochi: "",
  stateTemplate: "",
} as const;

export const NUMERIC_SELECT_KEYS = new Set(["size", "monoSize", "readingSize"]);

export const THEME_PALETTES = ["medianoche", "tinta", "bosque", "ciruela", "oled"];

export const THEME_OPTIONS = [
  { id: "grafito", label: "Grafito", description: "Gris neutro, sin sombras" },
  { id: "medianoche", label: "Medianoche", description: "Azul muy oscuro, frío" },
  { id: "tinta", label: "Tinta", description: "Negro cálido" },
  { id: "bosque", label: "Bosque", description: "Verde apagado" },
  { id: "ciruela", label: "Ciruela", description: "Morado oscuro y suave" },
  { id: "oled", label: "OLED", description: "Negro puro" },
  { id: "vidrio", label: "Vidrio", description: "Vidrio translúcido con reflejos de color" },
];

export const THEME_CARDS = [
  { id: "grafito", label: "Grafito", hint: "Gris neutro, sin sombras", orbs: ["radial-gradient(circle at 35% 30%, #4a4a4a, #141414 70%)"] },
  { id: "medianoche", label: "Medianoche", hint: "Azul muy oscuro, frío", orbs: ["radial-gradient(circle at 35% 30%, #3a4a6b, #0f1420 72%)"] },
  { id: "tinta", label: "Tinta", hint: "Negro cálido, como papel quemado", orbs: ["radial-gradient(circle at 35% 30%, #6b5640, #1a1714 72%)"] },
  { id: "bosque", label: "Bosque", hint: "Verde apagado, descansa la vista", orbs: ["radial-gradient(circle at 35% 30%, #3f5a48, #121815 72%)"] },
  { id: "ciruela", label: "Ciruela", hint: "Morado oscuro y suave", orbs: ["radial-gradient(circle at 35% 30%, #5a4673, #17131c 72%)"] },
  { id: "oled", label: "OLED", hint: "Negro puro, para pantallas OLED", orbs: ["radial-gradient(circle at 35% 30%, #2b2b2b, #000000 72%)"] },
  { id: "vidrio", label: "Vidrio", hint: "Translúcido con reflejos de color", orbs: ["radial-gradient(circle at 35% 30%, #a78bfa, #1c1d22 72%)", "radial-gradient(circle at 35% 30%, #22d3ee, #1c1d22 72%)"] },
];

export const ACCENT_OPTIONS = [
  { id: "lima", label: "Lima", color: "#c6f432" },
  { id: "azul", label: "Azul", color: "#4da3ff" },
  { id: "violeta", label: "Violeta", color: "#a78bfa" },
  { id: "naranja", label: "Naranja", color: "#ff9f43" },
  { id: "rosa", label: "Rosa", color: "#f472b6" },
  { id: "cian", label: "Cian", color: "#22d3ee" },
  { id: "menta", label: "Menta", color: "#34d399" },
  { id: "rojo", label: "Rojo", color: "#ff6b6b" },
  { id: "ambar", label: "Ámbar", color: "#DEDAF4" },
  { id: "blanco", label: "Blanco", color: "#f1f1f1" },
];

export const SCHEME_CARDS = [
  { id: "system", label: "Sistema" },
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
];

export const DIFF_OPTIONS = [
  { id: "classic", label: "Rojo y verde" },
  { id: "colorblind", label: "Azul y naranja" },
];

export const NAV_STYLES = [
  { id: "sidebar", label: "Barra lateral" },
  { id: "rail", label: "Rail de iconos" },
];

export const UNREAD_MODES = [
  { id: "sessions", label: "Por sesión" },
  { id: "dot", label: "Solo un punto" },
  { id: "off", label: "No" },
];

export const PINNED_ASK_MODES = [
  { id: "on", label: "Siempre" },
  { id: "tasks", label: "Solo con tareas" },
  { id: "off", label: "No" },
];

export const SESSION_STYLE_OPTIONS = [
  { id: "list", label: "Lista" },
  { id: "cards", label: "Tarjetas" },
];

export const SIDEBAR_VIEW_OPTIONS = [
  { id: "workspaces", label: "Por workspace" },
  { id: "chats", label: "Chats sueltos" },
];

export const COMPACT_OPTIONS = [
  { id: "off", label: "No" },
  { id: "rail", label: "Solo workspaces" },
  { id: "threads", label: "Solo sesiones" },
  { id: "both", label: "Ambas" },
];

export const COMPACT_DESCRIPTIONS: Record<string, string> = {
  off: "Nombres, categorías y sesiones completas",
  rail: "La barra queda en iconos; el nombre sale al pasar el mouse",
  threads: "Filas de sesión más bajas, sin hora",
  both: "Iconos y sesiones apretadas",
};

export const FONT_OPTIONS = [
  { id: "inter", label: "Inter" },
  { id: "geist", label: "Geist" },
  { id: "manrope", label: "Manrope" },
  { id: "plex", label: "IBM Plex Sans" },
  { id: "mona", label: "Mona Sans" },
  { id: "jakarta", label: "Plus Jakarta Sans" },
  { id: "dmsans", label: "DM Sans" },
  { id: "hanken", label: "Hanken Grotesk" },
  { id: "onest", label: "Onest" },
  { id: "figtree", label: "Figtree" },
  { id: "instrument", label: "Instrument Sans" },
  { id: "satoshi", label: "Satoshi" },
  { id: "verdana", label: "Verdana" },
  { id: "sfpro", label: "SF Pro" },
  { id: "system", label: "Del sistema" },
];

// The composer can have its own face; "ui" follows the interface font.
export const COMPOSER_FONT_OPTIONS = [{ id: "ui", label: "Igual que la interfaz" }, ...FONT_OPTIONS.filter((option) => option.id !== "system")];

export const SIZE_OPTIONS = ["12", "13", "14", "15", "16"].map((size) => ({ id: size, label: `${size} px` }));

export const LEADING_OPTIONS = [
  { id: "tight", label: "Compacto" },
  { id: "normal", label: "Normal" },
  { id: "relaxed", label: "Amplio" },
];

export const READING_FONT_OPTIONS = [
  { id: "inter", label: "Inter" },
  { id: "serif", label: "Source Serif (como Claude)" },
  { id: "literata", label: "Literata" },
  { id: "geist", label: "Geist" },
  { id: "ui", label: "Igual que la interfaz" },
];

export const READING_SIZE_OPTIONS = ["14", "15", "16", "17"].map((size) => ({ id: size, label: `${size} px` }));

export const MONO_OPTIONS = [
  { id: "jetbrains", label: "JetBrains Mono" },
  { id: "menlo", label: "Menlo" },
  { id: "geist", label: "Geist Mono" },
  { id: "system", label: "Del sistema" },
];

export const MONO_SIZE_OPTIONS = ["11", "12", "13", "14"].map((size) => ({ id: size, label: `${size} px` }));

export const UI_FONT_RESET_KEYS = ["font", "size", "leading"] as const;

export const PIXEL_LOADERS = [
  { id: "px-spiral", title: "Espiral" },
  { id: "px-wave", title: "Onda" },
  { id: "px-rain", title: "Lluvia" },
  { id: "px-diagonal", title: "Diagonal" },
  { id: "px-pulse", title: "Latido" },
  { id: "px-checker", title: "Ajedrez" },
];

export const PRO_LOADERS = [
  { id: "pro-orbit", title: "Anillo orbital" },
  { id: "pro-breath", title: "Puntos que respiran" },
  { id: "pro-shim", title: "Barra shimmer" },
  { id: "pro-waves", title: "Ondas" },
  { id: "pro-comet", title: "Cometa" },
  { id: "pro-morph", title: "Morph de Mochi" },
  { id: "pro-bars", title: "Ecualizador" },
  { id: "pro-ring", title: "Anillo de puntos" },
];

export const CSS_LOADER_FAMILIES = [
  { prefix: "px-", label: "Píxeles" },
  { prefix: "pro-", label: "Pro" },
];

export const LOADER_PICK_SIZE_PX = 26;
export const LOADER_PICK_DOT_SIZE_PX = 4;
export const LOADER_CELL_COUNT = 9;

export const BASE_LOADER_COLOR_LABELS: Record<string, string> = {
  indigo: "Índigo",
  accent: "Acento del tema",
  violet: "Violeta",
  mint: "Menta",
  state: "Por estado",
};

export const STREAM_MOTIONS = [
  { id: "kobra", label: "Kobra" },
  { id: "bloques", label: "Bloques" },
  { id: "shimmer", label: "Shimmer" },
  { id: "ola", label: "Ola" },
  { id: "subida", label: "Subida" },
  { id: "giro", label: "Giro 3D" },
  { id: "brillo", label: "Brillo" },
  { id: "niebla", label: "Niebla" },
  { id: "caida", label: "Caída" },
  { id: "humo", label: "Humo" },
  { id: "enfoque", label: "Enfoque" },
  { id: "barrido", label: "Barrido" },
  { id: "tinta", label: "Tinta" },
  { id: "fantasma", label: "Fantasma" },
  { id: "classic", label: "Clásico" },
];

export interface StreamColorOption {
  id: string;
  label: string;
  base?: string;
  stops?: string[];
}

export const STREAM_COLORS: StreamColorOption[] = [
  { id: "workspace", label: "Color del workspace" },
  { id: "custom", label: "Tu color" },
  { id: "accent", label: "Acento del tema", base: "var(--accent, #c6f432)" },
  { id: "reflejo", label: "Reflejo", stops: ["oklch(0.55 0.2 262)", "oklch(0.95 0.05 230)", "oklch(0.72 0.17 245)"] },
  { id: "aurora", label: "Aurora", stops: ["oklch(0.78 0.13 250)", "oklch(0.72 0.16 295)", "oklch(0.76 0.12 350)"] },
  { id: "oceano", label: "Océano", stops: ["oklch(0.5 0.16 255)", "oklch(0.7 0.15 235)", "oklch(0.85 0.1 210)"] },
  { id: "brasa", label: "Brasa", stops: ["#a3434f", "#e0784f", "#f4c27a"] },
  { id: "mono", label: "Mono", stops: ["#55575c", "#8a8d93", "#c4c6ca"] },
];

export const STREAM_SAMPLES = [
  { label: "Respuesta", text: "Revisé los últimos commits de main: el boot del lens ya vive en el plugin de Vite, los mockups se agrupan por workspace y las reglas llegan a cada sesión. Nada toca producción." },
  { label: "El tren", text: "Miss the keys on ls and sl sends a steam locomotive across the terminal instead, at its own unhurried pace. It was written in 1993 as a gentle punishment for fast fingers." },
  { label: "Corto", text: "Ya quedó en main. Lo probé pegando 25 líneas y se mandaron completas." },
];

export const STREAM_UNITS = [
  { id: "word", label: "Por palabra" },
  { id: "char", label: "Por letra" },
];

export const STREAM_SETTLE_MIN_MS = 120;
export const STREAM_SETTLE_MAX_MS = 3000;
export const STREAM_SETTLE_STEP_MS = 30;
export const STREAM_INTENSITY_STEPS_PER_UNIT = 10;
export const STREAM_LEGACY_BLUR_PX = 5;
export const STREAM_PREVIEW_START_DELAY_MS = 250;
export const STREAM_PREVIEW_BLOCK_GAP_MS = 450;
export const STREAM_CLASSIC_TAIL_CHARS = 18;

// Kobra's exact numbers, read off their page: 20 words/s, 180 ms, opacity and hue only.
export const KOBRA_STREAM = {
  streamMotion: "kobra",
  streamColor: "aurora",
  streamSpeed: 20,
  streamSettle: 180,
  streamBlur: "off",
  streamBlurPx: 0,
  streamUnit: "word",
  streamDot: "off",
  streamIntensity: 1,
} as const;

// What Modo lite switches off: everything that keeps drawing or animating while you only read. Turning it off puts
// back the values these replaced. The rest of lite (blur, the composer gradient, AFK, Mochi's frame rate, the live
// answer without word animation) reads isLiteMode() directly.
export const LITE_OVERRIDES = {
  motion: "off",
  minimap: "off",
  sounds: "off",
  mochiDance: "off",
  mochiGreeting: "off",
  mochiUpload: "off",
  mochiPet: "off",
  profileTransition: "off",
  glass: 100,
} as const;

export const GLASS_MODES = [
  { id: "off", label: "Apagado" },
  { id: "desktop", label: "Fondo de escritorio" },
  { id: "video", label: "Fondo animado" },
];

export const TABS_EMBER_OPTIONS = [
  { id: "off", label: "Apagado" },
  { id: "spirit", label: "Espíritu" },
  { id: "ember", label: "Brasas" },
  { id: "plasma", label: "Plasma" },
  { id: "aurora", label: "Aurora" },
  { id: "sakura", label: "Sakura" },
  { id: "frost", label: "Escarcha" },
  { id: "matrix", label: "Matrix" },
  { id: "inferno", label: "Infierno" },
  { id: "mono", label: "Mono" },
];

// Solid colors for the active tab (Ajustes → Pestañas and each workspace's own background).
// Borde animado del composer: border-beam's types and palettes.
// The Minecraft wallpapers (fondos/Minecraft) turned into ASCII by tools/ascii-fondos.py: public/backdrops/<id>.avif.
export const CHAT_BACKDROPS_MINECRAFT = [
  { id: "minecraft-autumn-mountains", label: "Autumn mountains" },
  { id: "minecraft-cerezos-lago", label: "Cerezos lago" },
  { id: "minecraft-fireflies-forest", label: "Fireflies forest" },
  { id: "minecraft-garden-lake", label: "Garden lake" },
  { id: "minecraft-lake-night", label: "Lake night" },
  { id: "minecraft-lakeside-morning", label: "Lakeside morning" },
  { id: "minecraft-lilac-field-at-night", label: "Lilac field at night" },
  { id: "minecraft-lilac-field", label: "Lilac field" },
  { id: "minecraft-morning-garden", label: "Morning garden" },
  { id: "minecraft-oasis", label: "Oasis" },
  { id: "minecraft-sakura-field", label: "Sakura field" },
  { id: "minecraft-sakura-oasis", label: "Sakura oasis" },
  { id: "minecraft-sakura-picnic", label: "Sakura picnic" },
  { id: "minecraft-wisteria-lake-at-night", label: "Wisteria lake at night" },
];
export const CHAT_BACKDROPS = [
  { id: "off", label: "Ninguno" },
  { id: "random", label: "Aleatorio" },
  { id: "ascii", label: "ASCII oscuro" },
  ...CHAT_BACKDROPS_MINECRAFT,
];
export const CHAT_BACKDROP_URLS: Record<string, string> = {
  ascii: "/backdrops/hero-ascii-dark.avif",
  ...Object.fromEntries(CHAT_BACKDROPS_MINECRAFT.map(({ id }) => [id, `/backdrops/${id}.avif`])),
};
export const CHAT_BG_EVERY = [1, 5, 10, 15, 30, 60].map((minutes) => ({ id: String(minutes), label: minutes === 60 ? "1 hora" : `${minutes} min` }));
export const CHAT_BG_OVERLAYS = [
  { id: "none", label: "Ninguno" },
  { id: "dim", label: "Oscurecer" },
  { id: "vignette", label: "Viñeta" },
  { id: "fade", label: "Degradado arriba y abajo" },
  { id: "blur", label: "Desenfoque" },
  { id: "tint", label: "Tinte del acento" },
  { id: "scanlines", label: "Líneas de monitor" },
];
export const COMPOSER_BEAM_STYLES = [
  { id: "off", label: "Apagado" },
  { id: "md", label: "Recorre el borde" },
  { id: "line", label: "Línea abajo" },
  { id: "pulse-inner", label: "Respira" },
];
export const TAB_FINISH_STYLES = [
  { id: "none", label: "Nada" },
  { id: "green", label: "Verde" },
  { id: "beam", label: "Brillo del borde" },
  { id: "fluid", label: "Degradado fluido" },
];
export const COMPOSER_BEAM_COLORS = [
  { id: "colorful", label: "Arcoíris" },
  { id: "mono", label: "Gris" },
  { id: "ocean", label: "Océano" },
  { id: "sunset", label: "Atardecer" },
  { id: "forest", label: "Bosque" },
  { id: "candy", label: "Caramelo" },
  { id: "ice", label: "Hielo" },
  { id: "gold", label: "Oro" },
];

// Dark tones for the tab bar (Ajustes → Pestañas → Color de la barra).
export const TAB_BAR_SWATCHES = ["#0B0B0D", "#141417", "#1C1C21", "#17142A", "#0F1A2A", "#0F1F1A", "#231414"];

export const TAB_SOLID_SWATCHES = ["#7B3DFF", "#F472B6", "#3B9EFF", "#22C55E", "#DEDAF4", "#EF4444", "#14B8A6", "#A3A3A3", "#1E293B"];
