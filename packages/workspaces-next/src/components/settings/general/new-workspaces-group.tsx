import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import type { WorkspaceSettingKey } from "@/components/composer/composer-types";
import { describePickerOption } from "@/components/composer/picker-details";
import { PickerSelect } from "@/components/composer/picker-select";
import { appearanceNumber, appearanceText, useAppearanceStore } from "../appearance/appearance-store";
import { SwitchButton } from "../appearance/switch-button";
import { ARCHIVE_IDLE_DEFAULT, ARCHIVE_IDLE_OPTIONS, RUN_BUDGET_OPTIONS, AUTO_ARCHIVE_OPTIONS, COMPACT_AT_DEFAULT, COMPACT_AT_OPTIONS } from "./general-constants";
import { serverSettingsQuery } from "./general-queries";
import { useSaveServerSettings } from "./use-save-server-settings";
import { useSettingOptions } from "./use-setting-options";

interface NewWorkspacesGroupProps {
  isSectionShown: (key: string) => boolean;
}

interface DefaultField {
  key: WorkspaceSettingKey;
  title: string;
  label: string;
  hint: string;
}

const DEFAULT_FIELDS: DefaultField[] = [
  { key: "model", title: "Modelo", label: "Modelo por defecto", hint: "El que trae cada workspace al crearlo." },
  { key: "effort", title: "Esfuerzo", label: "Esfuerzo por defecto", hint: "Cuánto piensa Claude antes de responder." },
  { key: "access", title: "Acceso", label: "Acceso por defecto", hint: "Qué puede hacer Claude sin preguntarte." },
];

export const NewWorkspacesGroup = ({ isSectionShown }: NewWorkspacesGroupProps) => {
  const config = useQuery(composerConfigQuery);
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const optionsFor = useSettingOptions(config.data);
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const isArchiveOnMerge = appearanceText(values, "archiveOnMerge") !== "off";
  const isWarmOn = settings.data?.warmSessions === true;
  const isChromeOn = settings.data?.chromeBrowser === true;
  const compactAt = settings.data?.compactAt ?? COMPACT_AT_DEFAULT;
  const archiveIdleHours = settings.data?.archiveIdleHours ?? ARCHIVE_IDLE_DEFAULT;
  const runBudgetUsd = settings.data?.runBudgetUsd ?? 0;

  return (
    <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
      <h2>Workspaces nuevos</h2>
      <div className="settings-card">
        {DEFAULT_FIELDS.map((field) => {
          const options = optionsFor(field.key);
          const saved = settings.data?.defaults[field.key];
          const value = options.some((option) => option.id === saved) ? (saved ?? "") : (options[0]?.id ?? "");
          return (
            <div className="settings-row" key={field.key}>
              <div>
                <div className="settings-label">{field.label}</div>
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
        <div className="settings-row">
          <div>
            <div className="settings-label">Archivar solas las sesiones sin uso</div>
            <div className="settings-hint">Las que no tocas hace un tiempo pasan a Archivadas. Las fijadas nunca.</div>
          </div>
          <label className="select">
            <span className="visually-hidden">Archivar sesiones sin uso</span>
            <select id="pref-autoArchiveDays" value={String(appearanceNumber(values, "autoArchiveDays"))} onChange={(event) => setAppearance({ autoArchiveDays: Number(event.target.value) })}>
              {AUTO_ARCHIVE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Archivar al mergear o cerrar su PR</div>
            <div className="settings-hint">Las sesiones de esa rama pasan a Archivadas. Nunca las de main ni las fijadas.</div>
          </div>
          <SwitchButton id="pref-archiveOnMerge" label="Archivar al mergear o cerrar su PR" isOn={isArchiveOnMerge} onToggle={() => setAppearance({ archiveOnMerge: isArchiveOnMerge ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Sesiones calientes</div>
            <div className="settings-hint">Claude queda abierto entre mensajes y responde sin los segundos de arranque. Se cierra a los 10 minutos sin uso; como mucho 3 a la vez.</div>
          </div>
          <SwitchButton id="setting-warmSessions" label="Sesiones calientes" isOn={isWarmOn} onToggle={() => saveSettings.mutate({ warmSessions: !isWarmOn })} />
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Compactar la conversación</div>
            <div className="settings-hint">Cada mensaje vuelve a leer toda la conversación. Compactar antes gasta menos tokens; Claude conserva un resumen y tus últimos pedidos. Aplica a los mensajes nuevos.</div>
          </div>
          <label className="select">
            <span className="visually-hidden">Compactar la conversación</span>
            <select id="setting-compactAt" value={String(compactAt)} onChange={(event) => saveSettings.mutate({ compactAt: Number(event.target.value) })}>
              {COMPACT_AT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Tope por pedido</div>
            <div className="settings-hint">Claude se detiene si un pedido llega a gastar este monto, para que una tarea larga no se coma el presupuesto. Escribe «sigue» para continuar. Aplica a los mensajes nuevos.</div>
          </div>
          <label className="select">
            <span className="visually-hidden">Tope por pedido</span>
            <select id="setting-runBudgetUsd" value={String(runBudgetUsd)} onChange={(event) => saveSettings.mutate({ runBudgetUsd: Number(event.target.value) })}>
              {RUN_BUDGET_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Archivar workspaces sin actividad</div>
            <div className="settings-hint">Pasan solos a «Archivados» cuando nadie los usa. Los fijados y los que tienen una corrida en marcha no se archivan. Si vuelves a usar uno, sale de «Archivados» por su cuenta.</div>
          </div>
          <label className="select">
            <span className="visually-hidden">Archivar workspaces sin actividad</span>
            <select id="setting-archiveIdleHours" value={String(archiveIdleHours)} onChange={(event) => saveSettings.mutate({ archiveIdleHours: Number(event.target.value) })}>
              {ARCHIVE_IDLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Navegador</div>
            <div className="settings-hint">Claude puede usar tu Chrome con la extensión Claude in Chrome cuando un pedido lo diga, por ejemplo "entra a mi cuenta y revisa el estado". Por defecto solo lee y pregunta antes de cambiar algo. Aplica a los mensajes nuevos.</div>
          </div>
          <SwitchButton id="setting-chromeBrowser" label="Navegador" isOn={isChromeOn} onToggle={() => saveSettings.mutate({ chromeBrowser: !isChromeOn })} />
        </div>
      </div>
    </section>
  );
};
