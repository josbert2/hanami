import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import {
  AGENTATION_ENDPOINT,
  AGENTATION_SETTINGS_REFRESH_MS,
  AGENTATION_SOUND_VOLUME_STEP,
} from "~web/constants";
import { signalIsAgentationSettingsOpen } from "~web/state";
import {
  AGENTATION_MARKER_COLORS,
  DETAIL_LEVEL_DESCRIPTIONS,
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
import { signalCompanionCharacter } from "~web/utils/companion-settings";
import { cn } from "~web/utils/helpers";
import { signalLocalCompanion } from "~web/utils/local-companion";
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
  className?: string;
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
const SEARCH_FLASH_MS = 1400;

// Small stroke icons (lucide-like) for the header, tabs and states; drawn with currentColor.
const ICON_PATHS: Record<string, Array<string>> = {
  annotation: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", "M8 8h8M8 12h5"],
  kits: [
    "m7.5 4.27 9 5.15",
    "M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z",
    "m3.3 7 8.7 5 8.7-5",
    "M12 22V12",
  ],
  design: [
    "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.7-1.7h2c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2z",
    "M13.5 6.5h.01M17.5 10.5h.01M8.5 7.5h.01M6.5 12.5h.01",
  ],
  loader: ["M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01"],
  sounds: [
    "M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z",
    "M16 9a5 5 0 0 1 0 6",
    "M19.4 18.4a9 9 0 0 0 0-12.7",
  ],
  companion: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z", "M8 14s1.5 2 4 2 4-2 4-2", "M9 9h.01M15 9h.01"],
  search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "m20 20-3.5-3.5"],
  close: ["M18 6 6 18M6 6l12 12"],
  right: ["m9 18 6-6-6-6"],
  down: ["m6 9 6 6 6-6"],
  play: ["M7 4.5v15l12-7.5z"],
  plug: ["M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z"],
  alert: ["M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", "M12 9v4M12 17h.01"],
};

const LOADER_ICON_STROKE = 3;

export const WsIcon = ({ name, size = 15 }: { name: string; size?: number }) => (
  <svg
    className="ws-i"
    viewBox="0 0 24 24"
    aria-hidden="true"
    style={{
      width: size,
      height: size,
      ...(name === "loader" ? { strokeWidth: LOADER_ICON_STROKE } : {}),
      ...(name === "play" ? { fill: "currentColor", stroke: "none" } : {}),
    }}
  >
    {(ICON_PATHS[name] ?? []).map((path) => (
      <path key={path} d={path} />
    ))}
  </svg>
);

// A titled group of rows in a card, as in Workspaces settings.
export const SettingsGroup = ({ title, children }: { title: string; children: ComponentChildren }) => (
  <>
    <div className="ws-grp-t" data-ws-title={title}>
      {title}
    </div>
    <div className="ws-card">{children}</div>
  </>
);

// A row whose control sits under its text (choices, chips, inputs).
export const SettingStack = ({
  title,
  hint,
  className,
  children,
}: {
  title?: string;
  hint?: ComponentChildren;
  className?: string;
  children?: ComponentChildren;
}) => (
  <div className={cn("ws-stack", className)} data-ws-title={title}>
    {(title || hint) && (
      <div className="ws-txt">
        {title && <div className="ws-lbl">{title}</div>}
        {hint && <div className="ws-hint">{hint}</div>}
      </div>
    )}
    {children}
  </div>
);

export const SettingsNotice = ({
  title,
  icon = "alert",
  children,
}: {
  title: string;
  icon?: string;
  children?: ComponentChildren;
}) => (
  <div className="ws-notice" role="alert">
    <WsIcon name={icon} />
    <div className="ws-txt">
      <div className="ws-lbl">{title}</div>
      {children && <div className="ws-hint">{children}</div>}
    </div>
  </div>
);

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
    <div>
      <div className="ws-grp-t" data-ws-title="Loader de trabajando">
        Loader de trabajando
      </div>
      <div className="ws-lpreview">
        <span key={`${loaderId}-${colorPreset}`} className="ws-lbox">
          <DotMatrixLoader
            size={LOADER_PREVIEW_SIZE_PX}
            dotSize={LOADER_PREVIEW_DOT_PX}
            ariaLabel="Vista previa"
          />
        </span>
        <span className="ws-txt">
          <span className="ws-lbl block truncate">{selectedLoader?.title ?? "Serpent Zip"}</span>
          <span className="ws-mono block">{loaderId}</span>
        </span>
      </div>

      <div className="ws-grp-t" data-ws-title="Color">
        Color
      </div>
      <div className="ws-swatches px-1">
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
              className="ws-sw"
              style={{ background: colorOption.swatch }}
            />
          );
        })}
      </div>

      <div className="ws-grp-t" data-ws-title="Forma">
        Forma
      </div>
      <div className="ws-seg">
        {LOADER_FAMILIES.map((loaderFamily) => (
          <button
            key={loaderFamily.prefix}
            type="button"
            aria-pressed={activeFamilyPrefix.value === loaderFamily.prefix}
            onClick={() => {
              activeFamilyPrefix.value = loaderFamily.prefix;
            }}
          >
            {loaderFamily.label}
          </button>
        ))}
      </div>

      <div className="ws-lgrid">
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
              className="ws-lt"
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

export const SettingRow = ({ title, hint, className, children }: SettingRowProps) => (
  <div className={cn("ws-row", className)} data-ws-title={title}>
    <div className="ws-txt">
      <div className="ws-lbl">{title}</div>
      {hint && <div className="ws-hint">{hint}</div>}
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
    className="ws-switch"
  >
    <i />
  </button>
);

const SoundPanel = () => {
  const { isEnabled, volume, cues } = signalSoundPreference.value;

  return (
    <div>
      <SettingsGroup title="General">
        <SettingRow title="Sonidos" hint="Avisos sonoros de cuelume para lo que hace Claude">
          <Switch
            label="Sonidos"
            isChecked={isEnabled}
            onToggle={() => setSoundPreference({ isEnabled: !signalSoundPreference.value.isEnabled })}
          />
        </SettingRow>
        <div className={cn("ws-stack", !isEnabled && "ws-off")} data-ws-title="Volumen">
          <div className="ws-vol">
            <span>Volumen</span>
            <input
              type="range"
              min={0}
              max={1}
              step={AGENTATION_SOUND_VOLUME_STEP}
              value={volume}
              aria-label="Volumen"
              disabled={!isEnabled}
              onInput={(event) => setSoundPreference({ volume: Number(event.currentTarget.value) })}
              className="ws-range"
              style={{ "--val": `${volume * 100}%` }}
            />
            <span className="ws-num">{Math.round(volume * 100)}%</span>
          </div>
        </div>
      </SettingsGroup>

      <div className="ws-grp-t" data-ws-title="Cuándo suena">
        Cuándo suena
      </div>
      <div className={cn("ws-card", !isEnabled && "ws-off")}>
        {SOUND_EVENT_OPTIONS.map((soundEvent) => (
          <SettingRow key={soundEvent.id} title={soundEvent.title} hint={soundEvent.hint}>
            <div className="flex items-center gap-1 shrink-0">
              <label className="ws-picker">
                {cues[soundEvent.id]}
                <WsIcon name="down" size={13} />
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
                className="ws-sq"
              >
                <WsIcon name="play" size={11} />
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

// What the header search can find: every setting of every tab, with the group it lives in.
interface SearchEntry {
  tab: SettingsTabId;
  group: string;
  title: string;
  hint?: string;
  keywords?: string;
}

const toggleEntry = (id: string, group: string): SearchEntry => {
  const settingToggle = SETTING_TOGGLES.find((candidate) => candidate.id === id);
  return {
    tab: "annotation",
    group,
    title: settingToggle?.title ?? id,
    hint: settingToggle?.hint,
  };
};

const buildSearchEntries = (): Array<SearchEntry> => {
  const isLocalActive =
    signalCompanionCharacter.value === "local" && signalLocalCompanion.value !== null;
  return [
    {
      tab: "annotation",
      group: "Qué lleva cada anotación",
      title: "Nivel de detalle",
      hint: "Compacto, Estándar, Detallado, Forense o Mega",
      keywords: DETAIL_LEVEL_OPTIONS.map((option) => option.label).join(" "),
    },
    toggleEntry("react", "Qué lleva cada anotación"),
    toggleEntry("block", "Mientras anotas"),
    {
      tab: "annotation",
      group: "Mientras anotas",
      title: "Envío rápido al anotar",
      hint: "Al crear una anotación aparece arriba para enviarla; si no haces nada se envía en 6 s",
    },
    toggleEntry("clear", "Mientras anotas"),
    {
      tab: "annotation",
      group: "Rendimiento",
      title: "Avisos de render lento",
      hint: "Muestra el cartel cuando un render tarda más de lo normal. Viene apagado.",
    },
    {
      tab: "annotation",
      group: "Rendimiento",
      title: "Alarma de rendimiento: enviar sola",
      hint: "Si un render pasa de 200 ms, lo manda a la cola de Claude sin preguntar",
    },
    ...(signalSilencedForeverCount.value > 0
      ? [
          {
            tab: "annotation" as const,
            group: "Rendimiento",
            title: `Alarmas ignoradas para siempre: ${signalSilencedForeverCount.value}`,
            hint: "Vuelven a avisar si las reactivas",
          },
        ]
      : []),
    {
      tab: "annotation",
      group: "Apariencia y sesión",
      title: "Color de marcadores",
      keywords: AGENTATION_MARKER_COLORS.map((markerColor) => markerColor.name).join(" "),
    },
    toggleEntry("hide", "Apariencia y sesión"),
    {
      tab: "kits",
      group: "General",
      title: "Al enviar un pedido",
      hint: "El kit viaja con el pedido y la sesión lo carga sola.",
    },
    {
      tab: "kits",
      group: "Kit",
      title: "Kit",
      hint: "Crea uno por tipo de pedido que repites; el nombre y lo de abajo se guardan solos.",
    },
    {
      tab: "kits",
      group: "Este proyecto",
      title: "Skills de este proyecto",
      hint: "Se suman a todos los pedidos que salen de este proyecto, sea cual sea el kit.",
    },
    {
      tab: "kits",
      group: "Contenido del kit",
      title: "Así le llega a la sesión",
      hint: "El texto exacto que recibe un pedido enviado con este kit.",
      keywords: "prompt",
    },
    {
      tab: "kits",
      group: "Contenido del kit",
      title: "Skills",
      hint: "Se cargan con la herramienta Skill antes de empezar.",
    },
    { tab: "kits", group: "Contenido del kit", title: "Comandos" },
    {
      tab: "kits",
      group: "Contenido del kit",
      title: "Agente",
      hint: "Si eliges uno, la sesión le delega el trabajo.",
    },
    {
      tab: "kits",
      group: "Contenido del kit",
      title: "Pantallas de referencia",
      hint: "De mobbin-clone-pro; van con el pedido para que la sesión se inspire en ellas.",
    },
    { tab: "kits", group: "Contenido del kit", title: "Íconos" },
    {
      tab: "kits",
      group: "Contenido del kit",
      title: "Indicaciones",
      hint: "Cómo quieres que lo haga; va tal cual en el pedido.",
    },
    {
      tab: "design",
      group: "Diseño",
      title: "Librería de iconos",
      hint: "Claude la usa en los mockups y al mejorar la interfaz",
    },
    { tab: "loader", group: "Loader", title: "Loader de trabajando" },
    { tab: "loader", group: "Loader", title: "Color", hint: "Color del loader" },
    {
      tab: "loader",
      group: "Loader",
      title: "Forma",
      keywords: LOADER_FAMILIES.map((loaderFamily) => loaderFamily.label).join(" "),
    },
    {
      tab: "sounds",
      group: "General",
      title: "Sonidos",
      hint: "Avisos sonoros de cuelume para lo que hace Claude",
    },
    { tab: "sounds", group: "General", title: "Volumen" },
    ...SOUND_EVENT_OPTIONS.map((soundEvent) => ({
      tab: "sounds" as const,
      group: "Cuándo suena",
      title: soundEvent.title,
      hint: soundEvent.hint,
    })),
    {
      tab: "companion",
      group: "Dónde aparece",
      title: "Mostrar el compañero",
      hint: "La isla de arriba con el personaje. Prendido, la música también va ahí en vez de la barrita de abajo.",
    },
    {
      tab: "companion",
      group: "Dónde aparece",
      title: "Barra de abajo",
      hint: "Con el compañero prendido, la barra del lens se oculta y aparece solo al abrir algo desde la isla.",
    },
    {
      tab: "companion",
      group: "Dónde aparece",
      title: "Isla",
      hint: "Arriba de la página, con lo que Claude hace con tus pedidos. Se arrastra.",
    },
    {
      tab: "companion",
      group: "Dónde aparece",
      title: "Avisos",
      hint: "Cuando Claude termina, pregunta o falla",
    },
    {
      tab: "companion",
      group: "Recordatorios",
      title: "Recordatorio de agua",
      hint: "La isla se abre y te avisa que tomes agua",
    },
    {
      tab: "companion",
      group: "Probar",
      title: "Simular",
      hint: "Abre la isla en esa vista con datos de ejemplo, 10 segundos.",
    },
    {
      tab: "companion",
      group: "Agentes",
      title: "Avatares por agente",
      hint: "Cuando ese agente toma un pedido, el personaje de la isla cambia a su color.",
    },
    { tab: "companion", group: "Personaje", title: "Personaje", keywords: "Local Iris" },
    {
      tab: "companion",
      group: "Personaje",
      title: "Estados",
      hint: "Tócalos para verlos unos segundos en la isla.",
    },
    ...(isLocalActive
      ? [
          {
            tab: "companion" as const,
            group: "Personaje",
            title: "Emotes",
            hint: "Reacciones cortas encima del estado que tenga.",
          },
          {
            tab: "companion" as const,
            group: "Personaje",
            title: "Sonido",
            hint: "Los sonidos del personaje al cambiar de estado",
          },
        ]
      : []),
  ];
};

const foldText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Marks the first match; folding accents keeps the string length, so indices line up.
const highlightMatch = (text: string, query: string): ComponentChildren => {
  const index = foldText(text).indexOf(foldText(query));
  if (!query || index < 0 || foldText(text).length !== text.length) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
};

const SearchResults = ({
  query,
  onPick,
  onClear,
}: {
  query: string;
  onPick: (entry: SearchEntry) => void;
  onClear: () => void;
}) => {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return (
      <div className="ws-empty">
        <div className="ws-e-ico">
          <WsIcon name="search" />
        </div>
        <div className="ws-lbl">Busca en las seis pestañas</div>
        <div className="ws-hint">Escribe parte del nombre o de la descripción de un ajuste.</div>
      </div>
    );
  }
  const foldedQuery = foldText(trimmedQuery);
  const matches = buildSearchEntries().filter((entry) =>
    foldText(`${entry.title} ${entry.hint ?? ""} ${entry.group} ${entry.keywords ?? ""}`).includes(
      foldedQuery,
    ),
  );
  if (!matches.length) {
    return (
      <div className="ws-empty">
        <div className="ws-e-ico">
          <WsIcon name="search" />
        </div>
        <div className="ws-lbl">Nada coincide con «{trimmedQuery}»</div>
        <div className="ws-hint">Prueba con otra palabra, como «sonido», «kit» o «render».</div>
        <button type="button" className="ws-ghost" onClick={onClear}>
          Limpiar búsqueda
        </button>
      </div>
    );
  }
  const groups = new Map<string, Array<SearchEntry>>();
  for (const entry of matches) {
    const tabLabel = SETTINGS_TABS.find((settingsTab) => settingsTab.id === entry.tab)?.label ?? "";
    const groupLabel = tabLabel === entry.group ? tabLabel : `${tabLabel} · ${entry.group}`;
    groups.set(groupLabel, [...(groups.get(groupLabel) ?? []), entry]);
  }
  return (
    <>
      {[...groups].map(([groupLabel, entries]) => (
        <div key={groupLabel}>
          <div className="ws-grp-t">{groupLabel}</div>
          <div className="ws-card">
            {entries.map((entry) => (
              <button
                key={`${entry.tab}-${entry.title}`}
                type="button"
                className="ws-row is-link"
                onClick={() => onPick(entry)}
              >
                <span className="ws-txt">
                  <span className="ws-lbl block">{highlightMatch(entry.title, trimmedQuery)}</span>
                  {entry.hint && (
                    <span className="ws-hint block">{highlightMatch(entry.hint, trimmedQuery)}</span>
                  )}
                </span>
                <WsIcon name="right" size={14} />
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="ws-seg-note px-1 pt-3">Esc vuelve a las pestañas.</div>
    </>
  );
};

const McpStatus = ({ isServerAvailable }: { isServerAvailable: boolean }) => (
  <span
    className={cn("ws-pill", !isServerAvailable && "is-err")}
    title={AGENTATION_ENDPOINT.replace("http://", "")}
  >
    <span className={cn("ws-dot", isServerAvailable ? "is-ok" : "is-err")} />
    {isServerAvailable ? "MCP conectado" : "MCP sin conexión"}
  </span>
);

export const AgentationSettings = ({ isServerAvailable, tab }: AgentationSettingsProps) => {
  const refreshTick = useSignal(0);
  const ownTab = useSignal<SettingsTabId>("annotation");
  const isSearching = useSignal(false);
  const searchQuery = useSignal("");
  const pendingFocusTitle = useSignal<string | null>(null);
  const refBody = useRef<HTMLDivElement>(null);
  const refSearchInput = useRef<HTMLInputElement>(null);
  const activeTabId = tab ?? ownTab.value;

  useEffect(() => {
    const refreshIntervalId = window.setInterval(() => {
      refreshTick.value++;
    }, AGENTATION_SETTINGS_REFRESH_MS);
    return () => window.clearInterval(refreshIntervalId);
  }, []);

  useLayoutEffect(() => {
    if (isSearching.value) refSearchInput.current?.focus();
  }, [isSearching.value]);

  // After picking a search result, its row is scrolled into view and flashed once its tab is on screen.
  useEffect(() => {
    const title = pendingFocusTitle.value;
    if (!title || isSearching.value) return;
    pendingFocusTitle.value = null;
    requestAnimationFrame(() => {
      const target = refBody.current?.querySelector<HTMLElement>(
        `[data-ws-title="${CSS.escape(title)}"]`,
      );
      if (!target) return;
      target.scrollIntoView({ block: "center" });
      target.classList.add("is-flash");
      window.setTimeout(() => target.classList.remove("is-flash"), SEARCH_FLASH_MS);
    });
  }, [pendingFocusTitle.value, isSearching.value, activeTabId]);

  const refresh = () => {
    requestAnimationFrame(() => {
      refreshTick.value++;
    });
  };

  const closeSearch = () => {
    isSearching.value = false;
    searchQuery.value = "";
  };

  // Reading the tick subscribes this panel to periodic re-reads of Agentation's own controls.
  void refreshTick.value;
  const detailLevel = readDetailLevel();
  const selectedColor = readAgentationMarkerColor();
  const selectedDetailOption = DETAIL_LEVEL_OPTIONS.find(
    (detailOption) => detailOption.id === detailLevel,
  );

  const renderToggle = (toggleId: string, className?: string) => {
    const settingToggle = SETTING_TOGGLES.find((candidate) => candidate.id === toggleId);
    if (!settingToggle) return null;
    const setting = readAgentationSetting(settingToggle.labels);
    if (!setting.isAvailable) return null;
    return (
      <SettingRow
        key={settingToggle.id}
        title={settingToggle.title}
        hint={settingToggle.hint}
        className={className}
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
  };

  const isSearchShown = !tab && isSearching.value;

  return (
    <div className="lens-ws flex-1">
      {!tab &&
        (isSearchShown ? (
          <div className="ws-head is-search">
            <label className="ws-search">
              <WsIcon name="search" />
              <input
                ref={refSearchInput}
                value={searchQuery.value}
                placeholder="Buscar un ajuste"
                aria-label="Buscar un ajuste en todas las pestañas"
                onInput={(event) => {
                  searchQuery.value = event.currentTarget.value;
                }}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Escape") closeSearch();
                }}
              />
            </label>
            <button
              type="button"
              className="ws-iconbtn"
              aria-label="Cerrar búsqueda"
              title="Cerrar búsqueda"
              onClick={closeSearch}
            >
              <WsIcon name="close" />
            </button>
          </div>
        ) : (
          <div className="ws-head">
            <span className="ws-title">Ajustes</span>
            <McpStatus isServerAvailable={isServerAvailable} />
            <span className="ws-spacer" />
            <button
              type="button"
              className="ws-iconbtn"
              aria-label="Buscar ajuste"
              title="Buscar ajuste"
              onClick={() => {
                isSearching.value = true;
              }}
            >
              <WsIcon name="search" />
            </button>
            <button
              type="button"
              className="ws-iconbtn"
              aria-label="Cerrar ajustes"
              title="Cerrar"
              onClick={() => {
                signalIsAgentationSettingsOpen.value = false;
              }}
            >
              <WsIcon name="close" />
            </button>
          </div>
        ))}

      {!tab && !isSearchShown && (
        <div className="ws-tabs" role="tablist">
          {SETTINGS_TABS.map((settingsTab) => (
            <button
              key={settingsTab.id}
              type="button"
              role="tab"
              aria-selected={activeTabId === settingsTab.id}
              onClick={() => {
                ownTab.value = settingsTab.id;
              }}
              className="ws-tab"
            >
              <WsIcon name={settingsTab.id} />
              <span>{settingsTab.label}</span>
            </button>
          ))}
        </div>
      )}

      <div ref={refBody} className="ws-body">
        {isSearchShown && (
          <SearchResults
            query={searchQuery.value}
            onClear={() => {
              searchQuery.value = "";
              refSearchInput.current?.focus();
            }}
            onPick={(entry) => {
              ownTab.value = entry.tab;
              pendingFocusTitle.value = entry.title;
              closeSearch();
            }}
          />
        )}

        {!isSearchShown && activeTabId === "annotation" && (
          <div>
            {!isServerAvailable && (
              <SettingsNotice title="No hay conexión con el MCP" icon="plug">
                Nada responde en{" "}
                <span className="ws-mono">{AGENTATION_ENDPOINT.replace("http://", "")}</span>. Tus
                ajustes se guardan igual; los envíos esperan a que vuelva.
              </SettingsNotice>
            )}

            <SettingsGroup title="Qué lleva cada anotación">
              <div className="ws-stack" data-ws-title="Nivel de detalle">
                <div className="ws-lbl">Nivel de detalle</div>
                <div className="ws-seg">
                  {DETAIL_LEVEL_OPTIONS.map((detailOption) => (
                    <button
                      key={detailOption.id}
                      type="button"
                      aria-pressed={detailLevel === detailOption.id}
                      onClick={() => {
                        setDetailLevel(detailOption.id);
                        refresh();
                      }}
                    >
                      {detailOption.label}
                    </button>
                  ))}
                </div>
                <div className="ws-seg-note">
                  <b>{selectedDetailOption?.label ?? detailLevel}:</b>{" "}
                  {DETAIL_LEVEL_DESCRIPTIONS[detailLevel]}
                </div>
              </div>
              {renderToggle("react")}
            </SettingsGroup>

            <SettingsGroup title="Mientras anotas">
              {renderToggle("block")}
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
              {renderToggle("clear")}
            </SettingsGroup>

            <SettingsGroup title="Rendimiento">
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
                  <button type="button" onClick={clearSilencedAlarms} className="ws-ghost">
                    Reactivar
                  </button>
                </SettingRow>
              )}
            </SettingsGroup>

            <SettingsGroup title="Apariencia y sesión">
              <div className="ws-row" data-ws-title="Color de marcadores">
                <div className="ws-lbl">Color de marcadores</div>
                <div className="ws-swatches">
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
                        className="ws-sw"
                        style={{ background: markerColor.color }}
                      />
                    );
                  })}
                </div>
              </div>
              {renderToggle("hide", "is-quiet")}
            </SettingsGroup>
          </div>
        )}

        {!isSearchShown && activeTabId === "kits" && <KitsSettings />}

        {!isSearchShown && activeTabId === "design" && <IconLibraryPicker />}

        {!isSearchShown && activeTabId === "loader" && <LoaderPicker />}

        {!isSearchShown && activeTabId === "companion" && <CompanionSettingsPanel />}

        {!isSearchShown && activeTabId === "sounds" && <SoundPanel />}
      </div>

      {tab && (
        <div className="ws-foot">
          <span className={cn("ws-dot", isServerAvailable ? "is-ok" : "is-err")} />
          {isServerAvailable ? "MCP conectado" : "MCP sin conexión"}
          <code>· {AGENTATION_ENDPOINT.replace("http://", "")}</code>
        </div>
      )}
    </div>
  );
};
