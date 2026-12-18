import { CloseX } from "@/components/icons/close-x";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  ATTACHMENT_TITLE_CHARS,
  FILE_EXTENSION_CHARS,
  PASTE_PREVIEW_LINE_CHARS,
  PASTE_PREVIEW_LINES,
  PASTE_THOUSAND_CHARS,
  QUOTE_PREVIEW_CHARS,
  UPLOAD_RING_LENGTH_PX,
} from "./composer-constants";
import { FileSheetIcon, QuoteIcon } from "./composer-icons";
import { useComposerStore } from "./composer-store";
import type { ComposerAttachment, FileAttachment, PasteAttachment, QuoteAttachment, ReferenceAttachment } from "./composer-types";
import { fileKindColor } from "./utils/file-kind-color";

interface RemoveButtonProps {
  attachmentId: string;
  label: string;
}

// The chip leaves before it's removed: it fades and shrinks (opacity and transform only, so it holds 60 fps under the
// glass composer). Then the store drops it and the chips after it slide over from where they were (FLIP, transform
// only). With motion off the exit lasts 0 s and it goes at once.
const removeWithExit = (button: HTMLElement, attachmentId: string) => {
  const remove = () => useComposerStore.getState().removeAttachment(attachmentId);
  const card = button.closest<HTMLElement>(".attachment");
  if (!card || card.classList.contains("is-leaving")) return remove();
  card.classList.add("is-leaving");
  const slideSiblings = () => {
    const siblings = [...(card.parentElement?.querySelectorAll<HTMLElement>(".attachment:not(.is-leaving)") ?? [])];
    const before = new Map(siblings.map((sibling) => [sibling, sibling.getBoundingClientRect().left]));
    remove();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    requestAnimationFrame(() => {
      for (const [sibling, left] of before) {
        const dx = left - sibling.getBoundingClientRect().left;
        if (sibling.isConnected && Math.abs(dx) > 1) sibling.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
    });
  };
  const exits = card.getAnimations();
  if (!exits.length) return slideSiblings();
  void Promise.all(exits.map((animation) => animation.finished)).then(slideSiblings, slideSiblings);
};

const RemoveButton = ({ attachmentId, label }: RemoveButtonProps) => (
  <button type="button" className="attachment-remove" data-remove-attachment={attachmentId} aria-label={label} onClick={(event) => removeWithExit(event.currentTarget, attachmentId)}>
    <CloseX />
  </button>
);

// The thumbnail waits on a shimmering placeholder and fades in once the image has decoded, so a big image never pops in
// half-drawn. A broken one keeps the still placeholder.
const ThumbImage = ({ src, alt }: { src: string; alt: string }) => {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = imageRef.current;
    setState(image?.complete && image.naturalWidth > 0 ? "loaded" : "loading");
  }, [src]);
  return <img ref={imageRef} src={src} alt={alt} width={40} height={40} decoding="async" data-state={state} onLoad={() => setState("loaded")} onError={() => setState("failed")} />;
};

const PasteCard = ({ attachment }: { attachment: PasteAttachment }) => {
  const previewLines = attachment.text.split("\n").filter((line) => line.trim()).slice(0, PASTE_PREVIEW_LINES);
  const size = attachment.text.length >= PASTE_THOUSAND_CHARS ? `${(attachment.text.length / PASTE_THOUSAND_CHARS).toFixed(1).replace(".", ",")} k caracteres` : `${attachment.text.length} caracteres`;
  return (
    <div className="attachment is-paste" data-attachment={attachment.id} title={attachment.text.slice(0, ATTACHMENT_TITLE_CHARS)}>
      <span className="paste-sheet" aria-hidden="true" title={previewLines.map((line) => line.trim().slice(0, PASTE_PREVIEW_LINE_CHARS)).join("\n")}>
        {"{ }"}
      </span>
      <span className="attachment-text">
        <b>Pegado</b>
        <small>
          {attachment.lines} {attachment.lines === 1 ? "línea" : "líneas"} · {size}
        </small>
      </span>
      <RemoveButton attachmentId={attachment.id} label="Quitar texto pegado" />
    </div>
  );
};

const QuoteCard = ({ attachment }: { attachment: QuoteAttachment }) => (
  <div className="attachment is-paste is-quote" data-attachment={attachment.id} title={attachment.text.slice(0, ATTACHMENT_TITLE_CHARS)}>
    <span className="quote-mark" aria-hidden="true">
      <QuoteIcon sizePx={15} />
    </span>
    <span className="attachment-text">
      <b>Cita</b>
      <small>{attachment.source?.label ?? attachment.text.replace(/\s+/g, " ").slice(0, QUOTE_PREVIEW_CHARS)}</small>
    </span>
    <RemoveButton attachmentId={attachment.id} label="Quitar cita" />
  </div>
);

const ReferenceCard = ({ attachment }: { attachment: ReferenceAttachment }) => (
  <div className="attachment is-image is-reference" data-attachment={attachment.id} title={`Referencia: ${attachment.reference.app} · ${attachment.reference.title}`}>
    <span className="attachment-thumb">
      <ThumbImage src={attachment.reference.thumbUrl} alt={attachment.reference.app} />
      <span className="reference-tag">{attachment.reference.app}</span>
    </span>
    <span className="attachment-text">
      <b>Referencia</b>
      <small>{attachment.reference.title}</small>
    </span>
    <RemoveButton attachmentId={attachment.id} label="Quitar referencia" />
  </div>
);

const UploadRing = ({ progress }: { progress: number }) => (
  <span className="attachment-progress" aria-label={`Subiendo ${progress}%`}>
    <svg viewBox="0 0 22 22" width="22" height="22">
      <circle cx="11" cy="11" r="9" className="ring-track"></circle>
      <circle cx="11" cy="11" r="9" className="ring-fill" style={{ strokeDasharray: UPLOAD_RING_LENGTH_PX, strokeDashoffset: UPLOAD_RING_LENGTH_PX * (1 - progress / 100) }}></circle>
    </svg>
    <b>{progress}%</b>
  </span>
);

const FileCard = ({ attachment }: { attachment: FileAttachment }) => {
  const stateClass = attachment.status === "uploading" ? " is-uploading" : attachment.status === "error" ? " is-error" : "";
  const ring = attachment.status === "uploading" ? <UploadRing progress={attachment.progress} /> : null;
  const remove = <RemoveButton attachmentId={attachment.id} label={`Quitar ${attachment.name}`} />;
  const extension = (attachment.name.split(".").pop() ?? "").slice(0, FILE_EXTENSION_CHARS).toUpperCase();
  const meta = attachment.status === "uploading" ? `Subiendo ${attachment.progress}%` : attachment.status === "error" ? "No se pudo subir" : extension || "Archivo";
  const text = (
    <span className="attachment-text">
      <b>{attachment.name}</b>
      <small>{meta}</small>
    </span>
  );
  if (attachment.isImage) {
    return (
      <div className={`attachment is-image${stateClass}`} data-attachment={attachment.id} title={attachment.name}>
        <span className="attachment-thumb" data-feature-zoom={attachment.status === "uploading" ? undefined : attachment.url}>
          <ThumbImage src={attachment.url} alt={attachment.name} />
          {ring}
        </span>
        {text}
        {remove}
      </div>
    );
  }
  return (
    <div className={`attachment is-file${stateClass}`} data-attachment={attachment.id} title={attachment.name} style={{ "--kind": fileKindColor(attachment.name) }}>
      <span className="attachment-icon">
        <FileSheetIcon />
        {extension ? <i>{extension}</i> : null}
      </span>
      {ring}
      {text}
      {remove}
    </div>
  );
};

const AttachmentCard = ({ attachment }: { attachment: ComposerAttachment }) => {
  if (attachment.kind === "paste") return <PasteCard attachment={attachment} />;
  if (attachment.kind === "quote") return <QuoteCard attachment={attachment} />;
  if (attachment.kind === "reference") return <ReferenceCard attachment={attachment} />;
  return <FileCard attachment={attachment} />;
};

export const AttachmentList = () => {
  const { attachments, uploadWaitPulse } = useComposerStore(useShallow((state) => ({ attachments: state.attachments, uploadWaitPulse: state.uploadWaitPulse })));
  const containerRef = useRef<HTMLDivElement>(null);

  // Sending waits for uploads: the row blinks (class re-added after a reflow) so it's clear why nothing went out.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !uploadWaitPulse) return;
    container.classList.remove("is-waiting");
    void container.offsetWidth;
    container.classList.add("is-waiting");
  }, [uploadWaitPulse]);

  return (
    <div className="attachments" id="attachments" ref={containerRef} hidden={!attachments.length} data-zoom-gallery={attachments.flatMap((attachment) => (attachment.kind === "file" && attachment.isImage ? [attachment.url] : [])).join("\n")}>
      {attachments.map((attachment) => (
        <AttachmentCard key={attachment.id} attachment={attachment} />
      ))}
    </div>
  );
};
