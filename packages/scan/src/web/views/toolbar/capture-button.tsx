import { placePopupMenu, type PopupMenuPosition } from "~web/utils/place-popup-menu";
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { LIBRARY_URL, OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import {
  captureFullPageImage,
  captureVisibleImage,
  signalCapturePicker,
  signalCaptureStatus,
} from "~web/utils/page-capture";
import { startScreenDrawing } from "~web/utils/screen-drawing";

interface CaptureOption {
  label: string;
  description: string;
  run: () => void;
}

const CAPTURE_OPTIONS: Array<CaptureOption> = [
  {
    label: "Dibujar encima",
    description: "Flechas, recuadros y texto sobre la pantalla, y se lo mandas a Claude",
    run: startScreenDrawing,
  },
  {
    label: "Elemento",
    description: "Haz clic en un componente",
    run: () => {
      signalCapturePicker.value = "elemento";
    },
  },
  {
    label: "Área",
    description: "Arrastra un rectángulo",
    run: () => {
      signalCapturePicker.value = "area";
    },
  },
  { label: "Pantalla visible", description: "Lo que ves ahora", run: () => void captureVisibleImage() },
  { label: "Página completa", description: "Todo el alto de la página", run: () => void captureFullPageImage() },
];

const MENU_GAP_PX = 8;

// `isCompact` is the island's round button; the toolbar keeps the full-height one.
export const CaptureButton = (props: { isCompact?: boolean }) => {
  const isMenuOpen = useSignal(false);
  const menuPosition = useSignal<PopupMenuPosition | null>(null);
  const refContainer = useRef<HTMLDivElement>(null);
  const refMenu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen.value) return;
    const handlePointerDown = (event: PointerEvent) => {
      const eventPath = event.composedPath();
      const isInside = [refContainer.current, refMenu.current].some(
        (insideElement) => insideElement && eventPath.includes(insideElement),
      );
      if (!isInside) {
        isMenuOpen.value = false;
      }
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [isMenuOpen.value]);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  return (
    <div ref={refContainer} className="relative h-full flex items-center justify-center">
      <button
        type="button"
        id={props.isCompact ? undefined : "react-scan-capture"}
        title={signalCaptureStatus.value ?? "Capturar pantalla"}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen.value}
        onClick={(event) => {
          const buttonRect = event.currentTarget.getBoundingClientRect();
          menuPosition.value = placePopupMenu(buttonRect, MENU_GAP_PX);
          isMenuOpen.value = !isMenuOpen.value;
        }}
        className={
          props.isCompact
            ? "flex items-center justify-center gap-1.5 h-7 min-w-7 px-1.5 rounded-full hover:bg-white/10"
            : "button flex items-center justify-center h-full pl-2.5 pr-2.5"
        }
        style={{ color: isMenuOpen.value || signalCaptureStatus.value ? "#8e61e3" : "#999" }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3" />
        </svg>
      </button>
      {isMenuOpen.value &&
        menuPosition.value &&
        shadowRoot &&
        createPortal(
        <div
          ref={refMenu}
          role="menu"
          className="fixed -translate-x-1/2 flex flex-col w-[210px] py-1 rounded-lg bg-[#0a0a0a] font-mono text-[11.5px] shadow-2xl"
          style={{
            left: `${menuPosition.value.left}px`,
            top: menuPosition.value.top,
            bottom: menuPosition.value.bottom,
            zIndex: OUTPUT_PREVIEW_Z_INDEX,
            border: "1px solid #2a2a2a",
          }}
        >
          {CAPTURE_OPTIONS.map((captureOption) => (
            <button
              key={captureOption.label}
              type="button"
              role="menuitem"
              onClick={() => {
                isMenuOpen.value = false;
                requestAnimationFrame(captureOption.run);
              }}
              className="flex flex-col items-start gap-0.5 px-3 py-1.5 text-left hover:bg-[#1a1a1a]"
            >
              <span className="text-white">{captureOption.label}</span>
              <span className="text-[10px] text-[#777]">{captureOption.description}</span>
            </button>
          ))}
          <a
            href={buildLensApiUrl(LIBRARY_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 mt-1 px-3 pt-2 pb-1.5 text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
            style={{ borderTop: "1px solid #1f1f1f" }}
          >
            <Icon name="icon-external-link" size={11} />
            Abrir biblioteca
          </a>
        </div>,
        shadowRoot,
      )}
    </div>
  );
};
