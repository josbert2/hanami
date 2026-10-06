import { memo } from "react";
import { relativeTime } from "@/utils/relative-time";
import { TRANSFER_BUSY_STATES, TRANSFER_EXTENSION_PATTERN, TRANSFER_PERCENT_MAX } from "./transfer-constants";
import { CloseIcon, FolderIcon } from "./transfer-icons";
import type { TransferItem } from "./transfer-types";
import { transferSize } from "./utils/transfer-size";

interface TransferItemRowProps {
  item: TransferItem;
  onShow: (itemId: string) => void;
  onRemove: (itemId: string) => void;
}

const doneDetail = (item: TransferItem, isIncoming: boolean) => {
  if (isIncoming) return `${transferSize(item.size)} · de ${item.peerName} · ${relativeTime(item.at)}`;
  const downloads = item.downloads ? ` · descargado${item.downloads > 1 ? ` ${item.downloads} veces` : ""}` : " · esperando que lo descarguen";
  return `${transferSize(item.size)} · para ${item.peerName}${downloads} · ${relativeTime(item.at)}`;
};

export const TransferItemRow = memo(({ item, onShow, onRemove }: TransferItemRowProps) => {
  const isIncoming = item.direction === "in";
  const isBusy = TRANSFER_BUSY_STATES.includes(item.state);
  const percent = item.size ? Math.min(TRANSFER_PERCENT_MAX, Math.round((item.received / item.size) * TRANSFER_PERCENT_MAX)) : 0;
  const extension = (TRANSFER_EXTENSION_PATTERN.exec(item.name)?.[1] ?? "file").toLowerCase();
  const detail = isBusy ? (
    `${isIncoming ? "Recibiendo" : "Subiendo"} · ${transferSize(item.received)} de ${transferSize(item.size)}`
  ) : item.state === "error" ? (
    <span className="tr-bad">{item.error ?? "Falló"}</span>
  ) : (
    doneDetail(item, isIncoming)
  );
  return (
    <li className="tr-item" data-tr-item={item.id}>
      <span className={`tr-ext tr-${isIncoming ? "in" : "out"}`}>{extension}</span>
      <span className="tr-name">
        <b title={item.name}>{item.name}</b>
        <span>{detail}</span>
      </span>
      {isIncoming && item.state === "recibido" ? (
        <button type="button" className="tr-icon" data-tr-show={item.id} title="Mostrar en la carpeta" aria-label="Mostrar en la carpeta" onClick={() => onShow(item.id)}>
          <FolderIcon />
        </button>
      ) : !isIncoming && !isBusy ? (
        <button type="button" className="tr-icon" data-tr-remove={item.id} title="Dejar de ofrecerlo" aria-label="Dejar de ofrecerlo" onClick={() => onRemove(item.id)}>
          <CloseIcon sizePx={14} />
        </button>
      ) : (
        <span></span>
      )}
      {isBusy ? (
        <span className="tr-bar">
          <i style={{ width: `${percent}%` }}></i>
        </span>
      ) : null}
    </li>
  );
});
