import { QUEUE_STAGGER_MS } from "./composer-constants";
import { QueueIcon, QueueRemoveIcon } from "./composer-icons";
import type { QueueItem } from "./composer-types";

interface ComposerQueueProps {
  queue: QueueItem[];
  onSendNow: (item: QueueItem) => void;
  onEdit: (item: QueueItem) => void;
  onRemove: (item: QueueItem) => void;
}

// While Claude works, Enter queues the message (each one goes out when the previous run ends) or, in "Enviar ya" mode,
// stops the run and sends it; that choice sits in the strip above the composer (composer.tsx).
export const ComposerQueue = ({ queue, onSendNow, onEdit, onRemove }: ComposerQueueProps) => (
  <div className="queue" id="queue" hidden={!queue.length}>
    {queue.map((item, itemIndex) => (
      <div className="queue-row" key={item.id} data-queue={item.id} style={{ "--stagger": `${itemIndex * QUEUE_STAGGER_MS}ms` }}>
        <QueueIcon />
        <span className="queue-text">
          {item.text || "(imagen)"}
          {item.images.length ? (
            <>
              {" "}
              <span className="queue-images">📎 {item.images.length}</span>
            </>
          ) : null}
        </span>
        <button type="button" className="queue-action" data-queue-now={item.id} onClick={() => onSendNow(item)}>
          Enviar ya
        </button>
        <button type="button" className="queue-action" data-queue-edit={item.id} onClick={() => onEdit(item)}>
          Editar
        </button>
        <button type="button" className="queue-remove" data-queue-remove={item.id} aria-label="Quitar de la cola" onClick={() => onRemove(item)}>
          <QueueRemoveIcon />
        </button>
      </div>
    ))}
  </div>
);
