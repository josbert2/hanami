import { type CSSProperties, type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Workspace } from "@/api/types";
import { ChevronDownIcon } from "@/components/icons/session-icons";
import { useFavicon } from "@/hooks/use-favicon";
import { SearchIcon } from "../bot-icons";

// Elegir el proyecto de un equipo: botón con el favicon del elegido y un panel con buscador y la lista agrupada
// (abiertos en pestañas, otros, archivados). Flechas para moverse, Enter para elegir, Escape para cerrar.

const NONE = "";
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// La forma del ícono del proyecto: cuadrado (un favicon de verdad) o apaisado (sin favicon el servidor manda el logo;
// wasin-lite tiene uno de 1991×500). Un logo apaisado en un cuadradito queda recortado o ilegible.
const shapes = new Map<string, Promise<"square" | "wide" | null>>();
const shapeOf = (url: string) => {
  let result = shapes.get(url);
  if (!result) {
    result = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth / Math.max(1, image.naturalHeight) > 1.34 ? "wide" : "square");
      image.onerror = () => resolve(null);
      image.src = url;
    });
    shapes.set(url, result);
  }
  return result;
};
export const useProjectIcon = (workspaceId: string) => {
  const favicon = useFavicon(workspaceId);
  const [icon, setIcon] = useState<{ url: string; isWide: boolean } | null>(null);
  useEffect(() => {
    let isCurrent = true;
    if (favicon) void shapeOf(favicon).then((shape) => isCurrent && setIcon(shape ? { url: favicon, isWide: shape === "wide" } : null));
    else setIcon(null);
    return () => {
      isCurrent = false;
    };
  }, [favicon]);
  return icon;
};

export const WorkspaceMark = ({ workspace, size = 20 }: { workspace: Workspace | null; size?: number }) => {
  const icon = useProjectIcon(workspace?.id ?? "none");
  // En la lista, chiquito: un logo apaisado no se lee, va la inicial.
  const favicon = icon && !icon.isWide ? icon.url : null;
  const style = { "--size": `${size}px`, "--ws": workspace?.color ?? "var(--hairline-strong, #2e2e2e)" } as CSSProperties;
  if (workspace && favicon && workspace.icon !== "letter") return <img className="ws-mark is-favicon" src={favicon} alt="" style={style} />;
  return (
    <span className="ws-mark" style={style} aria-hidden="true">
      {workspace ? workspace.name.trim().charAt(0).toUpperCase() : "·"}
    </span>
  );
};

export interface WorkspaceGroup {
  label: string;
  list: Workspace[];
}

export const WorkspaceCombobox = ({ groups, value, onChange, noneLabel }: { groups: WorkspaceGroup[]; value: string; onChange: (workspaceId: string) => void; noneLabel: string }) => {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const all = groups.flatMap((group) => group.list);
  const selected = all.find((workspace) => workspace.id === value) ?? null;
  const shown = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const fits = (workspace: Workspace) => words.every((word) => fold(`${workspace.name} ${workspace.displayPath ?? workspace.path}`).includes(word));
    return groups.map((group) => ({ ...group, list: group.list.filter(fits) })).filter((group) => group.list.length);
  }, [groups, query]);
  // «Ninguno» va primero mientras no se busca nada.
  const options = [...(query.trim() ? [] : [NONE]), ...shown.flatMap((group) => group.list.map((workspace) => workspace.id))];

  useEffect(() => {
    if (!isOpen) return;
    requestAnimationFrame(() => searchRef.current?.focus());
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && rootRef.current?.contains(event.target))) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);
  useEffect(() => {
    if (isOpen) rootRef.current?.querySelector(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor, isOpen]);

  const open = () => {
    setQuery("");
    setCursor(Math.max(0, [NONE, ...all.map((workspace) => workspace.id)].indexOf(value)));
    setIsOpen(true);
  };
  const pick = (id: string) => {
    onChange(id);
    setIsOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((current) => (options.length ? (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const id = options[cursor];
      if (id !== undefined) pick(id);
    } else if (event.key === "Escape") {
      // Cierra el panel sin cerrar el diálogo de atrás.
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
    }
  };

  let index = query.trim() ? 0 : 1;
  return (
    <div className="ws-combo" ref={rootRef}>
      <button type="button" className="ws-combo-trigger" aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} onClick={() => (isOpen ? setIsOpen(false) : open())}>
        <WorkspaceMark workspace={selected} />
        <span className="ws-combo-value">{selected?.name ?? noneLabel}</span>
        {selected ? <small>{selected.displayPath ?? selected.path}</small> : null}
        <ChevronDownIcon />
      </button>
      {isOpen ? (
        <div className="ws-combo-panel" onKeyDown={onKeyDown}>
          <label className="ws-combo-search">
            <SearchIcon />
            <input
              ref={searchRef}
              value={query}
              placeholder="Buscar proyecto"
              aria-label="Buscar proyecto"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={`${listId}-${cursor}`}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
            />
          </label>
          <div className="ws-combo-list" id={listId} role="listbox" aria-label="Proyectos">
            {query.trim() ? null : (
              <button type="button" id={`${listId}-0`} data-index={0} role="option" aria-selected={value === NONE} className="ws-combo-option" data-active={cursor === 0 || undefined} onPointerMove={() => setCursor(0)} onClick={() => pick(NONE)}>
                <WorkspaceMark workspace={null} />
                <span>{noneLabel}</span>
              </button>
            )}
            {shown.map((group) => (
              <div key={group.label} role="group" aria-label={group.label}>
                <p className="ws-combo-group">{group.label}</p>
                {group.list.map((workspace) => {
                  const position = index++;
                  return (
                    <button key={workspace.id} type="button" id={`${listId}-${position}`} data-index={position} role="option" aria-selected={value === workspace.id} className="ws-combo-option" data-active={cursor === position || undefined} onPointerMove={() => setCursor(position)} onClick={() => pick(workspace.id)}>
                      <WorkspaceMark workspace={workspace} />
                      <span>{workspace.name}</span>
                      <small>{workspace.displayPath ?? workspace.path}</small>
                    </button>
                  );
                })}
              </div>
            ))}
            {!shown.length ? <p className="ws-combo-empty">Ningún proyecto se llama así.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};
