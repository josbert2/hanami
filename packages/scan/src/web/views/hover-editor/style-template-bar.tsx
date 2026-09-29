import { useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import {
  applyStyleTemplate,
  clearStyleTemplate,
  copyStyleTemplate,
  findSimilarElements,
  sendTemplateToAgent,
  signalStyleTemplate,
} from "~web/utils/style-template";
import { getDestinationLabel, readSavedDestination } from "../toolbar/agentation-send-bar";

interface StyleTemplateBarProps {
  element: Element;
}

export const StyleTemplateBar = ({ element }: StyleTemplateBarProps) => {
  const feedback = useSignal<string | null>(null);
  const template = signalStyleTemplate.value;
  const similarElements = findSimilarElements(element);

  const showFeedback = (message: string) => {
    feedback.value = message;
    window.setTimeout(() => {
      feedback.value = null;
    }, 2500);
  };

  if (!template) {
    return (
      <div className="px-4 pt-3">
        <button
          type="button"
          onClick={() => {
            copyStyleTemplate(element);
            showFeedback("Estilo copiado: selecciona otro elemento y pégalo");
          }}
          title="Guarda borde, sombra, radio, colores, padding y tipografía para pasarlos a otros elementos"
          className="flex items-center justify-center gap-1.5 w-full h-8 rounded bg-[#141414] text-[11.5px] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
          style={{ border: "1px dashed #333" }}
        >
          <Icon name="icon-palette" size={13} />
          Usar como plantilla de estilo
        </button>
        {feedback.value && <div className="pt-1.5 text-[10.5px] text-[#7ee2b8]">{feedback.value}</div>}
      </div>
    );
  }

  return (
    <div className="px-4 pt-3">
      <div
        className="flex flex-col gap-2 p-2.5 rounded-lg bg-[#0f0b17]"
        style={{ border: "1px solid #3a2a5c" }}
      >
        <div className="flex items-center gap-2 text-[11px]">
          <Icon name="icon-palette" size={12} className="text-[#cdb8ff]" />
          <span className="min-w-0 truncate text-[#cdb8ff]">Plantilla: {template.sourceLabel}</span>
          <button
            type="button"
            title="Descartar la plantilla"
            onClick={clearStyleTemplate}
            className="ml-auto shrink-0 w-5 h-5 rounded text-[#888] hover:text-white hover:bg-[#1e1e1e]"
          >
            ✕
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!(element instanceof HTMLElement)) return;
              applyStyleTemplate(template, element);
              showFeedback("Aplicado a este elemento");
            }}
            className="h-7 rounded bg-[#141414] text-[11px] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
            style={{ border: "1px solid #222" }}
          >
            Pegar aquí
          </button>
          <button
            type="button"
            disabled={similarElements.length < 2}
            onClick={() => {
              for (const similarElement of similarElements) applyStyleTemplate(template, similarElement);
              showFeedback(`Aplicado a ${similarElements.length} elementos de esta página`);
            }}
            title="Mismo tipo de elemento y mismo componente de React"
            className="h-7 rounded bg-[#141414] text-[11px] text-[#ccc] hover:text-white hover:bg-[#1e1e1e] disabled:opacity-40"
            style={{ border: "1px solid #222" }}
          >
            Pegar en todos ({similarElements.length})
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            sendTemplateToAgent(template, element, readSavedDestination()).then(
              () => showFeedback(`Enviado a ${getDestinationLabel(readSavedDestination())}`),
              () => showFeedback("No se pudo conectar con Agentation"),
            );
          }}
          className="flex items-center justify-center gap-1.5 h-7 rounded bg-[#8e61e3] text-[11px] text-white hover:opacity-90"
        >
          <Icon name="icon-send" size={12} />
          Aplicar en todo el proyecto con {getDestinationLabel(readSavedDestination())}
        </button>
        <button
          type="button"
          onClick={() => {
            copyStyleTemplate(element);
            showFeedback("Nueva plantilla: este elemento");
          }}
          className="h-6 rounded text-[10.5px] text-[#888] hover:text-white"
        >
          Usar este elemento como plantilla
        </button>
        {feedback.value && <div className="text-[10.5px] text-[#7ee2b8]">{feedback.value}</div>}
      </div>
    </div>
  );
};
