// Ajustes → Cerebro de Mochi → Personalizar: the ball's own look on top of its style. Pace, crackle and sparks stay
// with the run's state (and Intensidad); these shape everything else.
export interface CompanionTune {
  color?: string;
  strands?: number;
  flares?: number;
  fill?: number;
  particleCount?: number;
  motion?: "rise" | "fall" | "drift" | "orbit";
  particleShape?: "square" | "round";
  depth?: number;
  sway?: number;
  twinkle?: number;
  haze?: number;
  glowBoost?: number;
}

export const COMPANION_TUNE_DEFAULTS = { strands: 6, flares: 0.65, fill: 0.78, particleCount: 2600, depth: 0.6, sway: 0.5, twinkle: 0.5, haze: 0.7, glowBoost: 0.7 };

export const COMPANION_TUNE_RANGES: { key: keyof typeof COMPANION_TUNE_DEFAULTS; label: string; min: number; max: number; step: number }[] = [
  { key: "fill", label: "Relleno", min: 0, max: 1, step: 0.05 },
  { key: "particleCount", label: "Partículas", min: 500, max: 8000, step: 100 },
  { key: "glowBoost", label: "Brillo", min: 0.2, max: 1.5, step: 0.05 },
  { key: "strands", label: "Hilos del borde", min: 1, max: 8, step: 1 },
  { key: "flares", label: "Llamaradas", min: 0, max: 1, step: 0.05 },
  { key: "haze", label: "Neblina", min: 0, max: 2, step: 0.05 },
  { key: "depth", label: "Profundidad", min: 0, max: 1, step: 0.05 },
  { key: "sway", label: "Vaivén", min: 0, max: 1, step: 0.05 },
  { key: "twinkle", label: "Destello", min: 0, max: 1, step: 0.05 },
];

export const readCompanionTune = (raw: string | number | undefined): CompanionTune => {
  try {
    const value = JSON.parse(String(raw || "{}")) as CompanionTune;
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
};
