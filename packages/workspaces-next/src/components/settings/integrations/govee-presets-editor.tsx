import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import type { GoveePreset } from "./govee-light-card";

interface GoveePresetsEditorProps {
  presets: GoveePreset[];
  sceneNames: string[];
  onClose: () => void;
}

type PresetKind = "color" | "white" | "scene";

const PRESET_KINDS: PresetKind[] = ["color", "white", "scene"];
const toKind = (value: string) => PRESET_KINDS.find((kind) => kind === value) ?? "color";
const PRESETS_QUERY_KEY = ["govee", "presets"];
const BRIGHTNESS_STEPS = [5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 85, 100];
const WHITE_TONES = [
  { kelvin: 2700, label: "Cálido (2700 K)" },
  { kelvin: 3500, label: "Suave (3500 K)" },
  { kelvin: 4500, label: "Neutro (4500 K)" },
  { kelvin: 5500, label: "Día (5500 K)" },
  { kelvin: 6500, label: "Frío (6500 K)" },
];
const DEFAULT_WHITE_KELVIN = 4500;
const SCREEN_STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const SCREENS_UNCHANGED = "";

const kindOf = (preset: GoveePreset): PresetKind => (preset.scene ? "scene" : preset.kelvin ? "white" : "color");

// Switching kind keeps only what that kind uses; a scene keeps its color as the fallback for lights without it.
const withKind = (preset: GoveePreset, kind: PresetKind, firstScene: string): GoveePreset => {
  const base = { id: preset.id, name: preset.name, brightness: preset.brightness, screens: preset.screens };
  if (kind === "white") return { ...base, kelvin: preset.kelvin ?? DEFAULT_WHITE_KELVIN };
  if (kind === "scene") return { ...base, scene: preset.scene ?? firstScene, color: preset.color ?? "#ffffff" };
  return { ...base, color: preset.color ?? "#ffffff" };
};

export const GoveePresetsEditor = ({ presets, sceneNames, onClose }: GoveePresetsEditorProps) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(presets);
  const save = useMutation({
    mutationFn: (next: GoveePreset[]) => apiRequest<GoveePreset[]>("/govee/presets", { method: "PUT", body: { presets: next } }),
    onSuccess: (saved) => queryClient.setQueryData(PRESETS_QUERY_KEY, saved),
  });
  const reset = useMutation({
    mutationFn: () => apiRequest<GoveePreset[]>("/govee/presets", { method: "DELETE" }),
    onSuccess: (saved) => {
      queryClient.setQueryData(PRESETS_QUERY_KEY, saved);
      setDraft(saved);
    },
  });
  const commit = (next: GoveePreset[]) => {
    setDraft(next);
    save.mutate(next);
  };
  const update = (index: number, changes: Partial<GoveePreset>, shouldSave = true) => {
    const next = draft.map((preset, position) => (position === index ? { ...preset, ...changes } : preset));
    if (shouldSave) commit(next);
    else setDraft(next);
  };

  return (
    <div className="settings-card mb-[12px]">
      {draft.map((preset, index) => {
        const kind = kindOf(preset);
        return (
          <div className="settings-row flex-wrap" key={preset.id}>
            <input
              className="settings-input w-[140px]"
              aria-label="Nombre del modo"
              value={preset.name}
              onChange={(event) => update(index, { name: event.target.value }, false)}
              onBlur={() => save.mutate(draft)}
            />
            <div className="flex flex-1 flex-wrap items-center justify-end gap-[8px]">
              <select className="settings-input" aria-label="Tipo" value={kind} onChange={(event) => commit(draft.map((other, position) => (position === index ? withKind(other, toKind(event.target.value), sceneNames[0] ?? "") : other)))}>
                <option value="color">Color</option>
                <option value="white">Blanco</option>
                {sceneNames.length ? <option value="scene">Escena</option> : null}
              </select>
              {kind === "white" ? (
                <select className="settings-input" aria-label="Tono de blanco" value={preset.kelvin} onChange={(event) => update(index, { kelvin: Number(event.target.value) })}>
                  {WHITE_TONES.map((tone) => (
                    <option key={tone.kelvin} value={tone.kelvin}>
                      {tone.label}
                    </option>
                  ))}
                </select>
              ) : null}
              {kind === "scene" ? (
                <select className="settings-input max-w-[170px]" aria-label="Escena" value={preset.scene} onChange={(event) => update(index, { scene: event.target.value })}>
                  {sceneNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              ) : null}
              {kind !== "white" ? (
                <input
                  type="color"
                  aria-label={kind === "scene" ? "Color para las luces sin esa escena" : "Color"}
                  title={kind === "scene" ? "Para las luces que no tienen esa escena" : undefined}
                  className="h-[32px] w-[36px] cursor-pointer rounded-[8px] border-0 bg-transparent p-0"
                  value={preset.color ?? "#ffffff"}
                  onChange={(event) => update(index, { color: event.target.value }, false)}
                  onBlur={() => save.mutate(draft)}
                />
              ) : null}
              <select className="settings-input" aria-label="Brillo" value={preset.brightness} onChange={(event) => update(index, { brightness: Number(event.target.value) })}>
                {[...new Set([...BRIGHTNESS_STEPS, preset.brightness])]
                  .sort((first, second) => first - second)
                  .map((value) => (
                    <option key={value} value={value}>
                      {value}%
                    </option>
                  ))}
              </select>
              <select
                className="settings-input"
                aria-label="Brillo de las pantallas"
                value={preset.screens ?? SCREENS_UNCHANGED}
                onChange={(event) => update(index, { screens: event.target.value === SCREENS_UNCHANGED ? undefined : Number(event.target.value) })}
              >
                <option value={SCREENS_UNCHANGED}>Pantallas: igual</option>
                {SCREEN_STEPS.map((value) => (
                  <option key={value} value={value}>
                    {`Pantallas: ${value}%`}
                  </option>
                ))}
              </select>
              <button type="button" className="settings-remove" onClick={() => commit(draft.filter((_, position) => position !== index))}>
                Quitar
              </button>
            </div>
          </div>
        );
      })}
      <div className="settings-row">
        <div className="settings-hint">{save.isPending ? "Guardando…" : save.error ? save.error.message : "Se guardan solos."}</div>
        <div className="flex gap-[6px]">
          <button type="button" className="settings-button is-quiet" onClick={() => commit([...draft, { id: `modo-${Date.now().toString(36)}`, name: "Nuevo modo", color: "#ffffff", brightness: 50 }])}>
            Nuevo modo
          </button>
          <button type="button" className="settings-button is-quiet" disabled={reset.isPending} onClick={() => reset.mutate()}>
            Restaurar
          </button>
          <button type="button" className="settings-button" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
