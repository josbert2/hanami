import { useMutation, useQuery } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/bots/bot-icons";
import { BOT_DEFAULT_COLOR, botImage, botsQuery } from "@/components/bots/bots-query";
import { sendJson } from "@/components/sidebar/sidebar-api";
import "@/styles/hand-to-bot.css";

interface HandToBotDialogProps {
  workspaceId: string;
  sessionId: string;
  title: string;
  onClose: () => void;
  onDone: (result: { botName: string; workspaceId: string; sessionId: string | null }) => void;
}

// «Pasar a un bot…» (como el «Hand to bot» de Orca): eliges el bot, le dices qué hacer y se lleva un resumen de la
// sesión (lo pedido, las últimas respuestas, los archivos tocados y el estado de git) a una sesión nueva suya.
export const HandToBotDialog = ({ workspaceId, sessionId, title, onClose, onDone }: HandToBotDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bots = (useQuery(botsQuery).data?.bots ?? []).filter((bot) => bot.active !== false);
  const [botId, setBotId] = useState("");
  const [instruction, setInstruction] = useState("");
  const picked = bots.find((bot) => bot.id === botId) ?? bots[0];

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const hand = useMutation({
    mutationFn: () => sendJson<{ workspaceId: string; sessionId: string | null }>(`/workspaces/${workspaceId}/sessions/${sessionId}/handoff`, "POST", { to: "bot", botId: picked?.id, instruction }),
    onSuccess: (result) => {
      if (!picked || !result) return;
      dialogRef.current?.close();
      onClose();
      onDone({ botName: picked.name, workspaceId: result.workspaceId, sessionId: result.sessionId });
    },
  });
  const canHand = Boolean(picked) && !hand.isPending;

  return (
    <dialog
      ref={dialogRef}
      className="hand-bot"
      aria-labelledby="hand-bot-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (canHand) hand.mutate();
        }}
      >
        <header className="hand-bot-head">
          <div>
            <h2 id="hand-bot-title">Pasar a un bot</h2>
            <p title={title}>{title || "Sesión sin título"}</p>
          </div>
          <button type="button" className="hand-bot-x" onClick={close} aria-label="Cerrar">
            <CloseIcon />
          </button>
        </header>

        <p className="hand-bot-label">¿A qué bot?</p>
        <div className="hand-bot-list" role="radiogroup" aria-label="Bot">
          {bots.map((bot) => (
            <button key={bot.id} type="button" role="radio" aria-checked={bot === picked} className="hand-bot-option" onClick={() => setBotId(bot.id)}>
              <span className="hand-bot-face" style={{ background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
                <img src={botImage(bot)} alt="" />
              </span>
              <span className="hand-bot-text">
                <b>{bot.name}</b>
                {bot.description ? <small>{bot.description}</small> : null}
              </span>
            </button>
          ))}
          {!bots.length ? <p className="hand-bot-hint">Todavía no tienes bots. Crea uno desde la fila de mascotas.</p> : null}
        </div>

        <label className="hand-bot-label" htmlFor="hand-bot-instruction">
          ¿Qué debería hacer con esto?
        </label>
        <textarea
          id="hand-bot-instruction"
          className="hand-bot-input"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && canHand) hand.mutate();
          }}
          placeholder="Ej.: termina esto y abre un PR"
          rows={3}
        />
        <p className="hand-bot-hint">Se lleva un resumen: lo que pediste, las últimas respuestas, los archivos tocados y el estado de git. Puede editar en este proyecto.</p>

        <footer className="hand-bot-foot">
          {hand.error ? <p className="hand-bot-error">{hand.error.message}</p> : null}
          <button type="button" className="hand-bot-btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" className="hand-bot-btn is-primary" disabled={!canHand}>
            {hand.isPending ? "Pasando…" : picked ? `Pasar a ${picked.name}` : "Pasar"}
          </button>
        </footer>
      </form>
    </dialog>
  );
};
