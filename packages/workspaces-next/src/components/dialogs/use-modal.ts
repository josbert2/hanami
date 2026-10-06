import { type RefObject, useEffect } from "react";

// A <dialog> opened with showModal() (top layer, Escape closes it) that mirrors a store flag both ways.
export const useModal = (dialogRef: RefObject<HTMLDialogElement | null>, isOpen: boolean, onClose: () => void) => {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [dialogRef, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, [dialogRef, onClose]);
};
