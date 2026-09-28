import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import {
  MOCKUP_GALLERY_URL,
  MOCKUP_MODAL_MAX_WIDTH_PX,
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
} from "~web/constants";
import { signalMockupRequestTarget } from "~web/state";
import { ANY_AGENT, type ClaudeAgent, fetchClaudeAgents } from "~web/utils/agentation-server";
import { describeElement } from "~web/utils/describe-element";
import { cn } from "~web/utils/helpers";
import {
  DEFAULT_MOCKUP_MODE,
  getMockupMode,
  LOCAL_MOCKUP_DESTINATION,
  MOCKUP_MODES,
  type MockupMode,
} from "~web/utils/mockup-modes";
import { requestMockup } from "~web/utils/request-mockup";
import { getDestinationLabel } from "./agentation-send-bar";

const closeMockupRequest = () => {
  signalMockupRequestTarget.value = null;
};

const MockupRequestDialog = ({ element }: { element: Element }) => {
  const mode = useSignal<MockupMode>(DEFAULT_MOCKUP_MODE);
  const reference = useSignal("");
  const instructions = useSignal("");
  const destination = useSignal<string>(LOCAL_MOCKUP_DESTINATION);
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const isSending = useSignal(false);
  const errorMessage = useSignal<string | null>(null);

  useEffect(() => {
    fetchClaudeAgents().then(
      (claudeAgents) => {
        agents.value = claudeAgents;
      },
      () => {
        agents.value = [];
      },
    );
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeMockupRequest();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const send = () => {
    if (isSending.value) return;
    isSending.value = true;
    errorMessage.value = null;
    requestMockup({
      element,
      mode: mode.value,
      reference: reference.value,
      instructions: instructions.value,
      destination: destination.value,
    })
      .then(closeMockupRequest, () => {
        errorMessage.value = "No se pudo conectar con Agentation";
      })
      .finally(() => {
        isSending.value = false;
      });
  };

  const destinationOptions = [
    { value: LOCAL_MOCKUP_DESTINATION, label: "Generar aquí (claude -p)" },
    { value: ANY_AGENT, label: getDestinationLabel(ANY_AGENT) },
    ...agents.value.map((agent) => ({ value: agent.name, label: agent.name })),
  ];
  if (!destinationOptions.some((option) => option.value === destination.value)) {
    destinationOptions.push({ value: destination.value, label: destination.value });
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closeMockupRequest();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pedir mockup"
        className="flex flex-col gap-3 w-full p-3 rounded-lg bg-[#0a0a0a] text-white text-[12px] shadow-2xl"
        style={{ maxWidth: MOCKUP_MODAL_MAX_WIDTH_PX, border: "1px solid #2a2a2a" }}
      >
        <div className="flex items-center gap-2">
          <Icon name="icon-images" size={14} className="text-[#b8a2f0]" />
          <span className="font-medium">Pedir mockup</span>
          <span className="truncate text-[11px] text-[#777]">{describeElement(element)}</span>
          <a
            href={buildLensApiUrl(MOCKUP_GALLERY_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 ml-auto text-[11px] text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
          >
            Historial
          </a>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeMockupRequest}
            className="flex items-center justify-center w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div role="group" aria-label="Qué quieres" className="grid grid-cols-4 gap-1">
          {MOCKUP_MODES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={option.value === mode.value}
              onClick={() => {
                mode.value = option.value;
              }}
              className={cn(
                "h-8 rounded text-[11px] transition-colors",
                option.value === mode.value
                  ? "bg-[#8e61e3] text-white"
                  : "bg-[#141414] text-[#bbb] hover:text-white hover:bg-[#1a1a1a]",
              )}
              style={{ border: `1px solid ${option.value === mode.value ? "#8e61e3" : "#2a2a2a"}` }}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="-mt-1.5 text-[10.5px] text-[#888]">
          {getMockupMode(mode.value).description}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[10.5px] text-[#888]">Referencia en Mobbin (opcional)</span>
          <input
            type="text"
            value={reference.value}
            onInput={(event) => {
              reference.value = event.currentTarget.value;
            }}
            placeholder="checkout, tabla de precios, onboarding…"
            className="box-border h-8 px-2 rounded bg-[#141414] text-white outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10.5px] text-[#888]">Qué quieres</span>
          <textarea
            value={instructions.value}
            onInput={(event) => {
              instructions.value = event.currentTarget.value;
            }}
            rows={3}
            placeholder="Más limpio, tarjeta blanca, que se lea mejor el total…"
            className="box-border p-2 rounded bg-[#141414] text-white leading-5 resize-y outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
        </label>

        <label className="flex items-center gap-2">
          <span className="shrink-0 text-[10.5px] text-[#888]">Enviar a</span>
          <select
            value={destination.value}
            onChange={(event) => {
              destination.value = event.currentTarget.value;
            }}
            className="flex-1 h-8 px-2 rounded bg-[#141414] text-white outline-none"
            style={{ border: "1px solid #222" }}
          >
            {destinationOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {errorMessage.value && (
          <div className="text-[11px] text-[#f87171]">{errorMessage.value}</div>
        )}

        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={closeMockupRequest}
            className="h-8 px-3 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSending.value}
            onClick={send}
            className="flex items-center gap-1.5 h-8 px-3 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
          >
            <Icon name="icon-send" size={12} />
            {isSending.value ? "Enviando…" : "Enviar pedido"}
          </button>
        </div>
      </div>
    </div>
  );
};

export const MockupRequestModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const element = signalMockupRequestTarget.value;
  if (!shadowRoot || !element) return null;
  return createPortal(<MockupRequestDialog element={element} />, shadowRoot);
};
