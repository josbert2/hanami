import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { useFavicon } from "@/hooks/use-favicon";
import { PALETTE_SEARCH_DELAY_MS, PALETTE_SEARCH_MIN_CHARS } from "./palette-constants";
import { PaletteIcon, PaletteSearchIcon } from "./palette-icons";
import { PalettePreview, WorkspaceTile } from "./palette-preview";
import { paletteSessionsQuery, searchConversations } from "./palette-queries";
import { usePaletteStore } from "./palette-store";
import type { ConversationMatch, PaletteOptionRow, PaletteRow } from "./palette-types";
import { usePaletteActions } from "./use-palette-actions";
import { kbListQuery, useKbStore } from "@/components/views/kb/kb-queries";
import { useGoToView } from "@/hooks/use-go-to-view";
import { usePaletteShortcut } from "./use-palette-shortcut";
import { buildPaletteRows, buildProjectRows } from "./utils/build-palette-rows";

interface FoundMatches {
  query: string;
  matches: ConversationMatch[];
}

const isOption = (row: { kind: string }): row is PaletteOptionRow => row.kind === "option";

// The chips over the list (mockup manual-20261115-1200-paleta-variantes, A): which groups each one keeps.
const FILTERS = [
  { id: "all", label: "Todo" },
  { id: "sessions", label: "Sesiones" },
  { id: "actions", label: "Acciones" },
  { id: "messages", label: "Mensajes" },
] as const;
type PaletteFilter = (typeof FILTERS)[number]["id"];
const FILTER_GROUPS: Record<Exclude<PaletteFilter, "all">, string[]> = {
  sessions: ["Recientes", "Sesiones", "Workspaces"],
  actions: ["Acciones", "Ir a"],
  messages: ["En las conversaciones"],
};
const filterRows = (rows: PaletteRow[], filter: PaletteFilter) => {
  if (filter === "all") return rows;
  const groups = FILTER_GROUPS[filter];
  let isKept = false;
  return rows.filter((row) => {
    if (row.kind === "group") isKept = groups.includes(row.label);
    return isKept;
  });
};

// The project chip: the picked workspace's favicon, else a folder.
const ProjectChipIcon = ({ workspaceId }: { workspaceId: string }) => {
  const favicon = useFavicon(workspaceId);
  return favicon ? <img className="palette-project-favicon" src={favicon} alt="" /> : <PaletteIcon name="folder" />;
};

// The row's box: sessions and projects show their project (its icon, else its initial over its color); the rest, their own icon.
const PaletteRowIcon = ({ row, workspaces }: { row: PaletteOptionRow; workspaces?: Workspace[] }) =>
  row.workspaceId && (row.icon === "chat" || row.icon === "folder") ? (
    <WorkspaceTile workspace={workspaces?.find((workspace) => workspace.id === row.workspaceId)} />
  ) : (
    <span className={`palette-ic is-${row.icon}`} aria-hidden="true">
      <PaletteIcon name={row.icon} />
    </span>
  );

// Command palette (Ctrl+K, after T3 Code): sessions from every workspace, workspaces, actions and, from two letters
// on, matches inside the conversations themselves.
export const CommandPalette = () => {
  const openCount = usePaletteStore((state) => state.openCount);
  usePaletteShortcut();
  return <PaletteDialog key={openCount} />;
};

const PaletteDialog = () => {
  const isOpen = usePaletteStore((state) => state.isOpen);
  const close = usePaletteStore((state) => state.close);
  const [input, setInput] = useState("");
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<FoundMatches | null>(null);
  const [filter, setFilter] = useState<PaletteFilter>("all");
  // Project filter: the list turns into a workspace picker, and once one is picked everything is narrowed to it.
  const [projectId, setProjectId] = useState<string | null>(null);
  const [isPickingProject, setPickingProject] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  // Solo las flechas mueven la lista hasta la fila elegida: si cada refresco de sesiones lo hiciera, la rueda no
  // serviría (la lista volvía sola a la selección).
  const revealActive = useRef(false);
  const workspaces = useQuery(workspacesQuery).data;
  const sessions = useQuery({ ...paletteSessionsQuery, enabled: isOpen }).data;
  const { actions, openSession, openWorkspace } = usePaletteActions();
  const articles = useQuery({ ...kbListQuery, enabled: isOpen }).data;
  const goToView = useGoToView();
  const openArticle = useCallback(
    (slug: string) => {
      useKbStore.getState().setOpenSlug(slug);
      void goToView("kb");
    },
    [goToView],
  );

  const query = input.trim();
  const pickProject = useCallback((workspaceId: string | null) => {
    setProjectId(workspaceId);
    setPickingProject(false);
    setInput("");
    setActive(0);
    inputRef.current?.focus();
  }, []);
  const allRows = useMemo(
    () => buildPaletteRows({ query, sessions: sessions ?? [], workspaces: workspaces ?? [], actions, matches: found?.query === query ? found.matches : null, projectId, openSession, openWorkspace, articles, openArticle }),
    [actions, articles, found, openArticle, openSession, openWorkspace, projectId, query, sessions, workspaces],
  );
  const projectRows = useMemo(
    () => (isPickingProject ? buildProjectRows({ query, sessions: sessions ?? [], workspaces: workspaces ?? [], pick: pickProject }) : []),
    [isPickingProject, pickProject, query, sessions, workspaces],
  );
  const rows = useMemo(() => (isPickingProject ? projectRows : filterRows(allRows, filter)), [allRows, filter, isPickingProject, projectRows]);
  const projectName = workspaces?.find((workspace) => workspace.id === projectId)?.name;
  const options = rows.filter(isOption);
  const activeIndex = Math.min(active, Math.max(0, options.length - 1));
  const activeRow = options[activeIndex];

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isPickingProject || query.length < PALETTE_SEARCH_MIN_CHARS) return;
    let isCurrent = true;
    const timer = window.setTimeout(async () => {
      const matches = await searchConversations(query);
      if (isCurrent) setFound({ query, matches });
    }, PALETTE_SEARCH_DELAY_MS);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, isPickingProject, query]);

  // La selección es una sola pieza que se desliza hasta la fila elegida.
  useLayoutEffect(() => {
    const highlight = highlightRef.current;
    const selected = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!highlight) return;
    highlight.style.opacity = selected ? "1" : "0";
    if (selected) {
      highlight.style.transform = `translateY(${selected.offsetTop}px)`;
      highlight.style.height = `${selected.offsetHeight}px`;
    }
  });

  useLayoutEffect(() => {
    if (!isOpen || !revealActive.current) return;
    revealActive.current = false;
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);
  // Otra búsqueda, filtro o proyecto: la lista empieza arriba.
  useLayoutEffect(() => {
    if (isOpen) listRef.current?.scrollTo({ top: 0 });
  }, [isOpen, query, filter, projectId, isPickingProject]);

  const runOption = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (!isPickingProject) close();
    option.run();
  };

  let optionIndex = -1;
  return createPortal(
    <div className="palette-backdrop" hidden={!isOpen} onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="palette" role="dialog" aria-label="Paleta de comandos">
        <div className="palette-left">
        <div className="palette-search">
          <PaletteSearchIcon />
          <input
            ref={inputRef}
            className="palette-input"
            placeholder={isPickingProject ? "Busca un proyecto…" : projectName ? `Busca en ${projectName}…` : "Busca sesiones, acciones o algo que dijiste…"}
            autoComplete="off"
            spellCheck={false}
            aria-label="Buscar"
            value={input}
            onChange={(event) => {
              setActive(0);
              setInput(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (!options.length) return;
                revealActive.current = true;
                setActive((activeIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
              } else if (event.key === "Enter") {
                event.preventDefault();
                runOption(activeIndex);
              } else if (event.key === "Backspace" && !input && projectId && !isPickingProject) {
                event.preventDefault();
                pickProject(null);
              } else if (event.key === "Tab" && isPickingProject) {
                event.preventDefault();
              } else if (event.key === "Tab") {
                event.preventDefault();
                const at = FILTERS.findIndex((candidate) => candidate.id === filter);
                setActive(0);
                setFilter(FILTERS[(at + (event.shiftKey ? FILTERS.length - 1 : 1)) % FILTERS.length]?.id ?? "all");
              } else if (event.key === "Escape") {
                event.preventDefault();
                if (isPickingProject) {
                  setPickingProject(false);
                  setInput("");
                  setActive(0);
                } else close();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-chips" role="tablist" aria-label="Filtrar">
          {FILTERS.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              role="tab"
              className="palette-chip"
              aria-selected={filter === candidate.id}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setActive(0);
                setFilter(candidate.id);
              }}
            >
              {candidate.label}
            </button>
          ))}
          <span className="palette-chips-gap" />
          <button
            type="button"
            className={projectId ? "palette-chip palette-project is-set" : "palette-chip palette-project"}
            aria-pressed={isPickingProject}
            title={projectId ? "Cambiar de proyecto" : "Filtrar por proyecto"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setPickingProject(!isPickingProject);
              setInput("");
              setActive(0);
            }}
          >
            {projectId ? <ProjectChipIcon workspaceId={projectId} /> : <PaletteIcon name="folder" />}
            {projectName ?? "Proyecto"}
          </button>
          {projectId ? (
            <button type="button" className="palette-chip palette-project-clear" aria-label="Quitar el filtro de proyecto" title="Quitar el filtro (Retroceso)" onMouseDown={(event) => event.preventDefault()} onClick={() => pickProject(null)}>
              ×
            </button>
          ) : null}
        </div>
        <div className="palette-list" role="listbox" ref={listRef}>
          <div className="palette-hl" ref={highlightRef} aria-hidden="true" />
          {rows.length ? (
            rows.map((row) => {
              if (row.kind === "group") {
                return (
                  <div className="palette-group" key={`group-${row.label}`}>
                    {row.label}
                    {row.isPending ? (
                      <>
                        {" "}
                        <span className="palette-pending">buscando…</span>
                      </>
                    ) : null}
                  </div>
                );
              }
              optionIndex += 1;
              const index = optionIndex;
              return (
                <button key={row.key} type="button" className="palette-row" role="option" data-palette-index={index} aria-selected={index === activeIndex} onClick={() => runOption(index)} onMouseMove={() => index !== activeIndex && setActive(index)}>
                  <PaletteRowIcon row={row} workspaces={workspaces} />
                  <span className="palette-text">
                    <span className="palette-label">{row.label}</span>
                    {row.sub || row.hint ? <span className="palette-sub">{row.sub ?? row.hint}</span> : null}
                  </span>
                  {row.meta ? <span className="palette-meta">{row.meta}</span> : null}
                </button>
              );
            })
          ) : (
            <div className="palette-empty">{isPickingProject ? "Ningún proyecto con ese nombre." : filter === "messages" && query.length < PALETTE_SEARCH_MIN_CHARS ? "Escribe algo para buscarlo en las conversaciones." : "Nada con eso. Prueba otras palabras."}</div>
          )}
        </div>
        <div className="palette-foot">
          <span className="palette-foot-side">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> moverte
            </span>
            <span>
              <kbd>Tab</kbd> filtro
            </span>
          </span>
          <span className="palette-foot-side">
            <span>
              <kbd>Enter</kbd> abrir
            </span>
            <span>
              <kbd>Ctrl</kbd>
              <kbd>K</kbd> cerrar
            </span>
          </span>
        </div>
        </div>
        <div className="palette-right">
          <PalettePreview row={activeRow} workspaces={workspaces ?? []} sessions={sessions ?? []} />
          {activeRow ? (
            <div className="palette-pv-bar">
              {activeRow.workspaceId && activeRow.workspaceId !== projectId && !isPickingProject ? (
                <button type="button" className="palette-btn is-ghost" onMouseDown={(event) => event.preventDefault()} onClick={() => pickProject(activeRow.workspaceId ?? null)}>
                  <PaletteIcon name="folder" />
                  Sólo {workspaces?.find((workspace) => workspace.id === activeRow.workspaceId)?.name ?? "este proyecto"}
                </button>
              ) : null}
              <span className="palette-pv-gap" />
              <button type="button" className="palette-btn is-go" onMouseDown={(event) => event.preventDefault()} onClick={() => runOption(activeIndex)}>
                {isPickingProject ? "Filtrar" : activeRow.sessionId ? "Abrir sesión" : activeRow.icon === "folder" ? "Abrir proyecto" : "Ejecutar"}
                <kbd>Enter</kbd>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
};
