import { useState, type ReactNode } from "react";
import { WORKSPACES_URL } from "./api";
import { MODE_FILTERS, MODE_LABELS } from "./constants";
import { PlusIcon, SearchIcon } from "./icons";
import { MockupThumb } from "./mockup-thumb";
import { setPref, usePref } from "./prefs-store";
import { PaletteChip, PowerChip, PowerSeal } from "./style-pack-ui";
import { usePalettes, useSuperpowers, useWorkspaceStyles } from "./style-packs";
import { PalettesView, SuperpowersView } from "./style-packs-views";
import { relativeTime } from "./time";
import type { MockupItem, Workspace } from "./types";
import { WorkspaceIcon } from "./workspace-icon";
import { WorkspacePicker } from "./workspace-picker";

const PER_WORKSPACE = 4;
const LOOSE_ID = "__sin-workspace__";
// Which page of the home is open: Inicio, Superpowers or Paletas.
const HUB_VIEW_KEY = "hubView";
type HubView = "inicio" | "superpowers" | "paletas";

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const NavIcon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
    {children}
  </svg>
);
const NAV_ICONS = {
  inicio: (
    <NavIcon>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />
    </NavIcon>
  ),
  historial: (
    <NavIcon>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2" />
    </NavIcon>
  ),
  componentes: (
    <NavIcon>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <circle cx="16.5" cy="16.5" r="3.5" />
    </NavIcon>
  ),
  referencias: (
    <NavIcon>
      <rect x="8" y="8" width="12" height="12" rx="2.5" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </NavIcon>
  ),
  superpowers: (
    <NavIcon>
      <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />
    </NavIcon>
  ),
  paletas: (
    <NavIcon>
      <path d="M12 4a8 8 0 1 0 0 16c1.1 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a3 3 0 0 0 3-3c0-5-3.6-9-8-9Z" />
      <circle cx="8" cy="11" r="1" />
      <circle cx="11" cy="7.5" r="1" />
      <circle cx="15.5" cy="8.5" r="1" />
    </NavIcon>
  ),
  workspaces: (
    <NavIcon>
      <path d="M14 4h6v6M20 4l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </NavIcon>
  ),
};

interface HomeProps {
  mockups: MockupItem[];
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  isLoading: boolean;
  onPickWorkspace: (id: string) => void;
  onOpen: (mockup: MockupItem) => void;
  onNew: (workspaceId: string | null) => void;
  onAll: (workspaceId: string | null) => void;
  renderMenu: (mockup: MockupItem) => ReactNode;
}

// Lens Mockups' home: a nav on the left (Inicio, the pages and the active workspace's style packs) and, in Inicio,
// the latest mockups of each workspace with its palette and superpowers, newest first, over the glyph field.
export const MockupsHome = ({ mockups, workspaces, activeWorkspaceId, isLoading, onPickWorkspace, onOpen, onNew, onAll, renderMenu }: HomeProps) => {
  const storedView = usePref<string>(HUB_VIEW_KEY, "inicio");
  const view: HubView = storedView === "superpowers" || storedView === "paletas" ? storedView : "inicio";
  const goTo = (next: HubView) => setPref(HUB_VIEW_KEY, next);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("all");
  const powers = useSuperpowers();
  const palettes = usePalettes();
  const styles = useWorkspaceStyles();
  const activeStyle = (activeWorkspaceId && styles[activeWorkspaceId]) || null;
  const activeName = workspaces.find((workspace) => workspace.id === activeWorkspaceId)?.name ?? "";

  const words = fold(search).split(/\s+/).filter(Boolean);
  const shown = mockups.filter((mockup) => (mode === "all" || mockup.mode === mode) && words.every((word) => fold(mockup.request).includes(word)));
  const groups = new Map<string, MockupItem[]>();
  for (const mockup of [...shown].sort((first, second) => (second.updatedAt ?? second.createdAt) - (first.updatedAt ?? first.createdAt))) {
    const key = mockup.workspaceId && workspaces.some((workspace) => workspace.id === mockup.workspaceId) ? mockup.workspaceId : LOOSE_ID;
    groups.set(key, [...(groups.get(key) ?? []), mockup]);
  }
  const rows = [...groups.entries()].map(([id, items]) => ({ id, items, name: id === LOOSE_ID ? "Sin workspace" : (workspaces.find((workspace) => workspace.id === id)?.name ?? "") }));
  const workspaceCount = new Set(mockups.map((mockup) => mockup.workspaceId ?? LOOSE_ID)).size;
  const latest = [...mockups].sort((first, second) => (second.updatedAt ?? second.createdAt) - (first.updatedAt ?? first.createdAt))[0];
  // From a workspace's row: that workspace becomes the active one and its page opens to pick.
  const styleFor = (workspaceId: string, page: HubView) => {
    onPickWorkspace(workspaceId);
    goTo(page);
  };

  const navItem = (id: HubView | "historial", label: string, extra?: ReactNode, onClick?: () => void) => (
    <button key={id} type="button" className="hub-item" aria-current={id === view ? "page" : undefined} onClick={onClick ?? (() => goTo(id as HubView))}>
      {NAV_ICONS[id]}
      {label}
      {extra}
    </button>
  );

  return (
    <section className="home" aria-label="Inicio">
      <div className="hub">
        <nav className="hub-nav" aria-label="Lens Mockups">
          <p className="hub-brand">
            Lens <i>Mockups</i>
          </p>
          <div className="hub-ws">
            <WorkspaceIcon workspaceId={activeWorkspaceId} size="small" />
            <WorkspacePicker label="Workspace" workspaces={workspaces} value={activeWorkspaceId} onChange={onPickWorkspace} />
          </div>
          {navItem("inicio", "Inicio")}
          {navItem("historial", "Historial", <span className="hub-count">{mockups.length}</span>, () => onAll(activeWorkspaceId))}
          <a className="hub-item" href="/?vista=componentes">
            {NAV_ICONS.componentes}
            Componentes
          </a>
          <a className="hub-item" href="/?vista=referencias">
            {NAV_ICONS.referencias}
            Referencias
          </a>
          {navItem("superpowers", "Superpowers", <span className="hub-count">{powers.length}</span>)}
          {navItem("paletas", "Paletas", <span className="hub-count">{palettes.length}</span>)}
          {activeName && activeStyle && (activeStyle.superpowers.length || activeStyle.palette) ? (
            <>
              <p className="hub-group">De {activeName}</p>
              {palettes
                .filter((palette) => palette.id === activeStyle.palette)
                .map((palette) => (
                  <button key={palette.id} type="button" className="hub-item" onClick={() => goTo("paletas")}>
                    <span className="hub-swatch" style={{ background: palette.tokens.find((token) => token.name === "acento")?.value ?? palette.tokens[0]?.value }} />
                    {palette.name}
                  </button>
                ))}
              {powers
                .filter((power) => activeStyle.superpowers.includes(power.id))
                .map((power) => (
                  <button key={power.id} type="button" className="hub-item" onClick={() => goTo("superpowers")}>
                    <PowerSeal power={power} size={20} />
                    {power.name}
                  </button>
                ))}
            </>
          ) : null}
          <div className="hub-foot">
            <a className="hub-item" href={WORKSPACES_URL} target="_blank" rel="noreferrer">
              {NAV_ICONS.workspaces}
              Workspaces
            </a>
            <button type="button" className="btn primary hub-new" aria-keyshortcuts="N" onClick={() => onNew(null)}>
              <PlusIcon />
              Nuevo mockup
              <kbd className="kbd">N</kbd>
            </button>
          </div>
        </nav>

        <div className="home-scroll">
          {view === "superpowers" ? <SuperpowersView workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} /> : null}
          {view === "paletas" ? <PalettesView workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} /> : null}
          {view === "inicio" ? (
            <>
              <header className="home-hero">
                <div>
                  <h2>
                    ¿Qué <em>diseñamos</em> hoy?
                  </h2>
                  <p>
                    {mockups.length} mockups en {workspaceCount} {workspaceCount === 1 ? "workspace" : "workspaces"}
                    {latest ? ` · el último ${relativeTime(latest.updatedAt ?? latest.createdAt)}` : ""}
                  </p>
                </div>
                <label className="home-search">
                  <SearchIcon />
                  <input type="search" placeholder="Buscar un mockup" value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
              </header>
              <div className="home-filters" role="group" aria-label="Filtrar por modo">
                {MODE_FILTERS.map((filter) => (
                  <button key={filter.id} type="button" className="home-chip" aria-pressed={mode === filter.id} onClick={() => setMode(filter.id)}>
                    {filter.label}
                  </button>
                ))}
              </div>

              {isLoading ? <p className="home-note">Cargando mockups…</p> : null}
              {!isLoading && !mockups.length ? <p className="home-note">Aún no hay mockups. Pide el primero y aparece aquí.</p> : null}
              {!isLoading && mockups.length && !rows.length ? <p className="home-note">Ningún mockup coincide{search.trim() ? ` con «${search.trim()}»` : ""}.</p> : null}

              {rows.map((row) => {
                const style = row.id === LOOSE_ID ? null : styles[row.id];
                const palette = palettes.find((item) => item.id === style?.palette);
                const rowPowers = powers.filter((power) => style?.superpowers.includes(power.id));
                return (
                  <section key={row.id} className="home-row" aria-label={row.name}>
                    <div className="home-row-head">
                      <WorkspaceIcon workspaceId={row.id === LOOSE_ID ? null : row.id} size="small" />
                      <b>{row.name}</b>
                      <span>{row.items.length}</span>
                      {row.id !== LOOSE_ID ? (
                        <span className="home-row-packs">
                          {palette ? (
                            <button type="button" className="home-pack" onClick={() => styleFor(row.id, "paletas")}>
                              <PaletteChip palette={palette} />
                            </button>
                          ) : (
                            <button type="button" className="home-pick" onClick={() => styleFor(row.id, "paletas")}>
                              {NAV_ICONS.paletas}
                              Elegir paleta
                            </button>
                          )}
                          {rowPowers.length ? (
                            rowPowers.map((power) => (
                              <button key={power.id} type="button" className="home-pack" onClick={() => styleFor(row.id, "superpowers")}>
                                <PowerChip power={power} />
                              </button>
                            ))
                          ) : (
                            <button type="button" className="home-pick" onClick={() => styleFor(row.id, "superpowers")}>
                              {NAV_ICONS.superpowers}
                              Elegir superpowers
                            </button>
                          )}
                        </span>
                      ) : null}
                      <span className="home-row-gap" />
                      {row.id !== LOOSE_ID ? (
                        <button type="button" className="home-link" onClick={() => onNew(row.id)}>
                          <PlusIcon size={13} />
                          Nuevo
                        </button>
                      ) : null}
                      <button type="button" className="home-link" onClick={() => onAll(row.id === LOOSE_ID ? null : row.id)}>
                        Ver todos
                      </button>
                    </div>
                    <div className="home-cards">
                      {row.items.slice(0, PER_WORKSPACE).map((item) => (
                        <div key={item.id} className="home-card-wrap">
                          <button type="button" className="home-card" onClick={() => onOpen(item)}>
                            <MockupThumb mockupId={item.id} hasCapture={item.hasCapture} kind={item.kind} />
                            <span className="home-card-text">
                              <span className="home-card-title">{item.request}</span>
                              <span className="home-card-meta">
                                {MODE_LABELS[item.mode] ?? item.mode} · {relativeTime(item.updatedAt ?? item.createdAt)}
                              </span>
                            </span>
                          </button>
                          {renderMenu(item)}
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};
