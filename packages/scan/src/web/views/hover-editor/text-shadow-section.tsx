import { useSignal } from "@preact/signals";
import { useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  HOVER_EDITOR_SHADOW_PAD_HEIGHT_PX,
  HOVER_EDITOR_SHADOW_PAD_RANGE_PX,
  HOVER_EDITOR_TEXT_SHADOW_PRESETS_KEY,
} from "~web/constants";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import {
  type TextShadowLayer,
  createLayerId,
  formatTextShadowLayer,
  parseTextShadow,
  serializeTextShadow,
} from "~web/utils/text-shadow";
import { ColorSwatchButton } from "./color-swatch-button";
import { EditableValue } from "./editable-value";

interface TextShadowSectionProps {
  textShadow: string;
  onChange: (textShadow: string) => void;
}

interface ShadowPreset {
  name: string;
  value: string;
}

interface LayerEditorProps {
  layer: TextShadowLayer;
  onChange: (layer: TextShadowLayer) => void;
}

interface PresetButtonProps {
  preset: ShadowPreset;
  onApply: () => void;
  onDelete?: () => void;
}

interface ShadowLengthField {
  label: string;
  key: ShadowLengthKey;
}

interface DraggedLayer {
  id: number;
  offsetY: number;
}

type ShadowLengthKey = "offsetX" | "blur" | "offsetY";

const SHADOW_LENGTH_UNITS = ["px", "em", "rem", "vw", "vh"];

const SHADOW_LENGTH_FIELDS: Array<ShadowLengthField> = [
  { label: "X", key: "offsetX" },
  { label: "Blur", key: "blur" },
  { label: "Y", key: "offsetY" },
];

const BUILT_IN_PRESETS: Array<ShadowPreset> = [
  { name: "Small", value: "0 1px 2px rgba(0, 0, 0, .4)" },
  { name: "Regular", value: "0 2px 4px rgba(0, 0, 0, .5)" },
  { name: "Large", value: "0 8px 16px rgba(0, 0, 0, .5)" },
  {
    name: "Outline",
    value:
      "2px 0 0 #000, -2px 0 0 #000, 0 2px 0 #000, 0 -2px 0 #000, 1px 1px #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000",
  },
  { name: "Retro", value: "0.06em 0.06em 0 #fff, 0.12em 0.12em 0 rgba(0, 0, 0, 0.15)" },
  {
    name: "Heavy",
    value:
      "0px 4px 3px rgba(0,0,0,0.4), 0px 8px 13px rgba(0,0,0,0.1), 0px 18px 23px rgba(0,0,0,0.1)",
  },
  {
    name: "3D",
    value:
      "0 1px 0 #ccc, 0 2px 0 #c9c9c9, 0 3px 0 #bbb, 0 4px 0 #b9b9b9, 0 5px 0 #aaa, 0 6px 1px rgba(0,0,0,.1), 0 0 5px rgba(0,0,0,.1), 0 1px 3px rgba(0,0,0,.3), 0 3px 5px rgba(0,0,0,.2), 0 5px 10px rgba(0,0,0,.25), 0 10px 10px rgba(0,0,0,.2), 0 20px 20px rgba(0,0,0,.15)",
  },
  {
    name: "Heavy 3D",
    value:
      "0 1px 0 #1f1f1f, 0 2px 0 #1a1a1a, 0 3px 0 #141414, 0 4px 0 #0f0f0f, 0 5px 0 #0a0a0a, 0 6px 0 #050505, 0 7px 0 black, 0 8px 0 black, 0 0 5px rgba(31, 20, 20, 0.05), 0 -1px 3px rgba(31, 20, 20, 0.2), 0 9px 9px rgba(31, 20, 20, 0.3), 0 12px 12px rgba(31, 20, 20, 0.3), 0 15px 15px rgba(31, 20, 20, 0.3)",
  },
];

const DEFAULT_LAYER_VALUE = "0 2px 4px rgba(0, 0, 0, 0.5)";

const toPixels = (length: string) => Number.parseFloat(length) || 0;

const clampToPadRange = (value: number) =>
  Math.round(
    Math.max(-HOVER_EDITOR_SHADOW_PAD_RANGE_PX, Math.min(HOVER_EDITOR_SHADOW_PAD_RANGE_PX, value)),
  );

const LayerEditor = ({ layer, onChange }: LayerEditorProps) => {
  const refPad = useRef<HTMLDivElement>(null);
  const offsetX = toPixels(layer.offsetX);
  const offsetY = toPixels(layer.offsetY);

  const handlePadPointerDown = (event: PointerEvent) => {
    const pad = refPad.current;
    if (!pad) return;
    event.preventDefault();
    const update = (pointerEvent: PointerEvent) => {
      const rect = pad.getBoundingClientRect();
      const halfWidth = rect.width / 2;
      const halfHeight = rect.height / 2;
      const nextX =
        ((pointerEvent.clientX - rect.left - halfWidth) / halfWidth) *
        HOVER_EDITOR_SHADOW_PAD_RANGE_PX;
      const nextY =
        ((pointerEvent.clientY - rect.top - halfHeight) / halfHeight) *
        HOVER_EDITOR_SHADOW_PAD_RANGE_PX;
      onChange({
        ...layer,
        offsetX: `${clampToPadRange(nextX)}px`,
        offsetY: `${clampToPadRange(nextY)}px`,
      });
    };
    update(event);
    const handlePointerUp = () => {
      document.removeEventListener("pointermove", update);
      document.removeEventListener("pointerup", handlePointerUp);
    };
    document.addEventListener("pointermove", update);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const dotLeft = 50 + (clampToPadRange(offsetX) / HOVER_EDITOR_SHADOW_PAD_RANGE_PX) * 50;
  const dotTop = 50 + (clampToPadRange(offsetY) / HOVER_EDITOR_SHADOW_PAD_RANGE_PX) * 50;

  return (
    <div className="flex flex-col gap-3 px-3 pt-3 pb-3">
      <div
        ref={refPad}
        onPointerDown={handlePadPointerDown}
        className="relative w-full rounded bg-[#141414] cursor-crosshair overflow-hidden"
        style={{ height: HOVER_EDITOR_SHADOW_PAD_HEIGHT_PX, border: "1px solid #222" }}
      >
        <span className="absolute left-1/2 top-0 bottom-0 w-px bg-[#222]" />
        <span className="absolute top-1/2 left-0 right-0 h-px bg-[#222]" />
        <span className="absolute right-1.5 top-1/2 mt-0.5 text-[10px] text-[#555]">X</span>
        <span className="absolute left-1/2 bottom-1 ml-1 text-[10px] text-[#555]">Y</span>
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[34px] font-bold text-white pointer-events-none select-none"
          style={{ textShadow: formatTextShadowLayer(layer) }}
        >
          A
        </span>
        <span
          className="absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.16] pointer-events-none"
          style={{ left: `${dotLeft}%`, top: `${dotTop}%`, boxShadow: "0 0 0 2px #0a0a0a" }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        {SHADOW_LENGTH_FIELDS.map((lengthField) => (
          <div key={lengthField.key} className="flex items-center gap-1 min-w-0">
            <span className="shrink-0 text-[#666]">{lengthField.label}</span>
            <EditableValue
              value={layer[lengthField.key]}
              onChange={(nextValue) => onChange({ ...layer, [lengthField.key]: nextValue })}
              min={lengthField.key === "blur" ? 0 : undefined}
              units={SHADOW_LENGTH_UNITS}
              onUnitChange={(unit) => `${Number.parseFloat(layer[lengthField.key]) || 0}${unit}`}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[#666]">Color</span>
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
};

const PresetButton = ({ preset, onApply, onDelete }: PresetButtonProps) => (
  <div className="group relative">
    <button
      type="button"
      title={preset.value}
      onClick={onApply}
      className="flex w-full flex-col items-center gap-1.5 pt-2 pb-3 rounded bg-[#141414] hover:bg-[#1e1e1e] transition-colors"
      style={{ border: "1px solid #222" }}
    >
      <span
        className="text-[20px] leading-7 font-bold text-white"
        style={{ textShadow: preset.value }}
      >
        A
      </span>
      <span className="max-w-full truncate px-1 text-[10px] text-[#888]">{preset.name}</span>
    </button>
    {onDelete && (
      <button
        type="button"
        title="Borrar preset"
        onClick={onDelete}
        className="absolute -top-1.5 -right-1.5 hidden w-4 h-4 items-center justify-center rounded-full bg-[#1e1e1e] text-[#999] hover:text-white group-hover:flex"
        style={{ border: "1px solid #333" }}
      >
        <Icon name="icon-close" size={9} />
      </button>
    )}
  </div>
);

export const TextShadowSection = ({ textShadow, onChange }: TextShadowSectionProps) => {
  const layers = useSignal<Array<TextShadowLayer>>(parseTextShadow(textShadow));
  const openLayerId = useSignal<number | null>(null);
  const customPresets = useSignal<Array<ShadowPreset>>(
    readLocalStorage<Array<ShadowPreset>>(HOVER_EDITOR_TEXT_SHADOW_PRESETS_KEY) ?? [],
  );
  const isNamingPreset = useSignal(false);
  const presetName = useSignal("");
  const draggedLayer = useSignal<DraggedLayer | null>(null);

  const applyLayers = (nextLayers: Array<TextShadowLayer>) => {
    layers.value = nextLayers;
    onChange(serializeTextShadow(nextLayers));
  };

  const updateLayer = (updatedLayer: TextShadowLayer) =>
    applyLayers(layers.value.map((layer) => (layer.id === updatedLayer.id ? updatedLayer : layer)));

  const addLayer = () => {
    const [newLayer] = parseTextShadow(DEFAULT_LAYER_VALUE);
    applyLayers([...layers.value, newLayer]);
    openLayerId.value = newLayer.id;
  };

  const applyPreset = (preset: ShadowPreset) => {
    applyLayers(parseTextShadow(preset.value));
    openLayerId.value = null;
  };

  const saveCustomPresets = (nextPresets: Array<ShadowPreset>) => {
    customPresets.value = nextPresets;
    saveLocalStorage(HOVER_EDITOR_TEXT_SHADOW_PRESETS_KEY, nextPresets);
  };

  const saveCurrentAsPreset = () => {
    const value = serializeTextShadow(layers.value);
    if (value === "none") return;
    const name = presetName.value.trim() || `Preset ${customPresets.value.length + 1}`;
    saveCustomPresets([...customPresets.value, { name, value }]);
    presetName.value = "";
    isNamingPreset.value = false;
  };

  const startReorder = (event: PointerEvent, layerId: number) => {
    event.preventDefault();
    event.stopPropagation();
    const startPointerY = event.clientY;
    const rowElement =
      event.currentTarget instanceof Element
        ? event.currentTarget.closest("[data-layer-row]")
        : null;
    const rowHeight = rowElement?.getBoundingClientRect().height || 1;
    draggedLayer.value = { id: layerId, offsetY: 0 };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      draggedLayer.value = { id: layerId, offsetY: moveEvent.clientY - startPointerY };
    };
    const handlePointerUp = (upEvent: PointerEvent) => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      draggedLayer.value = null;
      const currentIndex = layers.value.findIndex((layer) => layer.id === layerId);
      const indexShift = Math.round((upEvent.clientY - startPointerY) / rowHeight);
      const targetIndex = Math.max(0, Math.min(layers.value.length - 1, currentIndex + indexShift));
      if (targetIndex === currentIndex) return;
      const reorderedLayers = [...layers.value];
      const [movedLayer] = reorderedLayers.splice(currentIndex, 1);
      reorderedLayers.splice(targetIndex, 0, movedLayer);
      applyLayers(reorderedLayers);
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={addLayer}
        className="flex items-center justify-center gap-2 h-9 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
      >
        <Icon name="icon-plus" size={12} />
        Agregar text shadow
      </button>

      {layers.value.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {layers.value.map((layer) => {
            const isOpen = openLayerId.value === layer.id;
            const isDragged = draggedLayer.value?.id === layer.id;
            return (
              <div
                key={layer.id}
                data-layer-row=""
                className={cn(
                  "rounded bg-[#0f0f0f] transition-shadow",
                  isDragged && "relative z-10 shadow-lg",
                )}
                style={{
                  border: `1px solid ${isOpen ? "#c6f432" : "#222"}`,
                  transform: isDragged
                    ? `translateY(${draggedLayer.value?.offsetY ?? 0}px)`
                    : undefined,
                  opacity: layer.isHidden ? 0.5 : 1,
                }}
              >
                <div className="flex items-center gap-2 h-9 pr-1">
                  <span
                    title="Arrastra para reordenar"
                    onPointerDown={(event) => startReorder(event, layer.id)}
                    className="flex items-center h-full pl-2 pr-0.5 text-[#555] hover:text-white cursor-grab select-none"
                  >
                    ≡
                  </span>
                  <ColorSwatchButton
                    value={layer.color}
                    onChange={(color) => updateLayer({ ...layer, color })}
                    swatchSize={16}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      openLayerId.value = isOpen ? null : layer.id;
                    }}
                    className="flex-1 min-w-0 truncate text-left font-semibold"
                  >
                    {layer.offsetX} {layer.offsetY} {layer.blur}
                  </button>
                  <button
                    type="button"
                    title={layer.isHidden ? "Mostrar" : "Ocultar"}
                    onClick={() => updateLayer({ ...layer, isHidden: !layer.isHidden })}
                    className="flex items-center justify-center w-6 h-6 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
                  >
                    <Icon name={layer.isHidden ? "icon-eye-off" : "icon-eye"} size={13} />
                  </button>
                  <button
                    type="button"
                    title="Duplicar capa"
                    onClick={() => {
                      const layerIndex = layers.value.indexOf(layer);
                      const duplicatedLayers = [...layers.value];
                      duplicatedLayers.splice(layerIndex + 1, 0, { ...layer, id: createLayerId() });
                      applyLayers(duplicatedLayers);
                    }}
                    className="flex items-center justify-center w-6 h-6 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
                  >
                    <Icon name="icon-duplicate" size={13} />
                  </button>
                  <button
                    type="button"
                    title="Quitar capa"
                    onClick={() =>
                      applyLayers(layers.value.filter((candidate) => candidate.id !== layer.id))
                    }
                    className="flex items-center justify-center w-6 h-6 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
                  >
                    <Icon name="icon-minus" size={13} />
                  </button>
                </div>
                {isOpen && <LayerEditor layer={layer} onChange={updateLayer} />}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 text-[#999]">
        <Icon name="icon-book-open" size={12} />
        Presets
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {BUILT_IN_PRESETS.map((preset) => (
          <PresetButton key={preset.name} preset={preset} onApply={() => applyPreset(preset)} />
        ))}
      </div>

      <div className="flex items-center justify-between text-[#999]">
        Mis presets
        {!isNamingPreset.value && (
          <button
            type="button"
            disabled={serializeTextShadow(layers.value) === "none"}
            onClick={() => {
              isNamingPreset.value = true;
            }}
            className="px-2 h-6 rounded text-[11px] hover:text-white hover:bg-[#1e1e1e] disabled:opacity-40 disabled:hover:bg-transparent"
          >
            + Guardar actual
          </button>
        )}
      </div>
      {isNamingPreset.value && (
        <div className="flex gap-1.5">
          <input
            value={presetName.value}
            placeholder="Nombre del preset"
            onInput={(event) => {
              presetName.value = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") saveCurrentAsPreset();
              if (event.key === "Escape") isNamingPreset.value = false;
            }}
            ref={(inputElement) => inputElement?.focus()}
            className="flex-1 min-w-0 px-2 py-1 rounded bg-[#141414] text-white outline-none placeholder:text-[#555]"
            style={{ border: "1px solid #c6f432" }}
          />
          <button
            type="button"
            onClick={saveCurrentAsPreset}
            className="px-2.5 rounded bg-[#1e1e1e] hover:bg-[#262626]"
          >
            Guardar
          </button>
        </div>
      )}
      {customPresets.value.length > 0 ? (
        <div className="grid grid-cols-4 gap-1.5">
          {customPresets.value.map((preset, presetIndex) => (
            <PresetButton
              key={`${preset.name}-${presetIndex}`}
              preset={preset}
              onApply={() => applyPreset(preset)}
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
    </div>
  );
};
