import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, IMAGES_MAX } from "./constants";
import type { AttachedImage, ImagePayload } from "./types";

const readAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error ?? new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(file);
  });

// Images for a request: from the button, pasted (Ctrl+V) or dropped. Thumbnails use object URLs, freed on removal.
export const useImageAttachments = (onRejected?: (reason: string) => void) => {
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [isDropping, setIsDropping] = useState(false);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url)), []);

  const add = async (files: Iterable<File>) => {
    const accepted = [...files].filter((file) => IMAGE_TYPES.includes(file.type));
    const tooBig = accepted.filter((file) => file.size > IMAGE_MAX_BYTES);
    if (tooBig.length) onRejected?.(`${tooBig.map((file) => file.name).join(", ")} pesa más de 8 MB`);
    const room = IMAGES_MAX - imagesRef.current.length;
    if (accepted.length > room) onRejected?.(`Hasta ${IMAGES_MAX} imágenes por pedido`);
    const chosen = accepted.filter((file) => file.size <= IMAGE_MAX_BYTES).slice(0, Math.max(0, room));
    const read = await Promise.all(chosen.map(async (file): Promise<AttachedImage> => ({ id: crypto.randomUUID(), name: file.name || "imagen", url: URL.createObjectURL(file), mediaType: file.type, data: await readAsBase64(file) })));
    if (read.length) setImages((current) => [...current, ...read].slice(0, IMAGES_MAX));
    return read.length;
  };
  const remove = (imageId: string) =>
    setImages((current) => {
      const gone = current.find((image) => image.id === imageId);
      if (gone) URL.revokeObjectURL(gone.url);
      return current.filter((image) => image.id !== imageId);
    });
  const clear = () =>
    setImages((current) => {
      current.forEach((image) => URL.revokeObjectURL(image.url));
      return [];
    });
  const payload = (): ImagePayload[] => images.map(({ mediaType, data }) => ({ mediaType, data }));

  const onPaste = (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files].filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault();
    void add(files);
  };
  const dropProps = {
    onDragOver: (event: DragEvent) => {
      if (![...event.dataTransfer.types].includes("Files")) return;
      event.preventDefault();
      setIsDropping(true);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDropping(false);
    },
    onDrop: (event: DragEvent) => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      setIsDropping(false);
      void add(event.dataTransfer.files);
    },
  };

  return { images, add, remove, clear, payload, onPaste, dropProps, isDropping };
};
