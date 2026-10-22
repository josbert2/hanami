import { type MouseEvent as ReactMouseEvent, useEffect, useRef, useState } from "react";
import type { OfficeLayout } from "./team-office-layout";
import {
  cellAt,
  cellOf,
  connectedCells,
  isPlacementBlocked,
  partOfEntry,
  snap,
  STUDIO_CELL_PX,
  type StudioPart,
  type StudioZone,
  styleOf,
  studioLayerOf,
  studioSolidsOf,
  studioUrl,
  useStudioItems,
  useStudioPlan,
  ZONE_KINDS,
  useStudioTiles,
  useTeamStudioStore,
  wallSolidsOf,
} from "./team-studio";
import { TeamStudioToolbar } from "./team-studio-toolbar";
import { isPet } from "./use-office-pets";

const TOOLBAR_GAP_PX = 12;
const TOOLBAR_HEIGHT_PX = 44;
const WALL_FACE_PX = STUDIO_CELL_PX;
const MIN_ZONE_PX = STUDIO_CELL_PX * 2;
const AVATAR_HALF_PX = 32;
const AVATAR_FEET_PX = 56;
const SEAT_AGENTS = 4;

// A painted wall: the flat styles by class, a Gather piece by image (a door spans two cells: each shows its half).
const WallCell = ({ wall, left, top }: { wall: string; left: number; top: number }) => {
  const style = styleOf("wall", wall);
  if (!style?.image) return <i className={`tst-wall tst-wall-${wall}`} style={{ left, top: top - WALL_FACE_PX, zIndex: 4 }} />;
  const column = Math.round(left / STUDIO_CELL_PX);
  return (
    <i
      className="tst-wall is-image"
      style={{
        left,
        top: top - WALL_FACE_PX,
        zIndex: 4,
        backgroundImage: `url(${style.image})`,
        backgroundSize: style.isDoor ? `${STUDIO_CELL_PX * 2}px 64px` : `${STUDIO_CELL_PX}px 64px`,
        backgroundPosition: style.isDoor ? `${-(column % 2) * STUDIO_CELL_PX}px 0` : "0 0",
      }}
    />
  );
};

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
const snapCell = (value: number) => Math.round(value / STUDIO_CELL_PX) * STUDIO_CELL_PX;

// The zone with the dragged handle's edges moved to the pointer (snapped to the grid, never smaller than two cells).
const resizedZone = (zone: StudioZone, handle: string, point: MapPoint) => {
  let left = zone.left;
  let top = zone.top;
  let right = zone.left + zone.width;
  let bottom = zone.top + zone.height;
  if (handle.includes("w")) left = Math.min(snapCell(point.mapX), right - MIN_ZONE_PX);
  if (handle.includes("e")) right = Math.max(snapCell(point.mapX), left + MIN_ZONE_PX);
  if (handle.includes("n")) top = Math.min(snapCell(point.mapY), bottom - MIN_ZONE_PX);
  if (handle.includes("s")) bottom = Math.max(snapCell(point.mapY), top + MIN_ZONE_PX);
  return { left, top, width: right - left, height: bottom - top };
};

const rectBetween = (from: MapPoint, to: MapPoint) => {
  const left = Math.floor(Math.min(from.mapX, to.mapX) / STUDIO_CELL_PX) * STUDIO_CELL_PX;
  const top = Math.floor(Math.min(from.mapY, to.mapY) / STUDIO_CELL_PX) * STUDIO_CELL_PX;
  const right = Math.ceil(Math.max(from.mapX, to.mapX) / STUDIO_CELL_PX) * STUDIO_CELL_PX;
  const bottom = Math.ceil(Math.max(from.mapY, to.mapY) / STUDIO_CELL_PX) * STUDIO_CELL_PX;
  return { left, top, width: right - left, height: bottom - top };
};

interface MapPoint {
  mapX: number;
  mapY: number;
}

interface Camera {
  cameraX: number;
  cameraY: number;
  scale: number;
}

const boundsOfCells = (cells: readonly string[], layer: "floor" | "wall") => {
  const positions = cells.map(cellOf);
  const left = Math.min(...positions.map((cell) => cell.left));
  const top = Math.min(...positions.map((cell) => cell.top)) - (layer === "wall" ? WALL_FACE_PX : 0);
  const right = Math.max(...positions.map((cell) => cell.left)) + STUDIO_CELL_PX;
  const bottom = Math.max(...positions.map((cell) => cell.top)) + STUDIO_CELL_PX;
  return { left, top, width: right - left, height: bottom - top };
};

// Everything the Estudio adds to the office: painted floors and walls on the grid, placed Gather objects, the preview
// of what you're about to place, the selection and its bar. The map's mouse events come here while the Estudio is open.
export const useOfficeStudio = (workspaceId: string, layout: OfficeLayout) => {
  const items = useStudioItems(workspaceId);
  const tiles = useStudioTiles(workspaceId);
  const isOpen = useTeamStudioStore((state) => state.isOpen);
  const pick = useTeamStudioStore((state) => state.pick);
  const tool = useTeamStudioStore((state) => state.tool);
  const selection = useTeamStudioStore((state) => state.selection);
  const plan = useStudioPlan(workspaceId);
  const seatAgent = useTeamStudioStore((state) => state.seatAgent);
  const zoneDragRef = useRef<MapPoint | null>(null);
  const resizeRef = useRef<{ handle: string; zone: StudioZone } | null>(null);
  const [zoneDraft, setZoneDraft] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [, setMeasuredCount] = useState(0);
  const remeasure = () => setMeasuredCount((count) => count + 1);
  const solids = [...studioSolidsOf(items, remeasure), ...wallSolidsOf(tiles)];
  const pickedParts: readonly StudioPart[] = !pick ? [] : pick.kind === "object" ? [partOfEntry(pick.entry)] : pick.template.parts;
  const pickedWidth = Math.max(0, ...pickedParts.map((part) => part.left + part.width));
  const pickedHeight = Math.max(0, ...pickedParts.map((part) => part.top + part.height));
  const [ghost, setGhost] = useState<{ left: number; top: number } | null>(null);
  const [hoverCell, setHoverCell] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const lastPaintedRef = useRef<string | null>(null);
  const isPaintingRef = useRef(false);

  useEffect(() => {
    const endGesture = () => {
      dragRef.current = null;
      resizeRef.current = null;
      isPaintingRef.current = false;
      lastPaintedRef.current = null;
    };
    window.addEventListener("mouseup", endGesture);
    return () => {
      window.removeEventListener("mouseup", endGesture);
      useTeamStudioStore.getState().close();
    };
  }, []);

  const placedPartsAt = (left: number, top: number) => pickedParts.map((part) => ({ ...part, left: left + part.left, top: top + part.top }));
  const isBlockedAt = (left: number, top: number) => isPlacementBlocked(placedPartsAt(left, top), solids, layout, remeasure);
  const isGhostBlocked = ghost ? isBlockedAt(ghost.left, ghost.top) : false;
  const pickOrigin = ({ mapX, mapY }: MapPoint) => ({ left: snap(mapX - pickedWidth / 2), top: snap(mapY - pickedHeight / 2) });

  const paintAt = (point: MapPoint) => {
    const cell = cellAt(point.mapX, point.mapY);
    if (cell === lastPaintedRef.current) return;
    lastPaintedRef.current = cell;
    useTeamStudioStore.getState().paint(workspaceId, cell);
  };

  const onMouseDown = (point: MapPoint) => {
    if (!isOpen || pick) return;
    if (tool === "zone") {
      zoneDragRef.current = point;
      setZoneDraft(rectBetween(point, point));
      return;
    }
    if (tool === "seat") {
      const studio = useTeamStudioStore.getState();
      studio.placeSeat(workspaceId, seatAgent, { left: snap(point.mapX - AVATAR_HALF_PX), top: snap(point.mapY - AVATAR_FEET_PX) });
      // The next click places the next agent's seat.
      studio.setSeatAgent((seatAgent % SEAT_AGENTS) + 1);
      return;
    }
    if (tool) {
      isPaintingRef.current = true;
      lastPaintedRef.current = null;
      paintAt(point);
      return;
    }
    const cell = cellAt(point.mapX, point.mapY);
    const studio = useTeamStudioStore.getState();
    const layer = tiles[cell]?.wall ? "wall" : tiles[cell]?.floor ? "floor" : null;
    if (layer) {
      studio.select({ kind: "cells", layer, cells: connectedCells(tiles, cell, layer) });
      return;
    }
    // The smallest zone under the click (a room inside a bigger one wins).
    const zone = plan.zones
      .filter((candidate) => point.mapX >= candidate.left && point.mapX <= candidate.left + candidate.width && point.mapY >= candidate.top && point.mapY <= candidate.top + candidate.height)
      .sort((first, second) => first.width * first.height - second.width * second.height)[0];
    studio.select(zone ? { kind: "zone", id: zone.id } : null);
  };

  // True when the Estudio handled the move (the room hover and desk tips stay off meanwhile).
  const onMouseMove = (point: MapPoint) => {
    if (!isOpen) return false;
    const resize = resizeRef.current;
    if (resize) {
      useTeamStudioStore.getState().updateZone(workspaceId, resize.zone.id, resizedZone(resize.zone, resize.handle, point));
      return true;
    }
    const drag = dragRef.current;
    if (drag) {
      useTeamStudioStore.getState().move(workspaceId, drag.id, snap(point.mapX - drag.offsetX), snap(point.mapY - drag.offsetY));
      return true;
    }
    if (isPaintingRef.current) paintAt(point);
    if (zoneDragRef.current) setZoneDraft(rectBetween(zoneDragRef.current, point));
    if (tool) {
      const cell = cellAt(point.mapX, point.mapY);
      if (cell !== hoverCell) setHoverCell(cell);
    }
    if (pick) {
      const next = pickOrigin(point);
      if (next.left !== ghost?.left || next.top !== ghost?.top) setGhost(next);
    }
    return true;
  };

  const onClick = (point: MapPoint) => {
    if (!pick) return;
    const { left, top } = pickOrigin(point);
    if (isBlockedAt(left, top)) return;
    const studio = useTeamStudioStore.getState();
    studio.place(workspaceId, placedPartsAt(left, top));
    if (pick.kind === "template") studio.choose(null);
  };

  const onMouseUp = () => {
    const draft = zoneDraft;
    zoneDragRef.current = null;
    setZoneDraft(null);
    if (!draft || draft.width < MIN_ZONE_PX || draft.height < MIN_ZONE_PX) return;
    const studio = useTeamStudioStore.getState();
    const kind = ZONE_KINDS[0];
    const id = studio.addZone(workspaceId, { kind: kind?.id ?? "meeting", name: kind?.name ?? "Sala", ...draft });
    studio.select({ kind: "zone", id });
  };

  const onMouseLeave = () => {
    setGhost(null);
    setHoverCell(null);
  };

  const startDrag = (id: string, point: MapPoint, item: { left: number; top: number }) => {
    useTeamStudioStore.getState().select({ kind: "object", id });
    dragRef.current = { id, offsetX: point.mapX - item.left, offsetY: point.mapY - item.top };
  };

  const selectedItem = selection?.kind === "object" ? items.find((item) => item.id === selection.id) : undefined;
  const selectedZone = selection?.kind === "zone" ? plan.zones.find((zone) => zone.id === selection.id) : undefined;
  const selectionBox = selectedItem
    ? { left: selectedItem.left, top: selectedItem.top, width: selectedItem.width, height: selectedItem.height }
    : selectedZone
      ? { left: selectedZone.left, top: selectedZone.top, width: selectedZone.width, height: selectedZone.height }
      : selection?.kind === "cells" && selection.cells.length
      ? boundsOfCells(selection.cells, selection.layer)
      : null;

  const mapLayer = (toMap: (event: ReactMouseEvent) => MapPoint) => (
    <>
      {Object.entries(tiles).map(([key, cell]) => {
        const { left, top } = cellOf(key);
        return (
          <span key={key} style={{ display: "contents" }}>
            {cell.floor ? <i className={`tst-floor tst-floor-${cell.floor}`} style={{ left, top, backgroundPosition: `${-left}px ${-top}px` }} /> : null}
            {cell.wall ? <WallCell wall={cell.wall} left={left} top={top} /> : null}
            {isOpen && cell.block ? <i className="tst-pass is-block" style={{ left, top }} /> : null}
            {isOpen && cell.open ? <i className="tst-pass is-open" style={{ left, top }} /> : null}
          </span>
        );
      })}
      {items.filter((item) => isOpen || !isPet(item)).map((item) => (
        <img
          key={item.id}
          className={`tst-item${isOpen && !tool ? " is-editable" : ""}${item.id === selectedItem?.id ? " is-selected" : ""}`}
          src={studioUrl(item.file)}
          alt=""
          draggable={false}
          style={{ left: item.left, top: item.top, width: item.width, height: item.height, zIndex: studioLayerOf(item) }}
          onMouseDown={(event) => {
            if (!isOpen || pick || tool) return;
            event.preventDefault();
            event.stopPropagation();
            startDrag(item.id, toMap(event), item);
          }}
        />
      ))}
      {isOpen
        ? plan.zones.map((zone) => (
            <span key={zone.id} className={`tst-zone is-${zone.kind}`} style={{ left: zone.left, top: zone.top, width: zone.width, height: zone.height }} aria-hidden="true">
              <b>{zone.name}</b>
            </span>
          ))
        : null}
      {zoneDraft ? <span className="tst-zone is-draft" style={zoneDraft} aria-hidden="true" /> : null}
      {isOpen
        ? Object.entries(plan.seats).map(([agent, spot]) => (
            <span key={agent} className={`tst-seat${tool === "seat" && Number(agent) === seatAgent ? " is-next" : ""}`} style={{ left: spot.left, top: spot.top }} aria-hidden="true">
              {agent}
            </span>
          ))
        : null}
      {isOpen ? <i className="tst-grid-overlay" style={{ width: layout.width, height: layout.height }} aria-hidden="true" /> : null}
      {tool && hoverCell ? <i className={`tst-hover-cell${tool === "erase" ? " is-erase" : ""}`} style={{ left: cellOf(hoverCell).left, top: cellOf(hoverCell).top }} aria-hidden="true" /> : null}
      {selection?.kind === "cells"
        ? selection.cells.map((key) => <i key={key} className="tst-selected-cell" style={{ left: cellOf(key).left, top: cellOf(key).top }} aria-hidden="true" />)
        : null}
      {selectionBox ? (
        <span className={`tst-selection${selectedZone ? " is-resizable" : ""}`} style={selectionBox} aria-hidden="true">
          {/* Only a zone resizes: its handles drag its edges (on the grid). */}
          {selectedZone
            ? HANDLES.map((handle) => (
                <i
                  key={handle}
                  className={`tst-handle is-${handle}`}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    resizeRef.current = { handle, zone: selectedZone };
                  }}
                />
              ))
            : null}
        </span>
      ) : null}
      {pick && ghost
        ? pickedParts.map((part, index) => (
            <img
              key={`${part.file}-${index}`}
              className={`tst-item is-ghost${isGhostBlocked ? " is-blocked" : ""}`}
              src={studioUrl(part.file)}
              alt=""
              style={{ left: ghost.left + part.left, top: ghost.top + part.top, width: part.width, height: part.height, zIndex: 50 + studioLayerOf(part) }}
            />
          ))
        : null}
    </>
  );

  const toolbar = ({ cameraX, cameraY, scale }: Camera) => {
    if (!selection || !selectionBox) return null;
    const above = (selectionBox.top - cameraY) * scale - TOOLBAR_HEIGHT_PX - TOOLBAR_GAP_PX;
    const below = (selectionBox.top + selectionBox.height - cameraY) * scale + TOOLBAR_GAP_PX;
    const anchor = { left: Math.max(8, (selectionBox.left - cameraX) * scale), top: above >= 8 ? above : below };
    return <TeamStudioToolbar key={selection.kind === "cells" ? selection.cells.join("|") : selection.id} workspaceId={workspaceId} selection={selection} item={selectedItem} zone={selectedZone} anchor={anchor} />;
  };

  return { isOpen, pick, tool, items, plan, solids, onMouseDown, onMouseMove, onMouseUp, onClick, onMouseLeave, mapLayer, toolbar };
};
