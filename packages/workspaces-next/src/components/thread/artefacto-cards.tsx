import { memo } from "react";
import { type ArtefactoTipo, TIPO_LABELS, useArtefactosStore } from "@/components/views/artefactos/artefactos-queries";
import { useGoToView } from "@/hooks/use-go-to-view";
import type { ToolItem } from "./thread-types";
import "@/styles/artefactos.css";

const ARTEFACTO_TOOL = /(?:^|__)(crear|actualizar)_artefacto$/;
export const isArtefactoTool = (tool: ToolItem) => ARTEFACTO_TOOL.test(tool.name);

// Lo que el agente creó o cambió con el servidor «artefactos» (packages/workspaces/artefactos.mjs), como tarjeta en
// el hilo: mientras lo escribe, «Creando artefacto…»; listo, el título, el tipo y Abrir.
const ArtefactoCard = memo(({ tool }: { tool: ToolItem }) => {
  const goToView = useGoToView();
  const isUpdate = tool.name.endsWith("actualizar_artefacto");
  const isRunning = tool.status === "running" || Boolean(tool.pending);
  const output = tool.output ?? "";
  const id = output.match(/id: ([a-z0-9-]+)/)?.[1];
  const version = Number(output.match(/versión (\d+)/)?.[1] ?? 1);
  const titulo = String(tool.input?.titulo ?? output.match(/«(.+?)»/)?.[1] ?? "Artefacto");
  const tipo = tool.input?.tipo as ArtefactoTipo | undefined;
  const failed = !isRunning && !id;
  const openIt = () => {
    if (!id) return;
    useArtefactosStore.getState().open(id);
    void goToView("artefactos");
  };
  return (
    <div className="artefacto-chat-card" data-running={isRunning || undefined}>
      <div className="artefacto-chat-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M22 15.5c0 3.59-2.91 6.5-6.5 6.5S9 19.09 9 15.5 11.91 9 15.5 9s6.5 2.91 6.5 6.5Z" />
          <path d="M8.5 15A6.5 6.5 0 0 1 2 8.5C2 4.91 4.91 2 8.5 2a6.5 6.5 0 0 1 6.48 6.03" />
        </svg>
      </div>
      <div className="artefacto-chat-text">
        {isRunning ? (
          <>
            <b className="shimmer">{isUpdate ? "Actualizando artefacto…" : "Creando artefacto…"}</b>
            <span>{tool.input?.titulo ? titulo : tool.writing ? `${tool.writing.chars.toLocaleString("es")} caracteres` : "Escribiendo"}</span>
          </>
        ) : (
          <>
            <b>{titulo}</b>
            <span>{failed ? output || "No se pudo guardar" : `${tipo ? TIPO_LABELS[tipo] : "Artefacto"}${isUpdate ? ` · versión ${version}` : ""}`}</span>
          </>
        )}
      </div>
      {id ? (
        <button type="button" className="artefacto-chat-open" onClick={openIt}>
          Abrir
        </button>
      ) : null}
    </div>
  );
});

export const ArtefactoCards = ({ tools }: { tools: ToolItem[] }) =>
  tools.length ? (
    <div className="artefacto-chat-cards">
      {tools.map((tool) => (
        <ArtefactoCard key={tool.id} tool={tool} />
      ))}
    </div>
  ) : null;
