import { useEffect, useRef, useState } from "react";
import { bestInkOn, isHex, ratingOf, rgbOf } from "./fluent-color";
import { FLUENT_MAX_STOPS, FLUENT_MIN_STOPS } from "./fluent-constants";

interface FluentColorListProps {
  stops: string[];
  onChange: (stops: string[]) => void;
  // Moving a colour carries what belongs to it (its spot on the canvas) along with it.
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}

const HexField = ({ value, onCommit }: { value: string; onCommit: (hex: string) => void }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const hex = draft.startsWith("#") ? draft : `#${draft}`;
    if (isHex(hex)) onCommit(hex.toLowerCase());
    else setDraft(value);
  };
  return (
    <input
      className="fl-hex"
      value={draft.toUpperCase()}
      spellCheck={false}
      aria-label="Código del color"
      onChange={(event) => setDraft(event.target.value.trim())}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
};

// The colours as rows: grab one by its grip to reorder (or use the arrows on it), edit it by swatch or by code, and see
// how legible text gets on it.
export const FluentColorList = ({ stops, onChange, onMove, onRemove, onAdd }: FluentColorListProps) => {
  const listRef = useRef<HTMLOListElement>(null);

  const drag = (index: number) => (event: React.PointerEvent<HTMLSpanElement>) => {
    const list = listRef.current;
    if (!list) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    let current = index;
    const move = (moveEvent: PointerEvent) => {
      const rows = [...list.children].slice(0, stops.length);
      const target = rows.findIndex((row) => {
        const { top, bottom } = row.getBoundingClientRect();
        return moveEvent.clientY >= top && moveEvent.clientY <= bottom;
      });
      if (target < 0 || target === current) return;
      onMove(current, target);
      current = target;
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const nudge = (index: number) => (event: React.KeyboardEvent<HTMLSpanElement>) => {
    const target = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : -1;
    if (target < 0 || target >= stops.length) return;
    event.preventDefault();
    onMove(index, target);
    requestAnimationFrame(() => listRef.current?.querySelectorAll<HTMLElement>(".fl-grip")[target]?.focus());
  };

  return (
    <ol className="fl-color-list" ref={listRef}>
      {stops.map((color, index) => {
        const rating = ratingOf(bestInkOn(rgbOf(color)).contrast);
        return (
          <li key={index} className="fl-color-row">
            <span
              className="fl-grip"
              role="button"
              tabIndex={0}
              aria-label={`Reordenar ${color.toUpperCase()}, posición ${index + 1} de ${stops.length} · flechas para moverlo`}
              title="Arrastra para reordenar"
              onPointerDown={drag(index)}
              onKeyDown={nudge(index)}
            />
            <input
              type="color"
              value={color}
              aria-label={`Color ${index + 1}`}
              onChange={(event) => onChange(stops.map((stop, stopIndex) => (stopIndex === index ? event.target.value : stop)))}
            />
            <HexField value={color} onCommit={(hex) => onChange(stops.map((stop, stopIndex) => (stopIndex === index ? hex : stop)))} />
            <span className="fl-rating" data-level={rating} title="Contraste del mejor texto (negro o blanco) sobre este color">
              {rating}
            </span>
            <button type="button" className="fl-color-remove" aria-label="Quitar color" disabled={stops.length <= FLUENT_MIN_STOPS} onClick={() => onRemove(index)}>
              ×
            </button>
          </li>
        );
      })}
      {stops.length < FLUENT_MAX_STOPS ? (
        <li>
          <button type="button" className="fl-color-new" onClick={onAdd}>
            + Agregar color
          </button>
        </li>
      ) : null}
    </ol>
  );
};
