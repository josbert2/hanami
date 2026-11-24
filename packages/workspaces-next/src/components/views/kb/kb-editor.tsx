import { useQuery } from "@tanstack/react-query";
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { KB_AREAS, KB_TYPES, type KbArticle, type KbType, areaLabel } from "./kb-queries";
import { filterBlocks, matchSlash, type SlashBlock, SlashMenu, slashOptionId } from "./slash-menu";

// Crear y editar un artículo como en Notion: la página centrada, el título grande en serif sin caja, las propiedades
// en filas (Tipo, Etiquetas, Workspace) y el cuerpo en la misma letra del lector, que crece con lo que escribes. «/» al
// principio de una línea abre los bloques. Ctrl/Cmd+S guarda; Escape sale si no cambiaste nada.

export type KbDraft = Pick<KbArticle, "title" | "type" | "body" | "workspace" | "area"> & { tags: string; slug: string | null };

interface KbEditorProps {
  draft: KbDraft;
  onChange: (draft: KbDraft) => void;
  onTypeChange: (type: KbType) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
  error: string | null;
  // Un artículo que ya existe se edita en el sitio y se guarda solo: sin Cancelar/Guardar, con su estado y acciones.
  autosave?: { status: string; actions: ReactNode };
}

interface SlashState {
  start: number;
  query: string;
  active: number;
  top: number;
}

// `field-sizing: content` hace crecer el texto solo; donde no existe, se mide a mano con scrollHeight.
const hasFieldSizing = typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");

const useAutosize = (ref: RefObject<HTMLTextAreaElement | null>, value: string) => {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || hasFieldSizing) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [ref, value]);
};

const MIRRORED = ["box-sizing", "width", "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "word-spacing", "tab-size", "text-indent"];

// Dónde termina, en px desde arriba del textarea, la línea que empieza en `index`: ahí va el menú «/». Se copia el
// texto anterior en un div con la misma letra y ancho y se mide un marcador.
const lineBottom = (element: HTMLTextAreaElement, index: number) => {
  const style = getComputedStyle(element);
  const mirror = document.createElement("div");
  for (const name of MIRRORED) mirror.style.setProperty(name, style.getPropertyValue(name));
  Object.assign(mirror.style, { position: "absolute", top: "0", left: "-9999px", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  mirror.textContent = element.value.slice(0, index);
  const marker = document.createElement("span");
  marker.textContent = "​";
  mirror.append(marker);
  document.body.append(mirror);
  const bottom = marker.offsetTop + marker.offsetHeight;
  mirror.remove();
  return bottom - element.scrollTop;
};

const TypeIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="8" />
    <path d="M9 12h6" />
  </svg>
);
const TagIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.5 12.6V5a1.5 1.5 0 0 1 1.5-1.5h7.6l8 8a1.5 1.5 0 0 1 0 2.1l-6.5 6.5a1.5 1.5 0 0 1-2.1 0z" />
    <circle cx="8" cy="8" r="1.2" />
  </svg>
);
const AreaIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="4" width="7" height="7" rx="1.5" />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" />
  </svg>
);
const FolderIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
  </svg>
);

export const KbEditor = ({ draft, onChange, onTypeChange, onSave, onCancel, isSaving, error, autosave }: KbEditorProps) => {
  const [initial] = useState(draft);
  const isDirty = (Object.keys(draft) as (keyof KbDraft)[]).some((key) => draft[key] !== initial[key]);
  const canSave = Boolean(draft.title.trim()) && !isSaving;
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const dismissedAt = useRef<number | null>(null);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const ids = useId();
  const listId = `${ids}-bloques`;
  // Los nombres de workspace como sugerencias del campo (se puede escribir cualquiera).
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const workspaceNames = [...new Set(workspaces.filter((workspace) => !workspace.archived).map((workspace) => workspace.name))];
  useAutosize(titleRef, draft.title);
  useAutosize(bodyRef, draft.body);

  const blocks = slash ? filterBlocks(slash.query) : [];
  const active = slash ? Math.min(slash.active, blocks.length - 1) : 0;
  const isMenuOpen = Boolean(slash && blocks.length);
  const activeBlock = isMenuOpen ? blocks[active] : undefined;

  const save = () => {
    if (!draft.title.trim()) return titleRef.current?.focus();
    if (canSave) onSave();
  };

  // Ctrl/Cmd+S guarda desde cualquier parte del editor; Escape vuelve al artículo si no hay nada que perder.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
      } else if (event.key === "Escape" && !isDirty && !autosave) {
        event.preventDefault();
        onCancel();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Tras insertar un bloque, el cursor queda donde se sigue escribiendo (dentro del código, después de «## »…).
  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    const element = bodyRef.current;
    if (caret === null || !element) return;
    pendingCaret.current = null;
    element.focus();
    element.setSelectionRange(caret, caret);
  }, [draft.body]);

  const syncSlash = (element: HTMLTextAreaElement) => {
    const match = element.selectionStart === element.selectionEnd ? matchSlash(element.value, element.selectionStart) : null;
    if (!match) dismissedAt.current = null;
    if (!match || match.start === dismissedAt.current) return setSlash(null);
    const top = element.offsetTop + lineBottom(element, match.start) + 6;
    setSlash((previous) => ({ start: match.start, query: match.query, active: previous?.start === match.start && previous.query === match.query ? previous.active : 0, top }));
  };

  const pick = (block: SlashBlock) => {
    const element = bodyRef.current;
    if (!element || !slash) return;
    const body = `${draft.body.slice(0, slash.start)}${block.insert}${draft.body.slice(element.selectionStart)}`;
    pendingCaret.current = slash.start + block.caret;
    setSlash(null);
    onChange({ ...draft, body });
  };

  return (
    <form
      className="kb-editor"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <header className="kb-editor-bar">
        <p className="kb-editor-crumb">
          <span>Conocimiento</span>
          <span aria-hidden="true">/</span>
          <span className="kb-editor-crumb-title">{draft.title.trim() || (draft.slug ? "Sin título" : "Nuevo artículo")}</span>
        </p>
        <span className="kb-editor-status" aria-live="polite">
          {autosave ? autosave.status : isSaving ? "Guardando…" : isDirty ? "Sin guardar" : ""}
        </span>
        {autosave ? (
          autosave.actions
        ) : (
          <>
            <button type="button" className="kb-btn is-ghost" onClick={onCancel} title={isDirty ? "Descartar los cambios" : "Salir (Esc)"}>
              Cancelar
            </button>
            <button type="submit" className="kb-btn is-primary" disabled={!canSave} title="Guardar (Ctrl+S)">
              {isSaving ? "Guardando…" : "Guardar"}
            </button>
          </>
        )}
      </header>

      <div className="kb-page">
        {error ? (
          <p className="kb-error" role="alert">
            {error}
          </p>
        ) : null}
        <textarea
          ref={titleRef}
          className="kb-page-title"
          rows={1}
          autoFocus={!draft.slug}
          value={draft.title}
          placeholder="Sin título"
          aria-label="Título"
          onChange={(event) => onChange({ ...draft, title: event.target.value.replaceAll("\n", " ") })}
          onKeyDown={(event) => {
            // Enter en el título baja al cuerpo, como en Notion.
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            bodyRef.current?.focus();
            bodyRef.current?.setSelectionRange(0, 0);
          }}
        />

        <div className="kb-props" role="group" aria-label="Propiedades">
          <div className="kb-prop">
            <span className="kb-prop-label" id={`${ids}-tipo`}>
              <TypeIcon />
              Tipo
            </span>
            <div className="kb-prop-value kb-prop-types" role="radiogroup" aria-labelledby={`${ids}-tipo`}>
              {KB_TYPES.map((candidate) => (
                <label key={candidate.id} className={`kb-type is-${candidate.id}`}>
                  <input type="radio" name={`${ids}-tipo`} value={candidate.id} checked={draft.type === candidate.id} onChange={() => onTypeChange(candidate.id)} />
                  {candidate.singular}
                </label>
              ))}
            </div>
          </div>
          <div className="kb-prop">
            <span className="kb-prop-label" id={`${ids}-area`}>
              <AreaIcon />
              Área
            </span>
            <div className="kb-prop-value kb-prop-types" role="radiogroup" aria-labelledby={`${ids}-area`}>
              {[...KB_AREAS, ...(draft.area && !KB_AREAS.some((candidate) => candidate.id === draft.area) ? [{ id: draft.area, label: areaLabel(draft.area) }] : [])].map((candidate) => (
                <label key={candidate.id} className="kb-area">
                  {/* Clic en la elegida la quita: el artículo queda sin área. */}
                  <input type="radio" name={`${ids}-area`} value={candidate.id} checked={draft.area === candidate.id} onChange={() => onChange({ ...draft, area: candidate.id })} onClick={() => draft.area === candidate.id && onChange({ ...draft, area: "" })} />
                  {candidate.label}
                </label>
              ))}
            </div>
          </div>
          <label className="kb-prop">
            <span className="kb-prop-label">
              <TagIcon />
              Etiquetas
            </span>
            <input className="kb-prop-value" value={draft.tags} onChange={(event) => onChange({ ...draft, tags: event.target.value })} placeholder="Vacío · separadas por coma" />
          </label>
          <label className="kb-prop">
            <span className="kb-prop-label">
              <FolderIcon />
              Workspace
            </span>
            <input className="kb-prop-value" value={draft.workspace} list={`${ids}-workspaces`} onChange={(event) => onChange({ ...draft, workspace: event.target.value })} placeholder="Vacío" />
            <datalist id={`${ids}-workspaces`}>
              {workspaceNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
        </div>

        <textarea
          ref={bodyRef}
          className="kb-page-body"
          autoFocus={Boolean(draft.slug) && !autosave}
          value={draft.body}
          placeholder="Escribe, o usa / para un bloque…"
          aria-label="Contenido"
          aria-autocomplete="list"
          aria-controls={isMenuOpen ? listId : undefined}
          aria-activedescendant={activeBlock ? slashOptionId(listId, activeBlock) : undefined}
          onChange={(event) => {
            onChange({ ...draft, body: event.target.value });
            syncSlash(event.target);
          }}
          onClick={(event) => syncSlash(event.currentTarget)}
          onBlur={() => setSlash(null)}
          onKeyDown={(event) => {
            if (!slash || !isMenuOpen) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setSlash({ ...slash, active: (active + step + blocks.length) % blocks.length });
            } else if ((event.key === "Enter" || event.key === "Tab") && activeBlock) {
              event.preventDefault();
              pick(activeBlock);
            } else if (event.key === "Escape") {
              // Cierra el menú y deja «/» como texto; no sale del editor.
              event.preventDefault();
              event.stopPropagation();
              dismissedAt.current = slash.start;
              setSlash(null);
            }
          }}
        />
        {slash && isMenuOpen ? <SlashMenu id={listId} blocks={blocks} active={active} top={slash.top} onPick={pick} onHover={(index) => setSlash({ ...slash, active: index })} /> : null}
      </div>
    </form>
  );
};
