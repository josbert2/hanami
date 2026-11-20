import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { BotCreateDialog } from "./bot-create-dialog";
import type { BotDraft } from "./bot-templates";
import { BotTemplatesDialog } from "./bot-templates-dialog";

// Barra lateral, variante 3 del mockup manual-20261120-barra: los bots como una fila de mascotas arriba, con un anillo
// de estado (ámbar te necesita, lima trabajando), y debajo la lista de workspaces. Son dos cosas separadas.
// Mascotas: Orca (stablyai/orca), licencia MIT, en /mascotas.

type BotState = "wait" | "work" | "idle";

interface Bot {
  id: string;
  name: string;
  mascot: string;
  color?: string;
  avatar?: string;
  state?: BotState;
}

const DEFAULT_COLOR = "#7dd3fc";

const AddIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18 12.75H6C5.59 12.75 5.25 12.41 5.25 12C5.25 11.59 5.59 11.25 6 11.25H18C18.41 11.25 18.75 11.59 18.75 12C18.75 12.41 18.41 12.75 18 12.75Z" />
    <path d="M12 18.75C11.59 18.75 11.25 18.41 11.25 18V6C11.25 5.59 11.59 5.25 12 5.25C12.41 5.25 12.75 5.59 12.75 6V18C12.75 18.41 12.41 18.75 12 18.75Z" />
  </svg>
);

export const BotsStrip = () => {
  const bots = useQuery({ queryKey: ["bots"], queryFn: () => apiRequest<{ bots: Bot[] }>("/bots"), refetchInterval: 30_000 });
  const list = bots.data?.bots ?? [];
  // Un solo modal a la vez: «Nuevo bot» o la galería de plantillas, que vuelve a «Nuevo bot» con lo elegido.
  const [modal, setModal] = useState<{ kind: "create"; draft: BotDraft | null } | { kind: "templates" } | null>(null);
  const navigate = useNavigate();
  // Abrir el chat del bot: su workspace (el servidor lo crea si falta) y el cursor en el compositor.
  const goTo = async (workspaceId: string) => {
    await navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    document.getElementById("prompt")?.focus();
  };
  const open = useMutation({
    mutationFn: (botId: string) => apiRequest<{ workspaceId: string }>(`/bots/${botId}/abrir`, { method: "POST" }),
    onSuccess: ({ workspaceId }) => goTo(workspaceId),
  });
  const waiting = list.filter((bot) => bot.state === "wait").length;
  return (
    <>
      <div className="bots-strip-label">
        <span>Bots</span>
        <span className={waiting ? "is-wait" : undefined}>{waiting ? `${waiting} te necesita${waiting > 1 ? "n" : ""}` : list.length ? String(list.length) : ""}</span>
      </div>
      <div className="bots-strip" role="list" aria-label="Bots">
        {list.map((bot) => (
          <button key={bot.id} type="button" role="listitem" className="bots-strip-item" data-state={bot.state ?? "idle"} title={open.error && open.variables === bot.id ? `${bot.name}: ${open.error.message}` : `Abrir el chat de ${bot.name}`} onClick={() => open.mutate(bot.id)}>
            <span className="bots-strip-mascot" style={{ background: bot.color ?? DEFAULT_COLOR }}>
              <img src={bot.avatar ? `/api/bots/${bot.id}/avatar` : `/mascotas/${bot.mascot}.webp`} alt="" />
            </span>
            <span className="bots-strip-name">{bot.name}</span>
          </button>
        ))}
        <button type="button" className="bots-strip-item is-new" title="Nuevo bot" aria-label="Nuevo bot" onClick={() => setModal({ kind: "create", draft: null })}>
          <span className="bots-strip-add">
            <AddIcon />
          </span>
          <span className="bots-strip-name">{list.length ? "Nuevo" : "Crear bot"}</span>
        </button>
      </div>
      <div className="bots-strip-label is-workspaces">
        <span>Workspaces</span>
      </div>
      {modal?.kind === "create" && <BotCreateDialog key={modal.draft?.name ?? "blank"} initial={modal.draft} onClose={() => setModal(null)} onTemplates={() => setModal({ kind: "templates" })} onCreated={(workspaceId) => void goTo(workspaceId)} />}
      {modal?.kind === "templates" && <BotTemplatesDialog onClose={() => setModal(null)} onPick={(draft) => setModal({ kind: "create", draft })} />}
    </>
  );
};
