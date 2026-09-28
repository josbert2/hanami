import { useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { MOCKUP_GALLERY_URL } from "~web/constants";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import {
  getMockupMode,
  MOCKUP_ERROR_ATTRIBUTE,
  MOCKUP_LINK_ATTRIBUTE,
  MOCKUP_MODE_ATTRIBUTE,
  MOCKUP_REFERENCE_ATTRIBUTE,
} from "~web/utils/mockup-modes";
import { requestMockupImplementation } from "~web/utils/request-mockup";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";

interface MockupResultSectionProps {
  annotation: AgentationAnnotation;
}

export const MockupResultSection = (props: MockupResultSectionProps) => {
  const choice = useSignal("");
  const feedback = useSignal<string | null>(null);
  const isSending = useSignal(false);
  const { annotation } = props;
  const mockupLink = annotation.attributes?.[MOCKUP_LINK_ATTRIBUTE];
  const reference = annotation.attributes?.[MOCKUP_REFERENCE_ATTRIBUTE];
  const modeOption = getMockupMode(annotation.attributes?.[MOCKUP_MODE_ATTRIBUTE]);
  const generationError = annotation.attributes?.[MOCKUP_ERROR_ATTRIBUTE];
  const isGenerating = annotation.attributes?.estado === "trabajando";

  const sendToCode = () => {
    if (isSending.value) return;
    isSending.value = true;
    requestMockupImplementation(props.annotation, choice.value, readSavedDestination())
      .then(
        () => {
          feedback.value = "Enviado: Claude lo pasa al código";
        },
        () => {
          feedback.value = "No se pudo conectar con Agentation";
        },
      )
      .finally(() => {
        isSending.value = false;
      });
  };

  return (
    <div
      className="flex flex-col gap-2 p-2 rounded bg-[#141414]"
      style={{ border: "1px solid #3a2a5c" }}
    >
      <div className="flex items-center gap-2 text-[11px]">
        <Icon name="icon-images" size={12} className="text-[#cdb8ff]" />
        <span className="text-[#cdb8ff]">Mockup · {modeOption.label}</span>
        {reference && <span className="truncate text-[#777]">ref: {reference}</span>}
        <a
          href={buildLensApiUrl(MOCKUP_GALLERY_URL)}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto shrink-0 text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
        >
          Historial
        </a>
      </div>

      {mockupLink ? (
        <>
          <a
            href={mockupLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 self-start h-7 px-2.5 rounded bg-[#8e61e3] text-white no-underline hover:opacity-90"
          >
            <Icon name="icon-external-link" size={12} />
            Abrir mockup
          </a>
          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] text-[#888]">¿Cuál pasar al código? (opcional)</span>
            <input
              type="text"
              value={choice.value}
              onInput={(event) => {
                choice.value = event.currentTarget.value;
              }}
              placeholder="La variante 2, con el botón de la 3…"
              className="box-border h-7 px-2 rounded bg-[#0d0d0d] text-white outline-none focus:border-[#8e61e3]"
              style={{ border: "1px solid #222" }}
            />
          </label>
          <button
            type="button"
            disabled={isSending.value}
            onClick={sendToCode}
            className="flex items-center gap-1.5 self-start h-7 px-2.5 rounded bg-[#1a1426] text-[#cdb8ff] hover:bg-[#221a33] disabled:opacity-50"
            style={{ border: "1px solid #3a2a5c" }}
          >
            <Icon name="icon-send" size={12} />
            Pasar al código · {getDestinationLabel(readSavedDestination())}
          </button>
        </>
      ) : (
        <div
          className="text-[11px] leading-4"
          style={{ color: generationError ? "#f87171" : "#888" }}
        >
          {generationError
            ? `No se pudo generar: ${generationError}`
            : isGenerating
              ? "Claude está armando el mockup (puede tardar un par de minutos)…"
              : "Esperando a que Claude arme el mockup. El link aparece aquí cuando termine."}
        </div>
      )}

      {feedback.value && <div className="text-[11px] text-[#b8a2f0]">{feedback.value}</div>}
    </div>
  );
};
