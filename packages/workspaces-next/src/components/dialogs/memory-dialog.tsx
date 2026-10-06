import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { MEMORY_BOX_EXTRA_PX, MEMORY_LOADING_PIXELS } from "./dialogs-constants";
import { type MemorySession, useDialogsStore } from "./dialogs-store";

interface MemorySuggestion {
  text: string;
  why?: string;
}

interface MemoryLine extends MemorySuggestion {
  isChecked: boolean;
}

type MemoryState = { phase: "loading" } | { phase: "message"; message: string } | { phase: "ready"; lines: MemoryLine[] };

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Each rule's box grows to its whole text, so nothing is saved unread.
const fitBox = (box: HTMLTextAreaElement | null) => {
  if (!box) return;
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight + MEMORY_BOX_EXTRA_PX}px`;
};

const MemoryContent = ({ memorySession, onClose }: { memorySession: MemorySession; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [memory, setMemory] = useState<MemoryState>({ phase: "loading" });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  // One request per opening: Claude reads the session, so a remounted effect reuses it instead of asking again.
  const suggestionRef = useRef<Promise<{ items?: MemorySuggestion[] }> | null>(null);

  useEffect(() => {
    let isCurrent = true;
    suggestionRef.current ??= apiRequest<{ items?: MemorySuggestion[] }>(`/workspaces/${memorySession.workspaceId}/memory/suggest`, { method: "POST", body: { sessionId: memorySession.sessionId } });
    void suggestionRef.current
      .then(
        (result) =>
          result.items?.length
            ? { phase: "ready" as const, lines: result.items.map((item) => ({ ...item, isChecked: true })) }
            : { phase: "message" as const, message: "No encontré nada nuevo que valga la pena guardar: el CLAUDE.md ya lo cubre o la sesión fue corta." },
        (error: unknown) => ({ phase: "message" as const, message: errorMessage(error) }),
      )
      .then((next) => isCurrent && setMemory(next));
    return () => {
      isCurrent = false;
    };
  }, [memorySession]);

  const updateLine = (index: number, patch: Partial<MemoryLine>) =>
    setMemory((current) => (current.phase === "ready" ? { ...current, lines: current.lines.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)) } : current));

  const save = async () => {
    if (memory.phase !== "ready") return;
    const lines = memory.lines.filter((line) => line.isChecked).map((line) => line.text);
    if (!lines.length) return onClose();
    setIsSaving(true);
    const saved = await apiRequest<{ saved: number }>(`/workspaces/${memorySession.workspaceId}/memory/apply`, { method: "POST", body: { lines } }).catch((error: unknown) => ({ error: errorMessage(error) }));
    onClose();
    notify(
      "error" in saved
        ? { kind: "error", title: "No se pudo guardar", body: escapeHtml(saved.error) }
        : { kind: "finished", title: "Guardado en CLAUDE.md", body: `${saved.saved} ${saved.saved === 1 ? "regla nueva" : "reglas nuevas"} para las próximas sesiones.` },
    );
  };

  return (
    <dialog
      className="confirm-dialog memory-dialog"
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2>¿Qué guardo de esta sesión?</h2>
      <div className="confirm-detail">
        {memory.phase === "loading" ? (
          <p className="memory-loading">
            <span className="pixels" aria-hidden="true">
              {Array.from({ length: MEMORY_LOADING_PIXELS }, (_, index) => (
                <i key={index}></i>
              ))}
            </span>{" "}
            Claude está leyendo la sesión…
          </p>
        ) : memory.phase === "message" ? (
          <p>{memory.message}</p>
        ) : (
          <>
            <p>
              Se agregan al final de <span className="mono">CLAUDE.md</span> del proyecto, en "Aprendido en Workspaces". Desmarca lo que no quieras.
            </p>
            <ul className="memory-list">
              {memory.lines.map((line, index) => (
                <li key={index}>
                  <label>
                    <input type="checkbox" data-memory-line={index} checked={line.isChecked} onChange={(event) => updateLine(index, { isChecked: event.target.checked })} />
                    <span>
                      <textarea
                        rows={2}
                        data-memory-text={index}
                        ref={fitBox}
                        value={line.text}
                        onChange={(event) => {
                          fitBox(event.target);
                          updateLine(index, { text: event.target.value });
                        }}
                      ></textarea>
                      {line.why ? <small>{line.why}</small> : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="confirm-actions">
        <button type="button" className="confirm-cancel" onClick={onClose}>
          Ahora no
        </button>
        <button type="button" className="confirm-ok" disabled={memory.phase !== "ready" || isSaving} onClick={() => void save()}>
          Guardar en CLAUDE.md
        </button>
      </div>
    </dialog>
  );
};

// Aprender de esta sesión: Claude reads the open session and proposes durable rules; the ticked ones go into CLAUDE.md.
export const MemoryDialog = () => {
  const memorySession = useDialogsStore((store) => store.memorySession);
  const close = useDialogsStore((store) => store.closeMemory);
  if (!memorySession) return null;
  return createPortal(<MemoryContent key={`${memorySession.workspaceId}:${memorySession.sessionId}`} memorySession={memorySession} onClose={close} />, document.body);
};

export const openMemoryDialog = (workspaceId: string | null, sessionId: string | null) => {
  if (!workspaceId) return;
  if (!sessionId) return notify({ kind: "info", title: "Abre una sesión primero", body: "Las ideas salen de lo que pasó en una sesión." });
  useDialogsStore.getState().openMemory({ workspaceId, sessionId });
};
