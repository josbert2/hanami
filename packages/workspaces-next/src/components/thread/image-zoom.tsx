import { type MouseEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftIcon, CloseIcon, OpenOutIcon } from "@/components/bots/bot-icons";
import "@/styles/image-lightbox.css";

interface Gallery {
  sources: string[];
  index: number;
}

// Las imágenes de un mismo grupo (las de un mensaje, los adjuntos del composer) van en data-zoom-gallery, una por
// línea: así el visor pasa entre ellas aunque el mensaje muestre solo las primeras.
const galleryOf = (target: HTMLElement): Gallery => {
  const source = target.dataset.featureZoom ?? "";
  const list = target.closest<HTMLElement>("[data-zoom-gallery]")?.dataset.zoomGallery?.split("\n").filter(Boolean) ?? [];
  const index = list.indexOf(source);
  return index === -1 ? { sources: [source], index: 0 } : { sources: list, index };
};

// El nombre del archivo, solo si la URL lo trae (las de los mensajes terminan en /image, sin nombre).
const nameOf = (source: string) => {
  if (source.startsWith("data:") || source.startsWith("blob:")) return "";
  try {
    const name = decodeURIComponent(new URL(source, window.location.href).pathname.split("/").pop() ?? "");
    return /\.[a-z0-9]{2,5}$/i.test(name) ? name : "";
  } catch {
    return "";
  }
};

// Las capturas chicas se agrandan hasta el doble (sin pasarse de la pantalla) para que se lean.
const MAX_UPSCALE = 2;
const fitSmall = (image: HTMLImageElement) => {
  const stage = image.parentElement;
  if (!stage || !image.naturalWidth) return;
  const scale = Math.min(MAX_UPSCALE, stage.clientWidth / image.naturalWidth, stage.clientHeight / image.naturalHeight);
  image.style.width = scale > 1 ? `${Math.round(image.naturalWidth * scale)}px` : "";
};

// Visor de imágenes de toda la app: cualquier elemento con data-feature-zoom lo abre (imágenes de los mensajes,
// adjuntos del composer, capturas). Flechas o ← → para pasar, clic en la imagen para verla a tamaño real, Esc o clic
// afuera para cerrar. Es un <dialog> modal: queda encima de todo y guarda el foco.
export const ImageZoom = () => {
  const [gallery, setGallery] = useState<Gallery | null>(null);
  const [isFull, setFull] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onClick = (event: globalThis.MouseEvent) => {
      if (!(event.target instanceof Element) || dialogRef.current?.contains(event.target)) return;
      const trigger = event.target.closest<HTMLElement>("[data-feature-zoom]");
      if (!trigger?.dataset.featureZoom) return;
      event.preventDefault();
      event.stopPropagation();
      setFull(false);
      setGallery(galleryOf(trigger));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (gallery && !dialog.open) dialog.showModal();
    if (!gallery && dialog.open) dialog.close();
  }, [gallery]);

  const close = () => setGallery(null);
  const go = (step: number) => {
    setFull(false);
    setGallery((current) => (current ? { ...current, index: (current.index + step + current.sources.length) % current.sources.length } : current));
  };
  const source = gallery?.sources[gallery.index] ?? "";
  const hasMany = (gallery?.sources.length ?? 0) > 1;
  const name = nameOf(source);
  const onBackdrop = (event: MouseEvent) => {
    if (event.target === event.currentTarget) close();
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-label="Imagen"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (!hasMany) return;
        if (event.key === "ArrowLeft") go(-1);
        if (event.key === "ArrowRight") go(1);
      }}
      onClick={onBackdrop}
    >
      {gallery ? (
        <>
          <div className="lightbox-bar">
            <span className="lightbox-title">
              {hasMany ? <b>{`${gallery.index + 1} de ${gallery.sources.length}`}</b> : null}
              {name ? <span title={name}>{name}</span> : null}
            </span>
            <a className="lightbox-btn" href={source} target="_blank" rel="noreferrer" aria-label="Abrir en otra pestaña" title="Abrir en otra pestaña">
              <OpenOutIcon />
            </a>
            <button type="button" className="lightbox-btn" onClick={close} aria-label="Cerrar" title="Cerrar (Esc)">
              <CloseIcon />
            </button>
          </div>
          <div className={`lightbox-stage${isFull ? " is-full" : ""}`} onClick={onBackdrop}>
            <img key={source} src={source} alt={name || "Imagen"} onLoad={(event) => fitSmall(event.currentTarget)} onClick={() => setFull(!isFull)} />
          </div>
          {hasMany ? (
            <>
              <button type="button" className="lightbox-nav is-prev" onClick={() => go(-1)} aria-label="Imagen anterior">
                <ArrowLeftIcon />
              </button>
              <button type="button" className="lightbox-nav is-next" onClick={() => go(1)} aria-label="Imagen siguiente">
                <ArrowLeftIcon />
              </button>
              <div className="lightbox-thumbs">
                {gallery.sources.map((thumb, index) => (
                  <button
                    key={thumb}
                    type="button"
                    className={index === gallery.index ? "is-current" : undefined}
                    onClick={() => {
                      setFull(false);
                      setGallery({ ...gallery, index });
                    }}
                    aria-label={`Imagen ${index + 1}`}
                    aria-current={index === gallery.index}
                  >
                    <img src={thumb} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </dialog>,
    document.body,
  );
};
