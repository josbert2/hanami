import { QUEUE_STAGGER_MS } from "./composer-constants";
import { QueueEditIcon, QueueIcon, QueueRemoveIcon } from "./composer-icons";
import type { QueueItem } from "./composer-types";
import { QueueModeMenu } from "./queue-mode-menu";

interface ComposerQueueProps {
  queue: QueueItem[];
  viewKey: string | null;
  isRunning: boolean;
  onSendNow: (item: QueueItem) => void;
  onEdit: (item: QueueItem) => void;
  onRemove: (item: QueueItem) => void;
}

// While Claude works, Enter queues the message (each one goes out when the previous run ends) or, in "Enviar ya" mode,
// stops the run and sends it. The mode menu shows whenever a run is going, even with nothing queued.
export const ComposerQueue = ({ queue, viewKey, isRunning, onSendNow, onEdit, onRemove }: ComposerQueueProps) => (
  <div className="queue" id="queue" hidden={!queue.length && !isRunning}>
    {isRunning || queue.length ? <QueueModeMenu viewKey={viewKey} /> : null}
    {queue.map((item, itemIndex) => (
      // Variante 2 of manual-20261123-0010: what's waiting and where it stands, «Enviar ya» the one strong action.
      <div className="queue-item" key={item.id} data-queue={item.id} style={{ "--stagger": `${itemIndex * QUEUE_STAGGER_MS}ms` }}>
        <span className="queue-item-ico" aria-hidden="true">
          <QueueIcon />
        </span>
        <span className="queue-item-meta">
          <small>
            {queue.length > 1 ? `${itemIndex + 1} de ${queue.length} en cola` : "En cola"}
            {item.images.length ? ` · ${item.images.length} ${item.images.length === 1 ? "imagen" : "imágenes"}` : ""}
          </small>
          <span className="queue-item-text">{item.text || "(imagen)"}</span>
        </span>
        <span className="queue-item-acts">
          <button type="button" className="queue-item-icon" data-queue-edit={item.id} aria-label="Editar" data-tip="Editar" onClick={() => onEdit(item)}>
            <QueueEditIcon />
          </button>
          <button type="button" className="queue-item-icon" data-queue-remove={item.id} aria-label="Quitar de la cola" data-tip="Quitar de la cola" onClick={() => onRemove(item)}>
            <QueueRemoveIcon />
          </button>
          <button type="button" className="queue-item-now" data-queue-now={item.id} onClick={() => onSendNow(item)}>
            Enviar ya
          </button>
        </span>
      </div>
    ))}
  </div>
);
