import { useRef } from "react";
import type { ComposerOption, ComposerSettingKey, WorkspaceSettingKey } from "@/components/composer/composer-types";
import { describePickerOption } from "@/components/composer/picker-details";
import { useFavicon } from "@/hooks/use-favicon";
import { useNativeChange } from "../appearance/use-native-change";
import { WORKSPACE_SWATCHES } from "./general-constants";
import type { SettingsWorkspace } from "./general-types";
import { SettingsPicker } from "./settings-picker";

interface SettingsWorkspaceRowProps {
  workspace: SettingsWorkspace;
  optionsFor: (key: ComposerSettingKey) => ComposerOption[];
  onSave: (changes: Partial<SettingsWorkspace>) => void;
  onRemove: () => void;
}

const MODEL_FIELDS: { key: WorkspaceSettingKey; title: string }[] = [
  { key: "model", title: "Modelo" },
  { key: "effort", title: "Esfuerzo" },
  { key: "access", title: "Acceso" },
];

export const SettingsWorkspaceRow = ({ workspace, optionsFor, onSave, onRemove }: SettingsWorkspaceRowProps) => {
  const favicon = useFavicon(workspace.id);
  const nameRef = useRef<HTMLInputElement>(null);
  const groupRef = useRef<HTMLInputElement>(null);
  const saveText = (field: "name" | "group", text: string | undefined) => {
    const value = text?.trim();
    if (value) onSave({ [field]: value });
  };
  useNativeChange(nameRef, () => saveText("name", nameRef.current?.value));
  useNativeChange(groupRef, () => saveText("group", groupRef.current?.value));

  return (
    <div className="settings-workspace" data-settings-workspace={workspace.id}>
      <div className="settings-workspace-head">
        <span className="workspace-badge" style={{ background: `${workspace.color}22`, color: workspace.color }}>
          {workspace.name[0]?.toUpperCase() ?? "?"}
          {favicon ? <img className="workspace-favicon" src={favicon} alt="" /> : null}
        </span>
        <input ref={nameRef} className="settings-input settings-name" data-field="name" defaultValue={workspace.name} aria-label="Nombre" />
        <code className="settings-path">{workspace.displayPath ?? workspace.path}</code>
        <button type="button" className="settings-remove" data-remove-workspace={workspace.id} onClick={onRemove}>
          Quitar
        </button>
      </div>
      <div className="settings-workspace-fields">
        <label className="settings-field">
          <span>Grupo</span>
          <input ref={groupRef} className="settings-input" data-field="group" defaultValue={workspace.group ?? ""} />
        </label>
        {MODEL_FIELDS.map((field) => {
          const options = optionsFor(field.key);
          const current = workspace[field.key];
          const value = options.some((option) => option.id === current) ? (current ?? "") : (options[0]?.id ?? "");
          return (
            <SettingsPicker
              key={field.key}
              labelClassName="settings-field select"
              labelContent={<span>{field.title}</span>}
              ariaLabel={field.title}
              title={field.title}
              options={options}
              value={value}
              describe={(option) => describePickerOption(field.key, option)}
              onChange={(next) => onSave({ [field.key]: next })}
              selectProps={{ "data-field": field.key }}
            />
          );
        })}
        <div className="settings-field">
          <span>Color</span>
          <div className="settings-colors">
            {WORKSPACE_SWATCHES.map((color) => (
              <button type="button" key={color} className="settings-swatch" data-color={color} style={{ background: color }} aria-pressed={color === workspace.color} aria-label={`Color ${color}`} onClick={() => onSave({ color })}></button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
