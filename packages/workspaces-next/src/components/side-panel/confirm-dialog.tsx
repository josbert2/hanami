import { type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";

interface ConfirmRequest {
  title: string;
  detail: ReactNode;
  confirmLabel: string;
  resolve: (isConfirmed: boolean) => void;
}

interface ConfirmState {
  request: ConfirmRequest | null;
}

const useConfirmStore = create<ConfirmState>(() => ({ request: null }));

// Every GitHub action waits for a dialog that says exactly what will happen (like the legacy confirmAction).
export const confirmAction = (options: Omit<ConfirmRequest, "resolve">) =>
  new Promise<boolean>((resolve) => {
    useConfirmStore.getState().request?.resolve(false);
    useConfirmStore.setState({ request: { ...options, resolve } });
  });

const finish = (isConfirmed: boolean) => {
  const { request } = useConfirmStore.getState();
  useConfirmStore.setState({ request: null });
  request?.resolve(isConfirmed);
};

export const ConfirmDialog = () => {
  const request = useConfirmStore((state) => state.request);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!request) return;
    dialogRef.current?.showModal();
    confirmRef.current?.focus();
  }, [request]);

  if (!request) return null;
  return createPortal(
    <dialog
      className="confirm-dialog"
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        finish(false);
      }}
    >
      <h2>{request.title}</h2>
      <div className="confirm-detail">{request.detail}</div>
      <div className="confirm-actions">
        <button type="button" className="confirm-cancel" onClick={() => finish(false)}>
          Cancelar
        </button>
        <button type="button" className="confirm-ok" ref={confirmRef} onClick={() => finish(true)}>
          {request.confirmLabel}
        </button>
      </div>
    </dialog>,
    document.body,
  );
};
