import { QueueIcon, SendNowIcon, SteerIcon } from "./composer-icons";
import { busySendOf, useComposerStore } from "./composer-store";
import type { BusySendMode } from "./composer-types";

const MODES: { mode: BusySendMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { mode: "queue", label: "Encolar", hint: "Espera a que termine y lo envía después", icon: <QueueIcon /> },
  { mode: "steer", label: "Corregir rumbo", hint: "Se lo pasa a Claude sin cortar lo que está haciendo", icon: <SteerIcon /> },
  { mode: "now", label: "Enviar ya", hint: "Corta la corrida y lo envía al instante", icon: <SendNowIcon /> },
];

// What Enter does while Claude works, kept per session. The three modes stay in sight as a segmented control,
// with the chosen one explained beside it (variante 2 of manual-20261123-0010). Native radios give the arrow keys.
export const QueueModeMenu = ({ viewKey }: { viewKey: string | null }) => {
  const busySend = useComposerStore((state) => busySendOf(state, viewKey));
  const setBusySend = useComposerStore((state) => state.setBusySend);
  const current = MODES.find((candidate) => candidate.mode === busySend) ?? MODES[0];

  return (
    <div className="queue-mode">
      <div className="queue-mode-seg" role="radiogroup" aria-label="Qué hace Enter mientras Claude trabaja">
        {MODES.map((option) => (
          <label key={option.mode} className="queue-mode-option" data-tip={option.hint}>
            <input type="radio" name="queue-mode" value={option.mode} checked={option.mode === busySend} onChange={() => viewKey && setBusySend(viewKey, option.mode)} />
            {option.icon}
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <span className="queue-mode-hint">{current?.hint}</span>
    </div>
  );
};
