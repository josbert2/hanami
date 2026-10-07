import { hexToRgba } from "./utils/hex-to-rgba";

export interface BackgroundTemplate {
  id: string;
  name: string;
  backgroundId: string;
  values: Record<string, number[]>;
  speed: number;
  swatch: string[];
}

const COLORS_PER_SHADER = 8;
const palette = (hexes: string[]) => ({
  "u_colors[0]": [...hexes.flatMap(hexToRgba), ...new Array((COLORS_PER_SHADER - hexes.length) * 4).fill(0)],
  u_colors_length: [hexes.length],
});

const PETOPIA = ["#00001a", "#2962ff", "#40bcff", "#ff7773", "#43ed00"];
const SUNSET = ["#1a0610", "#7a1f5c", "#ff5e62", "#ff9966", "#ffd36e"];
const MINT = ["#03140f", "#0b6e4f", "#34d399", "#c6f432", "#e8fff4"];
const LAVENDER = ["#0b0820", "#3b2a8c", "#a78bfa", "#f0abfc", "#fde2ff"];
const NIGHT = ["#000000", "#0f172a", "#1e3a8a", "#6366f1", "#e0e7ff"];

export const BUILTIN_TEMPLATES: BackgroundTemplate[] = [
  { id: "gradiente-petopia", name: "Petopia", backgroundId: "gradiente", values: {}, speed: 1, swatch: PETOPIA },
  { id: "gradiente-atardecer", name: "Atardecer", backgroundId: "gradiente", values: { ...palette(SUNSET), u_turbAmp: [0.8], u_waveFreq: [2.6] }, speed: 0.7, swatch: SUNSET },
  { id: "gradiente-menta", name: "Menta", backgroundId: "gradiente", values: { ...palette(MINT), u_scale: [0.6], u_turbIter: [5] }, speed: 1, swatch: MINT },
  { id: "gradiente-lavanda", name: "Lavanda", backgroundId: "gradiente", values: { ...palette(LAVENDER), u_turbAmp: [0.45], u_contrast: [0.95] }, speed: 0.5, swatch: LAVENDER },
  { id: "gradiente-noche", name: "Noche", backgroundId: "gradiente", values: { ...palette(NIGHT), u_exposure: [0.9], u_waveFreq: [5] }, speed: 0.6, swatch: NIGHT },
  { id: "iridiscente-petopia", name: "Petopia", backgroundId: "iridiscente", values: {}, speed: 1, swatch: ["#e7e2ff", "#8fd3ff", "#7dffd6"] },
  { id: "iridiscente-pastel", name: "Pastel", backgroundId: "iridiscente", values: { u_saturation: [1.8] }, speed: 0.6, swatch: ["#f3efff", "#cfeeff", "#d8fff1"] },
  { id: "iridiscente-intenso", name: "Intenso", backgroundId: "iridiscente", values: { u_exposure: [4.5], u_saturation: [6], u_bandSpread: [3], u_fringeFreq: [0.08] }, speed: 1, swatch: ["#7c3aed", "#06b6d4", "#22c55e", "#f59e0b"] },
];
