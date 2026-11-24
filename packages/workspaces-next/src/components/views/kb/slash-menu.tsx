import { useLayoutEffect, useRef } from "react";
import { foldText } from "@/components/composer/utils/fold-text";

// El menú «/» del editor de conocimiento (como el de Notion): al escribir «/» al principio de una línea sale la lista
// de bloques; cada uno cambia esa línea por su Markdown. El foco se queda en el texto: las flechas, Enter y Escape los
// lleva kb-editor.tsx, y aquí solo se pinta la lista.

export interface SlashBlock {
  id: string;
  label: string;
  hint: string;
  glyph: string;
  /** Lo que reemplaza a «/consulta» en la línea. */
  insert: string;
  /** Dónde queda el cursor dentro de `insert`. */
  caret: number;
  aliases: string[];
}

export const SLASH_BLOCKS: SlashBlock[] = [
  { id: "h2", label: "Título", hint: "Sección grande", glyph: "H2", insert: "## ", caret: 3, aliases: ["heading", "h2", "encabezado"] },
  { id: "h3", label: "Subtítulo", hint: "Sección pequeña", glyph: "H3", insert: "### ", caret: 4, aliases: ["subheading", "h3"] },
  { id: "ul", label: "Lista", hint: "Lista con viñetas", glyph: "•", insert: "- ", caret: 2, aliases: ["bullet", "vinetas"] },
  { id: "ol", label: "Lista numerada", hint: "1, 2, 3…", glyph: "1.", insert: "1. ", caret: 3, aliases: ["numbered", "pasos"] },
  { id: "todo", label: "Tarea", hint: "Casilla para marcar", glyph: "[ ]", insert: "- [ ] ", caret: 6, aliases: ["todo", "check", "casilla"] },
  { id: "code", label: "Código", hint: "Bloque de código", glyph: "</>", insert: "```\n\n```", caret: 4, aliases: ["code", "codigo"] },
  { id: "quote", label: "Cita", hint: "Texto destacado", glyph: "“", insert: "> ", caret: 2, aliases: ["quote", "nota"] },
  { id: "hr", label: "Separador", hint: "Línea horizontal", glyph: "—", insert: "---\n", caret: 4, aliases: ["divider", "linea"] },
];

// «/» solo al principio de la línea y seguido de unas letras: devuelve dónde empieza la línea y lo escrito tras «/».
export const matchSlash = (value: string, caret: number) => {
  const start = value.lastIndexOf("\n", caret - 1) + 1;
  const query = value.slice(start, caret).match(/^\/([\p{L}\p{N} ]{0,24})$/u)?.[1];
  return query === undefined ? null : { start, query };
};

export const filterBlocks = (query: string) => {
  const words = foldText(query).trim();
  if (!words) return SLASH_BLOCKS;
  return SLASH_BLOCKS.filter((block) => [block.label, ...block.aliases].some((name) => foldText(name).includes(words)));
};

export const slashOptionId = (listId: string, block: SlashBlock) => `${listId}-${block.id}`;

interface SlashMenuProps {
  id: string;
  blocks: SlashBlock[];
  active: number;
  top: number;
  onPick: (block: SlashBlock) => void;
  onHover: (index: number) => void;
}

export const SlashMenu = ({ id, blocks, active, top, onPick, onHover }: SlashMenuProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  // Que el bloque elegido con las flechas (y el menú, al abrirse cerca del borde) quede a la vista.
  useLayoutEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);
  useLayoutEffect(() => {
    listRef.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div className="kb-slash" ref={listRef} style={{ top }}>
      <p className="kb-slash-label" aria-hidden="true">
        Bloques
      </p>
      <div id={id} role="listbox" aria-label="Bloques">
        {blocks.map((block, index) => (
          <div
            key={block.id}
            id={slashOptionId(id, block)}
            role="option"
            aria-selected={index === active}
            className="kb-slash-option"
            // El foco no sale del texto: el clic elige sin robarlo.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover(index)}
            onClick={() => onPick(block)}
          >
            <span className="kb-slash-glyph" aria-hidden="true">
              {block.glyph}
            </span>
            <span className="kb-slash-text">
              <strong>{block.label}</strong>
              <small>{block.hint}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
