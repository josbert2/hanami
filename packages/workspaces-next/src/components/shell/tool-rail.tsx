import { useQuery } from "@tanstack/react-query";
import { composerWorkspaceQuery } from "@/components/composer/composer-queries";
import { useSidePanel, type SurfaceId } from "@/components/side-panel";
import { SURFACE_TITLES } from "@/components/side-panel/side-panel-constants";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { ToolRailBunker } from "./tool-rail-bunker";
import { ToolRailLens } from "./tool-rail-lens";
import { RAIL_SLOTS } from "./tool-rail-slot";
import { ToolRailViews } from "./tool-rail-views";
import "@/styles/tool-rail.css";

// The right-hand bar (like the Code tab of Claude's app): the side panel's surfaces one click away, the uncommitted
// count on Diff. Clicking the surface already on screen closes the panel.
const TOP: { id: SurfaceId; path: string }[] = [
  { id: "files", path: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" },
  { id: "diff", path: "M6 4v10M6 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM18 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM18 10.5c0 4-6 3-11.2 5.4" },
  { id: "github", path: "M6 5.5a2 2 0 1 0 0 .01M6 7.5v9M6 16.5a2 2 0 1 0 0 .01M18 16.5a2 2 0 1 0 0 .01M18 14.5V9a3 3 0 0 0-3-3h-4M13 4l-2 2 2 2" },
];
const BOTTOM: { id: SurfaceId; path: string }[] = [
  { id: "terminal", path: "m5 7 4.5 4.5L5 16M12 17h7" },
  { id: "browser", path: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5Z" },
  { id: "device", path: "M4.5 5.5h15a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1ZM9 19.5h6M12 16v3.5" },
];

export const ToolRail = () => {
  const workspaceId = useCurrentWorkspaceId();
  const { isOpen, surface, setOpen, setSurface } = useSidePanel();
  const dirty = useQuery({ ...composerWorkspaceQuery(workspaceId ?? ""), enabled: Boolean(workspaceId) }).data?.git?.dirtyFiles ?? 0;
  // Sin workspace abierto el riel queda solo con Vistas, abajo (el hueco lo empuja), para no perder Oficina, Director
  // y Diseño, que ya no están en el pie.
  if (!workspaceId)
    return (
      <nav className="tool-rail is-views-only" aria-label="Vistas" data-tip-side="left">
        <span className="tool-rail-gap" />
        <ToolRailViews />
      </nav>
    );

  const open = (id: SurfaceId) => {
    if (isOpen && surface === id) return setOpen(false);
    if (!isOpen) setOpen(true);
    setSurface(id);
  };
  const button = ({ id, path }: { id: SurfaceId; path: string }) => (
    <button key={id} type="button" className="tool-rail-btn" aria-pressed={isOpen && surface === id} aria-label={SURFACE_TITLES[id]} data-tip={SURFACE_TITLES[id]} onClick={() => open(id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
      {id === "diff" && dirty ? <span className="tool-rail-count">{dirty > 99 ? "99+" : dirty}</span> : null}
    </button>
  );
  // Mockup manual-20261115-1900-cabecera-rail A: the team's agents on top, then two groups, Código (files, git, PRs,
  // and the Entorno panel) and Ejecutar (terminal, browser, device and Lens' eye). The header portals its pieces into
  // the slots (tool-rail-slot.tsx).
  return (
    <nav className="tool-rail" aria-label="Herramientas del workspace" data-tip-side="left">
      <div className="tool-rail-slot is-agents" id={RAIL_SLOTS.agents} />
      {TOP.map(button)}
      <div className="tool-rail-slot" id={RAIL_SLOTS.code} />
      <span className="tool-rail-gap" />
      <span className="tool-rail-sep" aria-hidden="true" />
      {BOTTOM.map(button)}
      <span className="tool-rail-sep" aria-hidden="true" />
      <div className="tool-rail-slot" id={RAIL_SLOTS.run} />
      <ToolRailLens />
      <span className="tool-rail-sep" aria-hidden="true" />
      <ToolRailBunker />
      <span className="tool-rail-sep" aria-hidden="true" />
      <ToolRailViews />
    </nav>
  );
};
