import {
  MAP_COMMON_H,
  MAP_CORRIDOR,
  MAP_MARGIN,
  MAP_ROOM_H,
  MAP_ROOM_W,
  MAP_WALL_ROWS,
} from "../office-constants";
import type { FloorPattern, OfficeStatus, OfficeWorkspace, Point } from "../office-types";
import { LIBRARY_FLOOR } from "./map-themes";

export interface MapRoom {
  workspace: OfficeWorkspace | null;
  x: number;
  y: number;
  w: number;
  h: number;
  isTop: boolean;
  door: Point;
  corridorY: number;
  slot: number;
  floor: FloorPattern | null;
  status?: OfficeStatus;
}

export interface MapArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapPlan {
  cols: number;
  rows: number;
  building: MapArea;
  rooms: MapRoom[];
  libraries: MapRoom[];
  corridors: MapArea[];
  lounge: MapArea;
  kitchen: MapArea;
  meeting: MapArea;
  me: Point;
}

const MIN_PER_ROW = 2;
const MAX_PER_ROW = 4;
const LOUNGE_SHARE = 0.45;
const KITCHEN_SHARE = 0.25;

// In tiles: a grass margin, the building, rooms on both sides of a corridor and the common strip in the middle.
export const mapLayout = (workspaces: OfficeWorkspace[]): MapPlan => {
  const perRow = Math.max(MIN_PER_ROW, Math.min(MAX_PER_ROW, Math.ceil(workspaces.length / 2)));
  const topCount = Math.min(perRow, workspaces.length);
  const buildingW = perRow * MAP_ROOM_W + 2;
  const x0 = MAP_MARGIN;
  const y0 = MAP_MARGIN;
  const rowTop = y0 + 1;
  const corridorTop = rowTop + MAP_ROOM_H;
  const commonTop = corridorTop + MAP_CORRIDOR;
  const corridorBottom = commonTop + MAP_COMMON_H;
  const rowBottom = corridorBottom + MAP_CORRIDOR;
  const buildingH = rowBottom + MAP_ROOM_H - y0 + 1;
  const rooms = workspaces.map((workspace, index): MapRoom => {
    const isTop = index < topCount;
    const slot = isTop ? index : index - topCount;
    const x = x0 + 1 + slot * MAP_ROOM_W;
    const y = isTop ? rowTop : rowBottom;
    // Doors open onto the corridor: at the bottom of the top rooms, at the top of the bottom ones.
    const door = {
      x: x + Math.floor(MAP_ROOM_W / 2),
      y: isTop ? y + MAP_ROOM_H - 1 : y + MAP_WALL_ROWS,
    };
    return {
      workspace,
      x,
      y,
      w: MAP_ROOM_W,
      h: MAP_ROOM_H,
      isTop,
      door,
      corridorY: isTop ? corridorTop + 1 : corridorBottom + 1,
      slot: index,
      floor: null,
    };
  });
  // Slots of the bottom row without a workspace are a quiet library, so the building has no empty holes.
  const libraries: MapRoom[] = [];
  for (let slot = Math.max(0, workspaces.length - topCount); slot < perRow; slot += 1) {
    const x = x0 + 1 + slot * MAP_ROOM_W;
    libraries.push({
      workspace: null,
      x,
      y: rowBottom,
      w: MAP_ROOM_W,
      h: MAP_ROOM_H,
      isTop: false,
      door: { x: x + Math.floor(MAP_ROOM_W / 2), y: rowBottom + MAP_WALL_ROWS },
      corridorY: corridorBottom + 1,
      slot,
      floor: LIBRARY_FLOOR,
    });
  }
  const commonW = buildingW - 2;
  const loungeW = Math.floor(commonW * LOUNGE_SHARE);
  const kitchenW = Math.floor(commonW * KITCHEN_SHARE);
  const lounge = { x: x0 + 1, y: commonTop, w: loungeW, h: MAP_COMMON_H };
  const kitchen = { x: lounge.x + loungeW, y: commonTop, w: kitchenW, h: MAP_COMMON_H };
  const meeting = {
    x: kitchen.x + kitchenW,
    y: commonTop,
    w: commonW - loungeW - kitchenW,
    h: MAP_COMMON_H,
  };
  return {
    cols: x0 + buildingW + MAP_MARGIN,
    rows: y0 + buildingH + MAP_MARGIN,
    building: { x: x0, y: y0, w: buildingW, h: buildingH },
    rooms,
    libraries,
    corridors: [corridorTop, corridorBottom].map((y) => ({
      x: x0 + 1,
      y,
      w: commonW,
      h: MAP_CORRIDOR,
    })),
    lounge,
    kitchen,
    meeting,
    me: { x: x0 + 1 + Math.floor(loungeW / 2) + 2, y: commonTop + 5 },
  };
};

// Three desks per room in a row; the character sits at the chair behind the desk.
export const deskSpots = (room: MapRoom): Point[] =>
  [0, 1, 2].map((index) => ({ x: room.x + 1 + index * 3.6, y: room.y + MAP_WALL_ROWS + 2 }));
