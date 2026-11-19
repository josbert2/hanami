import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";

// Dark dropdown for Lens' panels, instead of the system's white <select> list. Opens below the trigger, or above it
// when there's no room; with many options it gets a search box. "consultas · Agente 1" shows the part after the dot
// dimmed, so sessions of one project read as a group.
// The list is portaled to the shadow root (a transformed toolbar panel would break `fixed`, a scrolling column would
// clip it). Menus that close on an outside click skip targets inside [data-lens-popover].
export const LENS_POPOVER_ATTRIBUTE = "data-lens-popover";

export const isInLensPopover = (event: Event) =>
  event.composedPath().some((target) => target instanceof Element && target.hasAttribute(LENS_POPOVER_ATTRIBUTE));

export interface LensSelectOption {
  value: string;
  label: string;
}

const MENU_MAX_HEIGHT_PX = 280;
const SEARCH_FROM_OPTIONS = 8;
const GAP_PX = 6;
const MENU_MIN_WIDTH_PX = 200;
const VIEWPORT_MARGIN_PX = 8;

interface MenuPlace {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

const OptionLabel = ({ label }: { label: string }) => {
  const [main, ...rest] = label.split(" · ");
  return (
    <span className="truncate">
      {main}
      {rest.length > 0 && <span className="text-[#f5f5f4]/35"> · {rest.join(" · ")}</span>}
    </span>
  );
};

export const LensSelect = (props: {
  value: string;
  options: Array<LensSelectOption>;
  onChange: (value: string) => void;
  prefix?: string;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  onOpen?: () => void;
}) => {
  const place = useSignal<MenuPlace | null>(null);
  const query = useSignal("");
  const active = useSignal(0);
  const refTrigger = useRef<HTMLButtonElement>(null);
  const refList = useRef<HTMLDivElement>(null);
  const refMenu = useRef<HTMLDivElement>(null);

  const selected = props.options.find((option) => option.value === props.value);
  const needle = query.value.trim().toLowerCase();
  const visible = needle ? props.options.filter((option) => option.label.toLowerCase().includes(needle)) : props.options;
  const hasSearch = props.options.length > SEARCH_FROM_OPTIONS;

  const close = () => {
    place.value = null;
    query.value = "";
    refTrigger.current?.focus();
  };
  const open = () => {
    props.onOpen?.();
    const rect = refTrigger.current?.getBoundingClientRect();
    if (!rect) return;
    const roomBelow = window.innerHeight - rect.bottom;
    const width = Math.max(rect.width, MENU_MIN_WIDTH_PX);
    const left = Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN_PX);
    place.value =
      roomBelow > MENU_MAX_HEIGHT_PX + 60 || roomBelow > rect.top
        ? { left, width, top: rect.bottom + GAP_PX }
        : { left, width, bottom: window.innerHeight - rect.top + GAP_PX };
    active.value = Math.max(0, props.options.findIndex((option) => option.value === props.value));
  };
  const choose = (option: LensSelectOption | undefined) => {
    if (option) props.onChange(option.value);
    close();
  };

  useEffect(() => {
    if (!place.value) return;
    const handlePointerDown = (event: PointerEvent) => {
      const path = event.composedPath();
      if (refMenu.current && path.includes(refMenu.current)) return;
      if (refTrigger.current && path.includes(refTrigger.current)) return;
      place.value = null;
      query.value = "";
    };
    window.addEventListener("pointerdown", handlePointerDown, true);
    return () => window.removeEventListener("pointerdown", handlePointerDown, true);
  }, [place.value]);

  useEffect(() => {
    refList.current?.querySelector<HTMLElement>(`[data-index="${active.value}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active.value, place.value]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      active.value = (active.value + step + visible.length) % Math.max(visible.length, 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(visible[active.value]);
    }
  };

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  return (
    <>
      <button
        ref={refTrigger}
        type="button"
        aria-label={props.ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={Boolean(place.value)}
        disabled={props.disabled}
        onClick={() => (place.value ? close() : open())}
        onKeyDown={(event) => {
          if (!place.value && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            open();
          }
        }}
        className={`flex items-center gap-2 min-w-0 text-left text-[12.5px] ${props.className ?? `w-full h-8 pl-3 pr-2 rounded-full ${place.value ? "bg-[#262626]" : "bg-[#1c1c1c] hover:bg-[#262626]"}`}`}
      >
        {props.prefix && <span className="shrink-0 text-[12px] text-[#f5f5f4]/55">{props.prefix}</span>}
        <span className="flex-1 min-w-0 flex font-medium text-[#f5f5f4]">
          <OptionLabel label={selected?.label ?? props.value} />
        </span>
        <Icon name="icon-arrow-down" size={14} className={`shrink-0 text-[#f5f5f4]/55 transition-transform ${place.value ? "rotate-180" : ""}`} />
      </button>
      {place.value &&
        shadowRoot &&
        createPortal(
        <div
          ref={refMenu}
          {...{ [LENS_POPOVER_ATTRIBUTE]: "" }}
          className="fixed flex flex-col p-1.5 rounded-2xl bg-[#121212] shadow-2xl"
          style={{
            left: place.value.left,
            width: place.value.width,
            top: place.value.top,
            bottom: place.value.bottom,
            maxHeight: MENU_MAX_HEIGHT_PX,
            border: "1px solid rgba(255,255,255,0.08)",
            zIndex: OUTPUT_PREVIEW_Z_INDEX,
            fontFamily: "Inter, system-ui, sans-serif",
          }}
          onKeyDown={handleKeyDown}
        >
          {hasSearch && (
            <input
              ref={(input) => input?.focus()}
              value={query.value}
              onInput={(event) => {
                query.value = event.currentTarget.value;
                active.value = 0;
              }}
              placeholder="Buscar…"
              className="flex-none h-8 mb-1 px-3 rounded-xl bg-[#1c1c1c] text-[12.5px] text-[#f5f5f4] placeholder:text-[#f5f5f4]/35 outline-none"
            />
          )}
          <div ref={refList} role="listbox" aria-label={props.ariaLabel} className="flex flex-col gap-px min-h-0 overflow-y-auto">
            {visible.map((option, index) => {
              const isSelected = option.value === props.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-index={index}
                  ref={(button) => {
                    if (button && !hasSearch && index === active.value) button.focus();
                  }}
                  onPointerEnter={() => {
                    active.value = index;
                  }}
                  onClick={() => choose(option)}
                  className={`flex items-center gap-2 flex-none h-8 px-2.5 rounded-xl text-left text-[12.5px] outline-none ${index === active.value ? "bg-[#262626]" : ""} ${isSelected ? "text-[#f5f5f4] font-medium" : "text-[#f5f5f4]/75"}`}
                >
                  <span className="flex-1 min-w-0 flex">
                    <OptionLabel label={option.label} />
                  </span>
                  {isSelected && <Icon name="icon-tick-circle" size={14} className="shrink-0 text-[#d4f36b]" />}
                </button>
              );
            })}
            {visible.length === 0 && <span className="px-2.5 py-2 text-[12.5px] text-[#f5f5f4]/35">Nada con «{query.value}»</span>}
          </div>
        </div>,
          shadowRoot,
        )}
    </>
  );
};
