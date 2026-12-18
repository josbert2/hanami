import { memo } from "react";
import { LONG_MESSAGE_CHARS, LONG_MESSAGE_LINES, SNIPPET_TIP_CHARS, USER_IMAGES_SHOWN } from "./thread-constants";
import { AnnotationIcon, BoardIcon, ChipFileIcon, ChipReferenceIcon, ChipTerminalIcon, ForkIcon, RewindIcon } from "./thread-icons";
import type { Checkpoint, TextItem } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { parseUserMessage } from "./utils/parse-user-message";
import { WORKFLOW_STEP, WorkflowStepDivider } from "./workflow-step-divider";

const UUID_PREFIX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

interface UserMessageProps {
  item: TextItem;
  sentImages: string[] | undefined;
  imageBase: string | null;
  checkpoint: Checkpoint | null;
  isOpen: boolean;
  onToggleOpen: (itemId: string, isOpen: boolean) => void;
  onRewind?: (checkpointId: string, itemId: string, text: string) => void;
  onFork?: (itemId: string, text: string) => void;
  onOpenBoard?: () => void;
}

const ChecklistChipIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M4 12.5 8 16.5 15 8.5M13 16.5h7M16 11h4" />
  </svg>
);

const checklistChipLabel = (entries: { isDone: boolean }[]) => {
  const done = entries.filter((entry) => entry.isDone).length;
  const undone = entries.length - done;
  const parts = [done ? `${done} listo${done === 1 ? "" : "s"}` : "", undone ? `${undone} desmarcado${undone === 1 ? "" : "s"}` : ""].filter(Boolean);
  return `Lista · ${parts.join(", ")}`;
};

// Thumbnails: the images you just sent (kept in this tab), or the ones in the transcript for older messages.
const imagesOf = (item: TextItem, imageCount: number, sentImages: string[] | undefined, imageBase: string | null) => {
  if (sentImages) return sentImages;
  const count = item.images || imageCount;
  if (!count || !item.imageMessage || !imageBase) return [];
  return Array.from({ length: count }, (_, index) => `${imageBase}?msg=${encodeURIComponent(item.imageMessage ?? "")}&i=${index}`);
};

// A message that starts with a slash command (/ai-sdk-refactor …) shows the command in the accent color.
const COMMAND = /^\/[\w:.-]+(?=\s|$)/;
const withCommand = (text: string) => {
  const command = COMMAND.exec(text)?.[0];
  if (!command) return text;
  return (
    <>
      <span className="message-user-command">{command}</span>
      {text.slice(command.length)}
    </>
  );
};

export const UserMessage = memo(({ item, sentImages, imageBase, checkpoint, isOpen, onToggleOpen, onRewind, onFork, onOpenBoard }: UserMessageProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(item.id);
  const workflowStep = WORKFLOW_STEP.exec(item.text);
  if (workflowStep) return <WorkflowStepDivider match={workflowStep} text={item.text} />;
  const parsed = parseUserMessage(item.text);
  const images = imagesOf(item, parsed.imageCount, sentImages, imageBase);
  const isLong = parsed.text.length > LONG_MESSAGE_CHARS || parsed.text.split("\n").length > LONG_MESSAGE_LINES;
  const annotationPage = parsed.text.match(/## Page Feedback:\s*(\S+)/)?.[1];
  const hasChips = Boolean(annotationPage) || parsed.fromBoard || parsed.files.length > 0 || parsed.references.length > 0 || parsed.snippets.length > 0 || parsed.checklist.length > 0;
  const hasContent = Boolean(parsed.text) || parsed.quotes.length > 0 || hasChips;
  const thumbs = images.length ? (
    <div className="message-user-images" data-zoom-gallery={images.join("\n")}>
      {images.slice(0, USER_IMAGES_SHOWN).map((source, index) => (
        <button key={source} type="button" className="message-user-image" data-feature-zoom={source} aria-label={`Ver imagen ${index + 1}`}>
          <img src={source} alt="" loading="lazy" />
          {index === USER_IMAGES_SHOWN - 1 && images.length > USER_IMAGES_SHOWN ? <span>+{images.length - USER_IMAGES_SHOWN}</span> : null}
        </button>
      ))}
    </div>
  ) : null;
  const bubble = hasContent ? (
    <div className={`message-user${enterClass}${isLong ? " is-long" : ""}${isOpen ? " is-open" : ""}`} onAnimationEnd={onAnimationEnd} data-user-id={item.id}>
      {parsed.quotes.map((quote, index) => (
        <div key={index} className="message-user-quote">
          {quote}
        </div>
      ))}
      {parsed.text ? <div className="message-user-text">{withCommand(parsed.text)}</div> : null}
      {hasChips ? (
        <div className="message-user-chips">
          {annotationPage ? (
            <span className="message-user-chip is-annotation" data-tip={`Viene de una anotación de Lens en ${annotationPage}`}>
              <AnnotationIcon />
              Anotación · {annotationPage}
            </span>
          ) : null}
          {parsed.fromBoard ? (
            <span className="message-user-chip is-board" data-board-in="" data-tip="Desde el tablero · clic para abrirlo" aria-label="Desde el tablero" onClick={onOpenBoard}>
              <BoardIcon />
            </span>
          ) : null}
          {parsed.files.map((path) => (
            <span key={`file-${path}`} className="message-user-chip" title={path}>
              <ChipFileIcon />
              {path.split("/").pop()}
            </span>
          ))}
          {parsed.references.map((reference) => (
            <span key={`reference-${reference}`} className="message-user-chip" title={reference}>
              <ChipReferenceIcon />
              {(reference.split(":")[0] ?? "").replace(/^#\d+\s*/, "")}
            </span>
          ))}
          {parsed.checklist.length ? (
            <span className="message-user-chip is-checklist" title={parsed.checklist.map((entry) => `${entry.isDone ? "✓" : "○"} ${entry.text}`).join("\n")}>
              <ChecklistChipIcon />
              {checklistChipLabel(parsed.checklist)}
            </span>
          ) : null}
          {parsed.snippets.map((snippet, index) => (
            <span key={`snippet-${index}`} className="message-user-chip" title={snippet.text.slice(0, SNIPPET_TIP_CHARS)}>
              <ChipTerminalIcon />
              {snippet.label}
            </span>
          ))}
        </div>
      ) : null}
      {isLong ? (
        <button type="button" className="message-more" data-expand-message={item.id} onClick={() => onToggleOpen(item.id, !isOpen)}>
          {isOpen ? "Ver menos" : "Ver todo"}
        </button>
      ) : null}
    </div>
  ) : (
    <div className="message-user is-empty" data-user-id={item.id} />
  );
  const message = thumbs ? (
    <div className="message-user-stack">
      {thumbs}
      {bubble}
    </div>
  ) : (
    bubble
  );
  const canFork = Boolean(onFork) && UUID_PREFIX.test(item.id);
  if (!checkpoint && !canFork) return message;
  return (
    <div className="message-user-row">
      {message}
      <div className="message-user-actions">
        {canFork ? (
          <button
            type="button"
            className="message-rewind"
            data-fork={item.id}
            title="Abre una sesión nueva con la conversación hasta antes de este pedido, para pedirlo distinto sin el intento anterior en el contexto"
            onClick={() => onFork?.(item.id, parsed.text)}
          >
            <ForkIcon />
            Bifurcar desde acá
          </button>
        ) : null}
        {checkpoint ? (
          <button
            type="button"
            className="message-rewind"
            data-rewind={checkpoint.id}
            data-rewind-text={item.id}
            title="Deja los archivos como estaban antes de este pedido y te devuelve el pedido al composer para corregirlo"
            onClick={() => onRewind?.(checkpoint.id, item.id, parsed.text)}
          >
            <RewindIcon />
            Editar desde acá
          </button>
        ) : null}
      </div>
    </div>
  );
});
