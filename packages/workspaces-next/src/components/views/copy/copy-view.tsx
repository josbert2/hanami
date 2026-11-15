import { CloseX } from "@/components/icons/close-x";
import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { readStoredText } from "@/utils/read-stored-text";
import { GRAB_QUERY_KEY, TOKENS_PATH_PARTS } from "./copy-constants";
import { ConsoleScriptDialog } from "./console-script-dialog";
import type { GrabProject, GrabStatus, PortableSection, PortDestination, PortRequest, PortResult, StatusTone } from "./copy-types";

const grabQuery = queryOptions({
  queryKey: GRAB_QUERY_KEY,
  queryFn: () => apiRequest<GrabStatus>("/grab").catch((error: unknown): GrabStatus => ({ ok: false, reason: error instanceof Error ? error.message : String(error) })),
  staleTime: Infinity,
  retry: false,
  // Only a section-grab that isn't up yet is asked again when you come back to the view.
  refetchOnMount: (query) => !query.state.data?.ok,
});

const loadProjects = (grabUrl: string): Promise<GrabProject[]> =>
  fetch(`${grabUrl}/api/projects`)
    .then((response) => (response.ok ? response.json() : []))
    .catch(() => []);

const portableSections = (projects: GrabProject[]): PortableSection[] =>
  projects.flatMap((project) => project.sections.filter((section) => section.index && !section.viva).map((section) => ({ key: `${project.name}/${section.name}`, project, section })));

// Copiar: section-grab inside Workspaces. Its whole app — projects, the editor where you pick sections on the page, the
// console, files and preview — runs in a frame from its own server; Workspaces starts that server and adds a bar on
// top: «Portar a un workspace», which turns a copied section into a pedido with its PORT.md.
export const CopyView = () => {
  const { data: grab, isFetching, refetch } = useQuery(grabQuery);
  const { data: workspaces = [] } = useQuery(workspacesQuery);
  const currentWorkspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const [frameKey, setFrameKey] = useState(0);
  const [isConsoleOpen, setConsoleOpen] = useState(false);
  const [isPanelOpen, setPanelOpen] = useState(false);
  const [hasOpenedPanel, setHasOpenedPanel] = useState(false);
  const [projects, setProjects] = useState<GrabProject[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [chosenWorkspaceId, setChosenWorkspaceId] = useState("");
  const [note, setNote] = useState("");
  const { mutateAsync: port, isPending: isPorting } = useMutation({ mutationFn: (body: PortRequest) => apiRequest<PortResult>("/grab/port", { method: "POST", body }) });

  const isStarting = isFetching || !grab;
  const isReady = !isStarting && Boolean(grab?.ok && grab.url);
  const grabUrl = grab?.url ?? "";
  const statusTone: StatusTone = isStarting ? "wait" : isReady ? "ok" : "bad";
  const statusText = isStarting ? "Arrancando section-grab…" : isReady ? `section-grab en ${grabUrl.replace(/^https?:\/\//, "")}` : "section-grab no está disponible";
  const emptyText = grab && !grab.ok ? (grab.reason ?? "No pude arrancar section-grab.") : "Arrancando section-grab…";
  const workspaceId = chosenWorkspaceId || currentWorkspaceId || workspaces[0]?.id || "";
  const rows = portableSections(projects ?? []);
  const canGo = Boolean(picked && workspaceId) && !isPorting;

  const reload = () => {
    setFrameKey((current) => current + 1);
    void refetch();
  };

  const togglePanel = async () => {
    if (isPanelOpen) return setPanelOpen(false);
    setPanelOpen(true);
    setHasOpenedPanel(true);
    setProjects(null);
    setProjects(grab?.ok && grabUrl ? await loadProjects(grabUrl) : []);
  };

  const go = async (destination: PortDestination) => {
    if (!picked) return;
    const [project = "", section = ""] = picked.split("/");
    const workspace = workspaces.find((candidate) => candidate.id === workspaceId);
    try {
      const result = await port({ workspaceId, project, section, note, send: destination === "send" });
      setNote("");
      notify({
        kind: "info",
        title: result.started ? `Claude ya está portando ${section}` : `${section} quedó en el tablero de ${workspace?.name ?? "ese workspace"}`,
        body: result.tokens ? `Con los tokens de ${escapeHtml(result.tokens.split("/").slice(-TOKENS_PATH_PARTS).join("/"))}.` : "Ese proyecto no tiene un archivo de tokens conocido: usará su CSS.",
      });
    } catch (error) {
      notify({ kind: "error", title: "No pude portar la sección", body: escapeHtml(error instanceof Error ? error.message : String(error)) });
    }
  };

  return (
    <section className="copy-view" id="copy-view">
      <header className="cv-head">
        <div className="cv-title">
          <h1>Copiar</h1>
          <span className="cv-status" data-cv-status="" data-tone={statusTone}>
            <i />
            {statusText}
          </span>
        </div>
        <div className="cv-actions">
          <button type="button" className="cv-btn" data-cv-console="" title="Copiar desde la consola del navegador, en cualquier página" onClick={() => setConsoleOpen(true)}>
            Script de consola
          </button>
          <button type="button" className="cv-btn" data-cv-reload="" title="Recargar section-grab" onClick={reload}>
            Recargar
          </button>
          <button type="button" className="cv-btn is-primary" data-cv-port="" onClick={() => void togglePanel()}>
            Portar a un workspace
          </button>
        </div>
      </header>
      <div className="cv-body">
        <iframe key={frameKey} className="cv-frame" data-cv-frame="" title="section-grab" hidden={!isReady} src={isReady ? `${grabUrl}/` : undefined} />
        <div className="cv-empty" data-cv-empty="" hidden={isReady}>
          <p data-cv-empty-text="">{emptyText}</p>
        </div>
        <aside className="cv-port" data-cv-panel="" hidden={!isPanelOpen} aria-label="Portar a un workspace">
          <header>
            <strong>Portar a un workspace</strong>
            <button type="button" className="cv-x" data-cv-close="" aria-label="Cerrar" onClick={() => setPanelOpen(false)}>
              <CloseX />
            </button>
          </header>
          <p className="cv-hint">Elige una sección copiada y el workspace donde va. Armo su PORT.md con los tokens de ese proyecto y queda como pedido en su tablero.</p>
          <label className="cv-field">
            <span>Workspace</span>
            <select data-cv-workspace="" value={workspaceId} onChange={(event) => setChosenWorkspaceId(event.target.value)}>
              {(hasOpenedPanel ? workspaces : []).map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>
          <div className="cv-sections" data-cv-sections="">
            {!hasOpenedPanel ? null : projects === null ? (
              <p className="cv-hint">Buscando tus secciones…</p>
            ) : rows.length ? (
              rows.map(({ key, project, section }) => (
                <button key={key} type="button" className={picked === key ? "cv-section is-on" : "cv-section"} data-cv-pick={key} onClick={() => setPicked((current) => (current === key ? null : key))}>
                  {section.cover ? <img src={grabUrl + section.cover} alt="" loading="lazy" /> : <span />}
                  <span className="cv-section-text">
                    <b>{section.name}</b>
                    <small>
                      {project.name}
                      {section.motion ? " · con movimiento" : ""}
                    </small>
                  </span>
                </button>
              ))
            ) : (
              <p className="cv-hint">Todavía no copiaste ninguna sección. Copia una en section-grab y vuelve acá.</p>
            )}
          </div>
          <label className="cv-field">
            <span>Nota para Claude (opcional)</span>
            <textarea data-cv-note="" rows={2} placeholder="Ej.: va en la home, después del hero" value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="cv-port-actions">
            <button type="button" className="cv-btn" data-cv-go="board" disabled={!canGo} onClick={() => void go("board")}>
              Al tablero
            </button>
            <button type="button" className="cv-btn is-primary" data-cv-go="send" disabled={!canGo} onClick={() => void go("send")}>
              Mandar a Claude
            </button>
          </div>
        </aside>
      </div>
      <ConsoleScriptDialog open={isConsoleOpen} onClose={() => setConsoleOpen(false)} />
    </section>
  );
};
