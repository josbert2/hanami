import { create } from "zustand";
import { onOfficeHydrated, persistOffice } from "./office-sync";
import { gatherUrl } from "@/components/views/office/gather-images";
import type { CatalogEntry } from "@/components/views/office/office-types";

export interface StudioPart {
  file: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StudioTemplate {
  id: string;
  name: string;
  parts: readonly StudioPart[];
}

export interface StudioItem extends StudioPart {
  id: string;
}

export interface StudioCatalogEntry extends CatalogEntry {
  base?: string;
  color?: string | null;
  facing?: string | null;
}

export type StudioPick = { kind: "object"; entry: CatalogEntry } | { kind: "template"; template: StudioTemplate };

export type StudioSolid = readonly [number, number, number, number];

export type StudioLayer = "floor" | "wall";
export type StudioTool = StudioLayer | "erase" | "zone" | "seat" | "block" | "open";

export type StudioZoneKind = "meeting" | "focus" | "library" | "kitchen" | "office";

// A room you mark on the plan (a Gather template has none of its own): it gets its name, the dimming and its panel.
export interface StudioZone {
  id: string;
  kind: StudioZoneKind;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StudioSpot {
  left: number;
  top: number;
}

// Rooms and where each agent works (by agent number), per office plan.
export interface StudioPlan {
  zones: StudioZone[];
  seats: Record<string, StudioSpot>;
}

export const ZONE_KINDS: readonly { id: StudioZoneKind; name: string }[] = [
  { id: "meeting", name: "Sala de reunión" },
  { id: "focus", name: "Zona de foco" },
  { id: "library", name: "Biblioteca" },
  { id: "kitchen", name: "Cocina" },
  { id: "office", name: "Oficina" },
];

// What's painted on one grid cell («column,row»): a floor style and/or a wall style.
export interface StudioCell {
  floor?: string;
  wall?: string;
  /** An invisible wall: blocks the way where a template's picture didn't. */
  block?: string;
  /** Walkable even where a template's guessed walk mask says it isn't. */
  open?: string;
}

export type StudioTiles = Record<string, StudioCell>;

export type StudioSelection = { kind: "object"; id: string } | { kind: "cells"; layer: StudioLayer; cells: readonly string[] } | { kind: "zone"; id: string };

interface StudioState {
  isOpen: boolean;
  pick: StudioPick | null;
  tool: StudioTool | null;
  styles: Record<StudioLayer, string>;
  selection: StudioSelection | null;
  itemsByWorkspace: Record<string, StudioItem[]>;
  tilesByWorkspace: Record<string, StudioTiles>;
  planByWorkspace: Record<string, StudioPlan>;
  seatAgent: number;
  setSeatAgent: (agent: number) => void;
  addZone: (workspaceId: string, zone: Omit<StudioZone, "id">) => string;
  updateZone: (workspaceId: string, id: string, change: Partial<Omit<StudioZone, "id">>) => void;
  removeZone: (workspaceId: string, id: string) => void;
  placeSeat: (workspaceId: string, agent: number, spot: StudioSpot) => void;
  clearSeats: (workspaceId: string) => void;
  open: () => void;
  close: () => void;
  choose: (pick: StudioPick | null) => void;
  pickTool: (tool: StudioTool | null) => void;
  setStyle: (layer: StudioLayer, style: string) => void;
  select: (selection: StudioSelection | null) => void;
  place: (workspaceId: string, parts: readonly StudioPart[]) => string[];
  move: (workspaceId: string, id: string, left: number, top: number) => void;
  replace: (workspaceId: string, id: string, part: StudioPart) => void;
  remove: (workspaceId: string, id: string) => void;
  paint: (workspaceId: string, cell: string) => void;
  restyleCells: (workspaceId: string, layer: StudioLayer, cells: readonly string[], style: string) => void;
  clearCells: (workspaceId: string, layer: StudioLayer, cells: readonly string[]) => void;
}

// Gather's tiles are 32 px; the office map draws everything at 2×.
export const STUDIO_SCALE = 2;
// One grid cell: half a Gather tile on the map, so walls and floors line up with the rooms (their edges are on 32 px).
export const STUDIO_CELL_PX = 32;
export const STUDIO_SNAP_PX = STUDIO_CELL_PX;
const STORAGE_PREFIX = "lens-office-studio:";
const TILES_STORAGE_PREFIX = "lens-office-studio-tiles:";
const PLAN_STORAGE_PREFIX = "lens-office-studio-plan:";
// Whole boards and bundles of many objects, not one piece: sprite sheets, "All Hands" sets, duplicated uploads.
const SHEET_PATTERN = /sheet|tileset|items|exploration|consolidation|all_?hands|objects|footsteps|collection|pack\b|\(\d+\)|^[0-9a-f]{8}-/i;
const MAX_NATIVE_WIDTH_PX = 256;
const MAX_NATIVE_HEIGHT_PX = 288;
// What you walk over or past: rugs and floor marks, seats (you sit on them), things on a desk, and wall decor.
const PASSABLE_PATTERN = /rug|carpet|mat\b|floor|tile|chair|stool|bench|desktop|monitor|laptop|keyboard|mug|book_|painting|poster|frame|window|clock|wall|light|lamp_ceiling|shadow|sign/i;
const ON_TOP_PATTERN = /desktop|monitor|laptop|keyboard|mug|desklamp|lamp_desk|book_|tray/i;
const FLAT_PATTERN = /rug|carpet|mat\b|floor|tile|shadow/i;

export interface StudioStyle {
  id: string;
  name: string;
  swatch: string;
  /** A Gather wall piece drawn instead of the flat colours (public/team/office/walls). */
  image?: string;
  /** A doorway: drawn like a wall, but you walk through it. */
  isDoor?: boolean;
}

const GATHER_WALLS: readonly (readonly [string, string, string])[] = [
  ["g1", "Gris y azul marino", "#8f949e"],
  ["g2", "Celeste", "#b9d3e0"],
  ["g3", "Celeste y café", "#a9c3cf"],
  ["g4", "Ladrillo café", "#a0624a"],
  ["g5", "Celeste y azul", "#9fb4d6"],
  ["g6", "Ladrillo claro", "#d0875e"],
];
const DOORS_UP_TO = 5;

// The floors and walls you can paint: the office map's own (fl-*, wall-*) plus a few more.
export const FLOOR_STYLES: readonly StudioStyle[] = [
  { id: "warm", name: "Madera", swatch: "#f2c9a4" },
  { id: "wood", name: "Parquet", swatch: "#c9925e" },
  { id: "gray", name: "Baldosa gris", swatch: "#8c9096" },
  { id: "lav", name: "Lavanda", swatch: "#dcd8ee" },
  { id: "blue", name: "Alfombra azul", swatch: "#9fb7c9" },
  { id: "ice", name: "Cerámica", swatch: "#d7e8f3" },
  { id: "green", name: "Pasto", swatch: "#a9d39e" },
];

export const WALL_STYLES: readonly StudioStyle[] = [
  { id: "gray", name: "Gris", swatch: "#5c6b66" },
  { id: "lav", name: "Lavanda", swatch: "#8a82cf" },
  { id: "white", name: "Blanco", swatch: "#e4e1da" },
  { id: "brick", name: "Ladrillo", swatch: "#c46a4a" },
  ...GATHER_WALLS.map(([id, name, swatch]) => ({ id, name: `Gather · ${name}`, swatch, image: `/team/office/walls/${id}-face.png` })),
  ...GATHER_WALLS.slice(0, DOORS_UP_TO).map(([id, name, swatch]) => ({ id: `${id}-door`, name: `Puerta · ${name}`, swatch, image: `/team/office/walls/${id}-door.png`, isDoor: true })),
];

// A swatch chip: the Gather piece itself when there is one, the flat colour otherwise.
export const swatchStyle = (style: StudioStyle | undefined) =>
  style?.image ? { backgroundColor: style.swatch, backgroundImage: `url(${style.image})`, backgroundSize: "cover", backgroundPosition: "center", imageRendering: "pixelated" as const } : { background: style?.swatch };

export const styleOf = (layer: StudioLayer, id: string) => (layer === "floor" ? FLOOR_STYLES : WALL_STYLES).find((style) => style.id === id);

// Whole scenes and work files in the bank (backdrops, skylines, proposals, light tests), not pieces to place.
const SCENE_PATTERN = /background|skyline|all ?hands|blank|alley|funeral|scene|template|map\b|town|world|preview|test|proposal|wip|proof|inspo|copy|launch|parks|wallset|walls\b|shading|litter|exploration|untitled|sprite-\d|^step\d|ramps|status bar/i;
const CAMEL_SHEET_PATTERN = /^[A-Z][a-z]+[A-Z]/;
const MAX_LARGE_PX = 1024;

const isPiece = (entry: CatalogEntry) => (entry.kind === "objects" || entry.kind === "assets") && !SHEET_PATTERN.test(entry.name) && !SCENE_PATTERN.test(entry.name);

export const isPlaceable = (entry: CatalogEntry) => isPiece(entry) && entry.w <= MAX_NATIVE_WIDTH_PX && entry.h <= MAX_NATIVE_HEIGHT_PX;

// «Grandes»: one big piece (a sign, a bar, a stage), past the normal size limit; CamelCase names there are sheets.
export const isLargePiece = (entry: CatalogEntry) =>
  isPiece(entry) && !(entry.w <= MAX_NATIVE_WIDTH_PX && entry.h <= MAX_NATIVE_HEIGHT_PX) && Math.max(entry.w, entry.h) <= MAX_LARGE_PX && !CAMEL_SHEET_PATTERN.test(entry.name);

const BROWSE_KINDS = ["desk", "chair", "couch", "table", "plant", "rug", "lamp", "shelf", "whiteboard", "armchair", "bookcase", "sofa"];

// «Todo» opens on a mix of office furniture (a desk, a chair, a couch, a plant…) instead of forty chairs in a row.
export const mixedForBrowsing = (entries: readonly CatalogEntry[]) => {
  const groups = BROWSE_KINDS.map((kind) => entries.filter((entry) => entry.name.toLowerCase().startsWith(kind)));
  const mixed: CatalogEntry[] = [];
  for (let index = 0; groups.some((group) => index < group.length); index++) {
    for (const group of groups) {
      const entry = group[index];
      if (entry) mixed.push(entry);
    }
  }
  const shown = new Set(mixed);
  return [...mixed, ...entries.filter((entry) => !shown.has(entry))];
};

export const partOfEntry = (entry: CatalogEntry): StudioPart => ({ file: entry.file, left: 0, top: 0, width: entry.w * STUDIO_SCALE, height: entry.h * STUDIO_SCALE });

export const snap = (value: number) => Math.round(value / STUDIO_SNAP_PX) * STUDIO_SNAP_PX;

// Rugs lie under everything, desk things sit on the desk, the rest stands in front of what's above it.
export const studioLayerOf = (item: StudioPart) => {
  if (FLAT_PATTERN.test(item.file)) return 3;
  if (ON_TOP_PATTERN.test(item.file)) return 9;
  return 6;
};

export const studioUrl = gatherUrl;

const readStored = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};

const saveStored = (key: string, value: unknown) => persistOffice(key, value);

const loadItems = (workspaceId: string): StudioItem[] => {
  const stored = readStored(`${STORAGE_PREFIX}${workspaceId}`);
  return Array.isArray(stored) ? stored : [];
};
const loadTiles = (workspaceId: string): StudioTiles => {
  const stored = readStored(`${TILES_STORAGE_PREFIX}${workspaceId}`);
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
};

const loadPlan = (workspaceId: string): StudioPlan => {
  const stored = readStored(`${PLAN_STORAGE_PREFIX}${workspaceId}`);
  return { zones: Array.isArray(stored?.zones) ? stored.zones : [], seats: stored?.seats && typeof stored.seats === "object" ? stored.seats : {} };
};

export const cellKey = (column: number, row: number) => `${column},${row}`;
export const cellOf = (key: string) => {
  const [column = 0, row = 0] = key.split(",").map(Number);
  return { column, row, left: column * STUDIO_CELL_PX, top: row * STUDIO_CELL_PX };
};
export const cellAt = (mapX: number, mapY: number) => cellKey(Math.floor(mapX / STUDIO_CELL_PX), Math.floor(mapY / STUDIO_CELL_PX));

export const useTeamStudioStore = create<StudioState>((set, get) => {
  const update = (workspaceId: string, change: (items: StudioItem[]) => StudioItem[]) => {
    const items = change(get().itemsByWorkspace[workspaceId] ?? loadItems(workspaceId));
    saveStored(`${STORAGE_PREFIX}${workspaceId}`, items);
    set((state) => ({ itemsByWorkspace: { ...state.itemsByWorkspace, [workspaceId]: items } }));
  };
  const updateTiles = (workspaceId: string, change: (tiles: StudioTiles) => StudioTiles) => {
    const tiles = change({ ...(get().tilesByWorkspace[workspaceId] ?? loadTiles(workspaceId)) });
    saveStored(`${TILES_STORAGE_PREFIX}${workspaceId}`, tiles);
    set((state) => ({ tilesByWorkspace: { ...state.tilesByWorkspace, [workspaceId]: tiles } }));
  };
  const updatePlan = (workspaceId: string, change: (plan: StudioPlan) => StudioPlan) => {
    const plan = change(get().planByWorkspace[workspaceId] ?? loadPlan(workspaceId));
    saveStored(`${PLAN_STORAGE_PREFIX}${workspaceId}`, plan);
    set((state) => ({ planByWorkspace: { ...state.planByWorkspace, [workspaceId]: plan } }));
  };
  const withoutLayer = (cell: StudioCell | undefined, layer: StudioLayer): StudioCell | undefined => {
    if (!cell) return undefined;
    const rest: StudioCell = { ...cell };
    delete rest[layer];
    return rest.floor || rest.wall || rest.block || rest.open ? rest : undefined;
  };
  return {
    isOpen: false,
    pick: null,
    tool: null,
    styles: { floor: "warm", wall: "gray" },
    selection: null,
    itemsByWorkspace: {},
    tilesByWorkspace: {},
    planByWorkspace: {},
    seatAgent: 1,
    setSeatAgent: (seatAgent) => set({ seatAgent }),
    addZone: (workspaceId, zone) => {
      const id = crypto.randomUUID();
      updatePlan(workspaceId, (plan) => ({ ...plan, zones: [...plan.zones, { ...zone, id }] }));
      return id;
    },
    updateZone: (workspaceId, id, change) => updatePlan(workspaceId, (plan) => ({ ...plan, zones: plan.zones.map((zone) => (zone.id === id ? { ...zone, ...change } : zone)) })),
    removeZone: (workspaceId, id) => {
      updatePlan(workspaceId, (plan) => ({ ...plan, zones: plan.zones.filter((zone) => zone.id !== id) }));
      set({ selection: null });
    },
    placeSeat: (workspaceId, agent, spot) => updatePlan(workspaceId, (plan) => ({ ...plan, seats: { ...plan.seats, [agent]: spot } })),
    clearSeats: (workspaceId) => updatePlan(workspaceId, (plan) => ({ ...plan, seats: {} })),
    open: () => set({ isOpen: true }),
    close: () => set({ isOpen: false, pick: null, tool: null, selection: null }),
    choose: (pick) => set({ pick, tool: null, selection: null }),
    pickTool: (tool) => set({ tool, pick: null, selection: null }),
    setStyle: (layer, style) => set((state) => ({ styles: { ...state.styles, [layer]: style } })),
    select: (selection) => set({ selection, pick: null, tool: null }),
    place: (workspaceId, parts) => {
      const placed = parts.map((part) => ({ ...part, id: crypto.randomUUID() }));
      update(workspaceId, (items) => [...items, ...placed]);
      return placed.map((item) => item.id);
    },
    move: (workspaceId, id, left, top) => update(workspaceId, (items) => items.map((item) => (item.id === id ? { ...item, left, top } : item))),
    replace: (workspaceId, id, part) => update(workspaceId, (items) => items.map((item) => (item.id === id ? { ...part, id } : item))),
    remove: (workspaceId, id) => {
      update(workspaceId, (items) => items.filter((item) => item.id !== id));
      const selection = get().selection;
      if (selection?.kind === "object" && selection.id === id) set({ selection: null });
    },
    paint: (workspaceId, cell) => {
      const { tool, styles } = get();
      if (tool !== "floor" && tool !== "wall" && tool !== "erase" && tool !== "block" && tool !== "open") return;
      updateTiles(workspaceId, (tiles) => {
        const current = tiles[cell];
        if (tool === "block" || tool === "open") {
          const { block: _block, open: _open, ...rest } = current ?? {};
          tiles[cell] = { ...rest, [tool]: "1" };
          return tiles;
        }
        if (tool === "erase") {
          if (current?.block || current?.open) {
            const { block: _block, open: _open, ...rest } = current;
            if (rest.floor || rest.wall) tiles[cell] = rest;
            else delete tiles[cell];
            return tiles;
          }
          const next = withoutLayer(current, current?.wall ? "wall" : "floor");
          if (next) tiles[cell] = next;
          else delete tiles[cell];
        } else if (current?.[tool] !== styles[tool]) tiles[cell] = { ...current, [tool]: styles[tool] };
        return tiles;
      });
    },
    restyleCells: (workspaceId, layer, cells, style) =>
      updateTiles(workspaceId, (tiles) => {
        for (const cell of cells) if (tiles[cell]?.[layer]) tiles[cell] = { ...tiles[cell], [layer]: style };
        return tiles;
      }),
    clearCells: (workspaceId, layer, cells) => {
      updateTiles(workspaceId, (tiles) => {
        for (const cell of cells) {
          const next = withoutLayer(tiles[cell], layer);
          if (next) tiles[cell] = next;
          else delete tiles[cell];
        }
        return tiles;
      });
      set({ selection: null });
    },
  };
});

const loadedOnce = new Map<string, { items: StudioItem[]; tiles: StudioTiles; plan: StudioPlan }>();
const loadOnce = (workspaceId: string) => {
  const cached = loadedOnce.get(workspaceId);
  if (cached) return cached;
  const loaded = { items: loadItems(workspaceId), tiles: loadTiles(workspaceId), plan: loadPlan(workspaceId) };
  loadedOnce.set(workspaceId, loaded);
  return loaded;
};

onOfficeHydrated(() => {
  loadedOnce.clear();
  useTeamStudioStore.setState({ itemsByWorkspace: {}, tilesByWorkspace: {}, planByWorkspace: {} });
});

export const useStudioItems = (workspaceId: string) => useTeamStudioStore((state) => state.itemsByWorkspace[workspaceId]) ?? loadOnce(workspaceId).items;
export const useStudioTiles = (workspaceId: string) => useTeamStudioStore((state) => state.tilesByWorkspace[workspaceId]) ?? loadOnce(workspaceId).tiles;
export const useStudioPlan = (workspaceId: string) => useTeamStudioStore((state) => state.planByWorkspace[workspaceId]) ?? loadOnce(workspaceId).plan;

// A painted area: the cells of the same layer and style connected to this one (what one click selects, like Gather).
export const connectedCells = (tiles: StudioTiles, start: string, layer: StudioLayer) => {
  const style = tiles[start]?.[layer];
  if (!style) return [];
  const found = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const { column, row } = cellOf(queue.pop() ?? start);
    for (const [deltaColumn, deltaRow] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const neighbour = cellKey(column + deltaColumn, row + deltaRow);
      if (!found.has(neighbour) && tiles[neighbour]?.[layer] === style) {
        found.add(neighbour);
        queue.push(neighbour);
      }
    }
  }
  return [...found];
};

// The plan's own blocking, except inside cells marked «Abrir paso»: each cell under the box is checked on its own
// piece of the box, and an open cell's piece never blocks.
export const blockedOutsideOpen = (tiles: StudioTiles, isBlocked: (left: number, top: number, width: number, height: number) => boolean, left: number, top: number, width: number, height: number) => {
  for (let row = Math.floor(top / STUDIO_CELL_PX); row <= Math.floor((top + height - 1) / STUDIO_CELL_PX); row++) {
    for (let column = Math.floor(left / STUDIO_CELL_PX); column <= Math.floor((left + width - 1) / STUDIO_CELL_PX); column++) {
      if (tiles[cellKey(column, row)]?.open) continue;
      const pieceLeft = Math.max(left, column * STUDIO_CELL_PX);
      const pieceTop = Math.max(top, row * STUDIO_CELL_PX);
      const pieceRight = Math.min(left + width, (column + 1) * STUDIO_CELL_PX);
      const pieceBottom = Math.min(top + height, (row + 1) * STUDIO_CELL_PX);
      if (pieceRight > pieceLeft && pieceBottom > pieceTop && isBlocked(pieceLeft, pieceTop, pieceRight - pieceLeft, pieceBottom - pieceTop)) return true;
    }
  }
  return false;
};

export const wallSolidsOf = (tiles: StudioTiles): StudioSolid[] =>
  Object.entries(tiles).flatMap(([key, cell]): StudioSolid[] => {
    if (!cell.block && (!cell.wall || styleOf("wall", cell.wall)?.isDoor)) return [];
    const { left, top } = cellOf(key);
    return [[left, top, STUDIO_CELL_PX, STUDIO_CELL_PX]];
  });

// Other colours and other facings of the same Gather object (its catalog «base»).
export const variantsOf = (catalog: readonly StudioCatalogEntry[], file: string) => {
  const entry = catalog.find((candidate) => candidate.file === file);
  if (!entry?.base) return { entry, colors: [], facings: [] };
  const siblings = catalog.filter((candidate) => candidate.base === entry.base && candidate.w <= MAX_NATIVE_WIDTH_PX && candidate.h <= MAX_NATIVE_HEIGHT_PX);
  return {
    entry,
    colors: siblings.filter((candidate) => (candidate.facing ?? null) === (entry.facing ?? null)),
    facings: siblings.filter((candidate) => (candidate.color ?? null) === (entry.color ?? null) && candidate.facing),
  };
};

// The visible part of each image (Gather sprites carry a lot of transparent margin), read once from its pixels.
const opaqueBoxes = new Map<string, { left: number; top: number; right: number; bottom: number } | null>();
const pendingBoxes = new Set<string>();

const measureOpaqueBox = (file: string, onReady: () => void) => {
  if (opaqueBoxes.has(file) || pendingBoxes.has(file)) return;
  pendingBoxes.add(file);
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width;
    let top = canvas.height;
    let right = -1;
    let bottom = -1;
    for (let pixelY = 0; pixelY < canvas.height; pixelY++) {
      for (let pixelX = 0; pixelX < canvas.width; pixelX++) {
        if ((data[(pixelY * canvas.width + pixelX) * 4 + 3] ?? 0) < 24) continue;
        left = Math.min(left, pixelX);
        right = Math.max(right, pixelX);
        top = Math.min(top, pixelY);
        bottom = Math.max(bottom, pixelY);
      }
    }
    opaqueBoxes.set(file, right < 0 ? null : { left: left / canvas.width, top: top / canvas.height, right: (right + 1) / canvas.width, bottom: (bottom + 1) / canvas.height });
    pendingBoxes.delete(file);
    onReady();
  };
  image.onerror = () => pendingBoxes.delete(file);
  image.src = studioUrl(file);
};

const FOOT_SHARE = 0.45;
const MAX_FOOT_PX = 56;
const MIN_FOOT_PX = 14;
const PLACE_TOLERANCE_PX = 4;

const opaqueRectOf = (part: StudioPart) => {
  const box = opaqueBoxes.get(part.file);
  if (!box) return { left: part.left, top: part.top, right: part.left + part.width, bottom: part.top + part.height };
  return { left: part.left + box.left * part.width, top: part.top + box.top * part.height, right: part.left + box.right * part.width, bottom: part.top + box.bottom * part.height };
};

// An object's base on the floor (the lower part of its visible box): what "Tú" bumps into and what can't overlap a wall.
const footprintOf = (part: StudioPart): StudioSolid => {
  const rect = opaqueRectOf(part);
  const footHeight = Math.max(MIN_FOOT_PX, Math.min(MAX_FOOT_PX, (rect.bottom - rect.top) * FOOT_SHARE));
  return [rect.left + 2, rect.bottom - footHeight, rect.right - rect.left - 4, footHeight];
};

// A placement whose base would sit on a wall or on the map's own furniture (or off the map) can't go there; a rug
// counts whole, since it lies flat on the floor.
export const isPlacementBlocked = (parts: readonly StudioPart[], solids: readonly StudioSolid[], office: { width: number; height: number; isBlocked: (left: number, top: number, width: number, height: number) => boolean }, onMeasured: () => void) =>
  parts.some((part) => {
    measureOpaqueBox(part.file, onMeasured);
    const rect = opaqueRectOf(part);
    if (rect.left < 0 || rect.top < 0 || rect.right > office.width || rect.bottom > office.height) return true;
    if (PASSABLE_PATTERN.test(part.file) && !FLAT_PATTERN.test(part.file)) return false;
    const [left, top, width, height] = FLAT_PATTERN.test(part.file) ? [rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top] : footprintOf(part);
    const inset = PLACE_TOLERANCE_PX;
    if (office.isBlocked(left + inset, top + inset, width - inset * 2, height - inset * 2)) return true;
    return solids.some(
      ([solidLeft, solidTop, solidWidth, solidHeight]) =>
        left + inset < solidLeft + solidWidth && left + width - inset > solidLeft && top + inset < solidTop + solidHeight && top + height - inset > solidTop,
    );
  });

// What blocks "Tú": each placed object's base, like the map's furniture.
export const studioSolidsOf = (items: readonly StudioItem[], onMeasured: () => void): StudioSolid[] =>
  items.flatMap((item): StudioSolid[] => {
    if (PASSABLE_PATTERN.test(item.file)) return [];
    measureOpaqueBox(item.file, onMeasured);
    return opaqueBoxes.get(item.file) === null ? [] : [footprintOf(item)];
  });
