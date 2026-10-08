import { useEffect, useRef, useState } from "react";
import type { FeralPreset, FeralRecipe } from "@/components/composer/feral-gradient";
import { notify } from "@/components/notify/notify";
import { log } from "@/utils/log";
import { readStoredJson } from "@/utils/read-stored-json";
import { FluentBand } from "./fluent-band";
import { FluentCategoryIcon } from "./fluent-category-icon";
import { addGrain, GRAIN_TEXTURE } from "./fluent-color";
import { FluentColorList } from "./fluent-color-list";
import { FluentImagePanel } from "./fluent-image-panel";
import { FluentContrastGrid, FluentSpotRings } from "./fluent-stage-overlays";
import { randomSpots, spotsOf } from "./fluent-spots";
import { DEFAULT_FLUENT_TEXT, drawFluentText, type FluentText } from "./fluent-text";
import { FluentTextPanel } from "./fluent-text-panel";
import {
  FLUENT_ANIMATED_PREVIEW_PX,
  FLUENT_FORMATS,
  FLUENT_MAX_FRAME_SECONDS,
  FLUENT_RECIPE_PATTERN,
  FLUENT_SAVED_STORAGE_KEY,
  FLUENT_SHARE_HASH_KEY,
  FLUENT_SOFTEN_MAX_PX,
  FLUENT_SPOT_TYPES,
  FLUENT_START_TIME,
  FLUENT_STATIC_PREVIEW_PX,
  FLUENT_TIME_RATE,
  FLUENT_VIDEO_BITS_PER_SECOND,
  FLUENT_VIDEO_FPS,
  FLUENT_VIDEO_SECONDS,
  FLUENT_VIDEO_WIDTH_PX,
  type FluentFormatId,
} from "./fluent-constants";
import { evenDivs, FLUENT_CATEGORIES, FLUENT_SLIDERS, HIDDEN_TYPES, recipeFromPreset } from "./fluent-presets";

interface Engine {
  paintRecipe: (canvas: HTMLCanvasElement, recipe: FeralRecipe, time?: number) => void;
  presetsByType: Record<string, FeralPreset[]>;
  defaultsByType: Record<string, FeralPreset>;
  typeLabels: Record<string, string>;
  flowSpotAt: (index: number, time: number) => [number, number];
}

interface SavedGradient {
  id: string;
  recipe: FeralRecipe;
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

type Spot = [number, number];

const FIRST_TYPE = "FLOW";
const PANEL_TABS = [
  { id: "design", label: "Diseño" },
  { id: "text", label: "Texto" },
  { id: "image", label: "Imagen" },
] as const;
type PanelTab = (typeof PANEL_TABS)[number]["id"];

const SHORTCUTS = [
  { key: "R", label: "Sorpréndeme" },
  { key: "S", label: "Copiar enlace" },
  { key: "E", label: "Exportar" },
  { key: "T", label: "Mostrar u ocultar etiquetas" },
  { key: "C", label: "Revisar contraste" },
  { key: "F", label: "Pantalla completa" },
  { key: "?", label: "Esta lista" },
];

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
};

const slugOf = (name: string) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "gradiente";

const presetsOf = (engine: Engine, type: string) => engine.presetsByType[type] ?? (engine.defaultsByType[type] ? [engine.defaultsByType[type]] : []);

const encodeRecipe = (recipe: FeralRecipe) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(recipe))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const decodeRecipe = (value: string): FeralRecipe | null => {
  try {
    const bytes = Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed.type === "string" && Array.isArray(parsed.stops) ? parsed : null;
  } catch {
    return null;
  }
};

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

// A preset's colours as a quartered disc, like a paint chip.
const Swatch = ({ stops }: { stops: string[] }) => {
  const colors = [0, 1, 2, 3].map((index) => stops[Math.round((index * (stops.length - 1)) / 3)] ?? stops[0] ?? "#000");
  return <span className="fl-swatch" style={{ background: `conic-gradient(${colors[0]} 0 25%, ${colors[1]} 0 50%, ${colors[3]} 0 75%, ${colors[2]} 0)` }} aria-hidden="true" />;
};

const Slider = ({ label, value, min, max, unit = "", onChange }: SliderProps) => (
  <label className="fl-slider" style={{ "--fill": `${((value - min) / Math.max(1, max - min)) * 100}%` } as React.CSSProperties}>
    <span>{label}</span>
    <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    <em>
      {value}
      {unit}
    </em>
  </label>
);

// «Fluent»: the whole catalog of the gradient engine exported from FeralUI (composer/feral-gradient.js) — every type
// and its variants — to tweak and export. The interface is ours; the engine only paints a recipe at a moment in time.
export const FluentView = () => {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [categoryId, setCategoryId] = useState(FLUENT_CATEGORIES[0]?.id ?? "popular");
  const [typeId, setTypeId] = useState(FIRST_TYPE);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<FeralRecipe | null>(null);
  const [saved, setSaved] = useState<SavedGradient[]>(() => readStoredJson<SavedGradient[]>(FLUENT_SAVED_STORAGE_KEY, []));
  const [openMenu, setOpenMenu] = useState<"export" | "format" | "shortcuts" | null>(null);
  const [panelTab, setPanelTab] = useState<PanelTab>("design");
  const [text, setText] = useState<FluentText>(DEFAULT_FLUENT_TEXT);
  const [isTagged, setIsTagged] = useState(true);
  const [isContrast, setIsContrast] = useState(false);
  const [formatId, setFormatId] = useState<FluentFormatId>("free");
  const [isRecording, setIsRecording] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef(FLUENT_START_TIME);

  useEffect(() => {
    let isCurrent = true;
    void import("@/components/composer/feral-gradient").then((loaded) => {
      if (isCurrent) setEngine(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FLUENT_SAVED_STORAGE_KEY, JSON.stringify(saved));
    } catch {}
  }, [saved]);

  const choose = (type: string, preset: FeralPreset | undefined) => {
    if (!engine || !preset) return;
    setTypeId(type);
    setVariantId(preset.id);
    setRecipe(recipeFromPreset(type, preset, engine.defaultsByType[type]));
  };

  const open = (next: FeralRecipe) => {
    setTypeId(next.type);
    setVariantId(null);
    setRecipe(next);
  };

  // A shared link (#g=…) opens exactly that gradient; otherwise the first Flow.
  useEffect(() => {
    if (!engine || recipe) return;
    const shared = new URLSearchParams(location.hash.slice(1)).get(FLUENT_SHARE_HASH_KEY);
    const decoded = shared ? decodeRecipe(shared) : null;
    if (decoded) open(decoded);
    else choose(FIRST_TYPE, presetsOf(engine, FIRST_TYPE)[0]);
  }, [engine]);

  // Animated types repaint every frame at a small size (the engine draws on the CPU); still ones once, sharp.
  const speed = Number(recipe?.speed ?? 0);
  useEffect(() => {
    if (!canvas || !engine || !recipe) return;
    const isAnimated = Boolean(recipe.animated);
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const scale = Math.min(1, (isAnimated ? FLUENT_ANIMATED_PREVIEW_PX : FLUENT_STATIC_PREVIEW_PX) / Math.max(1, width));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
    };
    resize();
    const isMoving = isAnimated && speed > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      if (last) timeRef.current += (speed / 100) * FLUENT_TIME_RATE * Math.min(FLUENT_MAX_FRAME_SECONDS, (now - last) / 1000);
      last = now;
      try {
        engine.paintRecipe(canvas, recipe, timeRef.current);
      } catch (error) {
        log("warn", "fluent", "no se pudo pintar", { type: recipe.type, error: error instanceof Error ? error.message : String(error) });
        return;
      }
      if (isMoving) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => {
      resize();
      if (!isMoving) engine.paintRecipe(canvas, recipe, timeRef.current);
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [engine, recipe, speed, canvas]);

  const edit = (patch: Partial<FeralRecipe>) => {
    setRecipe((current) => (current ? { ...current, ...patch } : current));
    setVariantId(null);
  };
  const stops = recipe?.stops ?? [];
  const divs = Array.isArray(recipe?.divs) && (recipe.divs as number[]).length === stops.length - 1 ? (recipe.divs as number[]) : evenDivs(stops.length);
  const recipeParams = (recipe?.params ?? {}) as Record<string, unknown>;
  const mesh = Array.isArray(recipe?.mesh) ? (recipe.mesh as Spot[]) : null;
  const soften = Number(recipe?.fieldBlur ?? 0);
  const grain = Number(recipe?.grain ?? 0);
  const format = FLUENT_FORMATS.find((candidate) => candidate.id === formatId) ?? FLUENT_FORMATS[0];
  const hasSpots = FLUENT_SPOT_TYPES.has(typeId);
  const spots = engine && recipe && hasSpots ? spotsOf(typeId, stops, mesh, Number(recipeParams.scale ?? 50), engine.flowSpotAt) : [];

  const moveSpot = (index: number, spot: Spot) => edit({ mesh: spots.map((current, spotIndex) => (spotIndex === index ? spot : current)) });

  const moveColor = (from: number, to: number) => {
    const reorder = <Item,>(items: Item[]) => {
      const next = [...items];
      const [movedItem] = next.splice(from, 1);
      if (movedItem !== undefined) next.splice(to, 0, movedItem);
      return next;
    };
    edit({ stops: reorder(stops), ...(mesh ? { mesh: reorder(mesh) } : {}) });
  };

  // The recipe as exported: locked to the chosen shape, so the React component and the PNG match the preview.
  const exportRecipe = (): FeralRecipe | null => (recipe ? { ...recipe, width: format.width, height: format.height, aspect: format.width / format.height } : null);

  // The engine paints only the field; soften and grain go on top here, as the exported component does with CSS.
  const paintExport = (target: HTMLCanvasElement, time: number) => {
    const source = exportRecipe();
    const context = target.getContext("2d", { willReadFrequently: true });
    if (!engine || !source || !context) return;
    const field = Object.assign(document.createElement("canvas"), { width: target.width, height: target.height });
    engine.paintRecipe(field, source, time);
    const previewWidth = previewRef.current?.getBoundingClientRect().width || target.width;
    const blur = soften * (target.width / previewWidth);
    const zoom = 1 + soften / 200;
    context.save();
    if (blur > 0) context.filter = `blur(${blur}px)`;
    context.drawImage(field, (target.width * (1 - zoom)) / 2, (target.height * (1 - zoom)) / 2, target.width * zoom, target.height * zoom);
    context.restore();
    addGrain(context, target.width, target.height, grain);
    drawFluentText(context, text, target.width, target.height);
  };

  const exportPng = () => {
    if (!recipe) return;
    const target = Object.assign(document.createElement("canvas"), { width: format.width, height: format.height });
    paintExport(target, timeRef.current);
    target.toBlob((blob) => blob && download(blob, `${slugOf(String(recipe.name))}.png`), "image/png");
    log("info", "fluent", "png exportado", { type: recipe.type, format: format.id });
  };

  // A few seconds of the animation, recorded from an off-screen canvas painted at the preview's pace.
  const exportVideo = () => {
    if (!recipe || isRecording) return;
    const height = Math.round((FLUENT_VIDEO_WIDTH_PX * format.height) / format.width / 2) * 2;
    const target = Object.assign(document.createElement("canvas"), { width: FLUENT_VIDEO_WIDTH_PX, height });
    const mimeType = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "video/webm";
    const recorder = new MediaRecorder(target.captureStream(FLUENT_VIDEO_FPS), { mimeType, videoBitsPerSecond: FLUENT_VIDEO_BITS_PER_SECOND });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => {
      setIsRecording(false);
      download(new Blob(chunks, { type: mimeType }), `${slugOf(String(recipe.name))}.${mimeType.startsWith("video/mp4") ? "mp4" : "webm"}`);
      log("info", "fluent", "video exportado", { type: recipe.type, mimeType });
    };
    setIsRecording(true);
    let time = timeRef.current;
    const startedAt = performance.now();
    let last = startedAt;
    const step = (now: number) => {
      time += (speed / 100) * FLUENT_TIME_RATE * ((now - last) / 1000);
      last = now;
      paintExport(target, time);
      if (now - startedAt < FLUENT_VIDEO_SECONDS * 1000) requestAnimationFrame(step);
      else recorder.stop();
    };
    recorder.start();
    requestAnimationFrame(step);
  };

  // The same engine file, with this recipe in place of the one it was exported with: a drop-in React component.
  const exportReact = async () => {
    const source = exportRecipe();
    if (!source) return;
    try {
      const { default: engineSource } = await import("@/components/composer/feral-gradient.js?raw");
      download(new Blob([engineSource.replace(FLUENT_RECIPE_PATTERN, `var ee=${JSON.stringify(source)};`)], { type: "text/javascript" }), `${slugOf(String(source.name))}.jsx`);
      log("info", "fluent", "componente exportado", { type: source.type });
    } catch (error) {
      log("warn", "fluent", "no se pudo exportar", { error: error instanceof Error ? error.message : String(error) });
      notify({ kind: "error", title: "No se pudo exportar el componente" });
    }
  };

  const share = async () => {
    if (!recipe) return;
    const url = `${location.origin}${location.pathname}#${FLUENT_SHARE_HASH_KEY}=${encodeRecipe(recipe)}`;
    history.replaceState(history.state, "", url);
    try {
      await navigator.clipboard.writeText(url);
      notify({ kind: "info", title: "Enlace copiado", body: "Abre exactamente este gradiente." });
    } catch {
      notify({ kind: "error", title: "No se pudo copiar el enlace" });
    }
  };

  const shuffleVariant = () => {
    if (!engine) return;
    const variants = presetsOf(engine, typeId);
    choose(typeId, variants[Math.floor(Math.random() * variants.length)]);
  };

  // Any type, wearing one of its own presets.
  const surprise = () => {
    if (!engine) return;
    const types = [...new Set(FLUENT_CATEGORIES.flatMap((candidate) => candidate.types))].filter((type) => engine.typeLabels[type] && !HIDDEN_TYPES.has(type));
    const type = types[Math.floor(Math.random() * types.length)] ?? FIRST_TYPE;
    const variants = presetsOf(engine, type);
    const isInCategory = FLUENT_CATEGORIES.find((candidate) => candidate.id === categoryId)?.types.includes(type);
    const homeCategory = FLUENT_CATEGORIES.find((candidate) => candidate.types.includes(type));
    if (!isInCategory && homeCategory) setCategoryId(homeCategory.id);
    choose(type, variants[Math.floor(Math.random() * variants.length)]);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void previewRef.current?.requestFullscreen();
  };

  const toggleMenu = (menu: "export" | "format" | "shortcuts") => setOpenMenu((current) => (current === menu ? null : menu));

  const shortcutsRef = useRef<Record<string, () => void>>({});
  shortcutsRef.current = {
    r: surprise,
    s: () => void share(),
    e: () => toggleMenu("export"),
    t: () => setIsTagged((current) => !current),
    c: () => setIsContrast((current) => !current),
    f: toggleFullscreen,
    "?": () => toggleMenu("shortcuts"),
    escape: () => setOpenMenu(null),
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const action = shortcutsRef.current[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const category = FLUENT_CATEGORIES.find((candidate) => candidate.id === categoryId) ?? FLUENT_CATEGORIES[0];
  const variants = engine ? presetsOf(engine, typeId) : [];
  const sliders = FLUENT_SLIDERS[typeId] ?? [];
  const typeLabel = engine?.typeLabels[typeId] ?? typeId;

  return (
    <section className="fl-view">
      <aside className="fl-panel" aria-label="Diseño del gradiente">
        <div className="fl-segments" role="tablist" aria-label="Panel">
          {PANEL_TABS.map((tab) => (
            <button key={tab.id} type="button" role="tab" aria-selected={tab.id === panelTab} className="fl-segment" onClick={() => setPanelTab(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
        {panelTab === "text" ? <FluentTextPanel text={text} onChange={(patch) => setText((current) => ({ ...current, ...patch }))} /> : null}
        {panelTab === "image" ? (
          <FluentImagePanel
            onUse={(nextStops) => {
              edit({ stops: nextStops, divs: null, mesh: null });
              setPanelTab("design");
            }}
          />
        ) : null}
        {panelTab === "design" ? (
          <>
            <div className="fl-section">
              <h2 className="fl-heading">Tipo</h2>
              <div className="fl-types">
                <div className="fl-tabs" role="tablist" aria-label="Categorías">
                  {FLUENT_CATEGORIES.map((candidate) => (
                    <button key={candidate.id} type="button" role="tab" aria-selected={candidate.id === categoryId} className="fl-tab" aria-label={candidate.label} title={candidate.label} onClick={() => setCategoryId(candidate.id)}>
                      <FluentCategoryIcon id={candidate.id} />
                      {candidate.id === categoryId ? <span>{candidate.label}</span> : null}
                    </button>
                  ))}
                </div>
                <div className="fl-type-grid" key={categoryId}>
                  {category?.types
                    .filter((type) => engine?.typeLabels[type])
                    .map((type) => (
                      <button key={type} type="button" className="fl-type" aria-pressed={type === typeId} onClick={() => engine && choose(type, presetsOf(engine, type)[0])}>
                        {engine?.typeLabels[type]}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {hasSpots ? (
              <div className="fl-section">
                <h2 className="fl-heading fl-heading-row">
                  Puntos de color
                  <span className="fl-heading-actions">
                    <button type="button" className="fl-link" onClick={() => edit({ mesh: randomSpots(stops.length) })}>
                      Mezclar
                    </button>
                    <button type="button" className="fl-link" disabled={!mesh} onClick={() => edit({ mesh: null })}>
                      Restablecer
                    </button>
                  </span>
                </h2>
                <p className="fl-note">Arrastra los anillos sobre el lienzo. Cada anillo fija su color en ese lugar.</p>
              </div>
            ) : null}

            <div className="fl-section">
              <h2 className="fl-heading">
                Presets <span>para {typeLabel.toLowerCase()} · {variants.length}</span>
              </h2>
              <div className="fl-presets">
                {variants.map((preset) => (
                  <button key={preset.id} type="button" className="fl-preset" aria-pressed={preset.id === variantId} title={`${preset.e} · ${preset.stops.length} colores`} onClick={() => choose(typeId, preset)}>
                    <Swatch stops={preset.stops} />
                    <span>{preset.e}</span>
                  </button>
                ))}
              </div>
            </div>

            {recipe?.animated || sliders.length ? (
              <div className="fl-section">
                <h2 className="fl-heading">Campo</h2>
                {sliders.map((slider) => (
                  <Slider
                    key={slider.key}
                    label={slider.label}
                    min={slider.min}
                    max={slider.max}
                    value={Number((slider.scope === "params" ? recipeParams[slider.key] : recipe?.[slider.key]) ?? slider.min)}
                    onChange={(next) => edit(slider.scope === "params" ? { params: { ...recipeParams, [slider.key]: next } } : { [slider.key]: next })}
                  />
                ))}
                {recipe?.animated ? <Slider label="Velocidad" min={0} max={100} unit="%" value={speed} onChange={(next) => edit({ speed: next })} /> : null}
              </div>
            ) : null}

            <div className="fl-section">
              <h2 className="fl-heading">
                Colores <span>{stops.length}</span>
              </h2>
              <FluentColorList
                stops={stops}
                onChange={(next) => edit({ stops: next })}
                onMove={moveColor}
                onRemove={(index) => edit({ stops: stops.filter((_, stopIndex) => stopIndex !== index), divs: null, ...(mesh ? { mesh: mesh.filter((_, spotIndex) => spotIndex !== index) } : {}) })}
                onAdd={() => edit({ stops: [...stops, stops.at(-1) ?? "#ffffff"], divs: null, ...(mesh ? { mesh: [...mesh, [50, 50]] } : {}) })}
              />
            </div>

            <div className="fl-section">
              <h2 className="fl-heading">Acabado</h2>
              <Slider label="Suavizado" min={0} max={FLUENT_SOFTEN_MAX_PX} unit="px" value={soften} onChange={(next) => edit({ fieldBlur: next })} />
              <Slider label="Ruido" min={0} max={100} unit="%" value={grain} onChange={(next) => edit({ grain: next })} />
            </div>

            {saved.length ? (
              <div className="fl-section">
                <h2 className="fl-heading">
                  Mis gradientes <span>{saved.length}</span>
                </h2>
                <div className="fl-presets">
                  {saved.map((gradient) => (
                    <div key={gradient.id} className="fl-preset">
                      <button type="button" className="fl-preset-open" onClick={() => open(gradient.recipe)}>
                        <Swatch stops={gradient.recipe.stops} />
                        <span>{String(gradient.recipe.name)}</span>
                      </button>
                      <button type="button" className="fl-preset-remove" aria-label={`Borrar ${String(gradient.recipe.name)}`} onClick={() => setSaved((current) => current.filter((candidate) => candidate.id !== gradient.id))}>
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </aside>

      <div className="fl-stage">
        <div className="fl-canvas-area">
          <div ref={previewRef} className="fl-preview" data-format={format.id} style={{ "--ratio": format.width / format.height } as React.CSSProperties}>
            <canvas ref={setCanvas} aria-label={`Vista previa: ${String(recipe?.name ?? "")}`} style={soften > 0 ? { filter: `blur(${soften}px)`, transform: `scale(${1 + soften / 200})` } : undefined} />
            {grain > 0 ? <div className="fl-grain" style={{ backgroundImage: GRAIN_TEXTURE, opacity: Math.min(1, grain / 60) }} aria-hidden="true" /> : null}
            {!engine ? <span className="fl-loading">Cargando el motor…</span> : null}
            {isContrast ? <FluentContrastGrid canvas={canvas} /> : null}
            {text.content.trim() ? (
              <p
                className="fl-overlay-text"
                style={{
                  fontFamily: `"${text.font}", sans-serif`,
                  fontSize: `${text.sizePercent}cqw`,
                  fontWeight: text.isBold ? 700 : 400,
                  color: text.color,
                  textAlign: text.align,
                  top: `${text.yPercent}%`,
                }}
              >
                {text.content}
              </p>
            ) : null}
            {hasSpots && isTagged && !isContrast ? <FluentSpotRings spots={spots} stops={stops} onMove={moveSpot} /> : null}
            <div className="fl-tools">
              <button type="button" className="fl-tool" aria-pressed={!isTagged} title="Oculta las etiquetas y anillos del lienzo (T)" onClick={() => setIsTagged((current) => !current)}>
                {isTagged ? "Ocultar etiquetas" : "Mostrar etiquetas"}
              </button>
              <button type="button" className="fl-tool" aria-pressed={isContrast} title="Dónde el texto se sigue leyendo sobre este gradiente (C)" onClick={() => setIsContrast((current) => !current)}>
                Contraste
              </button>
              <div className="relative">
                <button type="button" className="fl-tool" aria-expanded={openMenu === "format"} aria-haspopup="menu" title="Fija el lienzo a una forma de exportación, para que lo exportado sea igual a la vista previa" onClick={() => toggleMenu("format")}>
                  {format.id === "free" ? "Formato" : format.id}
                </button>
                {openMenu === "format" ? (
                  <div className="fl-menu is-down" role="menu">
                    {FLUENT_FORMATS.map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={candidate.id === format.id}
                        onClick={() => {
                          setFormatId(candidate.id);
                          setOpenMenu(null);
                        }}
                      >
                        {candidate.label}
                        <em>
                          {candidate.width} × {candidate.height}
                        </em>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button type="button" className="fl-tool is-icon" aria-label="Pantalla completa" title="Pantalla completa (F)" onClick={toggleFullscreen}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        {stops.length > 1 ? <FluentBand stops={stops} divs={divs} onChange={(next) => edit({ divs: next })} /> : null}
        <p className="fl-hint">La barra decide hasta dónde llega cada color{hasSpots ? " · los anillos del lienzo deciden dónde está" : ""}.</p>
        <footer className="fl-footer">
          <input className="fl-name" value={String(recipe?.name ?? "")} aria-label="Nombre del gradiente" onChange={(event) => edit({ name: event.target.value })} />
          <span className="fl-type-label">· {typeLabel}</span>
          <span className="flex-1" />
          <div className="relative">
            <button type="button" className="fl-btn is-icon" aria-expanded={openMenu === "shortcuts"} aria-label="Atajos de teclado" title="Atajos de teclado (?)" onClick={() => toggleMenu("shortcuts")}>
              ?
            </button>
            {openMenu === "shortcuts" ? (
              <div className="fl-menu fl-shortcuts" role="dialog" aria-label="Atajos de teclado">
                {SHORTCUTS.map((shortcut) => (
                  <p key={shortcut.key}>
                    <kbd>{shortcut.key}</kbd> {shortcut.label}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" className="fl-btn" disabled={!engine} onClick={shuffleVariant} title="Otro preset de este tipo">
            Otra variante
          </button>
          <button type="button" className="fl-btn" disabled={!engine} onClick={surprise} title="Un tipo al azar con uno de sus presets (R)">
            Sorpréndeme
          </button>
          <button type="button" className="fl-btn" disabled={!recipe} onClick={() => recipe && setSaved((current) => [{ id: crypto.randomUUID(), recipe }, ...current])}>
            Guardar
          </button>
          <button type="button" className="fl-btn" disabled={!recipe} onClick={() => void share()} title="Copia un enlace que abre exactamente este gradiente (S)">
            Compartir
          </button>
          <div className="relative">
            <button type="button" className="fl-btn is-primary" disabled={!recipe} aria-expanded={openMenu === "export"} title="Exportar imagen, video o código (E)" onClick={() => toggleMenu("export")}>
              {isRecording ? "Grabando…" : "Exportar"}
            </button>
            {openMenu === "export" ? (
              <div className="fl-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    exportPng();
                  }}
                >
                  Imagen PNG
                  <em>
                    {format.width} × {format.height}
                  </em>
                </button>
                {recipe?.animated ? (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isRecording}
                    onClick={() => {
                      setOpenMenu(null);
                      exportVideo();
                    }}
                  >
                    Video
                    <em>{FLUENT_VIDEO_SECONDS} s animado</em>
                  </button>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    void exportReact();
                  }}
                >
                  Componente React
                  <em>.jsx {recipe?.animated ? "animado" : "estático"}</em>
                </button>
              </div>
            ) : null}
          </div>
        </footer>
      </div>
    </section>
  );
};
