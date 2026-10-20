import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { RangeInput } from "../appearance/range-input";
import { useNativeChange } from "../appearance/use-native-change";
import { SwitchButton } from "../appearance/switch-button";

interface GoveeLight {
  sku: string;
  device: string;
  name: string;
}

export interface GoveeLightState {
  online: boolean;
  power: number | undefined;
  brightness: number | undefined;
  colorRgb: number | undefined;
  colorTemperatureK: number | undefined;
  /** What was last chosen in the «Modo» select ("preset:chill", "scene:Aurora"); Govee's cloud can't report it. */
  mode?: string;
}

export interface GoveePreset {
  id: string;
  name: string;
  color?: string;
  kelvin?: number;
  scene?: string;
  brightness: number;
  screens?: number;
}

interface GoveeLightChange {
  preset?: string;
  color?: string;
  brightness?: number;
  scene?: string;
}

interface GoveeLightCardProps {
  light: GoveeLight;
  presets: GoveePreset[];
  isChosen: boolean;
  onToggleChosen: () => void;
}

const WARM_KELVIN = 2700;
const COOL_KELVIN = 6500;

// White by temperature, from warm (2700 K) to cool (6500 K), like the app's white swatch.
const kelvinToHex = (kelvin: number) => {
  const amount = Math.min(1, Math.max(0, (kelvin - WARM_KELVIN) / (COOL_KELVIN - WARM_KELVIN)));
  const mix = (warm: number, cool: number) => Math.round(warm + (cool - warm) * amount).toString(16).padStart(2, "0");
  return `#${mix(255, 220)}${mix(180, 232)}${mix(107, 255)}`;
};

const lightColor = (state: GoveeLightState) => {
  if (state.colorRgb) return `#${state.colorRgb.toString(16).padStart(6, "0")}`;
  if (state.colorTemperatureK) return kelvinToHex(state.colorTemperatureK);
  return "#ffffff";
};

const PRESET_PREFIX = "preset:";
const SCENE_PREFIX = "scene:";
const SCENE_SWATCH = "conic-gradient(#ff4d4d, #ffb84d, #f5ff4d, #4dff88, #4dd2ff, #7a4dff, #ff4dd8, #ff4d4d)";

/**
 * The card's state right after a change. Govee's cloud takes a few seconds to report a new color (and never reports
 * a scene), so the card shows what was sent instead of reading it back stale.
 */
export const withLightChange = (previous: GoveeLightState | undefined, change: GoveeLightChange, presets: GoveePreset[]): GoveeLightState => {
  const preset = presets.find((option) => option.id === change.preset);
  const shownColor = change.color ?? preset?.color;
  const mode = preset ? `${PRESET_PREFIX}${preset.id}` : change.scene ? `${SCENE_PREFIX}${change.scene}` : change.color ? undefined : previous?.mode;
  return {
    online: previous?.online ?? true,
    power: 1,
    brightness: change.brightness ?? preset?.brightness ?? previous?.brightness,
    colorRgb: preset?.kelvin ? 0 : shownColor ? Number.parseInt(shownColor.slice(1), 16) : previous?.colorRgb,
    colorTemperatureK: preset?.kelvin ?? previous?.colorTemperatureK,
    mode,
  };
};

const isSceneMode = (mode: string | undefined, presets: GoveePreset[]) =>
  Boolean(mode?.startsWith(SCENE_PREFIX) || presets.find((preset) => `${PRESET_PREFIX}${preset.id}` === mode)?.scene);

const modeName = (mode: string | undefined, presets: GoveePreset[]) => {
  if (mode?.startsWith(SCENE_PREFIX)) return mode.slice(SCENE_PREFIX.length);
  return presets.find((preset) => `${PRESET_PREFIX}${preset.id}` === mode)?.name;
};

export const GoveeLightCard = ({ light, presets, isChosen, onToggleChosen }: GoveeLightCardProps) => {
  const queryClient = useQueryClient();
  const stateKey = ["govee", "light", light.device];
  const state = useQuery({
    queryKey: stateKey,
    queryFn: async ({ signal }) => {
      const read = await apiRequest<GoveeLightState>(`/govee/devices/${encodeURIComponent(light.device)}/state?sku=${light.sku}`, { signal });
      return { ...read, mode: queryClient.getQueryData<GoveeLightState>(stateKey)?.mode };
    },
    staleTime: 60_000,
  });
  const power = useMutation({
    mutationFn: (isOn: boolean) => apiRequest<GoveeLightState>(`/govee/devices/${encodeURIComponent(light.device)}/power`, { method: "POST", body: { sku: light.sku, on: isOn } }),
    onSuccess: (next) => queryClient.setQueryData(stateKey, next),
  });
  const change = useMutation({
    mutationFn: (next: GoveeLightChange) => apiRequest<GoveeLightState>(`/govee/devices/${encodeURIComponent(light.device)}/change`, { method: "POST", body: { sku: light.sku, ...next } }),
    // Govee's cloud takes a moment to report what it just did: the card shows the change right away.
    onSuccess: (_read, next) => queryClient.setQueryData<GoveeLightState>(stateKey, (previous) => withLightChange(previous, next, presets)),
  });
  const [brightnessDraft, setBrightnessDraft] = useState<number | null>(null);
  const [colorDraft, setColorDraft] = useState<string | null>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  // Each command counts against Govee's daily limit: the color goes once, when the picker is let go.
  useNativeChange(colorInputRef, () => {
    if (colorDraft === null) return;
    change.mutate({ color: colorDraft }, { onSettled: () => setColorDraft(null) });
  });
  const current = state.data;
  const isOnline = current?.online === true;
  const isOn = isOnline && current?.power === 1;
  const color = colorDraft ?? (current ? lightColor(current) : "#ffffff");
  const isScene = !colorDraft && isSceneMode(current?.mode, presets);
  const shownMode = modeName(current?.mode, presets);
  const scenes = useQuery({
    queryKey: ["govee", "scenes", light.device],
    queryFn: ({ signal }) => apiRequest<string[]>(`/govee/devices/${encodeURIComponent(light.device)}/scenes?sku=${light.sku}`, { signal }),
    enabled: isOnline,
    staleTime: Infinity,
  });
  const brightness = brightnessDraft ?? current?.brightness ?? 0;
  const statusText = state.isPending ? "Leyendo…" : !current ? "No respondió" : !isOnline ? "Sin conexión" : isOn ? [`Encendida · ${current.brightness ?? 0}%`, shownMode].filter(Boolean).join(" · ") : "Apagada";

  return (
    <article className="settings-card flex flex-col overflow-hidden" style={{ opacity: current && !isOnline ? 0.55 : 1 }}>
      <div
        className="relative grid h-[88px] place-items-center"
        style={{ background: isOn ? `radial-gradient(circle at 50% 120%, ${color}cc, ${color}33 55%, transparent 80%)` : "rgba(255, 255, 255, 0.03)" }}
      >
        <span
          className="size-[34px] rounded-full"
          style={{
            background: isOn ? (isScene ? SCENE_SWATCH : color) : "rgba(255, 255, 255, 0.08)",
            boxShadow: isOn ? `0 0 ${12 + (current?.brightness ?? 0) / 3}px ${color}` : "inset 0 0 0 1px rgba(255, 255, 255, 0.12)",
          }}
        />
        <span className="settings-tag absolute top-[8px] right-[8px] m-0">{light.sku}</span>
      </div>
      <div className="flex flex-col gap-[10px] p-[14px]">
        <div className="flex items-center justify-between gap-[10px]">
          <div className="min-w-0">
            <div className="settings-label truncate">{light.name}</div>
            <div className="settings-hint">{statusText}</div>
          </div>
          <SwitchButton id={`govee-power-${light.device}`} label={`Encender ${light.name}`} isOn={isOn} onToggle={() => isOnline && !power.isPending && power.mutate(!isOn)} />
        </div>
        {isOn ? (
          <div className="flex flex-col gap-[8px]">
            <div className="flex items-center gap-[8px]">
              <input
                type="color"
                aria-label={`Color de ${light.name}`}
                className="h-[32px] w-[36px] shrink-0 cursor-pointer rounded-[8px] border-0 bg-transparent p-0"
                ref={colorInputRef}
                value={colorDraft ?? color}
                onChange={(event) => setColorDraft(event.target.value)}
              />
              <select
                className="settings-input h-[32px] min-w-0 flex-1 text-[12.5px]"
                aria-label={`Modo de ${light.name}`}
                value={current?.mode ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value.startsWith(PRESET_PREFIX)) change.mutate({ preset: value.slice(PRESET_PREFIX.length) });
                  if (value.startsWith(SCENE_PREFIX)) change.mutate({ scene: value.slice(SCENE_PREFIX.length) });
                }}
              >
                <option value="">Modo</option>
                <optgroup label="Mis modos">
                  {presets.map((preset) => (
                    <option key={preset.id} value={`${PRESET_PREFIX}${preset.id}`}>
                      {preset.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={scenes.isPending ? "Escenas de Govee (cargando…)" : "Escenas de Govee"}>
                  {scenes.data?.map((name) => (
                    <option key={name} value={`${SCENE_PREFIX}${name}`}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div className="flex items-center gap-[8px] [&>input]:min-w-0 [&>input]:flex-1">
              <RangeInput
                id={`govee-brightness-${light.device}`}
                min={1}
                max={100}
                step={1}
                value={brightness}
                onValue={setBrightnessDraft}
                onCommit={() => {
                  if (brightnessDraft !== null) change.mutate({ brightness: brightnessDraft }, { onSettled: () => setBrightnessDraft(null) });
                }}
              />
              <span className="settings-hint m-0 w-[34px] shrink-0 text-right">{brightness}%</span>
            </div>
            {change.error ? <div className="settings-hint m-0">{change.error.message}</div> : null}
          </div>
        ) : null}
        <label className="flex cursor-pointer items-center gap-[8px] text-[12px]">
          <input type="checkbox" checked={isChosen} onChange={onToggleChosen} />
          <span className="settings-hint m-0">Sigue a Workspaces</span>
        </label>
      </div>
    </article>
  );
};
