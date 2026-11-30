import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import { notify } from "@/components/notify/notify";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useLiveEvent } from "@/live/use-live-event";
import { relativeTime } from "@/utils/relative-time";
import { GrafoCanvas, type GrafoCanvasHandle } from "./grafo-canvas";
import { buildGraph, grafoDatosQuery, grafoQuery, type GrafoState, groupsOf } from "./grafo-data";
import { GrafoDetail } from "./grafo-detail";
import { GrafoGroups } from "./grafo-groups";
import { useGrafoStore } from "./grafo-store";
import "@/styles/grafo.css";

// «Grafo del proyecto»: Graphify's map of the code drawn here (sigma, WebGL) instead of its own page, so thousands of
// nodes stay smooth. Groups on the left, the graph in the middle, the picked node or the overview on the right.
// «Actualizar» rebuilds it from the code with no AI; «Nombrar con IA» also has Claude name each group.
export const GrafoView = () => {
  const queryClient = useQueryClient();
  const workspaces = (useQuery(workspacesQuery).data ?? []).filter((workspace) => !workspace.bot);
  const currentId = useCurrentWorkspaceId();
  const { workspaceId: picked, open } = useGrafoStore();
  const workspaceId = picked ?? currentId ?? workspaces[0]?.id ?? "";
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId);
  const grafo = useQuery(grafoQuery(workspaceId));
  const data = grafo.data;
  const datos = useQuery(grafoDatosQuery(workspaceId, data?.exists ? data.builtAt : null)).data;
  const groups = useMemo(() => (datos ? groupsOf(datos) : []), [datos]);
  const graph = useMemo(() => (datos ? buildGraph(datos, groups) : null), [datos, groups]);
  const report = useMemo(() => (data?.report ? renderMarkdown(data.report) : ""), [data?.report]);
  const canvasRef = useRef<GrafoCanvasHandle>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [focusedGroup, setFocusedGroup] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
    setFocusedGroup(null);
  }, [graph]);

  useLiveEvent("grafo", (event) => {
    if (event.workspaceId !== workspaceId) return;
    void queryClient.invalidateQueries({ queryKey: ["grafo", workspaceId], exact: true });
    if (typeof event.error === "string") notify({ kind: "error", title: "No pude armar el grafo", body: event.error });
  });

  const build = useMutation({
    mutationFn: (label: boolean) => apiRequest<GrafoState>(`/workspaces/${workspaceId}/grafo`, { method: "POST", body: { label } }),
    onSuccess: (state) => queryClient.setQueryData(["grafo", workspaceId], state),
    onError: (error) => notify({ kind: "error", title: "No pude armar el grafo", body: error instanceof Error ? error.message : String(error) }),
  });

  const pick = useCallback((node: string | null) => {
    setSelected(node);
    if (node) canvasRef.current?.focusNode(node);
  }, []);
  const focusGroup = useCallback((group: number | null) => {
    setFocusedGroup(group);
    setSelected(null);
    canvasRef.current?.focusGroup(group);
  }, []);

  const isBusy = Boolean(data?.building) || build.isPending;
  return (
    <section className="grafo-view">
      <header className="grafo-head">
        <div className="grafo-title">
          <h1>Grafo</h1>
          <label className="grafo-project">
            <select value={workspaceId} onChange={(event) => open(event.target.value)} aria-label="Proyecto">
              {workspaces.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </label>
          {data?.builtAt ? <span className="grafo-when">Armado {relativeTime(data.builtAt)}</span> : null}
        </div>
        <div className="grafo-actions">
          {data?.building ? (
            <span className="grafo-step">
              <i aria-hidden="true" />
              {data.building.step}…
            </span>
          ) : null}
          <button type="button" className="grafo-btn" disabled={isBusy || !data?.installed} data-tip="Lee el código otra vez y rehace el grafo, sin IA" onClick={() => build.mutate(false)}>
            {data?.exists ? "Actualizar" : "Armar grafo"}
          </button>
          <button type="button" className="grafo-btn is-primary" disabled={isBusy || !data?.installed} data-tip="Lo rehace y Claude le pone nombre a cada grupo" onClick={() => build.mutate(true)}>
            Nombrar con IA
          </button>
        </div>
      </header>
      {!data ? (
        <div className="grafo-empty">{grafo.isError ? "No pude leer el grafo de este proyecto." : <span className="grafo-loading" />}</div>
      ) : !data.installed ? (
        <div className="grafo-empty">
          <b>Graphify no está instalado</b>
          <code>python3 -m venv ~/.local/share/graphify-venv && ~/.local/share/graphify-venv/bin/pip install graphifyy</code>
        </div>
      ) : !data.exists ? (
        <div className="grafo-empty">
          <b>{workspace?.name ?? "Este proyecto"} todavía no tiene grafo</b>
          <span>«Armar grafo» lee el código y dibuja sus módulos, funciones y cómo se conectan. Queda en graphify-out/, fuera de git.</span>
        </div>
      ) : !datos || !graph ? (
        <div className="grafo-empty">
          <span className="grafo-loading" />
        </div>
      ) : (
        <div className="grafo-body">
          <GrafoGroups datos={datos} groups={groups} focused={focusedGroup} onFocus={focusGroup} onPick={pick} />
          <GrafoCanvas ref={canvasRef} graph={graph} selected={selected} group={focusedGroup} onSelect={setSelected} />
          <GrafoDetail graph={graph} datos={datos} groups={groups} selected={selected} reportHtml={report} onPick={pick} onFocusGroup={focusGroup} />
        </div>
      )}
    </section>
  );
};
