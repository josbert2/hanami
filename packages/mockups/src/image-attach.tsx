import { useRef } from "react";
import { IMAGE_TYPES, IMAGES_MAX } from "./constants";
import type { AttachedImage } from "./types";

// The paperclip button: opens the file picker for images.
export const AttachButton = ({ onFiles, count }: { onFiles: (files: FileList) => void; count: number }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="attach-button" aria-label="Adjuntar imágenes" title={count >= IMAGES_MAX ? `Hasta ${IMAGES_MAX} imágenes` : "Adjuntar imágenes (también puedes pegarlas o arrastrarlas)"} disabled={count >= IMAGES_MAX} onClick={() => inputRef.current?.click()}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );
};

// The attached images as thumbnails, each with its ×.
export const ImageStrip = ({ images, onRemove }: { images: AttachedImage[]; onRemove: (imageId: string) => void }) =>
  images.length ? (
    <ul className="image-strip" aria-label="Imágenes adjuntas">
      {images.map((image) => (
        <li key={image.id}>
          <img src={image.url} alt={image.name} />
          <button type="button" aria-label={`Quitar ${image.name}`} onClick={() => onRemove(image.id)}>
            ×
          </button>
        </li>
      ))}
    </ul>
  ) : null;
