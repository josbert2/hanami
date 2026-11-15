import { CloseX } from "@/components/icons/close-x";
import { type ChangeEvent, useRef, useState } from "react";
import type { EdgeNote, NoteImage } from "@/components/edgenotes/edgenotes-types";
import { uploadFile } from "@/components/composer/utils/upload-file";
import { notify } from "@/components/notify/notify";

const imageUrl = (image: NoteImage) => `/api/attachments/${encodeURIComponent(image.path.split("/").pop() ?? image.name)}/file`;

interface NoteImagesProps {
  note: EdgeNote;
  isDone: boolean;
  onChange: (images: NoteImage[]) => void;
}

export const uploadNoteImage = (file: File) =>
  new Promise<NoteImage>((resolve, reject) => {
    uploadFile(file, { onProgress: () => {}, onDone: (path) => resolve({ name: file.name || "imagen", path }), onError: () => reject(new Error("upload")) });
  });

// The note's images: thumbnails under the text, «Adjuntar imagen» to pick them (pasting or dropping on the note works
// too, see NoteDetail). A click opens the image whole in a new tab.
export const NoteImages = ({ note, isDone, onChange }: NoteImagesProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const images = note.images ?? [];

  const addFiles = async (files: File[]) => {
    const picked = files.filter((file) => file.type.startsWith("image/"));
    if (!picked.length) return;
    setUploading((count) => count + picked.length);
    const done = await Promise.allSettled(picked.map(uploadNoteImage));
    setUploading((count) => count - picked.length);
    const added = done.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    if (added.length < picked.length) notify({ kind: "error", title: "No pude subir una imagen", body: "Revisa que Workspaces esté levantado y prueba otra vez." });
    if (added.length) onChange([...(note.images ?? []), ...added]);
  };

  if (!images.length && isDone) return null;
  return (
    <div className="nv-images">
      {images.map((image, index) => (
        <figure key={image.path} className="nv-image">
          <a href={imageUrl(image)} target="_blank" rel="noreferrer" title={image.name}>
            <img src={imageUrl(image)} alt={image.name} loading="lazy" />
          </a>
          {isDone ? null : (
            <button type="button" className="nv-image-x" aria-label={`Quitar ${image.name}`} onClick={() => onChange(images.filter((_, at) => at !== index))}>
              <CloseX />
            </button>
          )}
        </figure>
      ))}
      {Array.from({ length: uploading }, (_, index) => (
        <span key={`up-${index}`} className="nv-image is-uploading" aria-label="Subiendo imagen" />
      ))}
      {isDone ? null : (
        <>
          <button type="button" className="nv-image-add" onClick={() => inputRef.current?.click()}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </svg>
            Adjuntar imagen
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              void addFiles([...(event.target.files ?? [])]);
              event.target.value = "";
            }}
          />
        </>
      )}
      <NoteImagesDropHint />
    </div>
  );
};

const NoteImagesDropHint = () => <span className="nv-images-hint">También puedes pegar o soltar una imagen en la nota.</span>;
