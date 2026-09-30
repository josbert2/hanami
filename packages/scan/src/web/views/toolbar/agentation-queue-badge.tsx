import { signalWidgetViews } from "~web/state";
import { signalAgentationStatus } from "~web/utils/agentation-status";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";

/**
 * Cuántas anotaciones esperan en la cola, como globo sobre el botón de Anotar.
 *
 * La barra mini de estado ya muestra "+N en cola", pero desaparece apenas se
 * abre el panel de trabajo — justo cuando se está revisando la cola. Este globo
 * va pegado al botón del toolbar y se ve SIEMPRE que haya algo esperando: con
 * el panel abierto o cerrado. El número sale del mismo estado que la barra mini
 * (`signalAgentationStatus.queuedCount`), así nunca dicen cosas distintas.
 */
export const AgentationQueueBadge = () => {
  const status = signalAgentationStatus.value;
  const queuedCount = status?.queuedCount ?? 0;
  // En el Lens embebido su propia línea de Claude ya lleva este dato.
  if (queuedCount <= 0 || isEmbeddedInMobileLab()) return null;
  // Con el panel abierto el badge es redundante con la lista; se oculta ahí.
  if (signalWidgetViews.value.view !== "none") return null;

  return (
    <span
      title={`${queuedCount} en cola`}
      className="absolute -top-1 -right-1 z-10 flex items-center justify-center min-w-[15px] h-[15px] px-1 rounded-full font-mono text-[9px] leading-none text-white pointer-events-none"
      style={{ background: "#8e61e3", border: "1.5px solid #0a0a0a" }}
    >
      {queuedCount > 9 ? "9+" : queuedCount}
    </span>
  );
};
