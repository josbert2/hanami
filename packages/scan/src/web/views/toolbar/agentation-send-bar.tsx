import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_MENU_OPEN_MS,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { ANY_AGENT, type ClaudeAgent } from "~web/utils/agentation-server";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";

interface AgentationSendBarProps {
  agents: Array<ClaudeAgent>;
  selectedCount: number;
  isAllSelected: boolean;
  onToggleAll: () => void;
  onSend: (agentName: string) => Promise<unknown>;
}

interface SelectionCheckboxProps {
  isChecked: boolean;
  isPartial?: boolean;
}

interface DestinationOption {
  value: string;
  label: string;
  isAlive: boolean;
}

const DESTINATION_STORAGE_KEY = "react-scan-agentation-destination-v1";
const ANY_AGENT_LABEL = "Cualquier sesión";

export const readSavedDestination = () => readLocalStorage<string>(DESTINATION_STORAGE_KEY) ?? ANY_AGENT;

export const getDestinationLabel = (destination: string) =>
  destination === ANY_AGENT ? ANY_AGENT_LABEL : destination;

export const SelectionCheckbox = ({ isChecked, isPartial }: SelectionCheckboxProps) => (
  <span
    className={cn(
      "flex items-center justify-center w-3.5 h-3.5 shrink-0 rounded-[3px] transition-colors",
      isChecked || isPartial ? "bg-[#8e61e3] text-white" : "bg-transparent",
    )}
    style={{ border: `1px solid ${isChecked || isPartial ? "#8e61e3" : "#444"}` }}
  >
    {isChecked && <Icon name="icon-check" size={9} />}
    {!isChecked && isPartial && <span className="w-1.5 h-px bg-white" />}
  </span>
);

export const AgentationSendBar = (props: AgentationSendBarProps) => {
  const destination = useSignal(readSavedDestination());
  const isPickerOpen = useSignal(false);
  const feedback = useSignal<string | null>(null);
  const isSending = useSignal(false);
  const refPicker = useRef<HTMLDivElement>(null);
  const refMenu = useRef<HTMLDivElement>(null);

  const destinationOptions: Array<DestinationOption> = [
    {
      value: ANY_AGENT,
      label: ANY_AGENT_LABEL,
      isAlive: props.agents.some((agent) => agent.isAlive),
    },
    ...props.agents.map((agent) => ({ value: agent.name, label: agent.name, isAlive: agent.isAlive })),
  ];
  const currentOption =
    destinationOptions.find((option) => option.value === destination.value) ?? destinationOptions[0];

  useEffect(() => {
    if (!isPickerOpen.value) return;
    refMenu.current?.animate(
      [
        { opacity: 0, transform: "translateY(-4px) scale(0.97)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: HOVER_EDITOR_MENU_OPEN_MS, easing: HOVER_EDITOR_WIDGET_EASING },
    );
    const handlePointerDown = (event: PointerEvent) => {
      if (refPicker.current && !event.composedPath().includes(refPicker.current)) {
        isPickerOpen.value = false;
      }
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [isPickerOpen.value]);

  const chooseDestination = (value: string) => {
    destination.value = value;
    saveLocalStorage(DESTINATION_STORAGE_KEY, value);
    isPickerOpen.value = false;
  };

  const send = () => {
    if (!props.selectedCount || isSending.value) return;
    isSending.value = true;
    props
      .onSend(currentOption.value)
      .then(
        () => {
          feedback.value = `Enviadas a ${currentOption.label}`;
        },
        () => {
          feedback.value = "No se pudo enviar";
        },
      )
      .finally(() => {
        isSending.value = false;
        window.setTimeout(() => {
          feedback.value = null;
        }, COPY_FEEDBACK_DURATION_MS * 3);
      });
  };

  return (
    <div className="flex flex-col gap-1.5 px-2 py-2" style={{ borderBottom: "1px solid #222" }}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          title={props.isAllSelected ? "Quitar selección" : "Seleccionar todas"}
          onClick={props.onToggleAll}
          className="flex items-center justify-center w-6 h-6 rounded hover:bg-[#1e1e1e]"
        >
          <SelectionCheckbox isChecked={props.isAllSelected} isPartial={props.selectedCount > 0} />
        </button>

        <div ref={refPicker} className="relative flex-1 min-w-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isPickerOpen.value}
            onClick={() => {
              isPickerOpen.value = !isPickerOpen.value;
            }}
            className="flex items-center gap-2 w-full h-7 px-2 rounded bg-[#141414] text-left hover:bg-[#1a1a1a] transition-colors"
            style={{ border: `1px solid ${isPickerOpen.value ? "#8e61e3" : "#222"}` }}
          >
            <span className="shrink-0 text-[#777]">Enviar a</span>
            <span
              className="w-1.5 h-1.5 shrink-0 rounded-full"
              style={{ background: currentOption.isAlive ? "#3ecf8e" : "#555" }}
            />
            <span className="flex-1 truncate text-white">{currentOption.label}</span>
            <Icon name="icon-chevron-right" size={11} className="rotate-90 text-[#777]" />
          </button>
          {isPickerOpen.value && (
            <div
              ref={refMenu}
              role="listbox"
              className="absolute left-0 right-0 top-full z-10 mt-1 py-1 rounded bg-[#141414] shadow-lg"
              style={{ border: "1px solid #222", transformOrigin: "top" }}
            >
              {destinationOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === currentOption.value}
                  onClick={() => chooseDestination(option.value)}
                  className={cn(
                    "flex items-center gap-2 w-full px-2.5 py-1.5 text-left transition-colors hover:bg-[#1e1e1e]",
                    option.value === currentOption.value ? "text-[#cdb8ff]" : "text-[#ccc]",
                  )}
                >
                  <span
                    className="w-1.5 h-1.5 shrink-0 rounded-full"
                    style={{ background: option.isAlive ? "#3ecf8e" : "#555" }}
                  />
                  <span className="flex-1 truncate">{option.label}</span>
                  <span className="text-[10px] text-[#666]">
                    {option.isAlive ? "escuchando" : "inactiva"}
                  </span>
                </button>
              ))}
              {props.agents.length === 0 && (
                <div className="px-2.5 py-2 text-[11px] leading-4 text-[#777]">
                  Ninguna sesión registrada. En Claude Code di:{" "}
                  <span className="text-white">escucha anotaciones como relay</span>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!props.selectedCount || isSending.value}
          onClick={send}
          className="flex items-center gap-1.5 h-7 px-2.5 shrink-0 rounded bg-[#8e61e3] text-white transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-default"
        >
          <Icon name="icon-send" size={12} />
          Enviar{props.selectedCount ? ` (${props.selectedCount})` : ""}
        </button>
      </div>
      {feedback.value && <div className="pl-8 text-[11px] text-[#b8a2f0]">{feedback.value}</div>}
    </div>
  );
};
