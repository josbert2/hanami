import { applyStudio, discardStudio, setDemoOpen } from "./states-store";
import { FullscreenIcon } from "./studio-icons";
import { changesLabel } from "./utils/studio-changes";

export const StudioBar = ({ changes }: { changes: number }) => (
  <div className="st-bar">
    <p className="st-bar-lead">Elige cómo se ve cada estado de una corrida. La vista previa cambia al instante; «Aplicar» lo lleva a la app.</p>
    <button type="button" className="st-btn is-quiet" data-st-fullscreen="" onClick={() => setDemoOpen(true)}>
      <FullscreenIcon />
      Ver en pantalla completa
    </button>
    <div className="st-draft" data-count={changes} aria-live="polite">
      <span>{changesLabel(changes)}</span>
      <button type="button" className="st-btn is-ghost" data-st-discard="" disabled={!changes} onClick={discardStudio}>
        Descartar
      </button>
      <button type="button" className="st-btn is-primary" data-st-apply="" disabled={!changes} onClick={applyStudio}>
        Aplicar
      </button>
    </div>
  </div>
);
