import { Fragment, useEffect, useState } from "react";
import { KEYS_STORAGE_KEY } from "@/components/side-panel/side-panel-constants";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";
import { readStoredJson } from "@/utils/read-stored-json";
import { savePref } from "@/utils/save-pref";
import { FIXED_SHORTCUTS, KEY_ACTIONS, KEY_SEPARATORS, SURFACE_ACTION_PREFIX } from "./keys-constants";

interface Recording {
  actionId: string;
  message: string;
}

const MOD_LABEL = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";

const BindingKeys = ({ binding }: { binding: string }) => (
  <>
    {binding.split("+").map((part, index) => (
      <Fragment key={index}>
        {index ? <em>+</em> : null}
        <kbd>{part === "Mod" ? MOD_LABEL : part}</kbd>
      </Fragment>
    ))}
  </>
);

// The shortcut editor: "Cambiar" listens for the next combination; one already in use is refused with its owner.
export const KeysEditor = () => {
  const [overrides, setOverrides] = useState(() => readStoredJson<Record<string, string>>(KEYS_STORAGE_KEY, {}));
  const [recording, setRecording] = useState<Recording | null>(null);
  const bindingOf = (actionId: string, current = overrides) => current[actionId] ?? KEY_ACTIONS.find((action) => action.id === actionId)?.key ?? "";

  const saveOverrides = (next: Record<string, string>) => {
    setOverrides(next);
    savePref(KEYS_STORAGE_KEY, next);
  };

  useEffect(() => {
    if (!recording) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") return setRecording(null);
      const binding = bindingOfEvent(event);
      if (!binding) return;
      const isSurface = recording.actionId.startsWith(SURFACE_ACTION_PREFIX);
      if (!isSurface && !binding.startsWith("Mod")) return setRecording({ ...recording, message: "Usa Ctrl (o ⌘) con una tecla, así no choca con lo que escribes." });
      const owner = KEY_ACTIONS.find((action) => action.id !== recording.actionId && bindingOf(action.id) === binding && action.id.startsWith(SURFACE_ACTION_PREFIX) === isSurface);
      if (owner) return setRecording({ ...recording, message: `Ese atajo ya lo usa «${owner.label}».` });
      const action = KEY_ACTIONS.find((candidate) => candidate.id === recording.actionId);
      if (!action) return;
      const next = { ...overrides };
      if (binding === action.key) delete next[action.id];
      else next[action.id] = binding;
      saveOverrides(next);
      setRecording(null);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  });

  return (
    <div className="settings-card" id="settings-keys">
      {KEY_ACTIONS.map((action) => {
        const isRecording = recording?.actionId === action.id;
        const isChanged = Boolean(overrides[action.id]);
        return (
          <div key={action.id} className={`settings-row key-row${isRecording ? " is-recording" : ""}`}>
            <div className="settings-label">
              {action.label}
              {isRecording && recording.message ? <div className="settings-hint key-warning">{recording.message}</div> : null}
            </div>
            <span className="settings-keys">{isRecording ? <span className="key-listening">Presiona el atajo… (Esc cancela)</span> : <BindingKeys binding={bindingOf(action.id)} />}</span>
            <span className="key-actions">
              <button type="button" className="settings-button" data-key-change={action.id} onClick={() => setRecording(isRecording ? null : { actionId: action.id, message: "" })}>
                {isRecording ? "Cancelar" : "Cambiar"}
              </button>
              {isChanged && !isRecording ? (
                <button
                  type="button"
                  className="settings-button is-quiet"
                  data-key-reset={action.id}
                  title={`Volver a ${action.key}`}
                  onClick={() => saveOverrides(Object.fromEntries(Object.entries(overrides).filter(([actionId]) => actionId !== action.id)))}
                >
                  ↺
                </button>
              ) : null}
            </span>
          </div>
        );
      })}
      <div className="key-fixed-head">Fijos</div>
      {FIXED_SHORTCUTS.map(([label, keys]) => (
        <div key={label} className="settings-row">
          <div className="settings-label">{label}</div>
          <span className="settings-keys">
            {keys.split(" ").map((part, index) => (KEY_SEPARATORS.includes(part) ? <em key={index}>{part}</em> : <kbd key={index}>{part}</kbd>))}
          </span>
        </div>
      ))}
    </div>
  );
};
