import "@/styles/studio.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { composerActions } from "@/components/composer/composer-store";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { readStoredText } from "@/utils/read-stored-text";
import { StudioCanvas } from "./studio-canvas";
import { StudioChat } from "./studio-chat";
import { StudioPicker } from "./studio-picker";
import { StudioSessions } from "./studio-sessions";
import { StudioVersions } from "./studio-versions";
import { relativeTime } from "@/utils/relative-time";
import { EMPTY_DRAFT, StudioForm } from "./studio-form";
import { MadeMockups } from "./made-mockups";
import { createStudio, deleteStudio, implementFrame, importMockup, sendStudioChanges, projectTokensQuery, studiosQuery, updateStudio } from "./studio-queries";
import { useStudioStore } from "./studio-store";
import type { StudioDraft } from "./studio-types";

const WORKING_REFRESH_MS = 3000;

// Estudio: mockups on a canvas. The left column sets up a new one (or shows the open one's recipe), the canvas shows
// its frames with filters, rounds and pins, and the right column is the child session that writes and edits them.
export const StudioView = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const workspace = useQuery({ ...workspacesQuery, select: (workspaces) => workspaces.find((candidate) => candidate.id === workspaceId) ?? null }).data ?? null;
  const openStudioId = useStudioStore((state) => (workspace ? state.openByWorkspace[workspace.id] : undefined));
  const isAnyStudioWorking = useRunsStore((state) => Object.values(state.studioRuns).some((run) => run.workspaceId === workspace?.id && (run.state === "working" || run.state === "approval")));
  const studios = useQuery({ ...studiosQuery(workspace?.id ?? ""), enabled: Boolean(workspace), refetchInterval: isAnyStudioWorking ? WORKING_REFRESH_MS : false }).data ?? [];
  const tokens = useQuery({ ...projectTokensQuery(workspace?.id ?? ""), enabled: Boolean(workspace) }).data ?? null;
  const [draft, setDraft] = useState<StudioDraft>(EMPTY_DRAFT);
  const [isSending, setIsSending] = useState(false);
  const [tab, setTab] = useState<"estudios" | "hechos">("estudios");
  const [openingMockupId, setOpeningMockupId] = useState<string | null>(null);

  // Never opened → the latest estudio; explicitly null → the form for a new one.
  const studio = openStudioId === null ? null : (studios.find((candidate) => candidate.id === openStudioId) ?? (openStudioId === undefined ? studios[0] : null) ?? null);
  const refresh = () => workspace && queryClient.invalidateQueries({ queryKey: studiosQuery(workspace.id).queryKey });
  useLiveEvent("studio", refresh);
  useLiveEvent("result", refresh);

  if (!workspace) return <section className="studio-view is-empty">Abre un workspace primero: el estudio trabaja sobre su proyecto.</section>;
  const open = (studioId: string | null) => useStudioStore.getState().open(workspace.id, studioId);

  const generate = async () => {
    if (isSending || !draft.request.trim()) return;
    setIsSending(true);
    try {
      const { paletteId, parentSessionId, ...config } = draft;
      const palette = paletteId === "proyecto" && tokens ? { name: tokens.name, colors: tokens.colors } : undefined;
      const { studio: created, run } = await createStudio(workspace.id, { config: { ...config, ...(palette ? { palette } : { paletteId }) }, parentSessionId: parentSessionId || null });
      useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
      useStudioStore.getState().rememberCreatingRun(created.id, run.runId);
      await refresh();
      open(created.id);
      setDraft({ ...EMPTY_DRAFT, parentSessionId: draft.parentSessionId, icons: draft.icons, skills: draft.skills, paletteId: draft.paletteId });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo crear el estudio", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSending(false);
    }
  };

  const toggleFavorite = async (file: string) => {
    if (!studio) return;
    const favorites = studio.favorites.includes(file) ? studio.favorites.filter((candidate) => candidate !== file) : [...studio.favorites, file];
    await updateStudio(workspace.id, studio.id, { favorites }).catch(() => {});
    void refresh();
  };

  const implement = async (file: string) => {
    if (!studio) return;
    try {
      const run = await implementFrame(workspace.id, studio.id, file);
      useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
      composerActions().rememberViewedRun(workspace.id, run.runId);
      void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo pasar a código", body: error instanceof Error ? escapeHtml(error.message) : "" });
    }
  };

  const openMade = async (mockupId: string) => {
    setOpeningMockupId(mockupId);
    try {
      const imported = await importMockup(workspace.id, mockupId);
      await refresh();
      open(imported.id);
      setTab("estudios");
    } catch (error) {
      notify({ kind: "error", title: "No se pudo abrir el mockup", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setOpeningMockupId(null);
    }
  };

  // A mockup brought from Hechos keeps its variants in one file (switched with JavaScript): this round splits them
  // into one frame each, so the canvas can show, compare and pin them side by side.
  const splitIntoFrames = async () => {
    if (!studio) return;
    try {
      const run = await sendStudioChanges(workspace.id, studio.id, {
        text: "Este mockup tiene sus variantes dentro de un solo archivo (mockup.html), cambiando con JavaScript. Sepáralas: escribe cada variante en su propio archivo autocontenido (variante-1.html, variante-2.html…), sin JavaScript, con el mismo diseño y datos, y un <title> con el nombre de la variante. Cuando estén todas, borra mockup.html.",
        pins: [],
        skills: [],
        agent: "",
      });
      useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
      if (!studio.sessionId) useStudioStore.getState().rememberCreatingRun(studio.id, run.runId);
    } catch (error) {
      notify({ kind: "error", title: "No se pudo separar", body: error instanceof Error ? escapeHtml(error.message) : "" });
    }
  };

  const remove = async () => {
    if (!studio) return;
    await deleteStudio(workspace.id, studio.id).catch(() => {});
    open(null);
    void refresh();
  };

  return (
    <section className="studio-view">
      <aside className="sx-side">
        <div className="sx-side-head">
          <h1 className="sx-title">Estudio</h1>
          <span className="sx-hint">{workspace.name}</span>
          <span className="sx-spacer" />
          <button type="button" className="sx-button is-quiet" aria-pressed={tab === "estudios" && !studio} onClick={() => {
            setTab("estudios");
            open(null);
          }}>
            Nuevo
          </button>
        </div>
        <div className="sx-seg" role="radiogroup" aria-label="Qué ver">
          <button type="button" role="radio" aria-checked={tab === "estudios"} onClick={() => setTab("estudios")}>
            Estudios{studios.length ? ` · ${studios.length}` : ""}
          </button>
          <button type="button" role="radio" aria-checked={tab === "hechos"} onClick={() => setTab("hechos")}>
            Hechos
          </button>
        </div>
        {tab === "hechos" ? (
          <MadeMockups workspaceId={workspace.id} onOpen={(mockupId) => void openMade(mockupId)} openingId={openingMockupId} />
        ) : (
        <>
        {studios.length > 0 && (
          <StudioPicker
            label="Estudios del workspace"
            title="Estudios"
            placeholder="Nuevo estudio…"
            searchable
            options={studios.map((candidate) => ({
              id: candidate.id,
              label: candidate.title,
              description: `${candidate.frames.length} marco${candidate.frames.length === 1 ? "" : "s"} · ${relativeTime(candidate.createdAt)}${candidate.importedFrom ? " · traído de Hechos" : ""}`,
            }))}
            value={studio?.id ?? ""}
            onChange={(next) => open(typeof next === "string" && next ? next : null)}
          />
        )}
        {studio ? (
          <div className="sx-overview">
            <section className="sx-card is-request">
              <span className="sx-card-kicker">{studio.importedFrom ? "Traído de Hechos" : `Estudio · ${relativeTime(studio.createdAt)}`}</span>
              <p className="sx-request-text">{studio.config.request}</p>
              <div className="sx-facts">
                <span className="sx-fact">{studio.frames.length} marco{studio.frames.length === 1 ? "" : "s"}</span>
                <span className="sx-fact">{studio.config.palette?.name ?? "Paleta automática"}</span>
                {studio.config.icons && <span className="sx-fact">{studio.config.icons.set}</span>}
                {studio.config.skills.length > 0 && <span className="sx-fact" title={studio.config.skills.join(", ")}>{studio.config.skills.length} skill{studio.config.skills.length === 1 ? "" : "s"}</span>}
                {studio.config.agent && <span className="sx-fact">{studio.config.agent}</span>}
                {studio.config.references.length > 0 && <span className="sx-fact" title={studio.config.references.map((reference) => reference.app).join(", ")}>{studio.config.references.length} referencia{studio.config.references.length === 1 ? "" : "s"}</span>}
              </div>
              {studio.importedFrom && studio.frames.length === 1 && (
                <div className="sx-split">
                  <span className="sx-hint">Las variantes de este mockup están en un solo archivo.</span>
                  <button type="button" className="sx-button is-quiet" disabled={isAnyStudioWorking} onClick={() => void splitIntoFrames()}>
                    Separar en marcos
                  </button>
                </div>
              )}
            </section>
            <StudioSessions workspaceId={workspace.id} studio={studio} onChanged={() => void refresh()} />
            <StudioVersions workspaceId={workspace.id} studio={studio} onChanged={() => void refresh()} isWorking={isAnyStudioWorking} />
            <button type="button" className="sx-link is-danger sx-delete" onClick={() => void remove()}>
              Borrar este estudio
            </button>
          </div>
        ) : (
          <StudioForm workspaceId={workspace.id} draft={draft} onChange={setDraft} onSubmit={() => void generate()} isSending={isSending} />
        )}
        </>
        )}
      </aside>
      {studio ? (
        <>
          <StudioCanvas key={studio.id} studio={studio} onToggleFavorite={(file) => void toggleFavorite(file)} onImplement={(file) => void implement(file)} />
          <StudioChat workspace={workspace} studio={studio} />
        </>
      ) : (
        <div className="sx-intro">
          <p className="sx-intro-title">Arma el pedido a la izquierda.</p>
          <p className="sx-hint">Cada estudio abre una sesión propia con un resumen de la sesión que elijas, tus reglas de diseño, la paleta, los iconos y las skills. Después marcas sobre los marcos y le pides cambios desde el chat.</p>
        </div>
      )}
    </section>
  );
};
