import { type ReactNode, useEffect, useRef } from "react";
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

export const confirmAction = ({ title, detail, confirmLabel }: Omit<ConfirmRequest, "resolve">) =>
  new Promise<boolean>((resolve) =>
    useConfirmStore.setState({ request: { title, detail, confirmLabel, resolve } }),
  );

const ConfirmModal = ({ request }: { request: ConfirmRequest }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
    okRef.current?.focus();
  }, []);
  const finish = (isConfirmed: boolean) => {
    dialogRef.current?.close();
    useConfirmStore.setState({ request: null });
    request.resolve(isConfirmed);
  };
  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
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
        <button type="button" className="confirm-ok" ref={okRef} onClick={() => finish(true)}>
          {request.confirmLabel}
        </button>
      </div>
    </dialog>
  );
};

export const ConfirmHost = () => {
  const request = useConfirmStore((state) => state.request);
  return request ? <ConfirmModal request={request} /> : null;
};
