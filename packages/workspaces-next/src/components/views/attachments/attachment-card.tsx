import { memo, type MouseEvent } from "react";
import { timeLabel } from "@/components/views/notes/utils/day-label";
import { CheckIcon, CopyIcon, FileIcon, OpenIcon, TrashIcon } from "./attachments-icons";
import type { Attachment, AttachmentAction } from "./attachments-types";
import { attachmentFileUrl } from "./utils/attachment-file-url";
import { formatBytes } from "./utils/format-bytes";

interface AttachmentCardProps {
  item: Attachment;
  isSelecting: boolean;
  isSelected: boolean;
  onPress: (name: string) => void;
  onAction: (action: AttachmentAction, name: string) => void;
}

export const AttachmentCard = memo(({ item, isSelecting, isSelected, onPress, onAction }: AttachmentCardProps) => {
  const act = (action: AttachmentAction) => (event: MouseEvent) => {
    event.stopPropagation();
    onAction(action, item.name);
  };
  return (
    <article className={isSelected ? "av-card is-selected" : "av-card"} data-av-item={item.name} title={item.original} onClick={() => onPress(item.name)}>
      <div className="av-preview">
        {item.kind === "image" ? (
          <img src={attachmentFileUrl(item)} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="av-file">
            <FileIcon />
            <b>{item.extension.toUpperCase() || "ARCHIVO"}</b>
          </div>
        )}
        {isSelecting ? (
          <span className="av-check" aria-hidden="true">
            {isSelected ? <CheckIcon /> : null}
          </span>
        ) : null}
      </div>
      <div className="av-meta">
        <p className="av-name">{item.original}</p>
        <p className="av-sub">
          {formatBytes(item.size)} · {timeLabel(item.at)}
          {item.inDatabase === false ? (
            <>
              {" · "}
              <span className="av-local">solo en disco</span>
            </>
          ) : null}
        </p>
      </div>
      {isSelecting ? null : (
        <div className="av-actions">
          <button type="button" data-av-act="open" title="Abrir" aria-label="Abrir" onClick={act("open")}>
            <OpenIcon />
          </button>
          <button type="button" data-av-act="copy" title="Copiar ruta" aria-label="Copiar ruta" onClick={act("copy")}>
            <CopyIcon />
          </button>
          <button type="button" className="is-danger" data-av-act="delete" title="Borrar" aria-label="Borrar" onClick={act("delete")}>
            <TrashIcon />
          </button>
        </div>
      )}
    </article>
  );
});
