import { useRef } from "react";
import { ChevronIcon, QueueIcon, SendNowIcon, SteerIcon } from "./composer-icons";
import { busySendOf, useComposerStore } from "./composer-store";
import type { BusySendMode } from "./composer-types";

const MODES: { mode: BusySendMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { mode: "queue", label: "Encolar", hint: "Espera a que termine y lo envía después", icon: <QueueIcon /> },
  { mode: "steer", label: "Corregir rumbo", hint: "Se lo pasa a Claude sin cortar lo que está haciendo", icon: <SteerIcon /> },
  { mode: "now", label: "Enviar ya", hint: "Corta la corrida y lo envía al instante", icon: <SendNowIcon /> },
];

const GAP_PX = 8;

// What Enter does while Claude works, kept per session. Variante 2 of manual-20261205-1130-cola: a quiet «Enter: Encolar»
// beside the send button opens a light-dismiss popover (Esc and clicking outside close it) with each mode and its help.
// Native radios give the arrow keys.
export const QueueModeMenu = ({ viewKey }: { viewKey: string | null }) => {
  const busySend = useComposerStore((state) => busySendOf(state, viewKey));
  const setBusySend = useComposerStore((state) => state.setBusySend);
  const current = MODES.find((candidate) => candidate.mode === busySend) ?? MODES[0];
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    const button = buttonRef.current;
    const popover = popoverRef.current;
    if (!button || !popover) return;
    if (popover.matches(":popover-open")) return popover.hidePopover();
    const rect = button.getBoundingClientRect();
    popover.style.bottom = `${window.innerHeight - rect.top + GAP_PX}px`;
    popover.style.right = `${Math.max(GAP_PX, window.innerWidth - rect.right)}px`;
    popover.showPopover();
    popover.querySelector<HTMLInputElement>("input:checked")?.focus();
  };

  return (
    <>
      <button ref={buttonRef} type="button" className="queue-mode-btn" aria-haspopup="true" onClick={toggle} data-tip={current?.hint}>
        Enter: <b>{current?.label}</b>
        <ChevronIcon />
      </button>
      <div ref={popoverRef} className="queue-mode-pop" popover="auto">
        <fieldset>
          <legend>Qué hace Enter mientras Claude trabaja</legend>
          {MODES.map((option) => (
            <label key={option.mode} className="queue-mode-opt">
              <input
                type="radio"
                name="queue-mode"
                value={option.mode}
                checked={option.mode === busySend}
                onChange={() => viewKey && setBusySend(viewKey, option.mode)}
                onClick={() => popoverRef.current?.hidePopover()}
                onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), popoverRef.current?.hidePopover())}
              />
              {option.icon}
              <span>{option.label}</span>
              <small>{option.hint}</small>
            </label>
          ))}
        </fieldset>
      </div>
    </>
  );
};
