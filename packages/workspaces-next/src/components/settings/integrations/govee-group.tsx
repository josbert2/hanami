import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { SwitchButton } from "../appearance/switch-button";
import { type GoveeLightState, type GoveePreset, GoveeLightCard, withLightChange } from "./govee-light-card";
import { GoveePresetsEditor } from "./govee-presets-editor";
import { ScreensCard } from "./screens-card";

type LightState = "working" | "attention" | "finished";

interface GoveeDevice {
  sku: string;
  device: string;
  name: string;
}

interface GoveeStatus {
  enabled: boolean;
  hasKey: boolean;
  keyHint: string;
  devices: GoveeDevice[];
  colors: Record<LightState, string>;
  effects: Record<LightState, string>;
  brightness: number;
  sound: GoveeSound;
  lastError: string | null;
}

interface GoveeSound {
  enabled: boolean;
  color: string;
  sensitivity: number;
  output: string;
  listener: { output: string; outputs: string[]; lan: string[]; found: number } | null;
  error: string | null;
}

interface GoveeEffects {
  lights: number;
  effects: { name: string; lights: number }[];
}

interface GoveeChanges {
  apiKey?: string;
  enabled?: boolean;
  devices?: GoveeDevice[];
  brightness?: number;
  colors?: Partial<Record<LightState, string>>;
  effects?: Partial<Record<LightState, string>>;
  sound?: Partial<Pick<GoveeSound, "enabled" | "color" | "sensitivity" | "output">>;
}

interface GoveeGroupProps {
  isSectionShown: (key: string) => boolean;
}

const goveeQuery = queryOptions({ queryKey: ["govee"], queryFn: ({ signal }) => apiRequest<GoveeStatus>("/govee", { signal }) });

const STATES: { key: LightState; label: string; hint: string }[] = [
  { key: "working", label: "Trabajando", hint: "Mientras Claude trabaja en alguna sesión." },
  { key: "attention", label: "Te espera", hint: "Cuando pide un permiso o te hace una pregunta. Con color, parpadea y se queda así." },
  { key: "finished", label: "Terminó", hint: "Unos segundos al terminar; después vuelven a su color de antes." },
];

const SENSITIVITIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const soundHint = (sound: GoveeSound | undefined, chosenCount: number) => {
  if (!sound?.enabled) return "Apagado.";
  if (sound.error) return sound.error;
  if (!sound.listener) return "Arrancando en Windows…";
  const reached = sound.listener.lan.length;
  if (!reached) return `Escuchando, pero ninguna de tus ${chosenCount} luces respondió por la red local (revisa WiFi y LAN Control).`;
  return `Escuchando ${outputLabel(sound.listener.output)} · ${reached} de ${chosenCount} luces por red local.`;
};

const outputLabel = (name: string) => name.replace(/\s*\[Loopback\]$/, "");

export const GoveeGroup = ({ isSectionShown }: GoveeGroupProps) => {
  const queryClient = useQueryClient();
  const status = useQuery({ ...goveeQuery, refetchInterval: (query) => (query.state.data?.sound.enabled ? 3000 : false) });
  const [apiKey, setApiKey] = useState("");
  const [isEditingPresets, setIsEditingPresets] = useState(false);
  const save = useMutation({
    mutationFn: (changes: GoveeChanges) => apiRequest<GoveeStatus>("/govee", { method: "PATCH", body: changes }),
    onSuccess: (next) => queryClient.setQueryData(goveeQuery.queryKey, next),
  });
  const hasKey = status.data?.hasKey === true;
  const devices = useQuery({
    queryKey: ["govee", "devices"],
    queryFn: ({ signal }) => apiRequest<GoveeDevice[]>("/govee/devices", { signal }),
    enabled: hasKey,
    staleTime: 5 * 60_000,
  });
  const chosenKey = (status.data?.devices ?? []).map((device) => device.device).join(",");
  const effects = useQuery({
    queryKey: ["govee", "effects", chosenKey],
    queryFn: ({ signal }) => apiRequest<GoveeEffects>("/govee/effects", { signal }),
    enabled: hasKey && Boolean(chosenKey),
    staleTime: 30 * 60_000,
  });
  const presets = useQuery({ queryKey: ["govee", "presets"], queryFn: ({ signal }) => apiRequest<GoveePreset[]>("/govee/presets", { signal }), enabled: hasKey, staleTime: Infinity });
  const applyToAll = useMutation({
    mutationFn: (presetId: string) => apiRequest<{ applied: number; total: number }>(`/govee/presets/${presetId}`, { method: "POST" }),
    onSuccess: (_result, presetId) => {
      for (const device of status.data?.devices ?? []) {
        queryClient.setQueryData<GoveeLightState>(["govee", "light", device.device], (previous) => (previous?.online === false ? previous : withLightChange(previous, { preset: presetId }, presets.data ?? [])));
      }
    },
  });
  const test = useMutation({ mutationFn: (state: LightState) => apiRequest<GoveeStatus>("/govee/test", { method: "POST", body: { state } }) });
  const current = status.data;
  const chosen = current?.devices ?? [];
  const isChosen = (device: GoveeDevice) => chosen.some((other) => other.device === device.device);
  const toggleDevice = (device: GoveeDevice) => save.mutate({ devices: isChosen(device) ? chosen.filter((other) => other.device !== device.device) : [...chosen, device] });
  const error = save.error?.message ?? test.error?.message ?? devices.error?.message ?? current?.lastError;

  return (
    <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
      <h2>Luces Govee</h2>
      <p className="settings-hint">Las luces que elijas siguen a tus sesiones. La key se pide en la app Govee Home del celular: Perfil → ⚙️ → Apply for API Key.</p>
      <div className="settings-card">
        <div className="settings-row">
          <div>
            <div className="settings-label">API key</div>
            <div className="settings-hint">{hasKey ? `Guardada (${current?.keyHint})` : "Todavía no hay una key guardada."}</div>
          </div>
          <form
            className="flex items-center gap-[8px]"
            onSubmit={(event) => {
              event.preventDefault();
              if (apiKey.trim()) save.mutate({ apiKey }, { onSuccess: () => setApiKey("") });
            }}
          >
            <input className="settings-input mono" type="password" placeholder={hasKey ? "Cambiar key" : "Pega tu key"} autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
            <button type="submit" className="settings-button" disabled={!apiKey.trim() || save.isPending}>
              {save.isPending && apiKey ? "Probando…" : "Guardar"}
            </button>
          </form>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Seguir las sesiones</div>
            <div className="settings-hint">Apagado, las luces no cambian. Al apagarlo vuelven a como estaban.</div>
          </div>
          <SwitchButton id="setting-govee" label="Seguir las sesiones" isOn={current?.enabled === true} onToggle={() => save.mutate({ enabled: !current?.enabled })} />
        </div>
        {error ? (
          <div className="settings-row">
            <div className="settings-hint">{error}</div>
          </div>
        ) : null}
      </div>

      {hasKey ? (
        <>
          <div className="mb-[10px] flex items-center justify-between [&>h2]:m-0">
            <h2>Tus luces</h2>
            <button type="button" className="settings-button is-quiet" onClick={() => void queryClient.invalidateQueries({ queryKey: ["govee", "light"] })}>
              Actualizar
            </button>
          </div>
          <p className="settings-hint mb-[12px]">Como en Govee Home: su color de ahora, el brillo y si están encendidas. Marca las que siguen a Workspaces.</p>
          {presets.data?.length ? (
            <div className="settings-card mb-[12px]">
              <div className="settings-row">
                <div>
                  <div className="settings-label">Modo para todas</div>
                  <div className="settings-hint">
                    {applyToAll.data ? `Aplicado en ${applyToAll.data.applied} de ${applyToAll.data.total} (las que no tienen conexión se saltan).` : "En todas las que siguen a Workspaces."}
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-[6px]">
                  {presets.data.map((preset) => (
                    <button type="button" key={preset.id} className="settings-button is-quiet" disabled={applyToAll.isPending} onClick={() => applyToAll.mutate(preset.id)}>
                      {preset.name}
                    </button>
                  ))}
                  <button type="button" className="settings-button" onClick={() => setIsEditingPresets(!isEditingPresets)}>
                    {isEditingPresets ? "Cerrar" : "Editar"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
          {isEditingPresets && presets.data ? (
            <GoveePresetsEditor presets={presets.data} sceneNames={effects.data?.effects.map((effect) => effect.name) ?? []} onClose={() => setIsEditingPresets(false)} />
          ) : null}
          {devices.data?.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-[12px]">
              {devices.data.map((device) => (
                <GoveeLightCard key={device.device} light={device} presets={presets.data ?? []} isChosen={isChosen(device)} onToggleChosen={() => toggleDevice(device)} />
              ))}
            </div>
          ) : (
            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-hint">{devices.isPending ? "Buscando tus luces…" : "Govee no devolvió luces con color en esta cuenta."}</div>
              </div>
            </div>
          )}

          <div className="h-[24px]" />
          <ScreensCard />
          <div className="h-[24px]" />

          <h2>Colores</h2>
          <div className="settings-card">
            {STATES.map((state) => (
              <div className="settings-row" key={state.key}>
                <div>
                  <div className="settings-label">{state.label}</div>
                  <div className="settings-hint">{state.hint}</div>
                </div>
                <div className="flex items-center gap-[8px]">
                  <select
                    className="settings-input max-w-[200px]"
                    aria-label={`Efecto: ${state.label}`}
                    value={current?.effects[state.key] ?? ""}
                    onChange={(event) => save.mutate({ effects: { [state.key]: event.target.value } })}
                  >
                    <option value="">Color fijo</option>
                    {effects.data?.effects.map((effect) => (
                      <option key={effect.name} value={effect.name}>
                        {effect.lights < effects.data.lights ? `${effect.name} (${effect.lights} de ${effects.data.lights} luces)` : effect.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="color"
                    aria-label={`Color: ${state.label}`}
                    title={current?.effects[state.key] ? "Para las luces que no tienen ese efecto" : undefined}
                    className="h-[28px] w-[40px] cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
                    value={current?.colors[state.key] ?? "#ffffff"}
                    onChange={(event) => save.mutate({ colors: { [state.key]: event.target.value } })}
                  />
                  <button type="button" className="settings-button is-quiet" disabled={!chosen.length || test.isPending} onClick={() => test.mutate(state.key)}>
                    Probar
                  </button>
                </div>
              </div>
            ))}
            <div className="settings-row">
              <div>
                <div className="settings-label">Brillo</div>
                <div className="settings-hint">El de los estados. Al volver, cada luz recupera el suyo.</div>
              </div>
              <select className="settings-input" value={current?.brightness ?? 40} onChange={(event) => save.mutate({ brightness: Number(event.target.value) })}>
                {[10, 25, 40, 60, 80, 100].map((value) => (
                  <option key={value} value={value}>
                    {value}%
                  </option>
                ))}
              </select>
            </div>
          </div>

          <h2>Reaccionar al sonido</h2>
          <p className="settings-hint">Para jugar: con cada golpe fuerte del audio del PC (un disparo, una explosión) las luces hacen un flash y vuelven a su color. Va por la red local, así que no gasta la API, pero cada luz necesita «LAN Control» activado en Govee Home. Mientras está prendido, las luces no siguen a las sesiones.</p>
          <div className="settings-card">
            <div className="settings-row">
              <div>
                <div className="settings-label">Reaccionar al sonido</div>
                <div className="settings-hint">{soundHint(current?.sound, chosen.length)}</div>
              </div>
              <SwitchButton id="setting-govee-sound" label="Reaccionar al sonido" isOn={current?.sound.enabled === true} onToggle={() => save.mutate({ sound: { enabled: !current?.sound.enabled } })} />
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">Escuchar</div>
                <div className="settings-hint">{current?.sound.listener ? "La salida de audio de Windows que mira." : "La lista aparece mientras está prendido."}</div>
              </div>
              <select className="settings-input max-w-[260px]" value={current?.sound.output ?? ""} onChange={(event) => save.mutate({ sound: { output: event.target.value } })}>
                <option value="">Por defecto de Windows</option>
                {(current?.sound.listener?.outputs ?? []).map((output) => (
                  <option key={output} value={output}>
                    {outputLabel(output)}
                  </option>
                ))}
                {current?.sound.output && !current.sound.listener?.outputs.includes(current.sound.output) ? <option value={current.sound.output}>{outputLabel(current.sound.output)}</option> : null}
              </select>
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">Color del flash</div>
              </div>
              <input
                type="color"
                aria-label="Color del flash"
                className="h-[28px] w-[40px] cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
                value={current?.sound.color ?? "#ffffff"}
                onChange={(event) => save.mutate({ sound: { color: event.target.value } })}
              />
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">Sensibilidad</div>
                <div className="settings-hint">Baja: solo golpes muy marcados. Alta: casi cualquier sonido fuerte.</div>
              </div>
              <select className="settings-input" value={current?.sound.sensitivity ?? 5} onChange={(event) => save.mutate({ sound: { sensitivity: Number(event.target.value) } })}>
                {SENSITIVITIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
};
