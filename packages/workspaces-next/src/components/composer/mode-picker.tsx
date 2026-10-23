import { log } from "@/utils/log";
import { readStoredJson } from "@/utils/read-stored-json";
import { AUTO_MODE, FAST_EFFORT, FAST_MODE, FAST_MODEL, FAST_PREVIOUS_STORAGE_PREFIX, RUN_MODES } from "./composer-constants";
import { useComposerStore } from "./composer-store";
import type { ComposerSettingKey, ComposerSettings } from "./composer-types";
import { describePickerOption } from "./picker-details";
import { PickerSelect } from "./picker-select";
import { attachedImages } from "./utils/compose-message-text";
import { pickAutoMode } from "./utils/pick-auto-mode";

interface ModePickerProps {
  workspaceId: string;
  settings: ComposerSettings;
  fallback: ComposerSettings;
  onChange: (key: ComposerSettingKey, value: string) => void;
  onEnableFast: () => void;
}

interface PreviousSettings {
  model?: string;
  effort?: string;
}

// Three presets for how a request runs. Rápido also swaps to Opus at medium effort, and leaving it
// brings back the model and effort picked before.
export const ModePicker = ({ workspaceId, settings, fallback, onChange, onEnableFast }: ModePickerProps) => {
  const storageKey = `${FAST_PREVIOUS_STORAGE_PREFIX}${workspaceId}`;
  const draft = useComposerStore((state) => state.text);
  const imageCount = useComposerStore((state) => attachedImages(state.attachments).length);
  const autoChoice = settings.mode === AUTO_MODE && (draft.trim() || imageCount) ? pickAutoMode(draft, imageCount) : null;
  const chosenLabel = autoChoice ? (RUN_MODES.find((candidate) => candidate.id === autoChoice.mode)?.label ?? autoChoice.mode) : null;
  const options = autoChoice ? RUN_MODES.map((option) => (option.id === AUTO_MODE ? { ...option, label: `Auto · ${chosenLabel}` } : option)) : RUN_MODES;

  const choose = (mode: string) => {
    if (mode === settings.mode) return;
    if (mode === FAST_MODE) {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ model: settings.model, effort: settings.effort }));
      } catch {}
      onChange("model", FAST_MODEL);
      onChange("effort", FAST_EFFORT);
      onEnableFast();
    } else if (settings.mode === FAST_MODE) {
      const previous = readStoredJson<PreviousSettings>(storageKey, {});
      onChange("model", previous.model ?? fallback.model);
      onChange("effort", previous.effort ?? fallback.effort);
    }
    onChange("mode", mode);
    log("info", "composer", "modo", { workspaceId, mode });
  };

  return (
    <PickerSelect
      id="mode"
      label="Modo"
      title={autoChoice ? `Automático eligió ${chosenLabel}: ${autoChoice.reason}` : "Modo"}
      options={options}
      value={settings.mode}
      describe={(value) => describePickerOption("mode", value)}
      onChange={choose}
    />
  );
};
