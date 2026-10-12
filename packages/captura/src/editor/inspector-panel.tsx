import { LayoutTemplate, Layers, Palette, X } from "lucide-react";
import { useState } from "react";
import { ColorSwatches } from "@/components/color-swatches";
import { PanelSection } from "@/components/panel-section";
import { SegmentedControl } from "@/components/segmented-control";
import { SliderField } from "@/components/slider-field";
import { BACKGROUND_DEFAULTS_ON_ENABLE, BROWSER_FRAMES, FRAME_PRESETS, GRADIENT_PRESETS, WALLPAPER_PRESETS, WATERMARKS_STORAGE_KEY } from "@/constants";
import { gradientStops } from "@/editor/render-composition";
import type { BackgroundKind, EditorDocument, InspectorTab } from "@/types";
import { cn } from "@/utils/cn";
import { pickImageFile } from "@/utils/pick-image-file";
import { wallpaperCss } from "@/utils/wallpaper-css";
import { readStoredJson } from "@/utils/read-stored-json";
import { writeStoredJson } from "@/utils/write-stored-json";

interface InspectorProps {
  document: EditorDocument;
  onPreview: (document: EditorDocument) => void;
  onCommit: () => void;
  onApply: (document: EditorDocument) => void;
}

const TABS: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
  { id: "appearance", label: "Apariencia", icon: <Palette /> },
  { id: "frame", label: "Marco", icon: <LayoutTemplate /> },
  { id: "overlays", label: "Superposiciones", icon: <Layers /> },
];

const BACKGROUND_COLORS = ["#FFFFFF", "#F4F4F5", "#18181B", "#0EA5E9", "#6366F1", "#A855F7", "#EC4899", "#F97316", "#EAB308", "#22C55E", "#14B8A6"];
const BORDER_COLORS = ["#FFFFFF", "#E4E4E7", "#71717A", "#18181B", "#0EA5E9", "#F97316"];
const WATERMARK_POSITIONS = Array.from({ length: 9 }, (_, positionIndex) => positionIndex);

const gradientCss = (stops: readonly string[]) => `linear-gradient(135deg, ${stops.join(", ")})`;

const AppearancePanel = ({ document, onPreview, onCommit, onApply }: InspectorProps) => {
  const { background, border, shadow, browser } = document;
  const hasBrowser = browser.frame !== "none";

  const chooseBackground = (kind: BackgroundKind) => {
    const isFirstBackground = background.kind === "none" && kind !== "none" && document.padding === 0;
    onApply({
      ...document,
      background: { ...background, kind },
      ...(isFirstBackground && {
        padding: BACKGROUND_DEFAULTS_ON_ENABLE.padding,
        border: { ...border, radius: border.radius || BACKGROUND_DEFAULTS_ON_ENABLE.radius },
        shadow: {
          opacity: shadow.opacity || BACKGROUND_DEFAULTS_ON_ENABLE.shadowOpacity,
          blur: shadow.blur || BACKGROUND_DEFAULTS_ON_ENABLE.shadowBlur,
          position: shadow.position || BACKGROUND_DEFAULTS_ON_ENABLE.shadowPosition,
        },
      }),
    });
  };

  return (
    <>
      <PanelSection title="Fondo">
        <SegmentedControl
          options={[
            { id: "none", label: "Ninguno" },
            { id: "color", label: "Color" },
            { id: "gradient", label: "Degradado" },
            { id: "wallpaper", label: "Fondos" },
            { id: "image", label: "Imagen" },
          ]}
          value={background.kind}
          onChange={chooseBackground}
        />
        {background.kind === "color" && (
          <ColorSwatches colors={BACKGROUND_COLORS} value={background.color} onChange={(color) => onApply({ ...document, background: { ...background, color } })} />
        )}
        {background.kind === "gradient" && (
          <>
            <div className="grid grid-cols-6 gap-1.5">
              {GRADIENT_PRESETS.map((stops, presetIndex) => (
                <button
                  key={stops.join()}
                  type="button"
                  onClick={() => onApply({ ...document, background: { ...background, gradientIndex: presetIndex } })}
                  className={cn(
                    "aspect-square rounded-medium ring-1 ring-black/10 transition-transform hover:scale-105",
                    background.gradientIndex === presetIndex && "ring-2 ring-sky-500 ring-offset-2 ring-offset-[var(--editor-panel)]",
                  )}
                  style={{ background: gradientCss(stops) }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 text-callout">
              <span className="text-[var(--text-subtext)]">Personalizado</span>
              {background.gradientColors.map((stopColor, stopIndex) => (
                <input
                  key={stopIndex}
                  type="color"
                  value={stopColor}
                  onChange={(event) => {
                    const gradientColors: [string, string] = [...background.gradientColors];
                    gradientColors[stopIndex] = event.target.value.toUpperCase();
                    onPreview({ ...document, background: { ...background, gradientColors, gradientIndex: null } });
                  }}
                  onBlur={onCommit}
                  className="size-7 cursor-pointer rounded-medium bg-transparent"
                />
              ))}
              <span className="h-5 flex-1 rounded-small" style={{ background: gradientCss(gradientStops(document)) }} />
            </div>
          </>
        )}
        {background.kind === "wallpaper" && (
          <div className="grid grid-cols-4 gap-1.5">
            {WALLPAPER_PRESETS.map((preset, presetIndex) => (
              <button
                key={preset.name}
                type="button"
                title={preset.name}
                onClick={() => onApply({ ...document, background: { ...background, wallpaperIndex: presetIndex } })}
                className={cn(
                  "aspect-[4/3] rounded-medium ring-1 ring-black/10 transition-transform hover:scale-105",
                  (background.wallpaperIndex ?? 0) === presetIndex && "ring-2 ring-sky-500 ring-offset-2 ring-offset-[var(--editor-panel)]",
                )}
                style={{ background: wallpaperCss(preset) }}
              />
            ))}
          </div>
        )}
        {background.kind === "image" && (
          <>
            <button
              type="button"
              onClick={() =>
                void pickImageFile().then((image) => image && onApply({ ...document, background: { ...background, image } }))
              }
              className="h-8 rounded-medium bg-[var(--button-secondary)] text-callout font-medium hover:bg-[var(--button-secondary-hover)]"
            >
              {background.image ? "Cambiar imagen de fondo" : "Elegir imagen de fondo"}
            </button>
            <SliderField
              label="Desenfoque"
              value={background.blur}
              min={0}
              max={100}
              unit="%"
              onChange={(blur) => onPreview({ ...document, background: { ...background, blur } })}
              onCommit={onCommit}
            />
          </>
        )}
        {background.kind !== "none" && (
          <>
            <SliderField label="Padding" value={document.padding} min={0} max={35} unit="%" onChange={(padding) => onPreview({ ...document, padding })} onCommit={onCommit} />
            <SliderField
              label="Ruido"
              value={background.noise}
              min={0}
              max={100}
              unit="%"
              onChange={(noise) => onPreview({ ...document, background: { ...background, noise } })}
              onCommit={onCommit}
            />
          </>
        )}
      </PanelSection>

      <PanelSection title="Borde">
        <SliderField
          label="Radio"
          value={border.radius}
          min={0}
          max={100}
          isDisabled={hasBrowser}
          onChange={(radius) => onPreview({ ...document, border: { ...border, radius } })}
          onCommit={onCommit}
        />
        {hasBrowser && <p className="-mt-2 text-caption text-[var(--text-subtext)]">El radio se desactiva cuando hay un marco de navegador.</p>}
        <SliderField
          label="Grosor"
          value={border.thickness}
          min={0}
          max={60}
          onChange={(thickness) => onPreview({ ...document, border: { ...border, thickness } })}
          onCommit={onCommit}
        />
        <ColorSwatches colors={BORDER_COLORS} value={border.color} onChange={(color) => onApply({ ...document, border: { ...border, color } })} />
      </PanelSection>

      <PanelSection title="Sombra">
        <SliderField label="Opacidad" value={shadow.opacity} min={0} max={100} unit="%" onChange={(opacity) => onPreview({ ...document, shadow: { ...shadow, opacity } })} onCommit={onCommit} />
        <SliderField label="Desenfoque" value={shadow.blur} min={0} max={100} unit="%" onChange={(blur) => onPreview({ ...document, shadow: { ...shadow, blur } })} onCommit={onCommit} />
        <SliderField label="Posición" value={shadow.position} min={0} max={100} unit="%" onChange={(position) => onPreview({ ...document, shadow: { ...shadow, position } })} onCommit={onCommit} />
      </PanelSection>

      <PanelSection title="Navegador">
        <div className="grid grid-cols-2 gap-1.5">
          {BROWSER_FRAMES.map((frame) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => onApply({ ...document, browser: { ...browser, frame: frame.id } })}
              className={cn(
                "flex h-9 items-center gap-2 rounded-medium border px-2 text-callout transition-colors",
                browser.frame === frame.id ? "border-sky-500 bg-sky-500/10" : "border-[var(--border-default)] hover:bg-[var(--surface-stack)]",
              )}
            >
              <span className="h-4 w-6 shrink-0 rounded-[3px] ring-1 ring-black/10" style={{ background: frame.bar || "transparent" }} />
              {frame.label}
            </button>
          ))}
        </div>
        {hasBrowser && (
          <>
            <input
              value={browser.url}
              placeholder="URL (opcional)"
              onChange={(event) => onPreview({ ...document, browser: { ...browser, url: event.target.value } })}
              onBlur={onCommit}
              className="h-8 rounded-medium bg-[var(--surface-stack)] px-2.5 text-body outline-none"
            />
            <input
              value={browser.title}
              placeholder="Título de la pestaña (opcional)"
              onChange={(event) => onPreview({ ...document, browser: { ...browser, title: event.target.value } })}
              onBlur={onCommit}
              className="h-8 rounded-medium bg-[var(--surface-stack)] px-2.5 text-body outline-none"
            />
            <SliderField
              label="Tamaño"
              value={browser.size}
              min={90}
              max={300}
              unit="%"
              resetValue={100}
              onChange={(size) => onPreview({ ...document, browser: { ...browser, size } })}
              onCommit={onCommit}
            />
          </>
        )}
      </PanelSection>
    </>
  );
};

const FramePanel = ({ document, onApply }: InspectorProps) => {
  const groups = [...new Set(FRAME_PRESETS.map((preset) => preset.group))];
  const presetButton = (id: string | null, title: string, detail: string) => (
    <button
      key={id ?? "auto"}
      type="button"
      onClick={() => onApply({ ...document, framePresetId: id })}
      className={cn(
        "flex flex-col items-start rounded-medium border px-2.5 py-1.5 text-left transition-colors",
        document.framePresetId === id ? "border-sky-500 bg-sky-500/10" : "border-[var(--border-default)] hover:bg-[var(--surface-stack)]",
      )}
    >
      <span className="text-callout font-medium">{title}</span>
      <span className="text-caption text-[var(--text-subtext)] tabular-nums">{detail}</span>
    </button>
  );
  return (
    <>
      <PanelSection title="Tamaño del lienzo">
        <div className="grid grid-cols-2 gap-1.5">{presetButton(null, "Automático", "Según la captura")}</div>
      </PanelSection>
      {groups.map((group) => (
        <PanelSection key={group} title={group}>
          <div className="grid grid-cols-2 gap-1.5">
            {FRAME_PRESETS.filter((preset) => preset.group === group).map((preset) =>
              presetButton(preset.id, `${preset.title} · ${preset.ratioLabel}`, `${preset.width} × ${preset.height}`),
            )}
          </div>
        </PanelSection>
      ))}
    </>
  );
};

const OverlaysPanel = ({ document, onPreview, onCommit, onApply }: InspectorProps) => {
  const { watermark } = document;
  const [savedWatermarks, setSavedWatermarks] = useState<string[]>(() => readStoredJson<{ images: string[] }>(WATERMARKS_STORAGE_KEY, { images: [] }).images);
  const saveWatermarks = (images: string[]) => {
    setSavedWatermarks(images);
    writeStoredJson(WATERMARKS_STORAGE_KEY, { images });
  };
  const uploadWatermark = async () => {
    const image = await pickImageFile();
    if (!image) return;
    saveWatermarks([image, ...savedWatermarks.filter((saved) => saved !== image)]);
    onApply({ ...document, watermark: { ...watermark, image } });
  };

  return (
    <PanelSection
      title="Marca de agua"
      action={
        watermark.image && (
          <button type="button" onClick={() => onApply({ ...document, watermark: { ...watermark, image: null } })} className="text-callout text-sky-500 hover:underline">
            Quitar
          </button>
        )
      }
    >
      <button
        type="button"
        onClick={() => void uploadWatermark()}
        className="h-8 rounded-medium bg-[var(--button-secondary)] text-callout font-medium hover:bg-[var(--button-secondary-hover)]"
      >
        Subir marca de agua
      </button>
      {savedWatermarks.length === 0 ? (
        <p className="text-callout text-[var(--text-subtext)]">Sube una marca de agua para tenerla a mano la próxima vez.</p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {savedWatermarks.map((image) => (
            <div key={image} className="group relative">
              <button
                type="button"
                onClick={() => onApply({ ...document, watermark: { ...watermark, image } })}
                className={cn(
                  "checkerboard grid aspect-square w-full place-items-center overflow-hidden rounded-medium ring-1 ring-black/10",
                  watermark.image === image && "ring-2 ring-sky-500",
                )}
              >
                <img src={image} alt="" className="max-h-full max-w-full object-contain p-1.5" />
              </button>
              <button
                type="button"
                title="Olvidar esta marca de agua"
                onClick={() => saveWatermarks(savedWatermarks.filter((saved) => saved !== image))}
                className="absolute -top-1.5 -right-1.5 hidden size-5 place-items-center rounded-full bg-zinc-900 text-white group-hover:grid [&>svg]:size-3"
              >
                <X />
              </button>
            </div>
          ))}
        </div>
      )}
      {watermark.image && (
        <>
          <SliderField label="Tamaño" value={watermark.size} min={0} max={200} unit="%" onChange={(size) => onPreview({ ...document, watermark: { ...watermark, size } })} onCommit={onCommit} />
          <SliderField label="Margen" value={watermark.inset} min={0} max={100} unit="%" onChange={(inset) => onPreview({ ...document, watermark: { ...watermark, inset } })} onCommit={onCommit} />
          <div className="flex items-center justify-between">
            <span className="text-callout text-[var(--text-subtext)]">Posición</span>
            <div className="grid grid-cols-3 gap-1 rounded-medium bg-[var(--surface-stack)] p-1">
              {WATERMARK_POSITIONS.map((position) => (
                <button
                  key={position}
                  type="button"
                  title="Posición"
                  onClick={() => onApply({ ...document, watermark: { ...watermark, position } })}
                  className={cn("size-5 rounded-[4px]", watermark.position === position ? "bg-sky-500" : "bg-[var(--editor-panel)] hover:bg-sky-500/30")}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </PanelSection>
  );
};

export const InspectorPanel = (props: InspectorProps) => {
  const [tab, setTab] = useState<InspectorTab>("appearance");
  return (
    <aside className="flex w-[300px] shrink-0 border-l border-[var(--border-default)] bg-[var(--editor-panel)]">
      <nav className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-[var(--border-default)] py-3">
        {TABS.map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            title={tabItem.label}
            onClick={() => setTab(tabItem.id)}
            className={cn(
              "grid size-9 place-items-center rounded-medium transition-colors [&>svg]:size-[18px]",
              tab === tabItem.id ? "bg-sky-500/15 text-sky-500" : "text-[var(--text-subtext)] hover:bg-[var(--surface-stack)]",
            )}
          >
            {tabItem.icon}
          </button>
        ))}
      </nav>
      <div className="flex-1 overflow-y-auto">
        {tab === "appearance" && <AppearancePanel {...props} />}
        {tab === "frame" && <FramePanel {...props} />}
        {tab === "overlays" && <OverlaysPanel {...props} />}
      </div>
    </aside>
  );
};
