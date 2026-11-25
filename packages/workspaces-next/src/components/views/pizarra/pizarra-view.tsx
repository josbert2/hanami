import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useRef, useState } from "react";
import { settingsWorkspacesQuery } from "@/components/settings/general/general-queries";
import { notify } from "@/components/notify/notify";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import { useLiveEvent } from "@/live/use-live-event";
import { readStoredText } from "@/utils/read-stored-text";
import { relativeTime } from "@/utils/relative-time";
import { createPizarra, deletePizarra, type PizarraMeta, pizarraListQuery, savePizarra } from "./pizarra-queries";
import "@/styles/pizarra.css";

// Pizarra: whiteboards per workspace, like Excalidraw (it is Excalidraw). You draw on them, and Claude too with the
// Pizarra MCP (crear_pizarra, dibujar, dibujar_mermaid…): its drawings show up here live, editable like yours.

const PizarraBoard = lazy(() => import("./pizarra-board").then((module) => ({ default: module.PizarraBoard })));
const CONFIRM_MS = 3000;

const BoardRow = ({ board, isCurrent, now, onOpen, onRename, onDelete }: { board: PizarraMeta; isCurrent: boolean; now: number; onOpen: () => void; onRename: (name: string) => void; onDelete: () => void }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const confirmTimer = useRef(0);
  const askDelete = () => {
    if (!isConfirming) {
      setIsConfirming(true);
      confirmTimer.current = window.setTimeout(() => setIsConfirming(false), CONFIRM_MS);
      return;
    }
    window.clearTimeout(confirmTimer.current);
    onDelete();
  };
  return (
    <li className="pizarra-row" data-current={isCurrent || undefined}>
      {isEditing ? (
        <input
          className="pizarra-rename"
          autoFocus
          defaultValue={board.name}
          aria-label="Nombre de la pizarra"
          onBlur={(event) => {
            setIsEditing(false);
            const name = event.target.value.trim();
            if (name && name !== board.name) onRename(name);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setIsEditing(false);
          }}
        />
      ) : (
        <button type="button" className="pizarra-open" onClick={onOpen} onDoubleClick={() => setIsEditing(true)} title="Doble clic para renombrar">
          <b>{board.name}</b>
          <span>
            {board.count} {board.count === 1 ? "elemento" : "elementos"} · {relativeTime(board.updatedAt, now)}
            {board.by === "claude" ? <i className="pizarra-by">Claude</i> : null}
          </span>
        </button>
      )}
      <span className="pizarra-acts">
        <button type="button" title="Renombrar" aria-label="Renombrar la pizarra" onClick={() => setIsEditing(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m13.3 5.7 5 5M4 20l1-4.5L15.6 4.9a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19 4 20Z" />
          </svg>
        </button>
        <button type="button" className={isConfirming ? "is-confirming" : undefined} title={isConfirming ? "Toca otra vez para borrar" : "Borrar"} aria-label={isConfirming ? "Confirmar borrado" : "Borrar la pizarra"} onClick={askDelete}>
          {isConfirming ? (
            "¿Borrar?"
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
            </svg>
          )}
        </button>
      </span>
    </li>
  );
};

export const PizarraView = () => {
  const queryClient = useQueryClient();
  const routeWorkspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current") ?? "";
  const [pickedWorkspaceId, setPickedWorkspaceId] = useState<string | null>(null);
  const workspaceId = pickedWorkspaceId ?? routeWorkspaceId;
  const workspaces = useQuery(settingsWorkspacesQuery);
  const list = useQuery({ ...pizarraListQuery(workspaceId), enabled: Boolean(workspaceId) });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow();
  const boards = list.data ?? [];
  const current = boards.find((board) => board.id === selectedId) ?? boards[0] ?? null;
  const reload = () => void queryClient.invalidateQueries({ queryKey: ["pizarras", workspaceId] });

  useLiveEvent("pizarra", (event) => {
    if (event.workspaceId !== workspaceId) return;
    reload();
    // a board Claude just made opens by itself, so you see it draw
    if (event.by === "claude" && typeof event.id === "string" && !boards.some((board) => board.id === event.id)) setSelectedId(event.id);
  });

  const create = () =>
    void createPizarra(workspaceId, `Pizarra ${boards.length + 1}`).then(
      (board) => {
        setSelectedId(board.id);
        reload();
      },
      (failure: Error) => notify({ kind: "error", title: "No pude crear la pizarra", body: failure.message }),
    );

  if (!workspaceId) return <section className="pizarra-view is-empty">Abre un workspace primero.</section>;

  return (
    <section className="pizarra-view">
      <aside className="pizarra-side">
        <header className="pizarra-head">
          <h1>Pizarra</h1>
          <select
            className="pizarra-ws"
            value={workspaceId}
            aria-label="Workspace"
            onChange={(event) => {
              setPickedWorkspaceId(event.target.value);
              setSelectedId(null);
            }}
          >
            {(workspaces.data ?? []).map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </header>
        <button type="button" className="pizarra-new" onClick={create}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nueva pizarra
        </button>
        <ul className="pizarra-list">
          {list.isPending ? (
            <li className="pizarra-hint">Cargando…</li>
          ) : boards.length ? (
            boards.map((board) => (
              <BoardRow
                key={board.id}
                board={board}
                isCurrent={board.id === current?.id}
                now={now}
                onOpen={() => setSelectedId(board.id)}
                onRename={(name) => void savePizarra(workspaceId, board.id, { name }).then(reload)}
                onDelete={() =>
                  void deletePizarra(workspaceId, board.id).then(() => {
                    if (board.id === current?.id) setSelectedId(null);
                    reload();
                  })
                }
              />
            ))
          ) : (
            <li className="pizarra-hint">Todavía no hay pizarras en este workspace.</li>
          )}
        </ul>
        <p className="pizarra-tip">
          Pídele a Claude en el chat: <q>dibuja en la pizarra el flujo de login</q>. Lo que dibuja aparece aquí y lo puedes editar.
        </p>
      </aside>
      <div className="pizarra-canvas">
        {current ? (
          <Suspense fallback={<div className="pizarra-state">Abriendo la pizarra…</div>}>
            <PizarraBoard key={`${workspaceId}/${current.id}`} workspaceId={workspaceId} id={current.id} />
          </Suspense>
        ) : list.isPending ? null : (
          <div className="pizarra-state">
            <p>Una pizarra para dibujar ideas, flujos y diagramas, tú o Claude.</p>
            <button type="button" className="pizarra-new" onClick={create}>
              Crear la primera
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
