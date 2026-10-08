import type { FeralPreset, FeralRecipe } from "@/components/composer/feral-gradient";
import { FLUENT_EXPORT_HEIGHT_PX, FLUENT_EXPORT_WIDTH_PX, FLUENT_START_TIME } from "./fluent-constants";

export interface FluentSlider {
  key: string;
  label: string;
  min: number;
  max: number;
  // "params": inside the type's own settings; "recipe": a top-level field of the recipe.
  scope: "params" | "recipe";
}

// Where each type keeps its own settings inside a preset.
const PARAMS_KEY: Record<string, string> = {
  FLOW: "flow",
  SKY: "flow",
  AURORA: "flow",
  SILK: "silk",
  STRIPE: "stripe",
  BARS: "bars",
  COLS: "bars",
  PRISM: "bars",
  PRISM2: "bars",
  RING: "ring",
  CNOISE: "cnoise",
  SMESH: "smesh",
  WATERCOLOR: "watercolor",
};

export const ANIMATED_TYPES = new Set(["FLOW", "SKY", "AURORA", "SILK", "WATERCOLOR", "STRIPE", "RETRO", "BARS", "COLS", "PRISM", "PRISM2", "PIXEL", "GLASSY", "LINE", "GLOW"]);
// PRISM is the older take on PRISM2: the engine keeps it for old recipes only.
export const HIDDEN_TYPES = new Set(["PRISM"]);

const RANGE = { min: 0, max: 100 };
const params = (key: string, label: string, min = RANGE.min, max = RANGE.max): FluentSlider => ({ key, label, min, max, scope: "params" });
const field = (key: string, label: string, min = RANGE.min, max = RANGE.max): FluentSlider => ({ key, label, min, max, scope: "recipe" });
const FLOW_SLIDERS = [params("scale", "Escala"), params("distortion", "Distorsión"), params("swirl", "Remolino")];
const BAR_SLIDERS = [params("count", "Cantidad", 2, 26), params("gap", "Separación", -50, 90)];
const SIZE_SLIDER = [field("size", "Escala")];

export const FLUENT_SLIDERS: Record<string, FluentSlider[]> = {
  FLOW: FLOW_SLIDERS,
  SKY: FLOW_SLIDERS,
  AURORA: [params("scale", "Escala"), params("distortion", "Pliegue"), params("swirl", "Deriva")],
  SILK: [params("angle", "Ángulo", 0, 360), params("warp", "Caída"), params("streak", "Tensión"), params("sheen", "Brillo"), params("folds", "Pliegues", 2, 16), params("seed", "Semilla", 0, 200)],
  STRIPE: [params("angle", "Ángulo", 0, 180), params("softness", "Suavidad"), params("wave", "Onda")],
  BARS: BAR_SLIDERS,
  COLS: BAR_SLIDERS,
  PRISM2: [params("count", "Facetas", 3, 16)],
  CNOISE: [params("angle", "Ángulo", 0, 360), params("stretch", "Estiramiento"), params("spread", "Apertura")],
  RING: [params("count", "Anillos", 5, 24), params("melt", "Fundido"), params("glow", "Brillo"), params("sweep", "Barrido")],
  SMESH: [params("positions", "Posición"), params("mixing", "Mezcla"), params("rotation", "Rotación", 0, 360)],
  PIXEL: [field("size", "Escala"), field("rings", "Escalones", 2, 30), field("weave", "Ruido")],
  GLASSY: [field("size", "Escala"), field("cover", "Cobertura"), field("refract", "Refracción"), field("warp", "Curvatura", -100, 100)],
  BALLS: SIZE_SLIDER,
  BEEHIVE: SIZE_SLIDER,
  GLINT: [field("size", "Brillos")],
  MIST: [field("size", "Capas")],
};

// A preset of the engine's catalog, laid over its type's default, as a recipe the engine (and its export) can paint.
export const recipeFromPreset = (type: string, preset: FeralPreset, fallback: FeralPreset | undefined): FeralRecipe => {
  const merged: Record<string, unknown> = { ...fallback, ...preset };
  const paramsKey = PARAMS_KEY[type];
  const value = <Value>(key: string, otherwise: Value) => (merged[key] ?? otherwise) as Value;
  return {
    version: 1,
    name: String(merged.e ?? type),
    type,
    animated: ANIMATED_TYPES.has(type) || type === "MIST",
    width: FLUENT_EXPORT_WIDTH_PX,
    height: FLUENT_EXPORT_HEIGHT_PX,
    aspect: FLUENT_EXPORT_WIDTH_PX / FLUENT_EXPORT_HEIGHT_PX,
    speed: value("speed", 30),
    startT: FLUENT_START_TIME,
    blur: 0,
    fieldBlur: 0,
    grain: value("grain", 0),
    stops: [...preset.stops],
    divs: value("divs", null),
    mesh: value("mesh", null),
    params: paramsKey ? value(paramsKey, null) : null,
    size: value("scale", 50),
    hexStyle: value("hexStyle", "hive"),
    ballStyle: value("ballStyle", "convex"),
    glintHorizon: value("glintHorizon", 0.44),
    city: value("city", null),
    pixelStyle: value("pixelStyle", "quilt"),
    cover: value("cover", 50),
    rings: value("rings", 12),
    weave: value("weave", 20),
    cube: value("cube", null),
    shapeForm: value("shapeForm", null),
    shapeSoften: value("soften", 0),
    mist: value("mist", null),
    lines: value("lines", []),
    tile: value("tile", "square"),
    warp: value("warp", 0),
    refract: value("refract", 50),
  };
};

export interface FluentCategory {
  id: string;
  label: string;
  types: string[];
}

export const FLUENT_CATEGORIES: FluentCategory[] = [
  { id: "popular", label: "Populares", types: ["FLOW", "SKY", "AURORA", "WATERCOLOR", "AIR", "SHAPES", "GLOW", "BARS", "PRISM2"] },
  { id: "fields", label: "Campos", types: ["FLOW", "SKY", "AURORA", "SILK", "WATERCOLOR", "AIR", "SMESH", "RETRO", "IOS", "CNOISE"] },
  { id: "strips", label: "Franjas", types: ["LINEAR", "STRIPE", "BARS", "COLS", "PRISM2", "WAVE", "LINE"] },
  { id: "objects", label: "Objetos", types: ["GLOW", "GLASSY", "RING", "PIXEL", "CUBE", "BEEHIVE", "BALLS", "CIRCLE", "ANGULAR"] },
  { id: "scenes", label: "Escenas", types: ["SHAPES", "GLINT", "MIST", "SKYLINE", "ARCH"] },
];

// Even split points between n colours (what the engine assumes when a recipe has no divs of its own).
export const evenDivs = (count: number) => Array.from({ length: Math.max(0, count - 1) }, (_, index) => (index + 1) / count);
