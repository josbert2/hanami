import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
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
  onDelete?: () => void;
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
  <span className={cn("lh-cb", isChecked ? "is-on" : isPartial && "is-part")}>
    {isChecked && (
      <svg className="lh-svg" width="10" height="10" viewBox="0 0 24 24" style={{ strokeWidth: 3.5 }}>
        <path d="M5 12l5 5 9-10" />
      </svg>
    )}
    {!isChecked && isPartial && <i />}
  </span>
);

export const TrashIcon = ({ size = 14 }: { size?: number }) => (
  <svg className="lh-svg" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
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

  const hasSelection = props.selectedCount > 0;
  const toggleAllButton = (
    <button
      type="button"
      title={props.isAllSelected ? "Quitar selección" : "Seleccionar todas"}
      onClick={props.onToggleAll}
      className="lh-rcb"
    >
      <SelectionCheckbox isChecked={props.isAllSelected} isPartial={hasSelection} />
    </button>
  );
  const sendControls = (
    <>
      <div ref={refPicker} className="flex flex-1 min-w-0">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isPickerOpen.value}
          onClick={() => {
            isPickerOpen.value = !isPickerOpen.value;
          }}
          className={cn("lh-picker", isPickerOpen.value && "is-open")}
        >
          <span className="lh-picker-label">Enviar a</span>
          <span
            className="w-1.5 h-1.5 shrink-0 rounded-full"
            style={{ background: getPresenceColor(currentOption) }}
          />
          <span className="lh-picker-value">{currentOption.label}</span>
          <svg className="lh-svg" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
      <button
        type="button"
        title="La sesión lo recibe ya, aunque esté trabajando en otra cosa"
        disabled={!hasSelection || isSending.value}
        onClick={() => send("ahora")}
        className="lh-btn is-pri"
      >
        Enviar
      </button>
      <button
        type="button"
        title="Espera a que la sesión termine lo que está haciendo y entra de a uno"
        disabled={!hasSelection || isSending.value}
        onClick={() => send("cola")}
        className="lh-btn"
      >
        A la cola
      </button>
    </>
  );

  return (
    <div className={hasSelection ? "lh-selbar" : "lh-bar is-stack"}>
      {hasSelection ? (
        <>
          <div className="lh-line">
            {toggleAllButton}
            <span className="lh-selc">
              {props.selectedCount} {props.selectedCount === 1 ? "marcada" : "marcadas"}
            </span>
            <span className="lh-spacer" />
            {props.onDelete && (
              <button
                type="button"
                title="Borrar las marcadas"
                onClick={props.onDelete}
                className="lh-btn is-sm is-ghost is-danger-tx"
              >
                <TrashIcon size={13} />
                Borrar
              </button>
            )}
          </div>
          <div className="lh-line">{sendControls}</div>
        </>
      ) : (
        <div className="lh-line">
          {toggleAllButton}
          {sendControls}
        </div>
      )}
      {isPickerOpen.value && (
        <div
          ref={refMenu}
          role="listbox"
          className="lh-menu"
          style={{ transformOrigin: "top" }}
        >
          {destinationOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === currentOption.value}
              onClick={() => chooseDestination(option.value)}
              className={cn("lh-menu-item", option.value === currentOption.value && "is-on")}
            >
              <span
                className="w-1.5 h-1.5 shrink-0 rounded-full"
                style={{ background: getPresenceColor(option) }}
              />
              <span className="flex-1 truncate">{option.label}</span>
              <span
                className="text-[10.5px] text-[#8a8f98]"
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
            <div className="px-2 py-2 text-[11.5px] leading-4 text-[#9398a1]">
              Ninguna sesión abierta. Abre Claude Code en tu proyecto y aparecerá aquí sola.
            </div>
          )}
          <div className="lh-menu-note">
            Para renombrar una sesión, escribe en ella <code>/nombre-sesion Nombre</code>
          </div>
        </div>
      )}
      {feedback.value && <div className="lh-feedback">{feedback.value}</div>}
    </div>
  );
};
