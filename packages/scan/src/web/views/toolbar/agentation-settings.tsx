import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  AGENTATION_ENDPOINT,
  AGENTATION_SETTINGS_REFRESH_MS,
  AGENTATION_SOUND_VOLUME_STEP,
} from "~web/constants";
import {
  AGENTATION_MARKER_COLORS,
  DETAIL_LEVEL_OPTIONS,
  readAgentationMarkerColor,
  readAgentationSetting,
  readDetailLevel,
  setAgentationMarkerColor,
  setDetailLevel,
  toggleAgentationSetting,
} from "~web/utils/agentation-bridge";
import {
  SOUND_EVENT_OPTIONS,
  SOUND_NAMES,
  previewSound,
  setSoundCue,
  setSoundPreference,
  signalSoundPreference,
} from "~web/utils/agentation-sounds";
import { cn } from "~web/utils/helpers";
import { DOT_MATRIX_LOADERS } from "./dot-matrix";
import { IconLibraryPicker } from "./icon-library-picker";
import { setQuickSendEnabled, signalQuickSendEnabled } from "~web/utils/quick-send";
import {
  clearSilencedAlarms,
  setPerformanceAutoSend,
  signalPerformanceAutoSend,
  signalPerformanceAlarmEnabled,
  setPerformanceAlarmEnabled,
  signalSilencedForeverCount,
} from "~web/utils/performance-alarm";
import {
  DOT_MATRIX_COLOR_OPTIONS,
  DotMatrixLoader,
  setLoaderPreference,
  signalLoaderPreference,
} from "./dot-matrix-loader";
import { CompanionSettingsPanel } from "./companion-settings-panel";
import { KitsSettings } from "./kits-settings";

interface AgentationSettingsProps {
  isServerAvailable: boolean;
  // Set by a host that draws its own section navigation (the companion island); the tab row then hides.
  tab?: SettingsTabId;
}

export type SettingsTabId = "annotation" | "kits" | "design" | "loader" | "sounds" | "companion";

interface SettingsTab {
  id: SettingsTabId;
  label: string;
}

interface SettingToggle {
  id: string;
  title: string;
  hint: string;
  labels: Array<string>;
}

interface SettingRowProps {
  title: string;
  hint?: string;
  children: ComponentChildren;
}

interface SwitchProps {
  isChecked: boolean;
  isDisabled?: boolean;
  label: string;
  onToggle: () => void;
}

const SETTING_TOGGLES: Array<SettingToggle> = [
  {
    id: "react",
    title: "Componentes de React",
    hint: "Incluye el árbol de componentes en cada anotación",
    labels: ["React Components", "Componentes de React"],
  },
  {
    id: "block",
    title: "Bloquear interacciones",
    hint: "Mientras anotas, los clicks no activan la página",
    labels: ["Block page interactions", "Bloquear interacciones de la página"],
  },
  {
    id: "clear",
    title: "Limpiar al copiar o enviar",
    hint: "Borra las anotaciones locales después de copiarlas o enviarlas",
    labels: ["Clear on copy/send", "Limpiar al copiar"],
  },
  {
    id: "hide",
    title: "Ocultar hasta reiniciar",
    hint: "Oculta Agentation hasta recargar la página",
    labels: ["Hide Until Restart", "Ocultar hasta reiniciar"],
  },
];

interface LoaderFamily {
  prefix: string;
  label: string;
}

const LOADER_FAMILIES: Array<LoaderFamily> = [
  { prefix: "dotm-square-", label: "Cuadrado" },
  { prefix: "dotm-circular-", label: "Circular" },
  { prefix: "dotm-triangle-", label: "Triángulo" },
  { prefix: "dotm-hex-", label: "Hex" },
  { prefix: "dotm-3x3-", label: "3×3" },
];
const LOADER_PREVIEW_SIZE_PX = 40;
const LOADER_PREVIEW_DOT_PX = 6;
const LOADER_TILE_SIZE_PX = 28;
const LOADER_TILE_DOT_PX = 4.5;

const LoaderPicker = () => {
  const { loaderId, colorPreset } = signalLoaderPreference.value;
  const selectedFamily =
    LOADER_FAMILIES.find((loaderFamily) => loaderId.startsWith(loaderFamily.prefix)) ??
    LOADER_FAMILIES[0];
  const activeFamilyPrefix = useSignal(selectedFamily.prefix);
  const selectedLoader = DOT_MATRIX_LOADERS.find((loaderOption) => loaderOption.id === loaderId);
  const familyLoaders = DOT_MATRIX_LOADERS.filter((loaderOption) =>
    loaderOption.id.startsWith(activeFamilyPrefix.value),
  );

  return (
    <div className="px-3 py-2.5" style={{ borderTop: "1px solid #1a1a1a" }}>
      <div className="mb-2 text-white">Loader de trabajando</div>

      <div
        className="flex items-center gap-3 mb-2.5 p-2 rounded bg-[#141414]"
        style={{ border: "1px solid #222" }}
      >
        <span
          key={`${loaderId}-${colorPreset}`}
          className="flex items-center justify-center w-12 h-12 shrink-0 rounded bg-[#0a0a0a]"
        >
          <DotMatrixLoader
            size={LOADER_PREVIEW_SIZE_PX}
            dotSize={LOADER_PREVIEW_DOT_PX}
            ariaLabel="Vista previa"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-white">
            {selectedLoader?.title ?? "Serpent Zip"}
          </span>
          <span className="block text-[10.5px] text-[#666]">{loaderId}</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {DOT_MATRIX_COLOR_OPTIONS.map((colorOption) => {
          const isSelected = colorPreset === colorOption.id;
          return (
            <button
              key={colorOption.id}
              type="button"
              title={colorOption.label}
              aria-label={colorOption.label}
              aria-pressed={isSelected}
              onClick={() => setLoaderPreference({ colorPreset: colorOption.id })}
              className="w-5 h-5 rounded-full transition-transform hover:scale-110"
              style={{
                background: colorOption.swatch,
                boxShadow: isSelected ? "0 0 0 2px #0a0a0a, 0 0 0 3.5px #cdb8ff" : "none",
              }}
            />
          );
        })}
      </div>

      <div className="flex gap-0.5 mb-2 text-[11px]">
        {LOADER_FAMILIES.map((loaderFamily) => (
          <button
            key={loaderFamily.prefix}
            type="button"
            aria-pressed={activeFamilyPrefix.value === loaderFamily.prefix}
            onClick={() => {
              activeFamilyPrefix.value = loaderFamily.prefix;
            }}
            className={cn(
              "h-6 px-1.5 rounded transition-colors",
              activeFamilyPrefix.value === loaderFamily.prefix
                ? "bg-[#8e61e3]/20 text-[#cdb8ff]"
                : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {loaderFamily.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {familyLoaders.map((loaderOption) => {
          const isSelected = loaderOption.id === loaderId;
          return (
            <button
              key={loaderOption.id}
              type="button"
              title={loaderOption.title}
              aria-label={loaderOption.title}
              aria-pressed={isSelected}
              onClick={() => setLoaderPreference({ loaderId: loaderOption.id })}
              className={cn(
                "flex items-center justify-center aspect-square rounded transition-colors",
                isSelected ? "bg-[#8e61e3]/20" : "bg-[#141414] hover:bg-[#1e1e1e]",
              )}
              style={{ border: `1px solid ${isSelected ? "rgba(142, 97, 227, 0.55)" : "#1f1f1f"}` }}
            >
              <DotMatrixLoader
                loaderId={loaderOption.id}
                size={LOADER_TILE_SIZE_PX}
                dotSize={LOADER_TILE_DOT_PX}
                ariaLabel={loaderOption.title}
                animated={isSelected}
                hoverAnimated
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const SettingRow = ({ title, hint, children }: SettingRowProps) => (
  <div className="flex items-center justify-between gap-3 px-3 py-2">
    <div className="min-w-0">
      <div className="text-white">{title}</div>
      {hint && <div className="text-[10.5px] leading-4 text-[#666]">{hint}</div>}
    </div>
    {children}
  </div>
);

export const Switch = ({ isChecked, isDisabled, label, onToggle }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={isChecked}
    aria-label={label}
    disabled={isDisabled}
    onClick={onToggle}
    className={cn(
      "relative w-8 h-[18px] shrink-0 rounded-full transition-colors disabled:opacity-40",
      isChecked ? "bg-[#8e61e3]" : "bg-[#2a2a2a]",
    )}
  >
    <span
      className="absolute top-[3px] w-3 h-3 rounded-full bg-white transition-transform"
      style={{ left: 3, transform: isChecked ? "translateX(14px)" : "none" }}
    />
  </button>
);

const SoundPanel = () => {
  const { isEnabled, volume, cues } = signalSoundPreference.value;

  return (
    <div>
      <SettingRow title="Sonidos" hint="Avisos sonoros de cuelume para lo que hace Claude">
        <Switch
          label="Sonidos"
          isChecked={isEnabled}
          onToggle={() => setSoundPreference({ isEnabled: !signalSoundPreference.value.isEnabled })}
        />
      </SettingRow>

      <div className={cn("px-3 pb-2.5", !isEnabled && "opacity-40")}>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-white">Volumen</span>
          <span className="text-[#666]">{Math.round(volume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={AGENTATION_SOUND_VOLUME_STEP}
          value={volume}
          aria-label="Volumen"
          disabled={!isEnabled}
          onInput={(event) => setSoundPreference({ volume: Number(event.currentTarget.value) })}
          className="w-full accent-[#8e61e3]"
        />
      </div>

      <div className={cn(!isEnabled && "opacity-40")} style={{ borderTop: "1px solid #1a1a1a" }}>
        {SOUND_EVENT_OPTIONS.map((soundEvent) => (
          <SettingRow key={soundEvent.id} title={soundEvent.title} hint={soundEvent.hint}>
            <div className="flex items-center gap-1 shrink-0">
              <label
                className="relative flex items-center gap-1 h-6 pl-2 pr-1 rounded bg-[#141414] text-[#cdb8ff] cursor-pointer hover:bg-[#1e1e1e]"
                style={{ border: "1px solid #222" }}
              >
                {cues[soundEvent.id]}
                <Icon name="icon-chevron-right" size={11} className="rotate-90 text-[#666]" />
                <select
                  value={cues[soundEvent.id]}
                  aria-label={`Sonido de ${soundEvent.title}`}
                  disabled={!isEnabled}
                  onChange={(event) => {
                    const soundName = SOUND_NAMES.find(
                      (name) => name === event.currentTarget.value,
                    );
                    if (!soundName) return;
                    setSoundCue(soundEvent.id, soundName);
                    previewSound(soundName);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                >
                  {SOUND_NAMES.map((soundName) => (
                    <option key={soundName} value={soundName}>
                      {soundName}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                title={`Reproducir ${cues[soundEvent.id]}`}
                aria-label={`Reproducir sonido de ${soundEvent.title}`}
                onClick={() => previewSound(signalSoundPreference.value.cues[soundEvent.id])}
                className="flex items-center justify-center w-6 h-6 rounded bg-[#141414] text-[#999] hover:text-white hover:bg-[#1e1e1e]"
                style={{ border: "1px solid #222" }}
              >
                <Icon name="icon-play" size={11} />
              </button>
            </div>
          </SettingRow>
        ))}
      </div>
    </div>
  );
};

const SETTINGS_TABS: Array<SettingsTab> = [
  { id: "annotation", label: "Anotación" },
  { id: "kits", label: "Kits" },
  { id: "design", label: "Diseño" },
  { id: "loader", label: "Loader" },
  { id: "sounds", label: "Sonidos" },
  { id: "companion", label: "Compañero" },
];

export const AgentationSettings = ({ isServerAvailable, tab }: AgentationSettingsProps) => {
  const refreshTick = useSignal(0);
  const ownTab = useSignal<SettingsTabId>("annotation");
  const activeTabId = tab ?? ownTab.value;

  useEffect(() => {
    const refreshIntervalId = window.setInterval(() => {
      refreshTick.value++;
    }, AGENTATION_SETTINGS_REFRESH_MS);
    return () => window.clearInterval(refreshIntervalId);
  }, []);

  const refresh = () => {
    requestAnimationFrame(() => {
      refreshTick.value++;
    });
  };

  // Reading the tick subscribes this panel to periodic re-reads of Agentation's own controls.
  void refreshTick.value;
  const detailLevel = readDetailLevel();
  const selectedColor = readAgentationMarkerColor();

  return (
    <div
      className="flex flex-col py-1.5 text-[12px] overflow-y-auto"
      style={{ scrollbarWidth: "thin" }}
    >
      {!tab && (
      <div className="flex flex-wrap gap-0.5 px-3 pt-1 pb-2" role="tablist">
        {SETTINGS_TABS.map((settingsTab) => (
          <button
            key={settingsTab.id}
            type="button"
            role="tab"
            aria-selected={activeTabId === settingsTab.id}
            onClick={() => {
              ownTab.value = settingsTab.id;
            }}
            className={cn(
              "h-6 px-2 rounded transition-colors",
              activeTabId === settingsTab.id
                ? "bg-[#8e61e3]/20 text-[#cdb8ff]"
                : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {settingsTab.label}
          </button>
        ))}
      </div>
      )}

      {activeTabId === "annotation" && (
        <div style={{ borderTop: "1px solid #1a1a1a" }}>
          <div className="px-3 py-2.5">
            <div className="mb-1.5 text-white">Nivel de detalle</div>
            <div className="flex flex-wrap gap-1">
              {DETAIL_LEVEL_OPTIONS.map((detailOption) => (
                <button
                  key={detailOption.id}
                  type="button"
                  aria-pressed={detailLevel === detailOption.id}
                  onClick={() => {
                    setDetailLevel(detailOption.id);
                    refresh();
                  }}
                  className={cn(
                    "h-6 px-2 rounded transition-colors",
                    detailLevel === detailOption.id
                      ? "bg-[#8e61e3]/20 text-[#cdb8ff]"
                      : "bg-[#141414] text-[#999] hover:text-white hover:bg-[#1e1e1e]",
                  )}
                  style={{
                    border: `1px solid ${detailLevel === detailOption.id ? "rgba(142, 97, 227, 0.45)" : "#222"}`,
                  }}
                >
                  {detailOption.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ borderTop: "1px solid #1a1a1a" }}>
            {SETTING_TOGGLES.map((settingToggle) => {
              const setting = readAgentationSetting(settingToggle.labels);
              if (!setting.isAvailable) return null;
              return (
                <SettingRow
                  key={settingToggle.id}
                  title={settingToggle.title}
                  hint={settingToggle.hint}
                >
                  <Switch
                    label={settingToggle.title}
                    isChecked={setting.isChecked}
                    isDisabled={setting.isDisabled}
                    onToggle={() => {
                      toggleAgentationSetting(settingToggle.labels);
                      refresh();
                    }}
                  />
                </SettingRow>
              );
            })}
          </div>

          <div style={{ borderTop: "1px solid #1a1a1a" }}>
            <SettingRow
              title="Envío rápido al anotar"
              hint="Al crear una anotación aparece arriba para enviarla; si no haces nada se envía en 6 s"
            >
              <Switch
                label="Envío rápido al anotar"
                isChecked={signalQuickSendEnabled.value}
                onToggle={() => setQuickSendEnabled(!signalQuickSendEnabled.value)}
              />
            </SettingRow>
            <SettingRow
              title="Avisos de render lento"
              hint="Muestra el cartel cuando un render tarda más de lo normal. Viene apagado."
            >
              <Switch
                label="Mostrar los avisos de render lento"
                isChecked={signalPerformanceAlarmEnabled.value}
                onToggle={() => setPerformanceAlarmEnabled(!signalPerformanceAlarmEnabled.value)}
              />
            </SettingRow>
            <SettingRow
              title="Alarma de rendimiento: enviar sola"
              hint="Si un render pasa de 200 ms, lo manda a la cola de Claude sin preguntar"
            >
              <Switch
                label="Enviar sola la alarma de rendimiento"
                isChecked={signalPerformanceAutoSend.value}
                onToggle={() => setPerformanceAutoSend(!signalPerformanceAutoSend.value)}
              />
            </SettingRow>
            {signalSilencedForeverCount.value > 0 && (
              <SettingRow
                title={`Alarmas ignoradas para siempre: ${signalSilencedForeverCount.value}`}
                hint="Vuelven a avisar si las reactivas"
              >
                <button
                  type="button"
                  onClick={clearSilencedAlarms}
                  className="h-6 px-2 rounded bg-[#141414] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
                  style={{ border: "1px solid #222" }}
                >
                  Reactivar
                </button>
              </SettingRow>
            )}
          </div>

          <div className="px-3 py-2.5" style={{ borderTop: "1px solid #1a1a1a" }}>
            <div className="mb-2 text-white">Color de marcadores</div>
            <div className="flex gap-2">
              {AGENTATION_MARKER_COLORS.map((markerColor) => {
                const isSelected = selectedColor === markerColor.label;
                return (
                  <button
                    key={markerColor.label}
                    type="button"
                    title={markerColor.name}
                    aria-label={markerColor.name}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setAgentationMarkerColor(markerColor.label);
                      refresh();
                    }}
                    className="w-5 h-5 rounded-full transition-transform hover:scale-110"
                    style={{
                      background: markerColor.color,
                      boxShadow: isSelected
                        ? `0 0 0 2px #0a0a0a, 0 0 0 3.5px ${markerColor.color}`
                        : "none",
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTabId === "kits" && <KitsSettings />}

      {activeTabId === "design" && <IconLibraryPicker />}

      {activeTabId === "loader" && <LoaderPicker />}

      {activeTabId === "companion" && <CompanionSettingsPanel />}

      {activeTabId === "sounds" && (
        <div style={{ borderTop: "1px solid #1a1a1a" }}>
          <SoundPanel />
        </div>
      )}

      <div
        className="flex items-center gap-2 px-3 py-2.5"
        style={{ borderTop: "1px solid #1a1a1a" }}
      >
        <span
          className="w-1.5 h-1.5 shrink-0 rounded-full"
          style={{ background: isServerAvailable ? "#3ecf8e" : "#ef4444" }}
        />
        <span className="text-[#999]">
          {isServerAvailable ? "MCP conectado" : "MCP sin conexión"}
          <span className="text-[#555]"> · {AGENTATION_ENDPOINT.replace("http://", "")}</span>
        </span>
      </div>
    </div>
  );
};
