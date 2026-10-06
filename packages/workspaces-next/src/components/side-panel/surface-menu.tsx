import { Fragment } from "react";
import { useSidePanelStore } from "./side-panel-store";
import { SURFACE_OPTIONS } from "./surface-options";

const ChevronIcon = () => (
  <svg className="surface-chevron" viewBox="0 0 24 24" width="12" height="12">
    <path d="m6 9 6 6 6-6"></path>
  </svg>
);

export const SurfaceMenu = () => {
  const setSurface = useSidePanelStore((state) => state.setSurface);
  return (
    <div className="surface-menu" id="surface-menu">
      <h2>Abrir una superficie</h2>
      <div className="surface-list" role="menu">
        {SURFACE_OPTIONS.map((option, index) => {
          const surface = option.surface;
          const isFirstOcio = option.isOcio && !SURFACE_OPTIONS[index - 1]?.isOcio;
          return (
            <Fragment key={option.label}>
              {isFirstOcio ? <p className="surface-menu-group">Ocio</p> : null}
              <button
                type="button"
                role="menuitem"
                data-surface-open={surface ?? undefined}
                disabled={!surface}
                title={surface ? undefined : "Pronto"}
                onClick={surface ? () => setSurface(surface) : undefined}
              >
                {option.icon}
                <span>{option.label}</span>
                {option.hasChevron ? <ChevronIcon /> : null}
                <kbd>{option.hotkey}</kbd>
              </button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
};
