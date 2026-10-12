import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Circle,
  Grid3x3,
  Hash,
  Highlighter,
  ImagePlus,
  Minus,
  MousePointer2,
  Pencil,
  Spline,
  Square,
  SquareDashed,
  Triangle,
  Type,
  MoveHorizontal,
} from "lucide-react";
import type { ReactNode } from "react";
import { ColorSwatches } from "@/components/color-swatches";
import { SegmentedControl } from "@/components/segmented-control";
import { TEXT_SIZE_PRESETS } from "@/constants";
import type { Annotation, ShapeKind, StrokeWidth, ToolDefaults, ToolId } from "@/types";
import { cn } from "@/utils/cn";

export const TOOLS: Array<{ id: ToolId; label: string; key: string; icon: ReactNode }> = [
  { id: "select", label: "Seleccionar", key: "V", icon: <MousePointer2 /> },
  { id: "shape", label: "Formas", key: "S", icon: <Triangle /> },
  { id: "text", label: "Texto", key: "T", icon: <Type /> },
  { id: "pixelate", label: "Pixelar", key: "P", icon: <Grid3x3 /> },
  { id: "spotlight", label: "Foco", key: "H", icon: <SquareDashed /> },
  { id: "counter", label: "Contador", key: "C", icon: <Hash /> },
  { id: "draw", label: "Dibujar", key: "D", icon: <Pencil /> },
  { id: "marker", label: "Marcador", key: "M", icon: <Highlighter /> },
];

const SHAPE_KINDS: Array<{ id: ShapeKind; label: ReactNode; title: string }> = [
  { id: "rectangle", label: <Square />, title: "Rectángulo" },
  { id: "ellipse", label: <Circle />, title: "Elipse" },
  { id: "line", label: <Minus />, title: "Línea (L)" },
  { id: "arrow", label: <ArrowUpRight />, title: "Flecha (A)" },
];

const STROKE_WIDTHS: Array<{ id: StrokeWidth; label: string }> = [
  { id: "thin", label: "Fino" },
  { id: "regular", label: "Medio" },
  { id: "thick", label: "Grueso" },
];

interface ToolbarProps {
  tool: ToolId;
  onToolChange: (tool: ToolId) => void;
  onImportImage: () => void;
}

export const EditorToolbar = ({ tool, onToolChange, onImportImage }: ToolbarProps) => (
  <div className="flex items-center gap-0.5 rounded-xlarge border border-[var(--border-default)] bg-[var(--editor-panel)] p-1 shadow-sm">
    {TOOLS.map((toolItem) => (
      <button
        key={toolItem.id}
        type="button"
        title={`${toolItem.label} (${toolItem.key})`}
        onClick={() => onToolChange(toolItem.id)}
        className={cn(
          "grid size-8 place-items-center rounded-medium transition-colors [&>svg]:size-[17px]",
          tool === toolItem.id ? "bg-primary text-white" : "text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-[var(--text-default)]",
        )}
      >
        {toolItem.icon}
      </button>
    ))}
    <span className="mx-1 h-5 w-px bg-[var(--border-default)]" />
    <button
      type="button"
      title="Importar imagen (también puedes soltarla en el lienzo)"
      onClick={onImportImage}
      className="grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-[var(--text-default)] [&>svg]:size-[17px]"
    >
      <ImagePlus />
    </button>
  </div>
);

interface ToolOptionsProps {
  context: ToolId | "image" | null;
  defaults: ToolDefaults;
  selected: Annotation | null;
  spotlightOpacity: number;
  onChange: (defaultsChanges: Partial<ToolDefaults>, annotationChanges: Record<string, unknown>) => void;
  onSpotlightOpacityChange: (opacity: number, shouldCommit: boolean) => void;
}

const OptionGroup = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center gap-2">
    <span className="text-callout text-[var(--text-subtext)]">{label}</span>
    {children}
  </div>
);

export const ToolOptions = ({ context, defaults, selected, spotlightOpacity, onChange, onSpotlightOpacityChange }: ToolOptionsProps) => {
  if (!context || context === "select" || context === "image") return null;
  const shape = selected?.type === "shape" ? selected : null;
  const text = selected?.type === "text" ? selected : null;
  const counter = selected?.type === "counter" ? selected : null;
  const stroke = selected?.type === "draw" || selected?.type === "marker" ? selected : null;
  const region = selected?.type === "pixelate" ? selected : null;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xlarge border border-[var(--border-default)] bg-[var(--editor-panel)] px-3 py-1.5 shadow-sm">
      {context === "shape" && (
        <>
          <SegmentedControl options={SHAPE_KINDS} value={shape?.kind ?? defaults.shapeKind} onChange={(kind) => onChange({ shapeKind: kind }, { kind })} />
          <ColorSwatches value={shape?.color ?? defaults.shapeColor} onChange={(color) => onChange({ shapeColor: color }, { color })} />
          <SegmentedControl
            options={STROKE_WIDTHS}
            value={shape?.strokeWidth ?? defaults.shapeStrokeWidth}
            onChange={(strokeWidth) => onChange({ shapeStrokeWidth: strokeWidth }, { strokeWidth })}
          />
          {(shape?.kind ?? defaults.shapeKind) === "rectangle" || (shape?.kind ?? defaults.shapeKind) === "ellipse" ? (
            <>
              <SegmentedControl
                options={[
                  { id: "noFill", label: "Sin relleno" },
                  { id: "transparent", label: "Translúcido" },
                  { id: "fill", label: "Relleno" },
                ]}
                value={shape?.fillType ?? defaults.shapeFillType}
                onChange={(fillType) => onChange({ shapeFillType: fillType }, { fillType })}
              />
              <SegmentedControl
                options={[
                  { id: "solid", label: "Continuo" },
                  { id: "dashed", label: "Discontinuo" },
                ]}
                value={shape?.borderStyle ?? defaults.shapeBorderStyle}
                onChange={(borderStyle) => onChange({ shapeBorderStyle: borderStyle }, { borderStyle })}
              />
            </>
          ) : null}
          {(shape?.kind ?? defaults.shapeKind) === "arrow" && (
            <SegmentedControl
              options={[
                { id: "standard", label: <ArrowUpRight />, title: "Estándar" },
                { id: "curved", label: <Spline />, title: "Curva" },
                { id: "doubleEnded", label: <MoveHorizontal />, title: "Doble punta" },
              ]}
              value={shape?.arrowType ?? defaults.arrowType}
              onChange={(arrowType) => onChange({ arrowType }, { arrowType })}
            />
          )}
        </>
      )}

      {context === "text" && (
        <>
          <ColorSwatches value={text?.color ?? defaults.textColor} onChange={(color) => onChange({ textColor: color }, { color })} />
          <SegmentedControl
            options={[
              { id: "simple", label: "Simple" },
              { id: "mono", label: "Mono" },
              { id: "rounded", label: "Redondeada" },
              { id: "scribbled", label: "Manuscrita" },
            ]}
            value={text?.fontStyle ?? defaults.fontStyle}
            onChange={(fontStyle) => onChange({ fontStyle }, { fontStyle })}
          />
          <SegmentedControl
            options={[
              { id: "standard", label: "Normal" },
              { id: "pill", label: "Píldora" },
              { id: "fill", label: "Relleno" },
              { id: "border", label: "Borde" },
            ]}
            value={text?.textStyle ?? defaults.textStyle}
            onChange={(textStyle) => onChange({ textStyle }, { textStyle })}
          />
          <OptionGroup label="Tamaño">
            <SegmentedControl
              options={TEXT_SIZE_PRESETS.map((preset) => ({ id: String(preset.size), label: preset.label }))}
              value={String(text?.fontSize ?? defaults.fontSize)}
              onChange={(size) => onChange({ fontSize: Number(size) }, { fontSize: Number(size) })}
            />
            <input
              type="number"
              min={8}
              max={400}
              value={text?.fontSize ?? defaults.fontSize}
              onChange={(event) => {
                const fontSize = Number(event.target.value);
                if (fontSize > 0) onChange({ fontSize }, { fontSize });
              }}
              className="h-7 w-14 rounded-medium bg-[var(--surface-stack)] px-1.5 text-callout tabular-nums outline-none"
            />
          </OptionGroup>
          <SegmentedControl
            options={[
              { id: "left", label: <AlignLeft />, title: "Izquierda" },
              { id: "center", label: <AlignCenter />, title: "Centro" },
              { id: "right", label: <AlignRight />, title: "Derecha" },
            ]}
            value={text?.align ?? defaults.textAlign}
            onChange={(align) => onChange({ textAlign: align }, { align })}
          />
        </>
      )}

      {context === "pixelate" && (
        <OptionGroup label="Pixelado">
          <input
            type="range"
            min={2}
            max={30}
            value={region?.level ?? defaults.pixelationLevel}
            onChange={(event) => onChange({ pixelationLevel: Number(event.target.value) }, { level: Number(event.target.value) })}
            className="w-40 accent-sky-500"
          />
        </OptionGroup>
      )}

      {context === "spotlight" && (
        <OptionGroup label="Oscurecer">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(spotlightOpacity * 100)}
            onChange={(event) => onSpotlightOpacityChange(Number(event.target.value) / 100, false)}
            onPointerUp={() => onSpotlightOpacityChange(spotlightOpacity, true)}
            className="w-40 accent-sky-500"
          />
          <span className="w-9 text-callout tabular-nums">{Math.round(spotlightOpacity * 100)}%</span>
        </OptionGroup>
      )}

      {context === "counter" && (
        <>
          <SegmentedControl
            options={[
              { id: "numbers", label: "1, 2, 3" },
              { id: "letters", label: "A, B, C" },
            ]}
            value={counter?.counterType ?? defaults.counterType}
            onChange={(counterType) => onChange({ counterType }, { counterType })}
          />
          <ColorSwatches value={counter?.color ?? defaults.counterColor} onChange={(color) => onChange({ counterColor: color }, { color })} />
          <OptionGroup label="Tamaño">
            <input
              type="range"
              min={12}
              max={120}
              value={counter?.size ?? defaults.counterSize}
              onChange={(event) => onChange({ counterSize: Number(event.target.value) }, { size: Number(event.target.value) })}
              className="w-28 accent-sky-500"
            />
          </OptionGroup>
          <OptionGroup label={counter ? "Valor" : "Empezar en"}>
            <input
              type="number"
              min={1}
              value={counter?.value ?? defaults.counterStart}
              onChange={(event) => {
                const value = Math.max(1, Number(event.target.value));
                onChange(counter ? {} : { counterStart: value }, { value });
              }}
              className="h-7 w-14 rounded-medium bg-[var(--surface-stack)] px-1.5 text-callout tabular-nums outline-none"
            />
          </OptionGroup>
        </>
      )}

      {(context === "draw" || context === "marker") && (
        <>
          <ColorSwatches
            value={stroke?.color ?? (context === "draw" ? defaults.drawColor : defaults.markerColor)}
            onChange={(color) => onChange(context === "draw" ? { drawColor: color } : { markerColor: color }, { color })}
          />
          <SegmentedControl
            options={STROKE_WIDTHS}
            value={stroke?.strokeWidth ?? (context === "draw" ? defaults.drawStrokeWidth : defaults.markerStrokeWidth)}
            onChange={(strokeWidth) => onChange(context === "draw" ? { drawStrokeWidth: strokeWidth } : { markerStrokeWidth: strokeWidth }, { strokeWidth })}
          />
        </>
      )}
    </div>
  );
};
