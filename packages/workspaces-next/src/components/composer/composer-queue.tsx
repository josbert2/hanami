import { QUEUE_STAGGER_MS } from "./composer-constants";
import { QueueEditIcon, QueueIcon, QueueRemoveIcon } from "./composer-icons";
import type { QueueItem } from "./composer-types";

interface ComposerQueueProps {
  queue: QueueItem[];
  onSendNow: (item: QueueItem) => void;
  onEdit: (item: QueueItem) => void;
  onRemove: (item: QueueItem) => void;
}

// While Claude works, Enter queues the message (each one goes out when the previous run ends). Variante 2 of
// manual-20261205-1130-cola: each waiting message is its own 44 px notice like the stack above it, «Enviar ya» the only
// visible text; edit and remove show on hover. The mode menu lives beside the send button (QueueModeMenu).
export const ComposerQueue = ({ queue, onSendNow, onEdit, onRemove }: ComposerQueueProps) => (
  <div className="queue" id="queue" hidden={!queue.length}>
    {queue.map((item, itemIndex) => (
      <div className="queue-item" key={item.id} data-queue={item.id} style={{ "--stagger": `${itemIndex * QUEUE_STAGGER_MS}ms` }}>
        <span className="queue-item-ico" aria-hidden="true">
          <QueueIcon />
        </span>
        <span className="queue-item-text" title={item.text}>
          {item.text || "(imagen)"}
        </span>
        {item.images.length ? <span className="queue-item-meta">{`${item.images.length} ${item.images.length === 1 ? "imagen" : "imágenes"}`}</span> : null}
        <span className="queue-item-acts">
          <button type="button" className="queue-item-icon" data-queue-edit={item.id} aria-label="Editar" data-tip="Editar" onClick={() => onEdit(item)}>
            <QueueEditIcon />
          </button>
          <button type="button" className="queue-item-icon" data-queue-remove={item.id} aria-label="Quitar de la cola" data-tip="Quitar de la cola" onClick={() => onRemove(item)}>
            <QueueRemoveIcon />
          </button>
        </span>
        <button type="button" className="queue-item-now" data-queue-now={item.id} data-tip="Corta la corrida y lo envía al instante" onClick={() => onSendNow(item)}>
          Enviar ya
        </button>
      </div>
    ))}
  </div>
);
