import { type DragEvent, useRef, useState } from "react";

// La zona para soltar archivos de Espacio: una tarjeta grande arriba de la lista y, mientras arrastras archivos sobre
// la vista, la misma zona tapa todo el panel. Los archivos se suben con useEspacioUpload (a la carpeta abierta, si hay).

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

// Iconsax outline.
const UPLOAD = "M9 17v-6l-2 2M9 11l2 2M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8Z";

const Sheets = () => (
  <span className="esp-drop-art" aria-hidden="true">
    <i className="is-pdf">PDF</i>
    <i className="is-img" />
    <i className="is-xls">XLS</i>
  </span>
);

export const useEspacioDrop = (onFiles: (files: FileList) => void) => {
  const depth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const handlers = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      setIsDragging(true);
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setIsDragging(false);
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current = 0;
      setIsDragging(false);
      if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files);
    },
  };
  return { isDragging, handlers };
};

export const EspacioDropZone = ({
  folder,
  isDragging,
  progress,
  onPick,
}: {
  folder: string | null;
  isDragging: boolean;
  progress: { done: number; total: number } | null;
  onPick: (files: FileList) => void;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const where = folder ? `a «${folder}»` : "a Espacio";
  return (
    <>
      <div className="esp-drop" data-busy={progress ? true : undefined}>
        <Sheets />
        <div className="esp-drop-text">
          {progress ? (
            <>
              <b>
                Subiendo {progress.done + 1} de {progress.total}…
              </b>
              <span className="esp-drop-progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
                <i style={{ transform: `scaleX(${(progress.done + 0.5) / progress.total})` }} />
              </span>
            </>
          ) : (
            <>
              <b>Arrastra archivos {where}</b>
              <small>Imágenes, PDF, hojas de cálculo, sitios… hasta 50 MB cada uno.</small>
            </>
          )}
        </div>
        <button type="button" className="esp-drop-pick" disabled={Boolean(progress)} onClick={() => inputRef.current?.click()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={UPLOAD} />
          </svg>
          Elegir archivos
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            if (event.target.files?.length) onPick(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      <div className="esp-drop-overlay" data-open={isDragging || undefined} aria-hidden={!isDragging}>
        <div className="esp-drop-overlay-card">
          <Sheets />
          <b>Suelta para subir {where}</b>
          <small>Se guardan junto a tus adjuntos.</small>
        </div>
      </div>
    </>
  );
};
