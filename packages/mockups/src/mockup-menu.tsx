import { useState } from "react";
import { deleteMockupForever, setMockupArchived } from "./api";
import { api } from "./api";
import { Popover, usePopover } from "./popover";

interface MockupMenuProps {
  mockupId: string;
  title: string;
  isArchived?: boolean;
  className?: string;
  /** After archiving, restoring or deleting: reload the list and leave the mockup if it was open. */
  onChanged: (change: "archived" | "restored" | "deleted") => void;
  onError: (text: string) => void;
  /** A message that is not an error (the mockup went to Referencias). */
  onNotice?: (text: string) => void;
}

// «⋯» on a mockup: archive it (out of the lists, back from «Archivados») or delete it, which moves its folder to the
// trash next to the mockups after asking once.
export const MockupMenu = ({ mockupId, title, isArchived = false, className, onChanged, onError, onNotice }: MockupMenuProps) => {
  const control = usePopover();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, change: "archived" | "restored" | "deleted") => {
    setIsBusy(true);
    try {
      await action();
      control.close(false);
      onChanged(change);
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo hacer");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <button
        ref={control.triggerRef}
        type="button"
        className={className ? `mockup-menu-trigger ${className}` : "mockup-menu-trigger"}
        aria-label={`Opciones de «${title}»`}
        aria-expanded={control.isOpen}
        aria-controls={control.panelId}
        onClick={(event) => {
          event.stopPropagation();
          setIsConfirming(false);
          control.toggle();
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <circle cx="5" cy="12" r="1.4" />
          <circle cx="12" cy="12" r="1.4" />
          <circle cx="19" cy="12" r="1.4" />
        </svg>
      </button>
      <Popover control={control} label="Opciones del mockup" align="end" className="popover-mockup-menu">
        {isConfirming ? (
          <div className="mockup-menu-confirm">
            <b>¿Eliminar este mockup?</b>
            <p>Se mueve a la papelera con sus versiones. «{title}»</p>
            <div className="mockup-menu-actions">
              <button type="button" className="btn ghost" onClick={() => setIsConfirming(false)}>
                Cancelar
              </button>
              <button type="button" className="btn danger" disabled={isBusy} autoFocus onClick={() => void run(() => deleteMockupForever(mockupId), "deleted")}>
                {isBusy ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" className="mockup-menu-item" disabled={isBusy} onClick={() => void run(() => setMockupArchived(mockupId, !isArchived), isArchived ? "restored" : "archived")}>
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <rect x="3" y="4" width="18" height="5" rx="1.5" />
                <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
              </svg>
              {isArchived ? "Sacar del archivo" : "Archivar"}
            </button>
            <button
              type="button"
              className="mockup-menu-item"
              disabled={isBusy}
              onClick={() => {
                control.close(false);
                api("/referencias/extraer", { method: "POST", body: { mockupIds: [mockupId] } })
                  .then(() => onNotice?.("Extrayendo sus variantes y estados a Referencias (toma un minuto)"))
                  .catch((error: unknown) => onError(error instanceof Error ? error.message : "No se pudo agregar"));
              }}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16l-8-4-8 4Z" />
              </svg>
              Agregar a referencias
            </button>
            <button type="button" className="mockup-menu-item is-danger" onClick={() => setIsConfirming(true)}>
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
              </svg>
              Eliminar…
            </button>
          </>
        )}
      </Popover>
    </>
  );
};
