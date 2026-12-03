import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronIcon, CloseIcon, SearchIcon } from "./icons";
import { setPref, usePref } from "./prefs-store";
import type { Workspace } from "./types";

// Picking a workspace: a modal (native <dialog>) with every workspace as a tile with its icon, the recent ones first.
// The focus stays in the search box; the arrows move through the tiles (up and down by rows) and Enter picks.
const RECENT_KEY = "recent-workspaces";
const RECENT_MAX = 6;

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// The favicon, or the name's initial when the project has none.
const TileIcon = ({ workspace }: { workspace: Workspace }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="wsp-initial">{workspace.name.trim().charAt(0).toUpperCase() || "·"}</span>;
  return <img src={`/api/workspaces/${workspace.id}/favicon`} alt="" onError={() => setFailed(true)} onLoad={(event) => event.currentTarget.naturalWidth === 0 && setFailed(true)} />;
};

export const WorkspacePicker = ({ workspaces, value, onChange, label }: { workspaces: Workspace[]; value: string | null; onChange: (id: string) => void; label: string }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const recentStamps = usePref<Record<string, number>>(RECENT_KEY, {});

  const words = fold(search).split(/\s+/).filter(Boolean);
  const matching = workspaces.filter((workspace) => words.every((word) => fold(workspace.name).includes(word)));
  const recent = words.length
    ? []
    : workspaces
        .filter((workspace) => recentStamps[workspace.id])
        .sort((first, second) => (recentStamps[second.id] ?? 0) - (recentStamps[first.id] ?? 0))
        .slice(0, RECENT_MAX);
  // One sequence for the keyboard: the recent tiles, then all of them (a recent one shows up in both).
  const tiles = [...recent.map((workspace) => ({ workspace, key: `r-${workspace.id}` })), ...matching.map((workspace) => ({ workspace, key: `a-${workspace.id}` }))];
  const boundedIndex = Math.min(activeIndex, tiles.length - 1);
  const tileId = (index: number) => `${listId}-tile-${index}`;

  useEffect(() => {
    gridRef.current?.querySelector(`[data-index="${boundedIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [boundedIndex]);

  const open = () => {
    setSearch("");
    const current = recent.findIndex((workspace) => workspace.id === value);
    setActiveIndex(Math.max(0, current));
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector("input")?.focus();
  };
  const pick = (id: string) => {
    setPref(RECENT_KEY, Object.fromEntries(Object.entries({ ...recentStamps, [id]: Date.now() }).sort((first, second) => second[1] - first[1]).slice(0, RECENT_MAX * 2)));
    onChange(id);
    dialogRef.current?.close();
  };

  // How many tiles fit in a row of the grid the active tile is in, to move up and down by rows.
  const columnsAt = (index: number) => {
    const grid = gridRef.current?.querySelector(`[data-index="${index}"]`)?.parentElement;
    return grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!tiles.length) return;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columnsAt(boundedIndex), ArrowUp: -columnsAt(boundedIndex) }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      setActiveIndex((index) => Math.min(tiles.length - 1, Math.max(0, Math.min(index, tiles.length - 1) + step)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const tile = tiles[boundedIndex];
      if (tile) pick(tile.workspace.id);
    }
  };

  const renderTile = (workspace: Workspace, index: number, key: string) => (
    <button
      key={key}
      id={tileId(index)}
      data-index={index}
      type="button"
      role="option"
      tabIndex={-1}
      className="wsp-tile"
      aria-selected={index === boundedIndex}
      aria-current={workspace.id === value || undefined}
      onPointerMove={() => setActiveIndex(index)}
      onClick={() => pick(workspace.id)}
    >
      <span className="wsp-icon">
        <TileIcon workspace={workspace} />
      </span>
      <span className="wsp-name">{workspace.name}</span>
    </button>
  );
  const current = workspaces.find((workspace) => workspace.id === value);

  return (
    <>
      <button type="button" className="ws-trigger" aria-haspopup="dialog" aria-label={`${label}: ${current?.name ?? "ninguno"}`} onClick={open}>
        <span>{current?.name ?? label}</span>
        <ChevronIcon />
      </button>
      <dialog ref={dialogRef} className="wsp-dialog" aria-label={label} onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()}>
        <div className="wsp-inner">
          <header className="wsp-head">
            <label className="option-search wsp-search">
              <SearchIcon />
              <input
                type="search"
                placeholder="Buscar workspace"
                value={search}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={tiles.length ? tileId(boundedIndex) : undefined}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onKeyDown}
              />
            </label>
            <button type="button" className="wsp-close" aria-label="Cerrar" onClick={() => dialogRef.current?.close()}>
              <CloseIcon />
            </button>
          </header>
          <div ref={gridRef} id={listId} role="listbox" aria-label={label} className="wsp-body">
            {recent.length ? (
              <section>
                <h2>Recientes</h2>
                <div className="wsp-grid">{recent.map((workspace, index) => renderTile(workspace, index, `r-${workspace.id}`))}</div>
              </section>
            ) : null}
            {matching.length ? (
              <section>
                <h2>{words.length ? `${matching.length === 1 ? "1 resultado" : `${matching.length} resultados`}` : "Todos"}</h2>
                <div className="wsp-grid">{matching.map((workspace, index) => renderTile(workspace, recent.length + index, `a-${workspace.id}`))}</div>
              </section>
            ) : (
              <p className="wsp-empty">Ningún workspace coincide con «{search.trim()}».</p>
            )}
          </div>
          <footer className="wsp-foot">
            <span>
              <kbd className="kbd">↑↓←→</kbd> moverse
            </span>
            <span>
              <kbd className="kbd">Enter</kbd> abrir
            </span>
            <span>
              <kbd className="kbd">Esc</kbd> cerrar
            </span>
          </footer>
        </div>
      </dialog>
    </>
  );
};
