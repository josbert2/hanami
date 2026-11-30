import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { parseHex } from "./tema-colors";
import { ACCENT_TOKEN, tokenLabel } from "./tema-tokens";

// Where the picker opens: the point you clicked in the copy, or the row of the list (which gets focus back on close).
export interface PickTarget {
  token: string;
  x: number;
  y: number;
  opener?: HTMLElement;
}

interface TemaPickerProps {
  target: PickTarget | null;
  value: string;
  isOverridden: boolean;
  onPick: (hex: string) => void;
  onReset: () => void;
  onClose: () => void;
}

const GAP_PX = 12;

// Chromium's cuentagotas: any pixel on screen, also outside the window. Esc cancels it and that is not an error.
const pickFromScreen = async (onPick: (hex: string) => void) => {
  const EyeDropperApi = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
  if (!EyeDropperApi) return;
  try {
    const { sRGBHex } = await new EyeDropperApi().open();
    const hex = parseHex(sRGBHex);
    if (hex) onPick(hex);
  } catch {
    // Cancelled.
  }
};
const EDGE_PX = 8;

// One color at a time, in a light-dismiss popover (top layer, Esc and clicking outside close it) placed by the point.
export const TemaPicker = ({ target, value, isOverridden, onPick, onReset, onClose }: TemaPickerProps) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const hexRef = useRef<HTMLInputElement>(null);
  const shownTargetRef = useRef<PickTarget | null>(null);
  const [draft, setDraft] = useState(value);
  // The field follows the color unless you are typing in it (another token always resets it).
  useEffect(() => {
    const isNewTarget = shownTargetRef.current !== target;
    shownTargetRef.current = target;
    if (isNewTarget || document.activeElement !== hexRef.current) setDraft(value);
  }, [value, target]);

  useLayoutEffect(() => {
    const element = popoverRef.current;
    if (!element) return;
    if (!target) {
      if (element.matches(":popover-open")) element.hidePopover();
      return;
    }
    if (!element.matches(":popover-open")) element.showPopover();
    const { width, height } = element.getBoundingClientRect();
    const left = target.x + GAP_PX + width > window.innerWidth - EDGE_PX ? target.x - GAP_PX - width : target.x + GAP_PX;
    const top = Math.min(target.y, window.innerHeight - height - EDGE_PX);
    element.style.left = `${Math.max(EDGE_PX, left)}px`;
    element.style.top = `${Math.max(EDGE_PX, top)}px`;
    hexRef.current?.focus();
  }, [target]);

  const token = target?.token ?? "";
  const label = tokenLabel(token);
  return (
    <div
      ref={popoverRef}
      className="tema-picker"
      popover="auto"
      role="dialog"
      aria-label={`Color: ${label}`}
      onToggle={(event) => {
        // Clicking another zone closes and reopens it in one go: only a picker that stayed closed counts.
        if (event.newState !== "closed" || event.currentTarget.matches(":popover-open")) return;
        target?.opener?.focus();
        onClose();
      }}
    >
      <div className="tema-picker-head">
        <strong>{label}</strong>
        <code>{token}</code>
      </div>
      <HexColorPicker className="tema-picker-pad" color={value} onChange={onPick} />
      <div className="tema-picker-row">
        <span className="tema-picker-swatch" style={{ background: value }}></span>
        <input
          ref={hexRef}
          className="settings-input"
          aria-label="Código hex"
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          pattern="#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            // Six digits paint right away; the short «#abc» waits for Enter or leaving the field.
            const hex = parseHex(event.target.value);
            if (hex && event.target.value.replace(/^#/, "").length === 6) onPick(hex);
          }}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          onBlur={(event) => {
            const hex = parseHex(event.target.value);
            if (hex && hex !== value) onPick(hex);
            setDraft(hex ?? value);
          }}
        />
        {"EyeDropper" in window ? (
          <button type="button" className="tema-picker-drop" aria-label="Tomar un color de la pantalla" data-tip="Cuentagotas" onClick={() => void pickFromScreen(onPick)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7 3 3M5 19l1.5-.5L16 9l-1-1-9.5 9.5L5 19Z" /><path d="m15 6 1.5-1.5a2.1 2.1 0 0 1 3 3L18 9" /></svg>
          </button>
        ) : null}
      </div>
      <button type="button" className="ghost" disabled={!isOverridden} onClick={onReset}>
        {token === ACCENT_TOKEN ? "Usar el acento de Ajustes" : "Volver al generado"}
      </button>
    </div>
  );
};
