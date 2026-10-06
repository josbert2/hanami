import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { PEDIDO_DETAIL_MAX_LENGTH, PEDIDO_TITLE_MAX_LENGTH } from "./board-constants";
import { boardApi } from "./board-queries";

interface BoardComposeProps {
  workspaceId: string | null;
  isAuto: boolean;
  onCreated: () => Promise<unknown>;
}

export const BoardCompose = ({ workspaceId, isAuto, onCreated }: BoardComposeProps) => {
  const titleRef = useRef<HTMLInputElement>(null);
  const detailRef = useRef<HTMLInputElement>(null);
  const createPedido = useMutation({
    mutationFn: ({ workspaceId: targetId, title: newTitle, detail: newDetail }: { workspaceId: string; title: string; detail: string }) => boardApi(targetId).createPedido(newTitle, newDetail),
    onSuccess: async (pedido) => {
      if (pedido.error) return notify({ kind: "error", title: "No se pudo anotar", body: escapeHtml(pedido.error) });
      if (pedido.deliverLive && isAuto) notify({ kind: "info", title: "Pedido anotado", body: "Claude está trabajando: le llega en su próximo paso." });
      titleRef.current?.focus();
      await onCreated();
    },
  });

  return (
    <form
      className="board-compose"
      id="board-compose"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const titleInput = titleRef.current;
        const detailInput = detailRef.current;
        const cleanTitle = titleInput?.value.trim() ?? "";
        if (!workspaceId || !cleanTitle || !titleInput || !detailInput) return titleInput?.focus();
        const cleanDetail = detailInput.value.trim();
        titleInput.value = "";
        detailInput.value = "";
        createPedido.mutate({ workspaceId, title: cleanTitle, detail: cleanDetail });
      }}
    >
      <input
        ref={titleRef}
        id="board-new-title"
        type="text"
        placeholder="Anota un pedido… por ejemplo: arregla el botón de guardar en Ajustes"
        aria-label="Nuevo pedido"
        maxLength={PEDIDO_TITLE_MAX_LENGTH}
      />
      <input id="board-new-detail" type="text" placeholder="Detalle (opcional)" aria-label="Detalle del pedido" maxLength={PEDIDO_DETAIL_MAX_LENGTH} ref={detailRef} />
      <button type="submit" className="board-compose-send">
        Anotar
      </button>
    </form>
  );
};
