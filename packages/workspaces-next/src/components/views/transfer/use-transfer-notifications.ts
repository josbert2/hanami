import { escapeHtml } from "@/components/thread/utils/escape-html";
import { notify } from "@/components/notify/notify";
import { useLiveEvent } from "@/live/use-live-event";
import { openTransferFolder } from "./transfer-queries";
import { isTransferItem } from "./utils/is-transfer-item";
import { transferSize } from "./utils/transfer-size";

const isPeer = (value: unknown): value is { id: string; name: string } =>
  typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" && "name" in value && typeof value.name === "string";

// Toasts for files that arrive and PCs that connect, whatever view is open: mount once at the shell.
export const useTransferNotifications = () => {
  useLiveEvent("transfer", (event) => {
    if (event.action === "received" && isTransferItem(event.item)) {
      const item = event.item;
      notify({
        id: `transfer-${item.id}`,
        kind: "finished",
        title: "Llegó un archivo",
        body: `${escapeHtml(item.name)} (${transferSize(item.size)}) desde ${escapeHtml(item.peerName)}.`,
        actions: [{ label: "Mostrar", tone: "primary", run: () => void openTransferFolder(item.id).catch(() => {}) }],
      });
    } else if (event.action === "joined" && isPeer(event.peer)) {
      notify({ id: `transfer-peer-${event.peer.id}`, kind: "info", title: `${event.peer.name} se conectó`, body: "Ya puede mandarte archivos y recibir los tuyos." });
    }
  });
};

export const TransferNotifier = () => {
  useTransferNotifications();
  return null;
};
