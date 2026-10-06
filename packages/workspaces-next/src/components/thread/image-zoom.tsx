import { useEffect } from "react";
import { createPortal } from "react-dom";

interface ImageZoomProps {
  source: string | null;
  onClose: () => void;
}

// The legacy lightbox for an image in a message: a click anywhere or Escape closes it.
export const ImageZoom = ({ source, onClose }: ImageZoomProps) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="feature-zoom" hidden={!source} onClick={onClose}>
      <img alt="" src={source ?? undefined} />
    </div>,
    document.body,
  );
};
