import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_MENU_OPEN_MS,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { ANY_AGENT, type ClaudeAgent, type DeliveryMode } from "~web/utils/agentation-server";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";

interface AgentationSendBarProps {
  agents: Array<ClaudeAgent>;
  selectedCount: number;
  isAllSelected: boolean;
  onToggleAll: () => void;
  onSend: (agentName: string, deliveryMode: DeliveryMode) => Promise<unknown>;
}

interface SelectionCheckboxProps {
  isChecked: boolean;
  isPartial?: boolean;
}

interface DestinationOption {
  value: string;
  label: string;
  isAlive: boolean;
  isOpen: boolean;
}

const getPresenceColor = (option: DestinationOption) => {
  if (option.isAlive) return "#3ecf8e";
  if (option.isOpen) return "#f5b544";
  return "#555";
};

const getPresenceLabel = (option: DestinationOption) => {
  if (option.isAlive) return "escuchando";
  if (option.isOpen) return "abierta";
  return "inactiva";
};

const DESTINATION_STORAGE_KEY = "react-scan-agentation-destination-v1";
const ANY_AGENT_LABEL = "Cualquier sesión";

// Workspaces opens the project with ?lens-destino=<workspace>: that becomes the destination (saved like a manual
// pick) and the parameter leaves the address bar, so a reload or a shared link doesn't carry it.
const DESTINATION_URL_PARAM = "lens-destino";
const adoptDestinationFromUrl = () => {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get(DESTINATION_URL_PARAM)?.trim();
  if (!fromUrl) return;
  saveLocalStorage(DESTINATION_STORAGE_KEY, fromUrl);
  url.searchParams.delete(DESTINATION_URL_PARAM);
  window.history.replaceState(window.history.state, "", url.toString());
};
adoptDestinationFromUrl();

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
      isOpen: props.agents.some((agent) => agent.isOpen),
    },
    ...props.agents.map((agent) => ({
      value: agent.name,
      label: agent.name,
      isAlive: agent.isAlive,
      isOpen: agent.isOpen,
    })),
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
      const eventPath = event.composedPath();
      const isInsidePicker = [refPicker.current, refMenu.current].some(
        (pickerElement) => pickerElement && eventPath.includes(pickerElement),
      );
      if (!isInsidePicker) {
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

  const send = (deliveryMode: DeliveryMode) => {
    if (!props.selectedCount || isSending.value) return;
    isSending.value = true;
    props
      .onSend(currentOption.value, deliveryMode)
      .then(
        () => {
          feedback.value =
            deliveryMode === "cola"
              ? `En la cola de ${currentOption.label}: entra cuando termine lo que está haciendo`
              : `Enviadas a ${currentOption.label}`;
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

        <div ref={refPicker} className="flex-1 min-w-0">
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
              style={{ background: getPresenceColor(currentOption) }}
            />
            <span className="flex-1 truncate text-white">{currentOption.label}</span>
            <Icon name="icon-chevron-right" size={11} className="rotate-90 text-[#777]" />
          </button>
        </div>

        <div className="flex shrink-0">
          <button
            type="button"
            title="La sesión lo recibe ya, aunque esté trabajando en otra cosa"
            disabled={!props.selectedCount || isSending.value}
            onClick={() => send("ahora")}
            className="flex items-center gap-1.5 h-7 px-2.5 rounded-l bg-[#8e61e3] text-white transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-default"
          >
            <Icon name="icon-send" size={12} />
            Enviar{props.selectedCount ? ` (${props.selectedCount})` : ""}
          </button>
          <button
            type="button"
            title="Espera a que la sesión termine lo que está haciendo y entra de a uno"
            disabled={!props.selectedCount || isSending.value}
            onClick={() => send("cola")}
            className="flex items-center gap-1 h-7 px-2 rounded-r bg-[#6f4bb8] text-white transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-default"
            style={{ borderLeft: "1px solid #5a3d96" }}
          >
            <Icon name="icon-history" size={12} />
            A la cola
          </button>
        </div>
      </div>
      {isPickerOpen.value && (
        <div
          ref={refMenu}
          role="listbox"
          className="py-1 rounded bg-[#141414]"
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
                style={{ background: getPresenceColor(option) }}
              />
              <span className="flex-1 truncate">{option.label}</span>
              <span
                className="text-[10px] text-[#666]"
                title={
                  option.isOpen && !option.isAlive
                    ? "La sesión está abierta: recibe las anotaciones la próxima vez que le escribas"
                    : undefined
                }
              >
                {getPresenceLabel(option)}
              </span>
            </button>
          ))}
          {props.agents.length === 0 && (
            <div className="px-2.5 py-2 text-[11px] leading-4 text-[#777]">
              Ninguna sesión abierta. Abre Claude Code en tu proyecto y aparecerá aquí sola.
            </div>
          )}
          <div
            className="px-2.5 pt-2 pb-1.5 mt-1 text-[10.5px] leading-4 text-[#666]"
            style={{ borderTop: "1px solid #222" }}
          >
            Para renombrar una sesión, escribe en ella{" "}
            <code className="text-[#b8a2f0]">/nombre-sesion Nombre</code>
          </div>
        </div>
      )}
      {feedback.value && <div className="pl-8 text-[11px] text-[#b8a2f0]">{feedback.value}</div>}
    </div>
  );
};
