import type { AppearanceKey } from "@/components/settings/appearance/appearance-store";
import { BALL_PRESETS } from "@/vendor/crystalized-ball/ball-presets";
import type { BallPreset } from "@/vendor/crystalized-ball/CrystalizedBall";
import { readCompanionTune } from "./companion-tune";

export type EffectValue = number | boolean | string | string[];
export type EffectConfig = Record<string, EffectValue>;

interface FieldBase {
  id: string;
  label: string;
}
interface RangeField extends FieldBase {
  type: "range";
  min: number;
  max: number;
  step: number;
  default: number;
}
interface ToggleField extends FieldBase {
  type: "toggle";
  default: boolean;
}
interface SelectField extends FieldBase {
  type: "select";
  options: { id: string; label: string }[];
  default: string;
}
interface ColorField extends FieldBase {
  type: "color";
  default: string;
}
interface ColorsField extends FieldBase {
  type: "colors";
  min: number;
  max: number;
  default: string[];
}
export type EffectField = RangeField | ToggleField | SelectField | ColorField | ColorsField;

export interface EffectPreset {
  id: string;
  label: string;
  /** What the chip shows: one dot per color. */
  swatch: string[];
  values: EffectConfig;
}

export interface CompanionEffect {
  id: string;
  label: string;
  /** The appearance key holding this effect's own settings, as JSON with only what differs from its preset. */
  storageKey: AppearanceKey;
  /** Older keys this effect was set with before it had its own JSON, still read underneath it (and cleared on reset). */
  legacyKeys?: AppearanceKey[];
  readLegacy?: (values: Record<string, string | number>) => EffectConfig;
  presets: EffectPreset[];
  defaultPreset: string;
  fields: EffectField[];
}

// The ball's presets, minus what the bubble always keeps small (particles, fill): those stay on the effect's defaults.
const BALL_PRESET_LABELS: Record<BallPreset, string> = {
  plasma: "Plasma",
  aurora: "Aurora",
  nebula: "Nebulosa",
  ember: "Brasa",
  frost: "Escarcha",
  solar: "Solar",
  eclipse: "Eclipse",
  abyss: "Abismo",
};
const ballPresets = (Object.keys(BALL_PRESETS) as BallPreset[]).map((id): EffectPreset => {
  const { particleCount: _particles, fill: _fill, ...values } = BALL_PRESETS[id];
  return { id, label: BALL_PRESET_LABELS[id], swatch: [values.color], values };
});
const PLASMA = BALL_PRESETS.plasma;

const CRYSTAL: CompanionEffect = {
  id: "crystal",
  label: "Esfera cristalina",
  storageKey: "mochiCompanionCrystal",
  legacyKeys: ["mochiCompanionPreset", "mochiCompanionTune"],
  // Before: «Estilo» (mochiCompanionPreset) and «Personalizar la esfera» (mochiCompanionTune, its glow as a 0.7 boost).
  readLegacy: (values) => {
    const { glowBoost, ...tune } = readCompanionTune(values.mochiCompanionTune);
    const legacy: EffectConfig = Object.fromEntries(Object.entries(tune).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== ""));
    if (values.mochiCompanionPreset) legacy.preset = String(values.mochiCompanionPreset);
    if (typeof glowBoost === "number") legacy.glow = (glowBoost / 0.7) * PLASMA.glow;
    return legacy;
  },
  presets: ballPresets,
  defaultPreset: "plasma",
  fields: [
    { id: "color", label: "Color", type: "color", default: PLASMA.color },
    { id: "speed", label: "Velocidad", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "strands", label: "Hebras", type: "range", min: 1, max: 8, step: 1, default: PLASMA.strands },
    { id: "crackle", label: "Chisporroteo", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.crackle },
    { id: "flares", label: "Destellos", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.flares },
    { id: "glow", label: "Brillo", type: "range", min: 0, max: 2, step: 0.05, default: PLASMA.glow },
    { id: "sparks", label: "Chispas", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.sparks },
    { id: "haze", label: "Bruma", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.haze },
    { id: "particleCount", label: "Partículas", type: "range", min: 500, max: 12000, step: 100, default: 2600 },
    { id: "fill", label: "Relleno", type: "range", min: 0.1, max: 1, step: 0.02, default: 0.78 },
    { id: "dustSpeed", label: "Velocidad del polvo", type: "range", min: 0, max: 3, step: 0.05, default: PLASMA.dustSpeed },
    { id: "depth", label: "Profundidad", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.depth },
    { id: "sway", label: "Vaivén", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.sway },
    { id: "twinkle", label: "Titileo", type: "range", min: 0, max: 1, step: 0.05, default: PLASMA.twinkle },
    {
      id: "motion",
      label: "Movimiento",
      type: "select",
      options: [
        { id: "rise", label: "Sube" },
        { id: "fall", label: "Cae" },
        { id: "drift", label: "Deriva" },
        { id: "orbit", label: "Órbita" },
      ],
      default: PLASMA.motion,
    },
    {
      id: "particleShape",
      label: "Forma del polvo",
      type: "select",
      options: [
        { id: "square", label: "Cuadrada" },
        { id: "round", label: "Redonda" },
      ],
      default: PLASMA.particleShape,
    },
    { id: "interactive", label: "Sigue al mouse", type: "toggle", default: true },
    { id: "hoverStrength", label: "Fuerza del mouse", type: "range", min: 0, max: 1, step: 0.05, default: 0.8 },
  ],
};

// «Aurora» is the effect as it came; the other two only swap its colors and a little of its shape.
const THREADS_AURORA: EffectConfig = { colors: ["#5227FF", "#FF9FFC"], coreColor: "#FFFFFF" };
const THREADS: CompanionEffect = {
  id: "threads",
  label: "Hilos",
  storageKey: "mochiCompanionThreads",
  presets: [
    { id: "aurora", label: "Aurora", swatch: ["#5227FF", "#FF9FFC"], values: THREADS_AURORA },
    { id: "ember", label: "Brasa", swatch: ["#FF4D00", "#FFB547"], values: { colors: ["#FF4D00", "#FFB547"], coreColor: "#FFF3E0", threadCount: 8, spread: 0.24 } },
    { id: "frost", label: "Escarcha", swatch: ["#00C2FF", "#B5F5FF"], values: { colors: ["#00C2FF", "#B5F5FF"], coreColor: "#FFFFFF", threadCount: 5, glow: 0.03, shimmer: true } },
  ],
  defaultPreset: "aurora",
  fields: [
    { id: "colors", label: "Colores", type: "colors", min: 1, max: 6, default: ["#5227FF", "#FF9FFC"] },
    { id: "coreColor", label: "Núcleo", type: "color", default: "#FFFFFF" },
    { id: "threadCount", label: "Hilos", type: "range", min: 1, max: 24, step: 1, default: 6 },
    { id: "speed", label: "Velocidad", type: "range", min: 0, max: 2, step: 0.01, default: 0.2 },
    { id: "frequency", label: "Frecuencia", type: "range", min: 0, max: 20, step: 0.1, default: 5 },
    { id: "spread", label: "Apertura", type: "range", min: 0, max: 1, step: 0.01, default: 0.18 },
    { id: "taper", label: "Afinado", type: "range", min: 0, max: 2, step: 0.05, default: 1 },
    { id: "position", label: "Posición", type: "range", min: 0, max: 1, step: 0.01, default: 0.5 },
    { id: "pinch", label: "Pellizco", type: "range", min: 0, max: 1, step: 0.01, default: 0.5 },
    { id: "nodes", label: "Nodos", type: "range", min: 1, max: 6, step: 1, default: 1 },
    { id: "angle", label: "Ángulo", type: "range", min: -180, max: 180, step: 1, default: 0 },
    { id: "glow", label: "Resplandor", type: "range", min: 0, max: 0.2, step: 0.005, default: 0.02 },
    { id: "falloff", label: "Caída", type: "range", min: 0.05, max: 2, step: 0.05, default: 0.6 },
    { id: "thickness", label: "Grosor", type: "range", min: 0.05, max: 4, step: 0.05, default: 1.1 },
    { id: "brightness", label: "Brillo", type: "range", min: 0, max: 2, step: 0.05, default: 0.6 },
    { id: "opacity", label: "Opacidad", type: "range", min: 0, max: 1, step: 0.05, default: 1 },
    { id: "depth", label: "Profundidad", type: "range", min: 0, max: 1, step: 0.05, default: 0 },
    { id: "pulses", label: "Pulsos", type: "range", min: 0, max: 2, step: 0.05, default: 0 },
    { id: "fade", label: "Desvanecer bordes", type: "range", min: 0, max: 1, step: 0.05, default: 0 },
    { id: "grain", label: "Grano", type: "range", min: 0, max: 0.5, step: 0.01, default: 0.05 },
    { id: "mouseStrength", label: "Fuerza del mouse", type: "range", min: 0, max: 1, step: 0.05, default: 0.5 },
    { id: "mirror", label: "Espejo", type: "toggle", default: true },
    { id: "shimmer", label: "Reflejo", type: "toggle", default: false },
    { id: "intro", label: "Entrada animada", type: "toggle", default: true },
    { id: "mouseInteraction", label: "Sigue al mouse", type: "toggle", default: true },
    { id: "pulseOnClick", label: "Pulso al hacer clic", type: "toggle", default: true },
    { id: "lightMode", label: "Modo claro", type: "toggle", default: false },
    { id: "paused", label: "En pausa", type: "toggle", default: false },
  ],
};

// «Violeta» is the effect as it came; the others swap its two colors and a little of its band.
const AURORA: CompanionEffect = {
  id: "aurora",
  label: "Aurora suave",
  storageKey: "mochiCompanionAurora",
  presets: [
    { id: "violet", label: "Violeta", swatch: ["#f7f7f7", "#e100ff"], values: { color1: "#f7f7f7", color2: "#e100ff" } },
    { id: "boreal", label: "Boreal", swatch: ["#5CFFC8", "#3F7BFF"], values: { color1: "#5CFFC8", color2: "#3F7BFF", spectrum: 0.4 } },
    { id: "sunset", label: "Atardecer", swatch: ["#FFD36E", "#FF4D6D"], values: { color1: "#FFD36E", color2: "#FF4D6D", spectrum: 0.5, bandSpread: 1.2 } },
    { id: "mono", label: "Mono", swatch: ["#ffffff", "#9ca3af"], values: { color1: "#ffffff", color2: "#9ca3af", spectrum: 0 } },
  ],
  defaultPreset: "violet",
  fields: [
    { id: "color1", label: "Color 1", type: "color", default: "#f7f7f7" },
    { id: "color2", label: "Color 2", type: "color", default: "#e100ff" },
    { id: "speed", label: "Velocidad", type: "range", min: 0, max: 3, step: 0.05, default: 0.6 },
    { id: "scale", label: "Escala", type: "range", min: 0.2, max: 4, step: 0.05, default: 1.5 },
    { id: "brightness", label: "Brillo", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "bandHeight", label: "Altura de la banda", type: "range", min: 0, max: 1, step: 0.01, default: 0.5 },
    { id: "bandSpread", label: "Ancho de la banda", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "spectrum", label: "Espectro", type: "range", min: 0, max: 1, step: 0.05, default: 1 },
    { id: "colorSpeed", label: "Velocidad del color", type: "range", min: 0, max: 4, step: 0.05, default: 1 },
    { id: "noiseFrequency", label: "Frecuencia del ruido", type: "range", min: 0.2, max: 8, step: 0.1, default: 2.5 },
    { id: "noiseAmplitude", label: "Amplitud del ruido", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "octaveDecay", label: "Detalle", type: "range", min: 0, max: 1, step: 0.05, default: 0.1 },
    { id: "layerOffset", label: "Desfase de capas", type: "range", min: 0, max: 5, step: 0.1, default: 0 },
    { id: "tilt", label: "Inclinación", type: "range", min: -90, max: 90, step: 1, default: 0 },
    { id: "mouseInfluence", label: "Fuerza del mouse", type: "range", min: 0, max: 1, step: 0.05, default: 0.25 },
    { id: "enableMouseInteraction", label: "Sigue al mouse", type: "toggle", default: true },
    { id: "clickPulse", label: "Pulso al hacer clic", type: "toggle", default: true },
    { id: "intro", label: "Entrada animada", type: "toggle", default: true },
    { id: "lightMode", label: "Modo claro", type: "toggle", default: false },
  ],
};

// «Siri» is the orb as it came; the others swap its three colors.
const ORB: CompanionEffect = {
  id: "orb",
  label: "Orbe",
  storageKey: "mochiCompanionOrb",
  presets: [
    { id: "siri", label: "Siri", swatch: ["#9c43fe", "#4cc2e9", "#101499"], values: { colors: ["#9c43fe", "#4cc2e9", "#101499"] } },
    { id: "rose", label: "Rosa", swatch: ["#F25BD0", "#FFB3E6", "#4A0A3A"], values: { colors: ["#F25BD0", "#FFB3E6", "#4A0A3A"] } },
    { id: "emerald", label: "Esmeralda", swatch: ["#22C55E", "#5CFFC8", "#063A2A"], values: { colors: ["#22C55E", "#5CFFC8", "#063A2A"] } },
    { id: "fire", label: "Fuego", swatch: ["#FF4D00", "#FFD36E", "#3A0A00"], values: { colors: ["#FF4D00", "#FFD36E", "#3A0A00"] } },
  ],
  defaultPreset: "siri",
  fields: [
    { id: "colors", label: "Colores", type: "colors", min: 3, max: 3, default: ["#9c43fe", "#4cc2e9", "#101499"] },
    { id: "hue", label: "Tono", type: "range", min: -180, max: 180, step: 1, default: 0 },
    { id: "speed", label: "Velocidad", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "size", label: "Tamaño", type: "range", min: 0.4, max: 1.4, step: 0.02, default: 1 },
    { id: "glow", label: "Resplandor", type: "range", min: 0.1, max: 5, step: 0.05, default: 1 },
    { id: "bleed", label: "Difusión", type: "range", min: 0, max: 4, step: 0.05, default: 1 },
    { id: "wobble", label: "Ondulación", type: "range", min: 0, max: 4, step: 0.05, default: 1 },
    { id: "highlight", label: "Reflejo", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "trail", label: "Estela", type: "range", min: 0, max: 3, step: 0.05, default: 1 },
    { id: "tiltX", label: "Inclinación X", type: "range", min: -70, max: 70, step: 1, default: 0 },
    { id: "tiltY", label: "Inclinación Y", type: "range", min: -70, max: 70, step: 1, default: 0 },
    { id: "hoverIntensity", label: "Fuerza del mouse", type: "range", min: 0, max: 2, step: 0.05, default: 1 },
    { id: "rotateOnHover", label: "Gira con el mouse", type: "toggle", default: true },
    { id: "followCursor", label: "Sigue al mouse", type: "toggle", default: true },
    { id: "clickPulse", label: "Pulso al hacer clic", type: "toggle", default: true },
    { id: "intro", label: "Entrada animada", type: "toggle", default: true },
  ],
};

export const COMPANION_EFFECTS = { crystal: CRYSTAL, threads: THREADS, aurora: AURORA, orb: ORB };

export const companionEffect = (id: string): CompanionEffect | undefined => (id in COMPANION_EFFECTS ? COMPANION_EFFECTS[id as keyof typeof COMPANION_EFFECTS] : undefined);

// What the user changed for one effect (its preset and every value moved since), straight from its stored JSON.
export const readEffectChanges = (values: Record<string, string | number>, effect: CompanionEffect): EffectConfig => {
  const legacy = effect.readLegacy?.(values) ?? {};
  try {
    const parsed: unknown = JSON.parse(String(values[effect.storageKey] || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ...legacy, ...(parsed as EffectConfig) } : legacy;
  } catch {
    return legacy;
  }
};

export const effectPresetId = (values: Record<string, string | number>, effect: CompanionEffect, changes = readEffectChanges(values, effect)) => {
  const id = String(changes.preset ?? effect.defaultPreset);
  return effect.presets.some((preset) => preset.id === id) ? id : effect.defaultPreset;
};

// Every appearance key an effect reads, so a component can subscribe to just those.
export const effectKeys = (effect: CompanionEffect): AppearanceKey[] => [effect.storageKey, ...(effect.legacyKeys ?? [])];

// Everything the effect draws with: its defaults, then its preset, then what the user moved.
export const readEffectConfig = (values: Record<string, string | number>, effect: CompanionEffect): EffectConfig => {
  const changes = readEffectChanges(values, effect);
  const preset = effect.presets.find((item) => item.id === effectPresetId(values, effect, changes));
  const defaults = Object.fromEntries(effect.fields.map((field) => [field.id, field.default]));
  const config: EffectConfig = { ...defaults, ...preset?.values };
  for (const field of effect.fields) {
    const value = changes[field.id];
    if (value === undefined) continue;
    const isValid = field.type === "colors" ? Array.isArray(value) : typeof value === typeof field.default;
    if (isValid) config[field.id] = value;
  }
  return config;
};

export const configNumber = (config: EffectConfig, id: string) => (typeof config[id] === "number" ? config[id] : 0);
export const configText = (config: EffectConfig, id: string) => (typeof config[id] === "string" ? config[id] : "");
export const configFlag = (config: EffectConfig, id: string) => config[id] === true;
export const configColors = (config: EffectConfig, id: string) => (Array.isArray(config[id]) ? config[id] : []);
