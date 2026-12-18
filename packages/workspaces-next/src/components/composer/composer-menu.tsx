import { useLayoutEffect, useRef, useState } from "react";
import { ColourfulText } from "../ui/colourful-text/colourful-text";
import { AgentAvatarCanvas } from "./agent-avatar-canvas";
import { MENU_ICONS } from "./composer-icons";
import type { MenuRow } from "./composer-types";
import { type ComposerMenuState, fold } from "./use-composer-menu";
import "./composer-menu.css";

interface ComposerMenuProps {
  menu: ComposerMenuState;
  onPick: (row: MenuRow) => void;
  onHover: (rowIndex: number) => void;
  onLeave: () => void;
}

interface GlideBox {
  top: number;
  height: number;
}

// One highlight floats to the active row instead of each row lighting up on its own.
export const ComposerMenu = ({ menu, onPick, onHover, onLeave }: ComposerMenuProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [glide, setGlide] = useState<GlideBox | null>(null);

  useLayoutEffect(() => {
    const row = containerRef.current?.querySelector<HTMLElement>(`[data-menu-row="${menu.active}"]`);
    if (!row) return setGlide(null);
    setGlide({ top: row.offsetTop, height: row.offsetHeight });
    row.scrollIntoView({ block: "nearest" });
  }, [menu.active, menu.rows]);

  return (
    <div className="slash-menu" id="slash-menu" role="listbox" aria-label="Comandos" hidden={!menu.kind} ref={containerRef} onMouseLeave={onLeave}>
      {menu.kind ? (
        <>
          <span className="menu-glide" aria-hidden="true" style={glide ? { top: `${glide.top}px`, height: `${glide.height}px`, opacity: menu.isEngaged ? "1" : "0" } : undefined}></span>
          {menu.rows.length ? (
            menu.rows.map((row, rowIndex) => [
              row.section ? (
                <div key={`section:${row.section}`} className="menu-section" role="presentation">
                  {row.section}
                </div>
              ) : null,
              <button
                type="button"
                key={`${row.kind}:${row.insert ?? row.name}`}
                className="slash-option"
                role="option"
                data-menu-row={rowIndex}
                aria-selected={rowIndex === menu.active}
                onMouseDown={(event) => {
                  event.preventDefault();
                  onPick(row);
                }}
                onMouseOver={() => onHover(rowIndex)}
              >
                <span className="menu-icon">{row.image ? <img className="menu-bot" src={row.image} alt="" style={{ background: row.color ?? "#262626" }} /> : row.avatar ? <AgentAvatarCanvas avatar={row.avatar} /> : row.icon ? MENU_ICONS[row.icon] : null}</span>
                <span className="slash-name">{row.coleccion ? <ColourfulText text={row.name} /> : <Highlight text={row.name} terms={row.terms} />}</span>
                <span className="slash-description">
                  <Highlight text={row.description ?? ""} terms={row.terms} />
                </span>
                {row.tag ? <span className="slash-source">{row.tag}</span> : null}
              </button>,
            ])
          ) : (
            <div className="menu-empty">Nada coincide con “{menu.query}”</div>
          )}
          <div className="menu-hint">{menu.kind === "at" ? "Escribe para buscar agentes, bots (@bot:), archivos y apps" : "Escribe para buscar comandos y skills"}</div>
        </>
      ) : null}
    </div>
  );
};

// Marca lo que se buscó. Compara sin tildes; como quitarlas no cambia el largo, los índices sirven en el texto original.
const Highlight = ({ text, terms }: { text: string; terms?: string[] }) => {
  if (!terms?.length || !text) return <>{text}</>;
  const folded = fold(text);
  if (folded.length !== text.length) return <>{text}</>;
  const marks: boolean[] = Array.from({ length: text.length }, () => false);
  for (const term of terms) {
    for (let from = folded.indexOf(term); from !== -1; from = folded.indexOf(term, from + term.length)) {
      for (let index = from; index < from + term.length; index++) marks[index] = true;
    }
  }
  const parts: { text: string; isMark: boolean }[] = [];
  for (let index = 0; index < text.length; index++) {
    const last = parts[parts.length - 1];
    if (last && last.isMark === marks[index]) last.text += text[index];
    else parts.push({ text: text[index] ?? "", isMark: Boolean(marks[index]) });
  }
  return <>{parts.map((part, index) => (part.isMark ? <mark key={index} className="menu-mark">{part.text}</mark> : part.text))}</>;
};
