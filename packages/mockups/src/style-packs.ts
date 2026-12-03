import { setPref, usePref } from "./prefs-store";

// Superpowers and Paletas: named style packs a workspace picks once and every request it makes carries.
// A superpower is a set of style skills; a palette is a set of colour tokens. Both live in the app's server prefs
// (shared by every tab), with the built-in ones as the starting point.

export interface Superpower {
  id: string;
  name: string;
  phrase: string;
  skills: string[];
  color: string;
}

export interface PaletteToken {
  name: string;
  value: string;
}

export interface Palette {
  id: string;
  name: string;
  source: string;
  isDark?: boolean;
  isProposal?: boolean;
  tokens: PaletteToken[];
}

/** What a workspace uses: its superpowers and its palette. */
export interface WorkspaceStyle {
  superpowers: string[];
  palette: string | null;
}

const SUPERPOWERS_KEY = "superpowers";
const PALETTES_KEY = "palettes";
const WORKSPACE_STYLE_KEY = "workspaceStyle";

// Status pills from the design rules: not a palette to pick, it goes with every one.
export const STATUS_PALETTE_ID = "estados";

export const BUILT_IN_SUPERPOWERS: Superpower[] = [
  { id: "premium", name: "Premium", phrase: "Que no se vea hecho por IA: nivel Linear, Stripe o Vercel.", skills: ["ai-slop", "impeccable", "emil-design-eng", "baseline-ui"], color: "#a37aff" },
  { id: "movimiento", name: "Movimiento", phrase: "Animaciones con propósito, coreografía y gestos que siguen al dedo.", skills: ["animate", "choreograph", "gestures", "animation-performance"], color: "#00bebf" },
  { id: "apple", name: "Apple", phrase: "Física, materiales y tipografía al estilo de Apple.", skills: ["apple-design", "gestures", "emil-design-eng"], color: "#6f6f74" },
  { id: "a-prueba", name: "A prueba de todo", phrase: "Casos extremos, accesibilidad y áreas de clic generosas.", skills: ["break-ui", "fixing-accessibility", "web-design-guidelines", "hitbox"], color: "#00a862" },
  { id: "datos", name: "Datos", phrase: "Gráficos, cifras y dashboards que se leen de un vistazo.", skills: ["dataviz", "baseline-ui"], color: "#d98e00" },
  { id: "vacios", name: "Vacíos con forma", phrase: "Cada estado vacío con la forma de su pantalla.", skills: ["empty-state", "frontend-design"], color: "#e2363c" },
];

const tokens = (pairs: [string, string][]): PaletteToken[] => pairs.map(([name, value]) => ({ name, value }));

export const BUILT_IN_PALETTES: Palette[] = [
  {
    id: "wasin",
    name: "Wasin",
    source: "wasin-lite · resources/css/app.css",
    tokens: tokens([["fondo", "#f8f6f7"], ["superficie", "#ffffff"], ["tinta", "#33343b"], ["texto", "#545454"], ["acento", "#532b88"], ["acento suave", "#f4effa"], ["éxito", "#008574"], ["peligro", "#fa637d"]]),
  },
  {
    id: "lens-claro",
    name: "Lens claro",
    source: "react-scan-lens · mockups/styles.css",
    tokens: tokens([["fondo", "#f3f3f2"], ["superficie", "#ffffff"], ["tinta", "#2a2a2b"], ["texto", "#4b4b4e"], ["acento", "#00bebf"], ["violeta", "#a37aff"], ["éxito", "#00a862"], ["peligro", "#e2363c"]]),
  },
  {
    id: "lens-oscuro",
    name: "Lens oscuro",
    source: "react-scan-lens · mockups/styles.css",
    isDark: true,
    tokens: tokens([["fondo", "#111111"], ["superficie", "#1d1d1d"], ["tinta", "#ececec"], ["texto", "#c4c4c6"], ["acento", "#00dadb"], ["violeta", "#ad8cff"], ["éxito", "#00a862"], ["peligro", "#e2363c"]]),
  },
  {
    id: STATUS_PALETTE_ID,
    name: "Estados",
    source: "Tus reglas de diseño · pastillas",
    tokens: tokens([["éxito", "#c7f6dc"], ["éxito tinta", "#1a6b43"], ["info", "#d1ecfd"], ["info tinta", "#185c8c"], ["aviso", "#feefb8"], ["aviso tinta", "#8a5f00"], ["peligro", "#fddcd9"], ["peligro tinta", "#be123c"]]),
  },
  {
    id: "arcilla",
    name: "Arcilla",
    source: "Propuesta",
    isProposal: true,
    tokens: tokens([["fondo", "#f6f1ea"], ["superficie", "#fffdf9"], ["tinta", "#2b2420"], ["texto", "#5a4d44"], ["acento", "#b5532c"], ["acento suave", "#f6e4da"], ["éxito", "#2f7d5b"], ["peligro", "#c2410c"]]),
  },
  {
    id: "tinta-azul",
    name: "Tinta azul",
    source: "Propuesta",
    isProposal: true,
    tokens: tokens([["fondo", "#f4f6f9"], ["superficie", "#ffffff"], ["tinta", "#1d2433"], ["texto", "#4a5468"], ["acento", "#2f5bea"], ["acento suave", "#e6ecfd"], ["éxito", "#0f9d6e"], ["peligro", "#d93a3a"]]),
  },
];

// Prefs hold objects, so the lists sit under `items`.
type Stored<Item> = { items: Item[] } | null;
const NO_STYLE: WorkspaceStyle = { superpowers: [], palette: null };

export const useSuperpowers = () => usePref<Stored<Superpower>>(SUPERPOWERS_KEY, null)?.items ?? BUILT_IN_SUPERPOWERS;
export const usePalettes = () => usePref<Stored<Palette>>(PALETTES_KEY, null)?.items ?? BUILT_IN_PALETTES;
export const saveSuperpowers = (items: Superpower[]) => setPref(SUPERPOWERS_KEY, { items } as unknown as Record<string, unknown>);
export const savePalettes = (items: Palette[]) => setPref(PALETTES_KEY, { items } as unknown as Record<string, unknown>);

export const useWorkspaceStyles = () => usePref<Record<string, unknown>>(WORKSPACE_STYLE_KEY, {}) as Record<string, WorkspaceStyle>;
export const useWorkspaceStyle = (workspaceId: string | null): WorkspaceStyle => {
  const all = useWorkspaceStyles();
  return (workspaceId && all[workspaceId]) || NO_STYLE;
};
export const saveWorkspaceStyle = (all: Record<string, WorkspaceStyle>, workspaceId: string, style: WorkspaceStyle) =>
  setPref(WORKSPACE_STYLE_KEY, { ...all, [workspaceId]: style } as unknown as Record<string, unknown>);

export const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
export const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "pack";

// The skills a request loads from its superpowers, without repeating the ones already picked.
export const superpowerSkills = (ids: string[], all: Superpower[]) => [...new Set(all.filter((power) => ids.includes(power.id)).flatMap((power) => power.skills))];

// The request line for the palette: its tokens as CSS variables, plus the status pills that go with every one.
export const paletteLine = (paletteId: string | null, all: Palette[]) => {
  const palette = all.find((item) => item.id === paletteId);
  if (!palette) return "";
  const status = all.find((item) => item.id === STATUS_PALETTE_ID);
  const list = (item: Palette) => item.tokens.map((token) => `${token.name} ${token.value}`).join(", ");
  return [
    `Paleta «${palette.name}»${palette.isDark ? " (oscura)" : ""}: usa estos colores como variables CSS y no inventes otros: ${list(palette)}.`,
    status && status.id !== palette.id ? `Para las pastillas de estado (fondo y su tinta): ${list(status)}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
};
