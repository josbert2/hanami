import { useEffect, useRef, useState } from "react";
import { ChevronIcon, QueueIcon, SendNowIcon, SteerIcon } from "./composer-icons";
import { useComposerStore } from "./composer-store";
import type { BusySendMode } from "./composer-types";

const MODES: { mode: BusySendMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { mode: "queue", label: "Encolar", hint: "Espera a que termine y lo envía después", icon: <QueueIcon /> },
  { mode: "steer", label: "Corregir rumbo", hint: "Se lo pasa a Claude sin cortar lo que está haciendo", icon: <SteerIcon /> },
  { mode: "now", label: "Enviar ya", hint: "Corta la corrida y lo envía al instante", icon: <SendNowIcon /> },
];

// What Enter does while Claude works, chosen above the queue and kept for every session.
export const QueueModeMenu = () => {
  const busySend = useComposerStore((state) => state.busySend);
  const setBusySend = useComposerStore((state) => state.setBusySend);
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = MODES.find((candidate) => candidate.mode === busySend) ?? MODES[0];

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && rootRef.current?.contains(event.target))) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div className="queue-mode" ref={rootRef}>
      <button type="button" className="queue-mode-button" aria-haspopup="menu" aria-expanded={isOpen} data-tip="Qué hace Enter mientras Claude trabaja" onClick={() => setIsOpen((wasOpen) => !wasOpen)}>
        {current?.icon}
        <span>Enter: {current?.label}</span>
        <ChevronIcon />
      </button>
      {isOpen ? (
        <div className="queue-mode-menu" role="menu" aria-label="Mientras Claude trabaja">
          {MODES.map((option) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={option.mode === busySend}
              className="queue-mode-option"
              key={option.mode}
              onClick={() => {
                setBusySend(option.mode);
                setIsOpen(false);
              }}
            >
              {option.icon}
              <span>
                <b>{option.label}</b>
                <small>{option.hint}</small>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};
