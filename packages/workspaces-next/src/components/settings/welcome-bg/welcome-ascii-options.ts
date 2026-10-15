import type { GradientASCIIProps } from "@/vendor/gradient-ascii/GradientASCII";

// Ajustes → Inicio: every option of the welcome background (GradientASCII), with the component's own defaults.
export type WelcomeAsciiOptions = Required<Omit<GradientASCIIProps, "fontFamily" | "dpr" | "className" | "style">>;

export const WELCOME_ASCII_DEFAULTS: WelcomeAsciiOptions = {
  colors: ["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"],
  shape: "horizon",
  characters: " =+xX0S8#@",
  cellSize: 18,
  density: 0.8,
  glyphOpacity: 0.85,
  glow: 0.2,
  depthOfField: 0,
  flicker: 0.2,
  softness: 0.5,
  scale: 1,
  flow: 0.5,
  speed: 1,
  gradientOpacity: 0.9,
  grain: 0.08,
  variation: 0,
  mouseInteraction: true,
  scrambleRadius: 0.1,
  clickEffect: "wave",
  intro: true,
  lightMode: false,
};

export const WELCOME_CHARACTER_SETS: [string, string][] = [
  [" =+xX0S8#@", "Clásicos"],
  [" .:-=+*#%@", "Rampa"],
  [" abcdefghijklmnopqrstuvwxyz", "Letras"],
  [" 0123456789", "Dígitos"],
  [" 01", "Binario"],
  [" ░▒▓█", "Bloques"],
  [" .·•●", "Puntos"],
];

export const WELCOME_PRESETS: { id: string; label: string; colors: string[]; shape: WelcomeAsciiOptions["shape"] }[] = [
  { id: "atmosphere", label: "Atmosphere", colors: ["#1e3fd8", "#f6f8ff", "#a5d8ff", "#38bdf8"], shape: "horizon" },
  { id: "sunset", label: "Atardecer", colors: ["#3b0764", "#f43f5e", "#fb923c", "#fde68a"], shape: "horizon" },
  { id: "aurora", label: "Aurora", colors: ["#022c22", "#10b981", "#a7f3d0", "#7c3aed"], shape: "pinch" },
  { id: "ember", label: "Brasa", colors: ["#450a0a", "#dc2626", "#f97316", "#fde047"], shape: "rise" },
  { id: "eclipse", label: "Eclipse", colors: ["#0f172a", "#6366f1", "#e0e7ff", "#f472b6"], shape: "eclipse" },
  { id: "mochi", label: "Mochi", colors: ["#2e1065", "#a78bfa", "#fbcfe8", "#f472b6"], shape: "rise" },
];

export const WELCOME_RANGES: { key: keyof WelcomeAsciiOptions; label: string; min: number; max: number; step: number; unit?: string }[] = [
  { key: "cellSize", label: "Tamaño de celda", min: 6, max: 64, step: 1, unit: "px" },
  { key: "density", label: "Densidad", min: 0, max: 1, step: 0.05 },
  { key: "glyphOpacity", label: "Opacidad de glifos", min: 0, max: 1, step: 0.05 },
  { key: "gradientOpacity", label: "Opacidad del gradiente", min: 0, max: 1, step: 0.05 },
  { key: "glow", label: "Resplandor", min: 0, max: 2, step: 0.05 },
  { key: "depthOfField", label: "Profundidad de campo", min: 0, max: 1, step: 0.05 },
  { key: "flicker", label: "Parpadeo", min: 0, max: 1, step: 0.05 },
  { key: "softness", label: "Suavidad", min: 0, max: 1, step: 0.05 },
  { key: "scale", label: "Escala", min: 0.4, max: 2.5, step: 0.05 },
  { key: "flow", label: "Flujo", min: 0, max: 2, step: 0.05 },
  { key: "speed", label: "Velocidad", min: 0, max: 3, step: 0.05 },
  { key: "grain", label: "Grano", min: 0, max: 0.4, step: 0.01 },
  { key: "variation", label: "Variación", min: 0, max: 10, step: 0.5 },
  { key: "scrambleRadius", label: "Radio del revuelto", min: 0.02, max: 0.4, step: 0.01 },
];

export const readWelcomeAscii = (raw: string | number | undefined): WelcomeAsciiOptions => {
  try {
    return { ...WELCOME_ASCII_DEFAULTS, ...(JSON.parse(String(raw || "{}")) as Partial<WelcomeAsciiOptions>) };
  } catch {
    return WELCOME_ASCII_DEFAULTS;
  }
};

// Full templates: every option, not only colors and shape.
const template = (changes: Partial<WelcomeAsciiOptions>): WelcomeAsciiOptions => ({ ...WELCOME_ASCII_DEFAULTS, ...changes });
export const WELCOME_TEMPLATES: { id: string; label: string; options: WelcomeAsciiOptions }[] = [
  { id: "original", label: "Original", options: WELCOME_ASCII_DEFAULTS },
  {
    id: "neon",
    label: "Neón suave",
    options: template({ colors: ["#12002b", "#7c3aed", "#f472b6", "#22d3ee"], shape: "pinch", characters: " .:-=+*#%@", cellSize: 14, glow: 0.6, flicker: 0.35, softness: 0.7, flow: 0.8, grain: 0.05 }),
  },
  {
    id: "binary",
    label: "Lluvia binaria",
    options: template({ colors: ["#00140a", "#059669", "#6ee7b7", "#ecfdf5"], shape: "rise", characters: " 01", cellSize: 12, density: 0.95, flicker: 0.6, glow: 0.35, speed: 1.4, clickEffect: "burst" }),
  },
  {
    id: "ember",
    label: "Brasa",
    options: template({ colors: ["#1c0500", "#b91c1c", "#f97316", "#fde047"], shape: "rise", characters: " .:░▒▓█", cellSize: 16, glow: 0.8, softness: 0.65, flow: 1.1, speed: 0.8, grain: 0.12 }),
  },
  {
    id: "eclipse",
    label: "Eclipse mínimo",
    options: template({ colors: ["#020617", "#6366f1", "#e0e7ff"], shape: "eclipse", characters: " .·•●", cellSize: 20, density: 0.6, glyphOpacity: 0.7, glow: 0.4, gradientOpacity: 0.6, flicker: 0.1, grain: 0.04 }),
  },
  {
    id: "paper",
    label: "Papel (claro)",
    options: template({ colors: ["#f8fafc", "#cbd5e1", "#475569", "#0f172a"], shape: "horizon", characters: " =+xX0S8#@", lightMode: true, glow: 0.1, grain: 0.06, gradientOpacity: 0.7 }),
  },
];

export interface SavedWelcomeTemplate {
  name: string;
  options: WelcomeAsciiOptions;
}
export const readSavedTemplates = (raw: string | number | undefined): SavedWelcomeTemplate[] => {
  try {
    const list = JSON.parse(String(raw || "[]")) as SavedWelcomeTemplate[];
    return Array.isArray(list) ? list.filter((item) => item && typeof item.name === "string") : [];
  } catch {
    return [];
  }
};
