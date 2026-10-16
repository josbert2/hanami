import type { ReactNode } from "react";
import type { ModelChoice } from "./model-picker";
import { Popover, usePopover } from "./popover";
import { setPref, usePref } from "./prefs-store";

// Workspaces' run modes, the same three as its composer: what the agent is allowed to do on its own.
const MODE_KEY = "mode";
const FAST_MODEL = "claude-opus-5-5";
const FAST_EFFORT = "medium";
const DEFAULT_MODE = "full";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    {children}
  </svg>
);

export const RUN_MODES = [
  { id: "fast", label: "Rápido", description: "Opus en esfuerzo medio, más ágil", icon: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /> },
  { id: "normal", label: "Normal", description: "Como la terminal, ahorra tokens", badge: "Recomendado", icon: <path d="M4 17l6-6-6-6M12 19h8" /> },
  { id: "full", label: "Full", description: "Subagentes, pedidos y verificación", icon: <path d="M12 3l2.6 5.6L20 11l-5.4 2.4L12 19l-2.6-5.6L4 11l5.4-2.4z" /> },
] as const;

export const useRunMode = () => usePref<string>(MODE_KEY, DEFAULT_MODE);

// The pill with the current mode; its menu lists the three with their description. «Rápido» also sets Opus at medium
// effort, like in Workspaces.
export const ModePicker = ({ choice, side = "top", align = "start" }: { choice: ModelChoice; side?: "top" | "bottom"; align?: "start" | "end" }) => {
  const control = usePopover();
  const mode = useRunMode();
  const current = RUN_MODES.find((item) => item.id === mode) ?? RUN_MODES[2];
  const pick = (next: string) => {
    setPref(MODE_KEY, next);
    if (next === "fast") {
      choice.setModel(FAST_MODEL);
      choice.setEffort(FAST_EFFORT);
    }
    control.close();
  };
  return (
    <>
      <button ref={control.triggerRef} type="button" className="mode-pill" aria-haspopup="listbox" aria-expanded={control.isOpen} title="Modo del agente" onClick={control.toggle}>
        <Icon>{current.icon}</Icon>
        {current.label}
        <svg className="mode-chevron" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path d={side === "top" ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
        </svg>
      </button>
      <Popover control={control} label="Modo" side={side} align={align} className="popover-mode">
        <div className="mode-list" role="listbox" aria-label="Modo">
          {RUN_MODES.map((item) => (
            <button key={item.id} type="button" role="option" aria-selected={item.id === mode} className="mode-option" onClick={() => pick(item.id)}>
              <span className="mode-option-icon">
                <Icon>{item.icon}</Icon>
              </span>
              <span className="mode-option-text">
                <b>
                  {item.label}
                  {"badge" in item ? <em className="mode-badge">{item.badge}</em> : null}
                </b>
                <small>{item.description}</small>
              </span>
              {item.id === mode ? (
                <svg className="mode-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              ) : null}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
};
