import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import type { WorkspaceSettingKey } from "@/components/composer/composer-types";
import { describePickerOption } from "@/components/composer/picker-details";
import { PickerSelect } from "@/components/composer/picker-select";
import { appearanceNumber, appearanceText, useAppearanceStore } from "../appearance/appearance-store";
import { SwitchButton } from "../appearance/switch-button";
import { ARCHIVE_IDLE_DEFAULT, BOT_ROUTINE_MODEL_OPTIONS, LOOK_AROUND_HOUR_DEFAULT, LOOK_AROUND_HOUR_OPTIONS, ARCHIVE_IDLE_OPTIONS, RUN_BUDGET_OPTIONS, AUTO_ARCHIVE_OPTIONS, COMPACT_AT_DEFAULT, COMPACT_AT_OPTIONS } from "./general-constants";
import { serverSettingsQuery } from "./general-queries";
import { useSaveServerSettings } from "./use-save-server-settings";
import { useSettingOptions } from "./use-setting-options";

interface DefaultField {
  key: WorkspaceSettingKey;
  title: string;
  label: string;
  hint: string;
}

const DEFAULT_FIELDS: DefaultField[] = [
  { key: "model", title: "Modelo", label: "Modelo por defecto", hint: "El que trae cada workspace." },
  { key: "effort", title: "Esfuerzo", label: "Esfuerzo por defecto", hint: "Cuánto piensa Claude antes de responder." },
  { key: "access", title: "Acceso", label: "Acceso por defecto", hint: "Qué puede hacer Claude sin preguntarte." },
];

// Un select nativo con su fila; los de abajo comparten esta forma.
const SelectRow = ({ id, label, hint, value, options, onChange }: { id: string; label: string; hint: string; value: string; options: readonly { value: number | string; label: string }[]; onChange: (value: string) => void }) => (
  <div className="settings-row">
    <div>
      <div className="settings-label">{label}</div>
      <div className="settings-hint">{hint}</div>
    </div>
    <label className="select">
      <span className="visually-hidden">{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  </div>
);

// Modelo, esfuerzo y acceso con que nace cada workspace: tres columnas, cada una con su selector a lo ancho.
export const WorkspaceDefaultsCard = () => {
  const config = useQuery(composerConfigQuery);
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const optionsFor = useSettingOptions(config.data);
  return (
    <div className="settings-card gp-defaults">
      {DEFAULT_FIELDS.map((field) => {
        const options = optionsFor(field.key);
        const saved = settings.data?.defaults[field.key];
        const value = options.some((option) => option.id === saved) ? (saved ?? "") : (options[0]?.id ?? "");
        return (
          <div className="settings-row" key={field.key}>
            <div>
              <div className="settings-label">{field.title}</div>
              <div className="settings-hint">{field.hint}</div>
            </div>
            <PickerSelect
              id={`default-${field.key}`}
              label={field.label}
              title={field.title}
              options={options}
              value={value}
              describe={(option) => describePickerOption(field.key, option)}
              onChange={(next) => saveSettings.mutate({ defaults: { [field.key]: next } })}
            />
          </div>
        );
      })}
    </div>
  );
};

// Cómo trabaja Claude en cada conversación: abierto entre mensajes, cuándo compacta, el tope de gasto y el navegador.
export const SessionBehaviorCard = () => {
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const isWarmOn = settings.data?.warmSessions === true;
  const isChromeOn = settings.data?.chromeBrowser === true;
  return (
    <div className="settings-card gp-rows">
      <div className="settings-row">
        <div>
          <div className="settings-label">Sesiones calientes</div>
          <div className="settings-hint">Claude queda abierto entre mensajes y responde sin los segundos de arranque. Se cierra a los 10 minutos sin uso; como mucho 3 a la vez.</div>
        </div>
        <SwitchButton id="setting-warmSessions" label="Sesiones calientes" isOn={isWarmOn} onToggle={() => saveSettings.mutate({ warmSessions: !isWarmOn })} />
      </div>
      <SelectRow
        id="setting-compactAt"
        label="Compactar la conversación"
        hint="Compactar antes gasta menos tokens: Claude conserva un resumen y tus últimos pedidos. Aplica a los mensajes nuevos."
        value={String(settings.data?.compactAt ?? COMPACT_AT_DEFAULT)}
        options={COMPACT_AT_OPTIONS}
        onChange={(value) => saveSettings.mutate({ compactAt: Number(value) })}
      />
      <SelectRow
        id="setting-runBudgetUsd"
        label="Tope por pedido"
        hint="Claude se detiene si un pedido llega a este monto. Escribe «sigue» para continuar."
        value={String(settings.data?.runBudgetUsd ?? 0)}
        options={RUN_BUDGET_OPTIONS}
        onChange={(value) => saveSettings.mutate({ runBudgetUsd: Number(value) })}
      />
      <div className="settings-row">
        <div>
          <div className="settings-label">Navegador</div>
          <div className="settings-hint">Claude usa tu Chrome con la extensión Claude in Chrome cuando un pedido lo diga. Por defecto solo lee y pregunta antes de cambiar algo.</div>
        </div>
        <SwitchButton id="setting-chromeBrowser" label="Navegador" isOn={isChromeOn} onToggle={() => saveSettings.mutate({ chromeBrowser: !isChromeOn })} />
      </div>
    </div>
  );
};

// Lo que pasa solo a Archivadas: sesiones sin uso, las de un PR mergeado y los workspaces quietos.
export const AutoArchiveCard = () => {
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const isArchiveOnMerge = appearanceText(values, "archiveOnMerge") !== "off";
  return (
    <div className="settings-card gp-rows">
      <SelectRow
        id="pref-autoArchiveDays"
        label="Sesiones sin uso"
        hint="Las que no tocas hace un tiempo pasan a Archivadas. Las fijadas nunca."
        value={String(appearanceNumber(values, "autoArchiveDays"))}
        options={AUTO_ARCHIVE_OPTIONS}
        onChange={(value) => setAppearance({ autoArchiveDays: Number(value) })}
      />
      <div className="settings-row">
        <div>
          <div className="settings-label">Al mergear o cerrar su PR</div>
          <div className="settings-hint">Las sesiones de esa rama pasan a Archivadas. Nunca las de main ni las fijadas.</div>
        </div>
        <SwitchButton id="pref-archiveOnMerge" label="Archivar al mergear o cerrar su PR" isOn={isArchiveOnMerge} onToggle={() => setAppearance({ archiveOnMerge: isArchiveOnMerge ? "off" : "on" })} />
      </div>
      <SelectRow
        id="setting-archiveIdleHours"
        label="Workspaces sin actividad"
        hint="Pasan a «Archivados» cuando nadie los usa; vuelven solos si los usas. Los fijados y los que tienen una corrida en marcha, nunca."
        value={String(settings.data?.archiveIdleHours ?? ARCHIVE_IDLE_DEFAULT)}
        options={ARCHIVE_IDLE_OPTIONS}
        onChange={(value) => saveSettings.mutate({ archiveIdleHours: Number(value) })}
      />
    </div>
  );
};

// Lo que los bots hacen solos: «Mirar alrededor» cada día, «Ordenar la memoria» los domingos y las de su plantilla.
export const BotRoutinesCard = () => {
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const isOn = settings.data?.botRoutines !== false;
  return (
    <div className="settings-card gp-rows">
      <div className="settings-row">
        <div>
          <div className="settings-label">Que corran solos</div>
          <div className="settings-hint">«Mirar alrededor», «Ordenar la memoria» y las de cada bot en su horario. Apagado, solo corren cuando las lanzas tú desde el bot.</div>
        </div>
        <SwitchButton id="setting-botRoutines" label="Rutinas de los bots en su horario" isOn={isOn} onToggle={() => saveSettings.mutate({ botRoutines: !isOn })} />
      </div>
      <SelectRow
        id="setting-botRoutineModel"
        label="Modelo"
        hint="Con cuál corren las rutinas. Haiku sale unas diez veces más barato que Opus."
        value={settings.data?.botRoutineModel ?? ""}
        options={BOT_ROUTINE_MODEL_OPTIONS}
        onChange={(value) => saveSettings.mutate({ botRoutineModel: value })}
      />
      <SelectRow
        id="setting-lookAroundHour"
        label="Hora de «Mirar alrededor»"
        hint="Cada bot revisa una vez al día lo que te espera y te deja hasta 3 sugerencias."
        value={String(settings.data?.lookAroundHour ?? LOOK_AROUND_HOUR_DEFAULT)}
        options={LOOK_AROUND_HOUR_OPTIONS}
        onChange={(value) => saveSettings.mutate({ lookAroundHour: Number(value) })}
      />
    </div>
  );
};
