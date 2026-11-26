import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { readStoredText } from "@/utils/read-stored-text";
import { relativeTime } from "@/utils/relative-time";

// Conocimiento → Mapa: the interactive map of a workspace's code, made by the Understand-Anything plugin when the
// workspace is sent to Conocimiento (/understand: files, functions, layers and a guided tour in .ua/). Shown in the
// plugin's own dashboard, served by Workspaces for that workspace. «Analizar cambios» runs /understand-diff, which paints
// on the map what the current changes touch.

interface MapStatus {
  installed: boolean;
  exists: boolean;
  analyzedAt?: string;
  files?: number;
  nodes?: number;
  edges?: number;
  layers?: number;
  languages?: string[];
  hasDiff?: boolean;
}

const STATUS_POLL_MS = 20_000;

const statusQuery = (workspaceId: string) => ({
  queryKey: ["kb", "mapa", workspaceId],
  queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<MapStatus>(`/kb/mapa/${encodeURIComponent(workspaceId)}`, { signal }),
  refetchInterval: STATUS_POLL_MS,
});

export const KbMap = ({ tabs }: { tabs: ReactNode }) => {
  const queryClient = useQueryClient();
  const routeWorkspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current") ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const workspaceId = picked ?? routeWorkspaceId;
  const workspaces = useQuery(workspacesQuery);
  const status = useQuery({ ...statusQuery(workspaceId), enabled: Boolean(workspaceId) });
  const viewer = useQuery({
    queryKey: ["kb", "mapa", workspaceId, "url", status.data?.analyzedAt],
    queryFn: () => apiRequest<{ url: string }>(`/kb/mapa/${encodeURIComponent(workspaceId)}/abrir`, { method: "POST" }).then((result) => result.url),
    enabled: Boolean(status.data?.exists),
    staleTime: Infinity,
  });
  const name = workspaces.data?.find((workspace) => workspace.id === workspaceId)?.name ?? "este workspace";
  const started = (what: string) => () => {
    notify({ kind: "info", title: what, body: `Una sesión de ${name} está en eso; el mapa se actualiza al terminar.` });
    void queryClient.invalidateQueries({ queryKey: ["kb", "mapa", workspaceId] });
  };
  const failed = (failure: Error) => notify({ kind: "error", title: "No pude empezar", body: failure.message });
  const build = useMutation({ mutationFn: () => apiRequest(`/kb/workspace/${encodeURIComponent(workspaceId)}`, { method: "POST" }), onSuccess: started("Armando el mapa y los artículos"), onError: failed });
  const diff = useMutation({ mutationFn: () => apiRequest(`/kb/mapa/${encodeURIComponent(workspaceId)}/cambios`, { method: "POST" }), onSuccess: started("Analizando los cambios"), onError: failed });
  const data = status.data;

  return (
    <section className="kb-map">
      <header className="kb-map-bar">
        {tabs}
        <select className="kb-map-ws" value={workspaceId} aria-label="Workspace" onChange={(event) => setPicked(event.target.value)}>
          {(workspaces.data ?? []).map((workspace) => (
            <option key={workspace.id} value={workspace.id}>
              {workspace.name}
            </option>
          ))}
        </select>
        {data?.exists ? (
          <span className="kb-map-meta">
            {data.files} archivos · {data.nodes} piezas · {data.layers} capas{data.languages?.length ? ` · ${data.languages.join(", ")}` : ""}
            {data.analyzedAt ? ` · ${relativeTime(Date.parse(data.analyzedAt))}` : ""}
            {data.hasDiff ? <i className="kb-map-diff">Con cambios marcados</i> : null}
          </span>
        ) : (
          <span className="kb-map-meta" />
        )}
        {data?.exists ? (
          <button type="button" className="kb-btn is-ghost" disabled={diff.isPending} onClick={() => diff.mutate()} title="/understand-diff: qué tocan los cambios actuales y sus riesgos, marcado en el mapa">
            Analizar cambios
          </button>
        ) : null}
        <button type="button" className="kb-btn" disabled={build.isPending || !workspaceId} onClick={() => build.mutate()} title="Lo mismo que «Mandar a Conocimiento»: el mapa y los artículos">
          {data?.exists ? "Actualizar mapa" : "Crear mapa"}
        </button>
        {viewer.data ? (
          <a className="kb-btn is-ghost" href={viewer.data} target="_blank" rel="noreferrer">
            Abrir aparte
          </a>
        ) : null}
      </header>
      <div className="kb-map-stage">
        {!workspaceId ? (
          <div className="kb-empty">
            <h2>Elige un workspace</h2>
          </div>
        ) : status.isPending ? null : data && !data.installed ? (
          <div className="kb-empty">
            <h2>Falta el plugin Understand-Anything</h2>
            <p>Instálalo en Claude Code con /plugin install understand-anything.</p>
          </div>
        ) : !data?.exists ? (
          <div className="kb-empty">
            <h2>{name} todavía no tiene mapa</h2>
            <p>Mándalo a Conocimiento (o toca «Crear mapa»): una sesión recorre su código y arma el mapa de archivos, funciones, capas y un tour guiado, además de sus artículos.</p>
          </div>
        ) : viewer.isError ? (
          <div className="kb-empty">
            <h2>No pude abrir el mapa</h2>
            <p>{viewer.error.message}</p>
          </div>
        ) : viewer.data ? (
          <iframe className="kb-map-frame" src={viewer.data} title={`Mapa de ${name}`} />
        ) : (
          <div className="kb-empty">
            <p>Abriendo el mapa…</p>
          </div>
        )}
      </div>
    </section>
  );
};
