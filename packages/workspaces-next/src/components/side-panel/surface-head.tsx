import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useLayoutEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { SURFACE_TAB_SCROLL_MARGIN_PX, SURFACE_TITLES } from "./side-panel-constants";
import { useSidePanelStore } from "./side-panel-store";
import { surfaceOptionOf } from "./surface-options";

const CloseIcon = ({ sizePx }: { sizePx: number }) => (
  <svg fill="none" viewBox="0 0 14 14" width={sizePx} height={sizePx}>
    {CLOSE_X_PATHS}
  </svg>
);

// The pane's header: the grid button, one tab per open surface (closable like browser tabs, middle click too), "+" and
// the close button.
export const SurfaceHead = () => {
  const { surface, openSurfaces, setSurface, closeSurface, setOpen } = useSidePanelStore(
    useShallow((state) => ({
      surface: state.surface,
      openSurfaces: state.openSurfaces,
      setSurface: state.setSurface,
      closeSurface: state.closeSurface,
      setOpen: state.setOpen,
    })),
  );
  const tabsRef = useRef<HTMLElement>(null);

  // Positions relative to the strip itself (offsetLeft counts from the pane), so the selected tab is never half cut.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const selected = tabs?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!tabs || !selected) return;
    const left =
      selected.getBoundingClientRect().left - tabs.getBoundingClientRect().left + tabs.scrollLeft;
    if (left < tabs.scrollLeft || left + selected.offsetWidth > tabs.scrollLeft + tabs.clientWidth)
      tabs.scrollLeft = Math.max(0, left - SURFACE_TAB_SCROLL_MARGIN_PX);
  }, [surface, openSurfaces]);

  return (
    <div className="surface-head">
      <button
        type="button"
        className="dev-icon"
        id="surface-back"
        aria-label="Superficies"
        title="Superficies"
        onClick={() => setSurface("menu")}
      >
        <svg viewBox="0 0 24 24" width="14" height="14">
          <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
          <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
          <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
          <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
        </svg>
      </button>
      <strong id="surface-title" className="visually-hidden">
        {SURFACE_TITLES[surface]}
      </strong>
      <nav
        className="surface-tabs"
        id="surface-tabs"
        role="tablist"
        aria-label="Superficies"
        ref={tabsRef}
      >
        {openSurfaces.map((openSurface) => {
          const option = surfaceOptionOf(openSurface);
          if (!option) return null;
          return (
            <div
              key={openSurface}
              role="tab"
              tabIndex={0}
              className="surface-tab"
              data-surface-tab={openSurface}
              aria-selected={openSurface === surface}
              title={`${option.label} (${option.hotkey})`}
              onClick={() => setSurface(openSurface)}
              onAuxClick={(event) => {
                if (event.button !== 1) return;
                event.preventDefault();
                closeSurface(openSurface);
              }}
              onKeyDown={(event) => {
                if (
                  (event.key === "Enter" || event.key === " ") &&
                  event.target === event.currentTarget
                ) {
                  event.preventDefault();
                  setSurface(openSurface);
                }
              }}
            >
              {option.icon}
              <span>{option.label}</span>
              <button
                type="button"
                className="surface-tab-close"
                data-surface-close={openSurface}
                aria-label={`Cerrar ${option.label}`}
                title="Cerrar"
                onClick={(event) => {
                  event.stopPropagation();
                  closeSurface(openSurface);
                }}
              >
                <CloseIcon sizePx={11} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="surface-tab-add"
          data-surface-add=""
          aria-label="Abrir otra superficie"
          title="Abrir otra superficie"
          onClick={() => setSurface("menu")}
        >
          <svg viewBox="0 0 24 24" width="13" height="13">
            <path d="M12 5v14M5 12h14"></path>
          </svg>
        </button>
      </nav>
      <span className="spacer"></span>
      <button
        type="button"
        className="dev-icon"
        id="dev-close-pane"
        aria-label="Cerrar panel"
        title="Cerrar panel"
        onClick={() => setOpen(false)}
      >
        <CloseIcon sizePx={14} />
      </button>
    </div>
  );
};
