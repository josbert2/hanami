import { useState } from "react";
import { sendToSession, useSessions, WORKSPACES_URL } from "./api";
import { Popover, usePopover } from "./popover";
import { relativeTime } from "./time";

interface SendToWorkspacesProps {
  workspaceId: string | null;
  mockupId: string;
  mockupFile: string;
  request: string;
  frameLabel: string | null;
  model?: string;
  effort?: string;
  mode?: string;
  onSent: (message: string, url: string) => void;
  onError: (message: string) => void;
}

const INTENTS = [
  { id: "implement", label: "Implementar en el código", text: "Implementa esta variante en el código real del proyecto, con sus componentes, tokens y estilos (nada de copiar el CSS suelto). No se pierde nada: haz primero el inventario de lo que la pantalla ya tiene (cada botón, acción, filtro, campo, columna y estado) y verifica al final que todo siga funcionando; dime «Inventario: N de N» y qué archivos tocaste." },
  { id: "reference", label: "Usar como referencia", text: "Úsala como referencia de diseño para lo que estamos haciendo en esta sesión." },
  { id: "context", label: "Solo contexto", text: "Te la paso como contexto; no cambies nada todavía." },
] as const;
const NEW_SESSION = "";
const SESSIONS_SHOWN = 12;

// «A Workspaces»: the selected variant (or the whole mockup) to a session of the workspace, existing or new, with
// what to do with it. The message carries the mockup's path and the variant's name so the agent opens it.
export const SendToWorkspaces = ({ workspaceId, mockupId, mockupFile, request, frameLabel, model, effort, mode, onSent, onError }: SendToWorkspacesProps) => {
  const control = usePopover();
  const sessions = useSessions(control.isOpen ? workspaceId : null).data ?? [];
  const [sessionId, setSessionId] = useState(NEW_SESSION);
  const [intent, setIntent] = useState<(typeof INTENTS)[number]["id"]>("implement");
  const [note, setNote] = useState("");
  const [isSending, setIsSending] = useState(false);

  const send = async () => {
    if (!workspaceId) return;
    setIsSending(true);
    const target = frameLabel ? `la variante «${frameLabel}» del mockup` : "el mockup";
    const text = [
      `Te paso ${target} «${request}».`,
      `Archivo: ${mockupFile} (ábrelo con Read${frameLabel ? `; la variante está en su contenedor con data-frame="${frameLabel}"` : ""}).`,
      INTENTS.find((item) => item.id === intent)?.text ?? "",
      note.trim(),
    ]
      .filter(Boolean)
      .join("\n");
    try {
      const run = await sendToSession(workspaceId, { text, sessionId: sessionId || null, model, effort, mode });
      const url = run.sessionId ? `${WORKSPACES_URL}/w/${workspaceId}/s/${run.sessionId}` : sessionId ? `${WORKSPACES_URL}/w/${workspaceId}/s/${sessionId}` : `${WORKSPACES_URL}/w/${workspaceId}`;
      onSent(`${frameLabel ?? "El mockup"} enviado a ${sessionId ? "la sesión" : "una sesión nueva"} de Workspaces.`, url);
      setNote("");
      control.close();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo enviar a Workspaces");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <button ref={control.triggerRef} type="button" className="ghost" aria-haspopup="dialog" aria-expanded={control.isOpen} title={frameLabel ? `Enviar «${frameLabel}» a una sesión de Workspaces` : "Enviar el mockup a una sesión de Workspaces"} onClick={control.toggle}>
        A Workspaces
      </button>
      <Popover control={control} label="Enviar a Workspaces" side="top" align="end" className="popover-send">
        <div className="send-panel">
          <div className="send-head">
            <b>Enviar a Workspaces</b>
            <span>{frameLabel ?? "Todo el mockup"}</span>
          </div>
          <span className="eyebrow">Sesión</span>
          <div className="send-sessions" role="radiogroup" aria-label="Sesión">
            <button type="button" role="radio" aria-checked={sessionId === NEW_SESSION} onClick={() => setSessionId(NEW_SESSION)}>
              <b>Sesión nueva</b>
            </button>
            {sessions.slice(0, SESSIONS_SHOWN).map((session) => (
              <button key={session.sessionId} type="button" role="radio" aria-checked={sessionId === session.sessionId} onClick={() => setSessionId(session.sessionId)}>
                <b>{session.title || session.sessionId.slice(0, 8)}</b>
                {session.lastModified ? <small>{relativeTime(session.lastModified)}</small> : null}
              </button>
            ))}
          </div>
          <span className="eyebrow">Qué hacer</span>
          <div className="chips" role="radiogroup" aria-label="Qué hacer">
            {INTENTS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={intent === item.id} aria-pressed={intent === item.id} onClick={() => setIntent(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <textarea rows={2} value={note} placeholder="Algo más para la sesión (opcional)" onChange={(event) => setNote(event.target.value)} />
          <button type="button" className="btn primary" disabled={isSending || !workspaceId} onClick={() => void send()}>
            {isSending ? "Enviando…" : "Enviar"}
          </button>
        </div>
      </Popover>
    </>
  );
};
