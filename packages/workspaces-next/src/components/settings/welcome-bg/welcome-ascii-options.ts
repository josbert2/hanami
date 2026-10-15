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
