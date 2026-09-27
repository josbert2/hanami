import { useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import { BACKGROUND_PRESETS, type BackgroundPreset } from "~web/utils/background-presets";
import { cn } from "~web/utils/helpers";
import { createLayerId, splitShadowLayers } from "~web/utils/text-shadow";
import { EditableValue } from "./editable-value";

interface BackgroundSectionProps {
  backgroundImage: string;
  backgroundBlendMode: string;
  onImageChange: (backgroundImage: string) => void;
  onBlendModeChange: (backgroundBlendMode: string) => void;
  onColorChange: (backgroundColor: string) => void;
}

interface BackgroundLayer {
  id: number;
  value: string;
  blendMode: string;
  isHidden: boolean;
}

interface DraggedLayer {
  id: number;
  offsetY: number;
}

interface LayerKind {
  prefix: string;
  label: string;
}

interface LayerActionButtonProps {
  title: string;
  icon: string;
  onClick: () => void;
}

interface PresetTileProps {
  preset: BackgroundPreset;
  onApply: () => void;
}

const NEW_LAYER_VALUE = "linear-gradient(135deg, #8e61e3 0%, #3ecf8e 100%)";
const PRESET_GRID_MAX_HEIGHT_PX = 232;
const PANEL_BORDER = "1px solid #222";

const BLEND_MODES = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

const LAYER_KINDS: Array<LayerKind> = [
  { prefix: "repeating-", label: "Repetido" },
  { prefix: "-webkit-repeating", label: "Repetido" },
  { prefix: "linear-gradient", label: "Lineal" },
  { prefix: "-webkit-linear", label: "Lineal" },
  { prefix: "radial-gradient", label: "Radial" },
  { prefix: "-webkit-radial", label: "Radial" },
  { prefix: "conic-gradient", label: "Cónico" },
  { prefix: "url(", label: "Imagen" },
];

const describeLayer = (value: string) =>
  LAYER_KINDS.find((layerKind) => value.trim().toLowerCase().startsWith(layerKind.prefix))
    ?.label ?? "Capa";

const parseLayers = (backgroundImage: string, backgroundBlendMode: string) => {
  if (!backgroundImage || backgroundImage === "none") return [];
  const blendModes = splitShadowLayers(backgroundBlendMode || "normal");
  return splitShadowLayers(backgroundImage).map((value, layerIndex) => ({
    id: createLayerId(),
    value,
    blendMode: blendModes[layerIndex % blendModes.length] ?? "normal",
    isHidden: false,
  }));
};

const PresetTile = ({ preset, onApply }: PresetTileProps) => (
  <button
    type="button"
    title={preset.value}
    onClick={onApply}
    className="aspect-square rounded transition-transform hover:scale-110"
    style={{
      backgroundColor: preset.color,
      backgroundImage: preset.value,
      backgroundBlendMode: preset.blend,
      border: "1px solid rgba(255, 255, 255, 0.08)",
    }}
  />
);

const LayerActionButton = ({ title, icon, onClick }: LayerActionButtonProps) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className="flex items-center justify-center w-6 h-6 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
  >
    <Icon name={icon} size={13} />
  </button>
);

export const BackgroundSection = (props: BackgroundSectionProps) => {
  const layers = useSignal<Array<BackgroundLayer>>(
    parseLayers(props.backgroundImage, props.backgroundBlendMode),
  );
  const openLayerId = useSignal<number | null>(null);
  const draggedLayer = useSignal<DraggedLayer | null>(null);

  const applyLayers = (nextLayers: Array<BackgroundLayer>) => {
    layers.value = nextLayers;
    const visibleLayers = nextLayers.filter((layer) => !layer.isHidden);
    props.onImageChange(
      visibleLayers.length ? visibleLayers.map((layer) => layer.value).join(", ") : "none",
    );
    props.onBlendModeChange(
      visibleLayers.length ? visibleLayers.map((layer) => layer.blendMode).join(", ") : "normal",
    );
  };

  const updateLayer = (updatedLayer: BackgroundLayer) =>
    applyLayers(
      layers.value.map((layer) => (layer.id === updatedLayer.id ? updatedLayer : layer)),
    );

  const addLayer = () => {
    const newLayer = {
      id: createLayerId(),
      value: NEW_LAYER_VALUE,
      blendMode: "normal",
      isHidden: false,
    };
    applyLayers([newLayer, ...layers.value]);
    openLayerId.value = newLayer.id;
  };

  const applyPreset = (preset: BackgroundPreset) => {
    openLayerId.value = null;
    if (preset.color) props.onColorChange(preset.color);
    applyLayers(parseLayers(preset.value, preset.blend ?? "normal"));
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
        Agregar capa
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
                className={cn("rounded bg-[#0f0f0f]", isDragged && "relative z-10 shadow-lg")}
                style={{
                  border: `1px solid ${isOpen ? "#8e61e3" : "#222"}`,
                  transform: isDragged
                    ? `translateY(${draggedLayer.value?.offsetY ?? 0}px)`
                    : undefined,
                  opacity: layer.isHidden ? 0.5 : 1,
                }}
              >
                <div className="flex items-center gap-1.5 h-9 pr-1.5">
                  <span
                    title="Arrastra para reordenar"
                    onPointerDown={(event) => startReorder(event, layer.id)}
                    className="flex items-center h-full pl-2 pr-0.5 text-[#555] hover:text-white cursor-grab select-none"
                  >
                    ≡
                  </span>
                  <span
                    className="w-4 h-4 shrink-0 rounded-sm"
                    style={{ backgroundImage: layer.value, border: "1px solid #333" }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      openLayerId.value = isOpen ? null : layer.id;
                    }}
                    className="flex-1 min-w-0 truncate text-left"
                  >
                    {describeLayer(layer.value)}
                    <span className="text-[#777]"> · {layer.blendMode}</span>
                  </button>
                  <LayerActionButton
                    title={layer.isHidden ? "Mostrar capa" : "Ocultar capa"}
                    icon={layer.isHidden ? "icon-eye-off" : "icon-eye"}
                    onClick={() => updateLayer({ ...layer, isHidden: !layer.isHidden })}
                  />
                  <LayerActionButton
                    title="Duplicar capa"
                    icon="icon-duplicate"
                    onClick={() => {
                      const layerIndex = layers.value.indexOf(layer);
                      const duplicatedLayers = [...layers.value];
                      duplicatedLayers.splice(layerIndex + 1, 0, { ...layer, id: createLayerId() });
                      applyLayers(duplicatedLayers);
                    }}
                  />
                  <LayerActionButton
                    title="Quitar capa"
                    icon="icon-minus"
                    onClick={() =>
                      applyLayers(layers.value.filter((candidate) => candidate.id !== layer.id))
                    }
                  />
                </div>
                {isOpen && (
                  <div className="flex flex-col gap-2.5 px-3 pt-1 pb-3">
                    <div
                      className="h-16 rounded"
                      style={{ backgroundImage: layer.value, border: PANEL_BORDER }}
                    />
                    <div
                      className="flex px-2 py-1.5 rounded bg-[#141414]"
                      style={{ border: PANEL_BORDER }}
                    >
                      <EditableValue
                        value={layer.value}
                        onChange={(value) => updateLayer({ ...layer, value })}
                        isNumeric={false}
                        className="truncate font-normal"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-[#999]">Mezcla</span>
                      <select
                        value={layer.blendMode}
                        onChange={(event) =>
                          updateLayer({ ...layer, blendMode: event.currentTarget.value })
                        }
                        className="h-7 px-2 rounded bg-[#141414] text-white outline-none"
                        style={{ border: PANEL_BORDER }}
                      >
                        {BLEND_MODES.map((blendMode) => (
                          <option key={blendMode} value={blendMode}>
                            {blendMode}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 text-[#999]">
        <Icon name="icon-book-open" size={12} />
        Presets
      </div>
      <div
        className="grid grid-cols-7 gap-1.5 overflow-y-auto pr-0.5"
        style={{ maxHeight: PRESET_GRID_MAX_HEIGHT_PX, scrollbarWidth: "thin" }}
      >
        {BACKGROUND_PRESETS.map((preset, presetIndex) => (
          <PresetTile key={presetIndex} preset={preset} onApply={() => applyPreset(preset)} />
        ))}
      </div>
    </div>
  );
};
