import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { relativeTime } from "@/utils/relative-time";
import { ArtefactoViewer } from "./artefacto-viewer";
import { type ArtefactoTipo, artefactosQuery, artefactoUrl, TIPO_LABELS, useArtefactosStore } from "./artefactos-queries";
import "@/styles/artefactos.css";

// Artefactos: todo lo que armaron los agentes (páginas, componentes, gráficos, diagramas, documentos), con su vista
// en miniatura. Al abrir uno se ve grande, con su código y sus versiones.
export const ArtefactosView = () => {
  const artefactos = useQuery(artefactosQuery);
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const { openId, open } = useArtefactosStore();
  const [tipo, setTipo] = useState<ArtefactoTipo | "todos">("todos");
  const list = (artefactos.data ?? []).filter((artefacto) => tipo === "todos" || artefacto.tipo === tipo);
  if (openId)
    return (
      <section className="artefactos-view is-open">
        <ArtefactoViewer onClose={() => open(null)} />
      </section>
    );
  const tipos = [...new Set((artefactos.data ?? []).map((artefacto) => artefacto.tipo))];
  return (
    <section className="artefactos-view">
      <header className="artefactos-head">
        <h1>Artefactos</h1>
        {tipos.length > 1 ? (
          <div className="artefacto-seg" role="radiogroup" aria-label="Tipo">
            <button type="button" role="radio" aria-checked={tipo === "todos"} onClick={() => setTipo("todos")}>
              Todos
            </button>
            {tipos.map((candidate) => (
              <button key={candidate} type="button" role="radio" aria-checked={tipo === candidate} onClick={() => setTipo(candidate)}>
                {TIPO_LABELS[candidate]}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      {artefactos.isPending ? (
        <div className="artefactos-grid">
          {[0, 1, 2].map((index) => (
            <div key={index} className="artefacto-card is-skeleton" />
          ))}
        </div>
      ) : list.length ? (
        <div className="artefactos-grid">
          {list.map((artefacto) => (
            <button key={artefacto.id} type="button" className="artefacto-card" onClick={() => open(artefacto.id)}>
              <div className="artefacto-thumb">
                <iframe src={artefactoUrl(artefacto.id)} title="" tabIndex={-1} loading="lazy" sandbox="allow-scripts" />
              </div>
              <div className="artefacto-card-text">
                <b>{artefacto.titulo}</b>
                <span>
                  {TIPO_LABELS[artefacto.tipo]}
                  {artefacto.versiones > 1 ? ` · v${artefacto.versiones}` : ""} · {workspaces.find((workspace) => workspace.id === artefacto.workspaceId)?.name ?? "Sin workspace"} · {relativeTime(Date.parse(artefacto.actualizado))}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="artefactos-empty">
          <b>Todavía no hay artefactos</b>
          <span>Pídele a un agente una página, un componente, un gráfico, un diagrama o un documento y aparece acá.</span>
        </div>
      )}
    </section>
  );
};
