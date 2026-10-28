import { useSignal } from "@preact/signals";
import { createPortal } from "preact/compat";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_BOX_SHADOW_PRESETS_KEY,
  HOVER_EDITOR_MENU_OPEN_MS,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { BOX_SHADOW_PRESETS } from "~web/utils/box-shadow-presets";
import {
  type BoxShadowLayer,
  createBoxShadowLayer,
  parseBoxShadow,
  serializeBoxShadow,
} from "~web/utils/box-shadow";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { ColorSwatchButton } from "./color-swatch-button";
import { EditableValue } from "./editable-value";

interface BoxShadowSectionProps {
  boxShadow: string;
  onChange: (boxShadow: string) => void;
}

interface ShadowLayerControlsProps {
  layer: BoxShadowLayer;
  onChange: (layer: BoxShadowLayer) => void;
  onRemove: () => void;
}

interface SliderFieldProps {
  label: string;
  value: string;
  min: number;
  max: number;
  unit: string;
  onChange: (value: string) => void;
}

interface CustomShadowPreset {
  name: string;
  value: string;
}

interface SavePresetFormProps {
  isDisabled: boolean;
  onSave: (name: string) => void;
}

interface PresetTileProps {
  value: string;
  label: string;
  isSelected: boolean;
  onApply: () => void;
  onDelete?: () => void;
}

interface LayerSwatchProps {
  color: string;
}

interface ToggleFieldProps {
  label: string;
  isChecked: boolean;
  onToggle: () => void;
}

interface PreviewBox {
  canvasColor: string;
  backgroundColor: string;
  borderColor: string;
  borderRadius: string;
  height: string;
  width: string;
}

interface ShadowEditorProps {
  layers: Array<BoxShadowLayer>;
  portalTarget: ShadowRoot;
  onLayersChange: (layers: Array<BoxShadowLayer>) => void;
  onSavePreset: (name: string) => void;
  onClose: () => void;
}

interface ShadowLengthSlider {
  key: ShadowLengthKey;
  label: string;
  min: number;
  max: number;
}

interface PreviewColorField {
  key: PreviewColorKey;
  label: string;
}

type ShadowLengthKey = "offsetX" | "offsetY" | "blur" | "spread";
type PreviewColorKey = "canvasColor" | "backgroundColor" | "borderColor";

const SHADOW_LENGTH_SLIDERS: Array<ShadowLengthSlider> = [
  { key: "offsetX", label: "Desplazamiento X", min: -50, max: 50 },
  { key: "offsetY", label: "Desplazamiento Y", min: -50, max: 50 },
  { key: "blur", label: "Desenfoque", min: 0, max: 100 },
  { key: "spread", label: "Expansión", min: -50, max: 50 },
];

const PREVIEW_COLOR_FIELDS: Array<PreviewColorField> = [
  { key: "canvasColor", label: "Color del lienzo" },
  { key: "backgroundColor", label: "Color de fondo" },
  { key: "borderColor", label: "Color del borde" },
];

const DEFAULT_PREVIEW_BOX: PreviewBox = {
  canvasColor: "#f3f4f6",
  backgroundColor: "#ffffff",
  borderColor: "transparent",
  borderRadius: "2rem",
  height: "16rem",
  width: "16rem",
};

const PANEL_BORDER = "1px solid #222";
const EDITOR_MAX_WIDTH_PX = 1080;
const EDITOR_MAX_HEIGHT_PX = 640;
const EDITOR_VIEWPORT_MARGIN_PX = 48;
const PRESET_GRID_MAX_HEIGHT_PX = 248;

const readNumber = (length: string) => Number.parseFloat(length) || 0;

const readUnit = (length: string, fallbackUnit: string) =>
  length.match(/[a-z%]+$/i)?.[0] ?? fallbackUnit;

const SliderField = ({ label, value, min, max, unit, onChange }: SliderFieldProps) => {
  const clampedNumber = Math.max(min, Math.min(max, readNumber(value)));
  const currentUnit = readUnit(value, unit);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[#999]">{label}</span>
        <span
          className="flex items-center w-[72px] px-1.5 h-6 rounded bg-[#141414]"
          style={{ border: PANEL_BORDER }}
        >
          <EditableValue value={value} onChange={onChange} units={[currentUnit]} />
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={clampedNumber}
        onInput={(event) => onChange(`${event.currentTarget.value}${currentUnit}`)}
        className="hover-editor-range"
        style={{ "--range-fill": `${((clampedNumber - min) / (max - min)) * 100}%` }}
      />
    </div>
  );
};

const ToggleField = ({ label, isChecked, onToggle }: ToggleFieldProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={isChecked}
    onClick={onToggle}
    className="flex items-center gap-1.5"
  >
    <span
      className={cn(
        "flex items-center justify-center w-3.5 h-3.5 rounded-[3px] transition-colors",
        isChecked ? "bg-white/[0.16] text-white" : "bg-transparent",
      )}
      style={{ border: `1px solid ${isChecked ? "#c6f432" : "#444"}` }}
    >
      {isChecked && <Icon name="icon-check" size={9} />}
    </span>
    <span className={isChecked ? "text-white" : "text-[#999]"}>{label}</span>
  </button>
);

const ShadowLayerControls = ({ layer, onChange, onRemove }: ShadowLayerControlsProps) => (
  <div className="flex flex-col gap-3.5 p-3">
    <div className="flex items-center gap-4">
      <ToggleField
        label="Activa"
        isChecked={layer.isActive}
        onToggle={() => onChange({ ...layer, isActive: !layer.isActive })}
      />
      <ToggleField
        label="Inset"
        isChecked={layer.isInset}
        onToggle={() => onChange({ ...layer, isInset: !layer.isInset })}
      />
      <button
        type="button"
        onClick={onRemove}
        className="ml-auto flex items-center gap-1 h-6 px-2 rounded text-[#f87171] hover:bg-[#ef4444]/15 transition-colors"
      >
        <Icon name="icon-trash" size={11} />
        Quitar
      </button>
    </div>
    {SHADOW_LENGTH_SLIDERS.map((lengthSlider) => (
      <SliderField
        key={lengthSlider.key}
        label={lengthSlider.label}
        value={layer[lengthSlider.key]}
        min={lengthSlider.min}
        max={lengthSlider.max}
        unit="px"
        onChange={(nextValue) => onChange({ ...layer, [lengthSlider.key]: nextValue })}
      />
    ))}
    <div className="flex items-center justify-between gap-2">
      <span className="text-[#999]">Color</span>
      <ColorSwatchButton
        value={layer.color}
        onChange={(color) => onChange({ ...layer, color })}
        label={layer.color}
        swatchSize={14}
        className="min-w-0 truncate"
      />
    </div>
  </div>
);

const LayerSwatch = ({ color }: LayerSwatchProps) => (
  <span
    className="w-3 h-3 shrink-0 rounded-sm"
    style={{ background: color, border: "1px solid #333" }}
  />
);

const SavePresetForm = ({ isDisabled, onSave }: SavePresetFormProps) => {
  const isNaming = useSignal(false);
  const presetName = useSignal("");

  const save = () => {
    onSave(presetName.value.trim());
    presetName.value = "";
    isNaming.value = false;
  };

  if (!isNaming.value) {
    return (
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => {
          isNaming.value = true;
        }}
        className="flex items-center gap-1.5 h-7 px-2.5 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors disabled:opacity-40 disabled:hover:bg-[#1e1e1e]"
      >
        <Icon name="icon-plus" size={11} />
        Guardar como preset
      </button>
    );
  }

  return (
    <div className="flex gap-1.5">
      <input
        value={presetName.value}
        placeholder="Nombre del preset"
        onInput={(event) => {
          presetName.value = event.currentTarget.value;
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") save();
          if (event.key === "Escape") isNaming.value = false;
        }}
        ref={(inputElement) => inputElement?.focus()}
        className="flex-1 min-w-0 h-7 px-2 rounded bg-[#141414] text-white outline-none placeholder:text-[#555]"
        style={{ border: "1px solid #c6f432" }}
      />
      <button
        type="button"
        onClick={save}
        className="h-7 px-2.5 rounded bg-white/[0.16] text-white hover:opacity-90"
      >
        Guardar
      </button>
    </div>
  );
};

const PresetTile = ({ value, label, isSelected, onApply, onDelete }: PresetTileProps) => (
  <div className="group relative">
    <button
      type="button"
      title={value}
      aria-pressed={isSelected}
      onClick={onApply}
      className={cn(
        "flex items-center justify-center w-full aspect-square px-0.5 rounded-md bg-white text-[10px] transition-transform hover:scale-105",
        isSelected ? "font-bold text-[#c6f432]" : "text-[#6b7280]",
      )}
      style={{ boxShadow: value, border: `2px solid ${isSelected ? "#c6f432" : "transparent"}` }}
    >
      <span className="max-w-full truncate">{label}</span>
    </button>
    {onDelete && (
      <button
        type="button"
        title="Borrar preset"
        onClick={onDelete}
        className="absolute -top-1.5 -right-1.5 hidden w-4 h-4 items-center justify-center rounded-full bg-[#1e1e1e] text-[#ccc] hover:text-white group-hover:flex"
      >
        <Icon name="icon-close" size={8} />
      </button>
    )}
  </div>
);

const ShadowEditor = ({
  layers,
  portalTarget,
  onLayersChange,
  onSavePreset,
  onClose,
}: ShadowEditorProps) => {
  const openLayerId = useSignal<number | null>(layers[0]?.id ?? null);
  const previewBox = useSignal<PreviewBox>(DEFAULT_PREVIEW_BOX);
  const isCopied = useSignal(false);
  const refDialog = useRef<HTMLDivElement>(null);
  const serializedShadow = serializeBoxShadow(layers);

  useEffect(() => {
    refDialog.current?.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(0.98)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: HOVER_EDITOR_MENU_OPEN_MS * 1.5, easing: HOVER_EDITOR_WIDGET_EASING },
    );
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const updateLayer = (updatedLayer: BoxShadowLayer) =>
    onLayersChange(layers.map((layer) => (layer.id === updatedLayer.id ? updatedLayer : layer)));

  const addLayer = () => {
    const newLayer = createBoxShadowLayer();
    onLayersChange([...layers, newLayer]);
    openLayerId.value = newLayer.id;
  };

  const updatePreviewBox = (change: Partial<PreviewBox>) => {
    previewBox.value = { ...previewBox.value, ...change };
  };

  const copyCss = () => {
    void navigator.clipboard?.writeText(`box-shadow: ${serializedShadow};`);
    isCopied.value = true;
    window.setTimeout(() => {
      isCopied.value = false;
    }, COPY_FEEDBACK_DURATION_MS);
  };

  const box = previewBox.value;

  return createPortal(
    <div
      className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-black/60 font-mono text-[12px] text-white"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div
        ref={refDialog}
        role="dialog"
        aria-label="Editor de sombras"
        className="flex flex-col overflow-hidden rounded-lg bg-[#0a0a0a] shadow-2xl"
        style={{
          width: `min(${EDITOR_MAX_WIDTH_PX}px, calc(100vw - ${EDITOR_VIEWPORT_MARGIN_PX}px))`,
          height: `min(${EDITOR_MAX_HEIGHT_PX}px, calc(100vh - ${EDITOR_VIEWPORT_MARGIN_PX}px))`,
          border: PANEL_BORDER,
        }}
      >
        <div
          className="flex items-center gap-2 h-11 px-3 shrink-0"
          style={{ borderBottom: PANEL_BORDER }}
        >
          <span className="font-semibold">Editor de sombras</span>
          <span className="flex-1 min-w-0 truncate text-[#666]">
            box-shadow: {serializedShadow};
          </span>
          <button
            type="button"
            onClick={copyCss}
            className="flex items-center gap-1.5 h-7 px-2.5 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
          >
            <Icon name={isCopied.value ? "icon-check" : "icon-copy"} size={12} />
            {isCopied.value ? "Copiado" : "Copiar CSS"}
          </button>
          <button
            type="button"
            title="Cerrar (Esc)"
            onClick={onClose}
            className="flex items-center justify-center w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div className="grid flex-1 min-h-0" style={{ gridTemplateColumns: "300px 1fr 260px" }}>
          <div className="flex flex-col min-h-0" style={{ borderRight: PANEL_BORDER }}>
            <div className="flex items-center justify-between h-11 px-3 shrink-0">
              <span className="font-semibold">Sombras</span>
              <button
                type="button"
                onClick={addLayer}
                className="flex items-center gap-1.5 h-7 px-2.5 rounded bg-white/[0.16] text-white hover:opacity-90 transition-opacity"
              >
                <Icon name="icon-plus" size={11} />
                Agregar sombra
              </button>
            </div>
            <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "thin" }}>
              {layers.length === 0 && (
                <div className="px-3 py-6 text-center text-[#666]">
                  Sin sombras. Agrega una para empezar.
                </div>
              )}
              {layers.map((layer, layerIndex) => {
                const isOpen = openLayerId.value === layer.id;
                return (
                  <div
                    key={layer.id}
                    style={{ borderTop: PANEL_BORDER, opacity: layer.isActive ? 1 : 0.55 }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        openLayerId.value = isOpen ? null : layer.id;
                      }}
                      className="flex items-center gap-2 w-full h-10 px-3 text-left hover:bg-[#141414]"
                    >
                      <LayerSwatch color={layer.color} />
                      <span className="shrink-0 font-semibold">Sombra {layerIndex + 1}</span>
                      <span className="flex-1 min-w-0 truncate text-[#888]">
                        {layer.isInset ? "inset " : ""}
                        {layer.offsetX} {layer.offsetY} {layer.blur} {layer.spread}
                      </span>
                      <Icon
                        name="icon-chevron-right"
                        size={11}
                        className={cn(
                          "shrink-0 text-[#777] transition-transform",
                          isOpen && "rotate-90",
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="bg-[#0f0f0f]">
                        <ShadowLayerControls
                          layer={layer}
                          onChange={updateLayer}
                          onRemove={() =>
                            onLayersChange(layers.filter((candidate) => candidate.id !== layer.id))
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="shrink-0 p-3" style={{ borderTop: PANEL_BORDER }}>
              <SavePresetForm isDisabled={serializedShadow === "none"} onSave={onSavePreset} />
            </div>
          </div>

          <div
            className="flex items-center justify-center min-w-0 overflow-hidden"
            style={{ background: box.canvasColor }}
          >
            <div
              className="transition-[border-radius,width,height] duration-150"
              style={{
                width: box.width,
                height: box.height,
                maxWidth: "80%",
                maxHeight: "80%",
                background: box.backgroundColor,
                border: `1px solid ${box.borderColor}`,
                borderRadius: box.borderRadius,
                boxShadow: serializedShadow,
              }}
            />
          </div>

          <div
            className="flex flex-col gap-4 p-3 overflow-y-auto"
            style={{ borderLeft: PANEL_BORDER, scrollbarWidth: "thin" }}
          >
            <span className="font-semibold">Propiedades de la caja</span>
            {PREVIEW_COLOR_FIELDS.map((colorField) => (
              <div key={colorField.key} className="flex flex-col gap-1.5">
                <span className="text-[#999]">{colorField.label}</span>
                <div
                  className="flex items-center h-8 px-2 rounded bg-[#141414]"
                  style={{ border: PANEL_BORDER }}
                >
                  <ColorSwatchButton
                    value={box[colorField.key]}
                    onChange={(color) => updatePreviewBox({ [colorField.key]: color })}
                    label={box[colorField.key]}
                    swatchSize={14}
                    className="min-w-0 truncate"
                  />
                </div>
              </div>
            ))}
            <SliderField
              label="Radio del borde"
              value={box.borderRadius}
              min={0}
              max={10}
              unit="rem"
              onChange={(borderRadius) => updatePreviewBox({ borderRadius })}
            />
            <SliderField
              label="Alto"
              value={box.height}
              min={2}
              max={30}
              unit="rem"
              onChange={(height) => updatePreviewBox({ height })}
            />
            <SliderField
              label="Ancho"
              value={box.width}
              min={2}
              max={30}
              unit="rem"
              onChange={(width) => updatePreviewBox({ width })}
            />
          </div>
        </div>
      </div>
    </div>,
    portalTarget,
  );
};

export const BoxShadowSection = ({ boxShadow, onChange }: BoxShadowSectionProps) => {
  const layers = useSignal<Array<BoxShadowLayer>>(parseBoxShadow(boxShadow));
  const openLayerId = useSignal<number | null>(null);
  const selectedPresetValue = useSignal<string | null>(null);
  const customPresets = useSignal<Array<CustomShadowPreset>>(
    readLocalStorage<Array<CustomShadowPreset>>(HOVER_EDITOR_BOX_SHADOW_PRESETS_KEY) ?? [],
  );
  const isEditorOpen = useSignal(false);
  const refSection = useRef<HTMLDivElement>(null);

  const applyLayers = (nextLayers: Array<BoxShadowLayer>) => {
    layers.value = nextLayers;
    onChange(serializeBoxShadow(nextLayers));
  };

  const editLayers = (nextLayers: Array<BoxShadowLayer>) => {
    selectedPresetValue.value = null;
    applyLayers(nextLayers);
  };

  const applyPreset = (presetValue: string | null) => {
    selectedPresetValue.value = presetValue;
    openLayerId.value = null;
    applyLayers(presetValue === null ? [] : parseBoxShadow(presetValue));
  };

  const saveCustomPresets = (nextPresets: Array<CustomShadowPreset>) => {
    customPresets.value = nextPresets;
    saveLocalStorage(HOVER_EDITOR_BOX_SHADOW_PRESETS_KEY, nextPresets);
  };

  const saveCurrentAsPreset = (name: string) => {
    const value = serializeBoxShadow(layers.value);
    if (value === "none") return;
    saveCustomPresets([
      ...customPresets.value,
      { name: name || `Mío ${customPresets.value.length + 1}`, value },
    ]);
    selectedPresetValue.value = value;
  };

  const addLayer = () => {
    const newLayer = createBoxShadowLayer();
    editLayers([...layers.value, newLayer]);
    openLayerId.value = newLayer.id;
  };

  const rootNode = refSection.current?.getRootNode();
  const portalTarget = rootNode instanceof ShadowRoot ? rootNode : null;
  const hasNoShadow = layers.value.length === 0;

  return (
    <div ref={refSection} className="flex flex-col gap-3">
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={addLayer}
          className="flex flex-1 items-center justify-center gap-2 h-9 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
        >
          <Icon name="icon-plus" size={12} />
          Agregar sombra
        </button>
        <button
          type="button"
          onClick={() => {
            isEditorOpen.value = true;
          }}
          className="flex items-center justify-center gap-2 h-9 px-3 rounded bg-white/[0.08] text-white hover:bg-[#c6f432]/30 transition-colors"
          style={{ border: "1px solid rgba(142, 97, 227, 0.45)" }}
        >
          <Icon name="icon-external-link" size={12} />
          Editor
        </button>
      </div>

      {layers.value.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {layers.value.map((layer, layerIndex) => {
            const isOpen = openLayerId.value === layer.id;
            return (
              <div
                key={layer.id}
                className="rounded bg-[#0f0f0f]"
                style={{
                  border: `1px solid ${isOpen ? "#c6f432" : "#222"}`,
                  opacity: layer.isActive ? 1 : 0.55,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    openLayerId.value = isOpen ? null : layer.id;
                  }}
                  className="flex items-center gap-2 w-full h-9 px-2.5 text-left"
                >
                  <LayerSwatch color={layer.color} />
                  <span className="shrink-0 font-semibold">Sombra {layerIndex + 1}</span>
                  <span className="flex-1 min-w-0 truncate text-[#888]">
                    {layer.isInset ? "inset " : ""}
                    {layer.offsetX} {layer.offsetY} {layer.blur} {layer.spread}
                  </span>
                  <Icon
                    name="icon-chevron-right"
                    size={11}
                    className={cn("shrink-0 text-[#777] transition-transform", isOpen && "rotate-90")}
                  />
                </button>
                {isOpen && (
                  <ShadowLayerControls
                    layer={layer}
                    onChange={(updatedLayer) =>
                      editLayers(
                        layers.value.map((candidate) =>
                          candidate.id === updatedLayer.id ? updatedLayer : candidate,
                        ),
                      )
                    }
                    onRemove={() =>
                      editLayers(layers.value.filter((candidate) => candidate.id !== layer.id))
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[#999]">Presets</div>
      <div
        className="grid grid-cols-5 gap-2.5 p-3 rounded overflow-y-auto"
        style={{
          maxHeight: PRESET_GRID_MAX_HEIGHT_PX,
          background: "#f3f4f6",
          scrollbarWidth: "thin",
        }}
      >
        <button
          type="button"
          title="Sin sombra"
          aria-pressed={hasNoShadow}
          onClick={() => applyPreset(null)}
          className={cn(
            "flex items-center justify-center aspect-square rounded-md bg-white",
            hasNoShadow ? "text-[#c6f432]" : "text-[#6b7280] hover:text-[#374151]",
          )}
          style={{ border: `2px solid ${hasNoShadow ? "#c6f432" : "transparent"}` }}
        >
          <Icon name="icon-close" size={12} />
        </button>
        {BOX_SHADOW_PRESETS.map((presetValue, presetIndex) => (
          <PresetTile
            key={presetValue}
            value={presetValue}
            label={`#${presetIndex}`}
            isSelected={selectedPresetValue.value === presetValue}
            onApply={() => applyPreset(presetValue)}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[#999]">Mis presets</span>
        <SavePresetForm
          isDisabled={serializeBoxShadow(layers.value) === "none"}
          onSave={saveCurrentAsPreset}
        />
      </div>
      {customPresets.value.length > 0 ? (
        <div className="grid grid-cols-5 gap-2.5 p-3 rounded" style={{ background: "#f3f4f6" }}>
          {customPresets.value.map((customPreset, presetIndex) => (
            <PresetTile
              key={`${customPreset.name}-${presetIndex}`}
              value={customPreset.value}
              label={customPreset.name}
              isSelected={selectedPresetValue.value === customPreset.value}
              onApply={() => applyPreset(customPreset.value)}
              onDelete={() =>
                saveCustomPresets(
                  customPresets.value.filter((_, candidateIndex) => candidateIndex !== presetIndex),
                )
              }
            />
          ))}
        </div>
      ) : (
        <div className="text-[11px] text-[#555]">
          Arma una sombra y guárdala para reutilizarla en cualquier elemento.
        </div>
      )}

      {isEditorOpen.value && portalTarget && (
        <ShadowEditor
          layers={layers.value}
          portalTarget={portalTarget}
          onLayersChange={editLayers}
          onSavePreset={saveCurrentAsPreset}
          onClose={() => {
            isEditorOpen.value = false;
          }}
        />
      )}
    </div>
  );
};
