import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Skeleton } from "skullet/react";
import { relativeTime } from "@/components/composer/utils/relative-time";
import type { Attachment } from "@/components/views/attachments/attachments-types";
import { attachmentFileUrl } from "@/components/views/attachments/utils/attachment-file-url";
import { formatBytes } from "@/components/views/attachments/utils/format-bytes";
import { fileTitle } from "./espacio-file-menu";

// El visor de Espacio: abre el archivo encima de todo, sobre negro, con su barra de acciones abajo (como el de ChatGPT).
// Imágenes, PDF, video, audio, texto y código, y sitios HTML en un iframe sin scripts. Flechas para pasar, Esc cierra.

type Mode = "image" | "pdf" | "video" | "audio" | "html" | "text" | "other";

const TEXT = new Set(["txt", "md", "json", "csv", "ts", "tsx", "js", "jsx", "mjs", "css", "scss", "py", "sh", "yml", "yaml", "toml", "xml", "sql", "env", "log", "go", "rs", "php", "rb", "java", "kt", "swift", "c", "cpp", "h", "ini", "conf"]);
const VIDEO = new Set(["mp4", "webm", "mov"]);
const AUDIO = new Set(["mp3", "wav", "ogg", "m4a"]);
const MAX_TEXT_BYTES = 2 * 1024 * 1024;

const modeOf = (item: Attachment): Mode => {
  const extension = item.extension.toLowerCase();
  if (item.kind === "image") return "image";
  if (item.kind === "pdf") return "pdf";
  if (VIDEO.has(extension)) return "video";
  if (AUDIO.has(extension)) return "audio";
  if (extension === "html" || extension === "htm") return "html";
  if (TEXT.has(extension) && item.size <= MAX_TEXT_BYTES) return "text";
  return "other";
};

// Iconsax outline.
const ICONS = {
  close: "m7 7 10 10M17 7 7 17",
  prev: "M15 19.92 8.48 13.4c-.77-.77-.77-2.03 0-2.8L15 4.08",
  next: "m8.91 19.92 6.52-6.52c.77-.77.77-2.03 0-2.8L8.91 4.08",
  download: "M9 11v6l2-2M9 17l-2-2M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8Z",
  share: "M16.44 8.9c3.6.31 5.07 2.16 5.07 6.21v.13c0 4.47-1.79 6.26-6.26 6.26H8.74c-4.47 0-6.26-1.79-6.26-6.26v-.13c0-4.02 1.45-5.87 4.99-6.2M12 15V3.62M15.35 5.85 12 2.5 8.65 5.85",
  tab: "M13 11 21.2 2.8M22 6.8V2h-4.8M11 2H9C4 2 2 4 2 9v6c0 5 2 7 7 7h6c5 0 7-2 7-7v-2",
  copy: "M16 12.9v4.2c0 3.5-1.4 4.9-4.9 4.9H6.9C3.4 22 2 20.6 2 17.1v-4.2C2 9.4 3.4 8 6.9 8h4.2c3.5 0 4.9 1.4 4.9 4.9ZM22 6.9v4.2c0 3.5-1.4 4.9-4.9 4.9H16v-3.1C16 9.4 14.6 8 11.1 8H8V6.9C8 3.4 9.4 2 12.9 2h4.2C20.6 2 22 3.4 22 6.9Z",
  trash: "M21 5.98c-3.33-.33-6.68-.5-10.02-.5-1.98 0-3.96.1-5.94.3L3 5.98M8.5 4.97l.22-1.31C8.88 2.71 9 2 10.69 2h2.62c1.69 0 1.82.75 1.97 1.67l.22 1.3M18.85 9.14l-.65 10.07C18.09 20.78 18 22 15.21 22H8.79C6 22 5.91 20.78 5.8 19.21L5.15 9.14",
};

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);

// La imagen grande: mientras baja, un bloque con brillo del tamaño aproximado; después entra con un fundido.
const ViewerImage = ({ src, alt }: { src: string; alt: string }) => {
  const [isReady, setIsReady] = useState(false);
  return (
    <>
      {isReady ? null : <span className="esp-shimmer esp-viewer-placeholder" aria-hidden="true" />}
      <img
        className="esp-viewer-image"
        data-ready={isReady || undefined}
        src={src}
        alt={alt}
        onLoad={() => setIsReady(true)}
        onError={() => setIsReady(true)}
        ref={(image) => {
          if (image?.complete && image.naturalWidth && !isReady) setIsReady(true);
        }}
      />
    </>
  );
};

const SAMPLE_TEXT = Array.from({ length: 14 }, (_, index) => "const muestra = cargarArchivo(ruta, opciones);".slice(0, 18 + ((index * 13) % 30))).join("\n");

const TextPreview = ({ item }: { item: Attachment }) => {
  const text = useQuery({ queryKey: ["espacio", "texto", item.name], queryFn: ({ signal }) => fetch(attachmentFileUrl(item), { signal }).then((answer) => (answer.ok ? answer.text() : Promise.reject(new Error("No se pudo leer")))), staleTime: 60_000 });
  if (text.isError) return <p className="esp-viewer-note">No se pudo leer el archivo.</p>;
  return (
    <Skeleton id="espacio-texto" label="Cargando archivo" data={text.data} sample={SAMPLE_TEXT}>
      {(content) => <pre className="esp-viewer-text">{content}</pre>}
    </Skeleton>
  );
};

export const EspacioViewer = ({
  item,
  list,
  onClose,
  onMove,
  onShare,
  onDownload,
  onDelete,
}: {
  item: Attachment;
  list: Attachment[];
  onClose: () => void;
  onMove: (item: Attachment) => void;
  onShare: (item: Attachment) => void;
  onDownload: (item: Attachment) => void;
  onDelete: (item: Attachment) => void;
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const index = list.findIndex((entry) => entry.name === item.name);
  const previous = index > 0 ? list[index - 1] : undefined;
  const next = index >= 0 && index < list.length - 1 ? list[index + 1] : undefined;
  const mode = modeOf(item);
  const url = attachmentFileUrl(item);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) return;
      if (event.key === "ArrowLeft" && previous) onMove(previous);
      if (event.key === "ArrowRight" && next) onMove(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previous, next, onMove]);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="esp-viewer"
      aria-label={fileTitle(item)}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="esp-viewer-top">
        <span className="esp-viewer-name">
          <b>{fileTitle(item)}</b>
          <small>
            {relativeTime(item.at)} · {formatBytes(item.size)}
            {list.length > 1 && index >= 0 ? ` · ${index + 1} de ${list.length}` : ""}
          </small>
        </span>
        <button type="button" className="esp-viewer-icon" aria-label="Cerrar" onClick={onClose}>
          <Icon path={ICONS.close} />
        </button>
      </header>

      <div className="esp-viewer-stage" onClick={(event) => event.target === event.currentTarget && onClose()}>
        {previous ? (
          <button type="button" className="esp-viewer-nav is-prev" aria-label="Anterior" onClick={() => onMove(previous)}>
            <Icon path={ICONS.prev} />
          </button>
        ) : null}
        {mode === "image" ? <ViewerImage key={item.name} src={url} alt={fileTitle(item)} /> : null}
        {mode === "pdf" ? <iframe key={item.name} className="esp-viewer-frame" src={url} title={fileTitle(item)} /> : null}
        {mode === "html" ? <iframe key={item.name} className="esp-viewer-frame is-site" src={url} title={fileTitle(item)} sandbox="" /> : null}
        {mode === "video" ? <video key={item.name} className="esp-viewer-image" src={url} controls autoPlay /> : null}
        {mode === "audio" ? (
          <div className="esp-viewer-card">
            <b>{fileTitle(item)}</b>
            <audio key={item.name} src={url} controls autoPlay />
          </div>
        ) : null}
        {mode === "text" ? <TextPreview key={item.name} item={item} /> : null}
        {mode === "other" ? (
          <div className="esp-viewer-card">
            <span className="esp-viewer-ext">{item.extension.slice(0, 5).toUpperCase() || "?"}</span>
            <b>{fileTitle(item)}</b>
            <small>No hay vista previa para este tipo de archivo.</small>
            <button type="button" className="esp-viewer-primary" onClick={() => onDownload(item)}>
              Descargar
            </button>
          </div>
        ) : null}
        {next ? (
          <button type="button" className="esp-viewer-nav is-next" aria-label="Siguiente" onClick={() => onMove(next)}>
            <Icon path={ICONS.next} />
          </button>
        ) : null}
      </div>

      <div className="esp-viewer-bar" role="toolbar" aria-label="Acciones del archivo">
        <button type="button" onClick={() => onDownload(item)}>
          <Icon path={ICONS.download} />
          Descargar
        </button>
        <button type="button" onClick={() => onShare(item)}>
          <Icon path={ICONS.share} />
          Compartir
        </button>
        <button type="button" onClick={() => void navigator.clipboard.writeText(item.path)}>
          <Icon path={ICONS.copy} />
          Copiar ruta
        </button>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <Icon path={ICONS.tab} />
          Abrir en pestaña
        </a>
        <button type="button" className="is-danger" onClick={() => onDelete(item)}>
          <Icon path={ICONS.trash} />
          Borrar
        </button>
      </div>
    </dialog>,
    document.body,
  );
};
