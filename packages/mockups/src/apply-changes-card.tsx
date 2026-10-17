import type { MockupVersion } from "./types";
import { relativeTime } from "./time";

// Left column, once a mockup went to code: the changes made to it since (each saved version's reason), with one button
// that sends just those to the session that implemented it.
export const ApplyChangesCard = ({ changes, isSending, isBusy, onApply }: { changes: MockupVersion[]; isSending: boolean; isBusy: boolean; onApply: () => void }) => (
  <section className="float side-card apply-card" aria-label="Cambios para el código">
    <div className="drawer-head">
      <span>Cambios para el código</span>
      <em>{changes.length}</em>
    </div>
    <ol className="apply-list">
      {changes.map((change) => (
        <li key={change.version} title={change.reason}>
          <span>{change.reason || `Versión ${change.version}`}</span>
          <time>{relativeTime(change.savedAt)}</time>
        </li>
      ))}
    </ol>
    <button type="button" className="btn primary apply-btn" disabled={isSending || isBusy} onClick={onApply}>
      {isSending ? "Enviando…" : isBusy ? "Espera que termine el cambio" : "Aplicar al código"}
    </button>
  </section>
);
