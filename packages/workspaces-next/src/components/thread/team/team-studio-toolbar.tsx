import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { gatherCatalogQuery } from "@/components/views/office/office-queries";
import { swatchStyle, type StudioZone, ZONE_KINDS, FLOOR_STYLES, partOfEntry, STUDIO_CELL_PX, type StudioItem, type StudioSelection, studioUrl, styleOf, useStudioTiles, useTeamStudioStore, variantsOf, WALL_STYLES } from "./team-studio";

interface ToolbarAnchor {
  left: number;
  top: number;
}

const Chevron = () => (
  <svg className="tsb-chevron" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const TrashButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="tsb-icon" aria-label="Quitar" title="Quitar (Supr)" onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  </button>
);

// The bar over what you picked in the Estudio, like Gather's: a painted area changes its floor or wall and goes away;
// an object changes colour, turns, duplicates or goes away.
export const TeamStudioToolbar = ({ workspaceId, selection, item, zone, anchor }: { workspaceId: string; selection: StudioSelection; item: StudioItem | undefined; zone: StudioZone | undefined; anchor: ToolbarAnchor }) => {
  const catalog = useQuery(gatherCatalogQuery).data ?? [];
  const tiles = useStudioTiles(workspaceId);
  const [menu, setMenu] = useState<"style" | "color" | null>(null);
  const studio = useTeamStudioStore.getState();

  if (selection.kind === "zone") {
    if (!zone) return null;
    return (
      <div className="tsb" style={{ left: anchor.left, top: anchor.top }} onMouseDown={(event) => event.stopPropagation()}>
        <select
          className="tsb-select"
          value={zone.kind}
          aria-label="Tipo de zona"
          onChange={(event) => {
            const kind = ZONE_KINDS.find((candidate) => candidate.id === event.target.value);
            if (!kind) return;
            const wasDefaultName = ZONE_KINDS.some((candidate) => candidate.name === zone.name);
            studio.updateZone(workspaceId, zone.id, { kind: kind.id, ...(wasDefaultName ? { name: kind.name } : {}) });
          }}
        >
          {ZONE_KINDS.map((kind) => (
            <option key={kind.id} value={kind.id}>
              {kind.name}
            </option>
          ))}
        </select>
        <span className="tsb-sep" />
        <input className="tsb-input" value={zone.name} aria-label="Nombre de la zona" onChange={(event) => studio.updateZone(workspaceId, zone.id, { name: event.target.value })} />
        <span className="tsb-sep" />
        <TrashButton onClick={() => studio.removeZone(workspaceId, zone.id)} />
      </div>
    );
  }

  if (selection.kind === "cells") {
    const { layer, cells } = selection;
    const styleId = (cells[0] && tiles[cells[0]]?.[layer]) ?? "";
    const current = styleOf(layer, styleId);
    return (
      <div className="tsb" style={{ left: anchor.left, top: anchor.top }} onMouseDown={(event) => event.stopPropagation()}>
        <button type="button" className="tsb-group" aria-expanded={menu === "style"} onClick={() => setMenu(menu === "style" ? null : "style")}>
          {layer === "floor" ? "Piso" : "Muro"}
          <i className="tsb-swatch" style={swatchStyle(current)} />
          <Chevron />
        </button>
        <span className="tsb-sep" />
        <span className="tsb-count">
          {cells.length} {cells.length === 1 ? "celda" : "celdas"}
        </span>
        <span className="tsb-sep" />
        <TrashButton onClick={() => studio.clearCells(workspaceId, layer, cells)} />
        {menu === "style" ? (
          <div className="tsb-menu" role="radiogroup" aria-label={layer === "floor" ? "Estilo de piso" : "Estilo de muro"}>
            {(layer === "floor" ? FLOOR_STYLES : WALL_STYLES).map((style) => (
              <button
                key={style.id}
                type="button"
                role="radio"
                aria-checked={style.id === styleId}
                className="tsb-option"
                onClick={() => {
                  studio.restyleCells(workspaceId, layer, cells, style.id);
                  studio.setStyle(layer, style.id);
                  setMenu(null);
                }}
              >
                <i className="tsb-swatch" style={swatchStyle(style)} />
                {style.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (!item) return null;
  const { colors, facings } = variantsOf(catalog, item.file);
  const turn = () => {
    const index = facings.findIndex((entry) => entry.file === item.file);
    const next = facings[(index + 1) % facings.length];
    if (next) studio.replace(workspaceId, item.id, { ...partOfEntry(next), left: item.left, top: item.top });
  };
  const duplicate = () => {
    const [id] = studio.place(workspaceId, [{ file: item.file, left: item.left + STUDIO_CELL_PX * 2, top: item.top, width: item.width, height: item.height }]);
    if (id) studio.select({ kind: "object", id });
  };

  return (
    <div className="tsb" style={{ left: anchor.left, top: anchor.top }} onMouseDown={(event) => event.stopPropagation()}>
      {colors.length > 1 ? (
        <>
          <button type="button" className="tsb-group" aria-expanded={menu === "color"} onClick={() => setMenu(menu === "color" ? null : "color")}>
            Color
            <img className="tsb-thumb" src={studioUrl(item.file)} alt="" />
            <Chevron />
          </button>
          <span className="tsb-sep" />
        </>
      ) : null}
      {facings.length > 1 ? (
        <>
          <button type="button" className="tsb-group" onClick={turn}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
            </svg>
            Girar
          </button>
          <span className="tsb-sep" />
        </>
      ) : null}
      <button type="button" className="tsb-group" onClick={duplicate}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 9h11v11H9zM5 15H4V4h11v1" />
        </svg>
        Duplicar
      </button>
      <span className="tsb-sep" />
      <TrashButton onClick={() => studio.remove(workspaceId, item.id)} />
      {menu === "color" ? (
        <div className="tsb-menu is-grid" role="radiogroup" aria-label="Color">
          {colors.map((entry) => (
            <button
              key={entry.file}
              type="button"
              role="radio"
              aria-checked={entry.file === item.file}
              className="tsb-variant"
              title={entry.color ?? entry.name}
              onClick={() => {
                studio.replace(workspaceId, item.id, { ...partOfEntry(entry), left: item.left, top: item.top });
                setMenu(null);
              }}
            >
              <img src={studioUrl(entry.file)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};
