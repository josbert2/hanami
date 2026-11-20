import { useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { BellDotIcon, CopyIcon, EditIcon, GearIcon, PauseIcon, PlayIcon, TickIcon, TrashIcon } from "./bot-icons";
import { type Bot, botsQuery, openBotPanel, useBotPanelStore } from "./bots-query";

// El menú de un bot en la barra (como el de Orca): clic derecho sobre su mascota o la flecha en la vista lista.
// Renombrar, Ajustes, Pausar, Copiar la ruta, Marcar como leído y Borrar.

const MENU_WIDTH = 220;
const MENU_HEIGHT = 250;

export interface BotMenuAnchor {
  bot: Bot;
  x: number;
  y: number;
}

export const BotContextMenu = ({ anchor, onClose }: { anchor: BotMenuAnchor; onClose: () => void }) => {
  const { bot } = anchor;
  const queryClient = useQueryClient();
  const menuRef = useRef<HTMLDivElement>(null);
  const [isCopied, setCopied] = useState(false);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  const patch = async (body: Record<string, unknown>) => {
    await apiRequest(`/bots/${bot.id}`, { method: "PATCH", body }).catch((error: Error) => window.alert(error.message));
    await queryClient.invalidateQueries({ queryKey: botsQuery.queryKey });
  };
  const run = (action: () => unknown) => () => {
    onClose();
    void action();
  };
  const rename = () => {
    const name = window.prompt(`Nuevo nombre para ${bot.name}`, bot.name)?.trim();
    if (name && name !== bot.name) return patch({ name });
  };
  const remove = async () => {
    const folder = bot.folder?.replace(/^\/home\/[^/]+/, "~") ?? "";
    const isConfirmed = await confirmAction({
      title: `¿Borrar a ${bot.name}?`,
      detail: `Sale de la barra y su chat se archiva. Su carpeta (${folder}, con su memoria) queda en el disco por si lo quieres recuperar.`,
      confirmLabel: "Borrar bot",
    });
    if (!isConfirmed) return;
    await apiRequest(`/bots/${bot.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: botsQuery.queryKey });
    await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    if (useBotPanelStore.getState().botId === bot.id) {
      useBotPanelStore.setState({ botId: null, view: "inicio" });
      useSidePanelStore.getState().setOpen(false);
    }
  };
  const copyPath = async () => {
    await navigator.clipboard.writeText(bot.folder ?? "").catch(() => {});
    setCopied(true);
    window.setTimeout(onClose, 700);
  };

  const isPaused = bot.active === false;
  const Item = ({ Icon, label, onClick, isDanger, isDisabled }: { Icon: () => ReactNode; label: string; onClick: () => void; isDanger?: boolean; isDisabled?: boolean }) => (
    <button type="button" role="menuitem" className={`bots-menu-item${isDanger ? " is-danger" : ""}`} onClick={onClick} disabled={isDisabled}>
      <Icon />
      <span>{label}</span>
    </button>
  );
  const left = Math.min(anchor.x, window.innerWidth - MENU_WIDTH - 8);
  const top = Math.min(anchor.y, window.innerHeight - MENU_HEIGHT - 8);

  return createPortal(
    <div ref={menuRef} className="bots-menu bot-context-menu" role="menu" aria-label={`Opciones de ${bot.name}`} style={{ top, left, width: MENU_WIDTH } as CSSProperties} onContextMenu={(event) => event.preventDefault()}>
      <Item Icon={EditIcon} label="Renombrar" onClick={run(rename)} />
      <Item Icon={GearIcon} label="Ajustes del bot…" onClick={run(() => openBotPanel(bot.id, "ajustes"))} />
      <Item Icon={isPaused ? PlayIcon : PauseIcon} label={isPaused ? "Reanudar bot" : "Pausar bot"} onClick={run(() => patch({ active: isPaused }))} />
      <hr />
      <Item Icon={isCopied ? TickIcon : CopyIcon} label={isCopied ? "Ruta copiada" : "Copiar ruta"} onClick={() => void copyPath()} isDisabled={!bot.folder} />
      <Item Icon={BellDotIcon} label="Marcar como leído" onClick={run(() => patch({ state: "idle" }))} isDisabled={bot.state !== "wait"} />
      <hr />
      <Item Icon={TrashIcon} label="Borrar bot" onClick={run(remove)} isDanger />
    </div>,
    document.body,
  );
};
