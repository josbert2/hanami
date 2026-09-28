import { useComputed, useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  OUTPUT_PREVIEW_CHARS_PER_TOKEN,
  OUTPUT_PREVIEW_MAX_WIDTH_PX,
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
} from "~web/constants";
import { signalOutputPreview } from "~web/state";
import { type AgentationDetailLevel, DETAIL_LEVEL_OPTIONS } from "~web/utils/agentation-bridge";
import { formatAnnotationOutput } from "~web/utils/format-annotation-detail";
import { cn } from "~web/utils/helpers";

const closePreview = () => {
  signalOutputPreview.value = null;
};

const chooseLevel = (detailLevel: AgentationDetailLevel) => {
  if (!signalOutputPreview.value) return;
  signalOutputPreview.value = { ...signalOutputPreview.value, detailLevel };
};

const OutputPreviewDialog = () => {
  const feedback = useSignal<string | null>(null);
  const output = useComputed(() => {
    const previewRequest = signalOutputPreview.value;
    return previewRequest
      ? formatAnnotationOutput(previewRequest.annotation, previewRequest.detailLevel)
      : "";
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && signalOutputPreview.value) {
        event.stopPropagation();
        closePreview();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const previewRequest = signalOutputPreview.value;
  if (!previewRequest) return null;

  const copyOutput = () =>
    navigator.clipboard.writeText(output.value).then(
      () => {
        feedback.value = "Copiado";
        window.setTimeout(() => {
          feedback.value = null;
        }, COPY_FEEDBACK_DURATION_MS * 2);
      },
      () => {
        feedback.value = "No se pudo copiar";
      },
    );

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closePreview();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vista previa de la salida"
        className="flex flex-col w-full max-h-[85vh] rounded-lg bg-[#0a0a0a] text-white text-[12px] shadow-2xl"
        style={{ maxWidth: OUTPUT_PREVIEW_MAX_WIDTH_PX, border: "1px solid #2a2a2a" }}
      >
        <div
          className="flex items-center gap-2 px-3 py-2.5"
          style={{ borderBottom: "1px solid #222" }}
        >
          <Icon name="icon-eye" size={14} className="text-[#b8a2f0]" />
          <span className="font-medium">Vista previa de lo que recibe el agente</span>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closePreview}
            className="flex items-center justify-center w-7 h-7 ml-auto rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Nivel de detalle"
          className="flex flex-wrap gap-1 px-3 pt-2.5"
        >
          {DETAIL_LEVEL_OPTIONS.map((detailOption) => (
            <button
              key={detailOption.id}
              type="button"
              role="tab"
              aria-selected={detailOption.id === previewRequest.detailLevel}
              onClick={() => chooseLevel(detailOption.id)}
              className={cn(
                "h-7 px-2.5 rounded-full text-[11px] transition-colors",
                detailOption.id === previewRequest.detailLevel
                  ? "bg-[#8e61e3]/25 text-[#cdb8ff]"
                  : "bg-white/5 text-white/60 hover:text-white",
              )}
              style={{
                border: `1px solid ${detailOption.id === previewRequest.detailLevel ? "rgba(142, 97, 227, 0.45)" : "transparent"}`,
              }}
            >
              {detailOption.label}
            </button>
          ))}
        </div>

        <pre
          className="flex-1 min-h-0 m-3 p-3 overflow-auto rounded bg-[#050505] text-[11px] leading-[17px] text-[#ddd] whitespace-pre-wrap break-words"
          style={{ border: "1px solid #1c1c1c" }}
        >
          {output.value}
        </pre>

        <div className="flex items-center gap-2 px-3 pb-3">
          <span className="text-[10.5px] text-[#666]">
            {output.value.length.toLocaleString("es")} caracteres · ~
            {Math.ceil(output.value.length / OUTPUT_PREVIEW_CHARS_PER_TOKEN).toLocaleString("es")}{" "}
            tokens
          </span>
          {feedback.value && <span className="text-[11px] text-[#b8a2f0]">{feedback.value}</span>}
          <button
            type="button"
            onClick={copyOutput}
            className="flex items-center gap-1.5 h-7 px-2.5 ml-auto rounded bg-[#8e61e3] text-white hover:opacity-90"
          >
            <Icon name="icon-copy" size={12} />
            Copiar
          </button>
        </div>
      </div>
    </div>
  );
};

export const OutputPreviewModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalOutputPreview.value) return null;
  return createPortal(<OutputPreviewDialog />, shadowRoot);
};
