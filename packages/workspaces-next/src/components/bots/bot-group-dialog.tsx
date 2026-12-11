import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { CloseIcon, GroupIcon } from "./bot-icons";
import { type Bot, BOT_DEFAULT_COLOR, type BotGroup, botGroupsQuery, botsQuery } from "./bots-query";
import { BotFace, WinkfoldGroup } from "./winkfold/winkfold-face";
import { isWinkfoldMascot } from "./winkfold/winkfold-mascot";

// «Nuevo grupo» (como el de Orca): nombre grande al centro, los bots para elegir (2 o más) y arriba sus mascotas
// encimadas a medida que se eligen. Crea la sala del grupo y la abre.

export const GroupFaces = ({ bots, size }: { bots: Bot[]; size: "sm" | "md" | "lg" }) => {
  const faces = (
    <span className={`bot-group-faces is-${size}`} data-count={Math.min(bots.length, 3)}>
      {bots.slice(0, 3).map((bot) => (
        <span key={bot.id} className="bot-group-face" style={{ background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
          <BotFace bot={bot} />
        </span>
      ))}
    </span>
  );
  // En grande, si hay alguno de Winkfold, la fila de AvatarGroup de la librería (con sus caras vivas).
  return size === "lg" && bots.some((bot) => !bot.avatar && isWinkfoldMascot(bot.mascot)) ? <WinkfoldGroup bots={bots} size={64} fallback={faces} /> : faces;
};

export const BotGroupDialog = ({ onClose, onCreated }: { onClose: () => void; onCreated: (workspaceId: string) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const bots = useQuery(botsQuery).data?.bots ?? [];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    dialogRef.current?.showModal();
    nameRef.current?.focus();
  }, []);
  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const create = useMutation({
    mutationFn: () => apiRequest<{ group: BotGroup }>("/bot-grupos", { method: "POST", body: { name: name.trim(), members: picked } }),
    onSuccess: ({ group }) => {
      void queryClient.invalidateQueries({ queryKey: botGroupsQuery.queryKey });
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      dialogRef.current?.close();
      onClose();
      if (group.workspaceId) onCreated(group.workspaceId);
    },
  });
  const pickedBots = picked.flatMap((id) => bots.filter((bot) => bot.id === id));
  const canCreate = Boolean(name.trim()) && picked.length >= 2 && !create.isPending;
  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));

  return (
    <dialog
      ref={dialogRef}
      className="bot-group-dialog"
      aria-labelledby="bot-group-title"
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
          if (canCreate) create.mutate();
        }}
      >
        <button type="button" className="bot-group-close" onClick={close} aria-label="Cerrar">
          <CloseIcon />
        </button>
        <h2 id="bot-group-title">Nuevo grupo</h2>
        <p className="bot-group-sub">Los bots de un grupo comparten una sala.</p>

        <div className="bot-group-avatar">
          {pickedBots.length ? (
            <GroupFaces bots={pickedBots} size="lg" />
          ) : (
            <span className="bot-group-empty-face">
              <GroupIcon />
            </span>
          )}
        </div>
        <input ref={nameRef} className="bot-group-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ponle nombre al grupo" aria-label="Nombre del grupo" maxLength={60} />

        <p className="bot-group-label">
          Miembros
          {picked.length ? <span>{picked.length === 1 ? "1 elegido" : `${picked.length} elegidos`}</span> : null}
        </p>
        <div className="bot-group-members" role="group" aria-label="Miembros">
          {bots.map((bot) => {
            const isPicked = picked.includes(bot.id);
            return (
              <button key={bot.id} type="button" role="checkbox" aria-checked={isPicked} className="bot-group-member" onClick={() => toggle(bot.id)}>
                <span className="bot-group-member-face" style={{ background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
                  <BotFace bot={bot} />
                  {isPicked ? (
                    <span className="bot-group-check" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M10.5799 15.5796C10.3799 15.5796 10.1899 15.4996 10.0499 15.3596L7.21994 12.5296C6.92994 12.2396 6.92994 11.7596 7.21994 11.4696C7.50994 11.1796 7.98994 11.1796 8.27994 11.4696L10.5799 13.7696L15.7199 8.62961C16.0099 8.33961 16.4899 8.33961 16.7799 8.62961C17.0699 8.91961 17.0699 9.39961 16.7799 9.68961L11.1099 15.3596C10.9699 15.4996 10.7799 15.5796 10.5799 15.5796Z" />
                      </svg>
                    </span>
                  ) : null}
                </span>
                <span>{bot.name}</span>
              </button>
            );
          })}
          {!bots.length ? <p className="bot-group-hint">Todavía no tienes bots. Crea al menos dos para armar un grupo.</p> : null}
        </div>

        <footer className="bot-group-foot">
          {create.error ? <p className="bot-group-error">{create.error.message}</p> : <p className="bot-group-hint">{picked.length >= 2 ? (name.trim() ? "" : "Ponle un nombre") : "Elige 2 o más bots"}</p>}
          <button type="button" className="bot-group-cancel" onClick={close}>
            Cancelar
          </button>
          <button type="submit" className="bot-group-create" disabled={!canCreate}>
            {create.isPending ? "Creando…" : "Crear"}
          </button>
        </footer>
      </form>
    </dialog>
  );
};
