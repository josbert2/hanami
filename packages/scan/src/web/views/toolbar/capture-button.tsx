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
  icon: string;
  shortcut: string;
  run: () => void;
}

// «Dibujar encima» is the main action (lime row on top); the four captures go in a 2×2 grid below it.
const DRAW_OPTION: CaptureOption = {
  label: "Dibujar encima",
  description: "Flechas, recuadros y texto sobre la pantalla, y se lo mandas a Claude",
  icon: "icon-pen-brush",
  shortcut: "D",
  run: startScreenDrawing,
};

const CAPTURE_OPTIONS: Array<CaptureOption> = [
  {
    label: "Elemento",
    description: "Clic en un componente",
    icon: "icon-mouse-cursor",
    shortcut: "E",
    run: () => {
      signalCapturePicker.value = "elemento";
    },
  },
  {
    label: "Área",
    description: "Arrastra un rectángulo",
    icon: "icon-frame-select",
    shortcut: "A",
    run: () => {
      signalCapturePicker.value = "area";
    },
  },
  {
    label: "Pantalla visible",
    description: "Lo que ves ahora",
    icon: "icon-monitor",
    shortcut: "V",
    run: () => void captureVisibleImage(),
  },
  {
    label: "Página completa",
    description: "Todo el alto",
    icon: "icon-document-text",
    shortcut: "P",
    run: () => void captureFullPageImage(),
  },
];
const ALL_OPTIONS = [DRAW_OPTION, ...CAPTURE_OPTIONS];

const MENU_GAP_PX = 8;
const MENU_WIDTH_PX = 300;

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
    // With the menu open, its letter runs each option (D, E, A, V, P) and Escape closes it.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") {
        isMenuOpen.value = false;
        return;
      }
      const option = ALL_OPTIONS.find((captureOption) => captureOption.shortcut === event.key.toUpperCase());
      if (!option) return;
      event.preventDefault();
      event.stopPropagation();
      runOption(option);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isMenuOpen.value]);

  const runOption = (captureOption: CaptureOption) => {
    isMenuOpen.value = false;
    requestAnimationFrame(captureOption.run);
  };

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
          menuPosition.value = placePopupMenu(buttonRect, MENU_GAP_PX, MENU_WIDTH_PX);
          isMenuOpen.value = !isMenuOpen.value;
        }}
        className={
          props.isCompact
            ? "flex items-center justify-center gap-1.5 h-7 min-w-7 px-1.5 rounded-full hover:bg-white/10"
            : "button flex items-center justify-center h-full pl-2.5 pr-2.5"
        }
        style={{ color: isMenuOpen.value || signalCaptureStatus.value ? "#8e61e3" : "#999" }}
      >
        <Icon name="icon-camera" size={16} />
      </button>
      {isMenuOpen.value &&
        menuPosition.value &&
        shadowRoot &&
        createPortal(
        <div
          ref={refMenu}
          role="menu"
          className="fixed flex flex-col gap-1.5 p-2 rounded-3xl bg-[#121212] text-[#f5f5f4] shadow-2xl"
          style={{
            left: `${menuPosition.value.left}px`,
            top: menuPosition.value.top,
            bottom: menuPosition.value.bottom,
            width: MENU_WIDTH_PX,
            transform: "translateX(-50%)",
            zIndex: OUTPUT_PREVIEW_Z_INDEX,
            border: "1px solid rgba(255,255,255,0.08)",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <button
            type="button"
            role="menuitem"
            title={DRAW_OPTION.description}
            onClick={() => runOption(DRAW_OPTION)}
            className="flex items-center gap-2.5 h-11 px-3.5 rounded-2xl bg-[#d4f36b] text-[#1a1f05] text-[14px] font-semibold text-left hover:bg-[#ddf683]"
          >
            <Icon name={DRAW_OPTION.icon} size={18} />
            {DRAW_OPTION.label}
            <kbd className="ml-auto px-1.5 rounded-md border border-[#1a1f05]/20 text-[11px] font-medium font-sans">
              {DRAW_OPTION.shortcut}
            </kbd>
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            {CAPTURE_OPTIONS.map((captureOption) => (
              <button
                key={captureOption.label}
                type="button"
                role="menuitem"
                onClick={() => runOption(captureOption)}
                className="group flex flex-col gap-3.5 p-3 rounded-2xl bg-[#1c1c1c] text-left hover:bg-[#262626]"
              >
                <span className="flex w-full items-center justify-between text-[#f5f5f4]/55 group-hover:text-[#f5f5f4]">
                  <Icon name={captureOption.icon} size={18} />
                  <kbd className="px-1.5 rounded-md border border-white/10 text-[11px] font-medium font-sans text-[#f5f5f4]/55">
                    {captureOption.shortcut}
                  </kbd>
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium">{captureOption.label}</span>
                  <span className="text-[11px] text-[#f5f5f4]/55">{captureOption.description}</span>
                </span>
              </button>
            ))}
          </div>
          <a
            href={buildLensApiUrl(LIBRARY_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-2.5 pt-1.5 pb-1 text-[12px] text-[#f5f5f4]/55 no-underline hover:text-[#f5f5f4]"
          >
            <Icon name="icon-gallery" size={16} />
            Abrir biblioteca
            <Icon name="icon-external-link" size={11} className="ml-auto" />
          </a>
        </div>,
        shadowRoot,
      )}
    </div>
  );
};
