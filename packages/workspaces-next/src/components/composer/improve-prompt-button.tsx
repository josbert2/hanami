import { useState } from "react";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";

interface ImprovePromptButtonProps {
  workspaceId: string;
  text: string;
  onReplace: (text: string) => void;
}

// «Mejorar»: Haiku rewrites the draft into a technical prompt (server improve-prompt.mjs). While the box still holds
// that rewrite, the same spot offers «Deshacer» to bring the draft back.
export const ImprovePromptButton = ({ workspaceId, text, onReplace }: ImprovePromptButtonProps) => {
  const [isWorking, setWorking] = useState(false);
  const [undo, setUndo] = useState<{ original: string; improved: string } | null>(null);
  const canUndo = undo !== null && undo.improved === text;

  const improve = async () => {
    const original = text;
    setWorking(true);
    try {
      const { text: improved } = await apiRequest<{ text: string }>(`/workspaces/${workspaceId}/improve-prompt`, { method: "POST", body: { text: original } });
      setUndo({ original, improved });
      onReplace(improved);
    } catch (error) {
      notify({ kind: "error", title: "No se pudo mejorar el prompt", body: error instanceof Error ? error.message : String(error) });
    } finally {
      setWorking(false);
    }
  };

  if (canUndo)
    return (
      <button
        type="button"
        className="improve-prompt"
        data-tip="Volver a tu borrador"
        onClick={() => {
          onReplace(undo.original);
          setUndo(null);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
        Deshacer
      </button>
    );
  return (
    <button type="button" className="improve-prompt" hidden={!text.trim()} disabled={isWorking} aria-busy={isWorking} data-tip="Reescribirlo como prompt técnico con Haiku" onClick={() => void improve()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 13.8 9a1.5 1.5 0 0 0 1 1l5.7 1.8-5.7 1.8a1.5 1.5 0 0 0-1 1L12 20.5l-1.8-5.7a1.5 1.5 0 0 0-1-1L3.5 12l5.7-1.8a1.5 1.5 0 0 0 1-1Z" /></svg>
      {isWorking ? <span className="improve-prompt-live">Mejorando…</span> : "Mejorar"}
    </button>
  );
};
