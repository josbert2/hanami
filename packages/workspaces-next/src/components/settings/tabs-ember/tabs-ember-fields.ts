// Every option Glyph Ember has (the same panel as ~/root/personal/glyph-ember/index.html), grouped for Ajustes → Pestañas.
export type EmberValue = string | number | boolean;

export interface EmberField {
  key: string;
  label: string;
  kind: "select" | "color" | "range" | "bool";
  options?: [string, string][];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export const EMBER_PRESETS: [string, string][] = [
  ["spirit", "Spirit"], ["ember", "Ember"], ["plasma", "Plasma"], ["pixel", "Pixel"], ["hearth", "Hearth"], ["inferno", "Inferno"], ["mono", "Mono"],
  ["aurora", "Aurora"], ["solar", "Solar"], ["frost", "Frost"], ["toxic", "Toxic"], ["matrix", "Matrix"], ["sakura", "Sakura"], ["void", "Void"],
  ["arcade", "Arcade"], ["sonar", "Sonar"], ["ocean", "Ocean"], ["psicodelia", "Psicodelia"], ["paper", "Paper"],
];

export const EMBER_GROUPS: { title: string; fields: EmberField[] }[] = [
  {
    title: "Estilo",
    fields: [
      { key: "effect", label: "Efecto", kind: "select", options: [["fire", "Fuego"], ["aurora", "Aurora"], ["sonar", "Sonar"], ["matrix", "Matrix"], ["plasma", "Plasma"], ["waves", "Olas"]] },
      { key: "motion", label: "Movimiento", kind: "select", options: [["smooth", "Suave"], ["pixel", "Pixel"]] },
      { key: "mode", label: "Modo", kind: "select", options: [["auto", "Auto"], ["glow", "Glow"], ["ink", "Ink"]] },
      { key: "charset", label: "Caracteres", kind: "select", options: [["dense", "Denso"], ["classic", "Clásico"], ["blocks", "Bloques"], ["digits", "Dígitos"], ["letters", "Letras"], ["minimal", "Mínimo"]] },
      { key: "fontFamily", label: "Fuente", kind: "select", options: [["system", "Sistema"], ["courier", "Courier"], ["dejavu", "DejaVu Mono"]] },
      { key: "body", label: "Cuerpo", kind: "color" },
      { key: "core", label: "Núcleo", kind: "color" },
      { key: "background", label: "Fondo", kind: "color" },
    ],
  },
  {
    title: "Forma",
    fields: [
      { key: "glyphSize", label: "Tamaño de glifo", kind: "range", min: 6, max: 24, step: 1, unit: "px" },
      { key: "spacing", label: "Espaciado", kind: "range", min: 0.6, max: 3, step: 0.05 },
      { key: "height", label: "Altura", kind: "range", min: 0.1, max: 1, step: 0.01 },
      { key: "fuel", label: "Combustible", kind: "range", min: 0, max: 2, step: 0.01 },
      { key: "turbulence", label: "Turbulencia", kind: "range", min: 0, max: 2, step: 0.01 },
      { key: "wind", label: "Viento", kind: "range", min: -1, max: 1, step: 0.01 },
      { key: "flicker", label: "Parpadeo", kind: "range", min: 0, max: 1, step: 0.01 },
      { key: "sparks", label: "Chispas", kind: "range", min: 0, max: 1, step: 0.01 },
      { key: "smoke", label: "Humo", kind: "range", min: 0, max: 1, step: 0.01 },
      { key: "pulse", label: "Pulso", kind: "range", min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    title: "Animación",
    fields: [
      { key: "speed", label: "Velocidad", kind: "range", min: 0.1, max: 3, step: 0.05 },
      { key: "glow", label: "Resplandor", kind: "range", min: 0, max: 3, step: 0.01 },
      { key: "intensity", label: "Intensidad", kind: "range", min: 0.2, max: 2, step: 0.01 },
      { key: "quality", label: "Calidad", kind: "range", min: 0.25, max: 1, step: 0.05 },
      { key: "fps", label: "FPS", kind: "range", min: 10, max: 60, step: 1, unit: " fps" },
      { key: "still", label: "Quieto", kind: "bool" },
      { key: "paused", label: "En pausa", kind: "bool" },
    ],
  },
  {
    title: "Interacción (en la vista previa)",
    fields: [
      { key: "snuff", label: "Sofocar con el cursor", kind: "bool" },
      { key: "snuffRadius", label: "Radio de sofocado", kind: "range", min: 10, max: 200, step: 1, unit: "px" },
      { key: "snuffStrength", label: "Fuerza de sofocado", kind: "range", min: 0, max: 1, step: 0.01 },
      { key: "clickStoke", label: "Avivar con clic", kind: "bool" },
      { key: "stokeStrength", label: "Fuerza de avivado", kind: "range", min: 0, max: 3, step: 0.01 },
      { key: "interactive", label: "Interactivo", kind: "bool" },
    ],
  },
];
