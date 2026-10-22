import { queryClient } from "@/query-client";
import { readStoredJson } from "@/utils/read-stored-json";
import { readStoredText } from "@/utils/read-stored-text";
import { gatherCatalogQuery } from "../office-queries";
import { gatherImage, loadGatherImage } from "../gather-images";
import {
  DECOR_KEY,
  MAP_DANCE_MS,
  MAP_FRAME_MS,
  MAP_HOP_PERIOD_MS,
  MAP_HOP_PX,
  MAP_LAYOUT_KEY,
  MAP_MAX_SCALE,
  MAP_MAX_STEP_S,
  MAP_MIN_SCALE,
  MAP_STAGE_PADDING_PX,
  MAP_THEME_KEY,
  MAP_TILE,
  MAP_WALK_TILES_S,
  MAP_WALL_ROWS,
  NOTE_COLORS,
  OCIO_COLOR,
  STATUS_COLORS,
  STATUS_WORDS,
} from "../office-constants";
import type {
  DecorInfo,
  DecorItem,
  FloorPattern,
  OfficeStatus,
  OfficeWorkspace,
  Point,
  WorkspaceStatus,
} from "../office-types";
import { escapeHtml } from "../utils/escape-html";
import { hashText } from "../utils/hash-text";
import { savePref } from "@/utils/save-pref";
import { type MapArea, type MapPlan, type MapRoom, deskSpots, mapLayout } from "./map-layout";
import {
  AVATAR_FILES,
  BASE_COLORS,
  BASE_FLOORS,
  DEFAULT_LAYOUT,
  DEFAULT_MAP_THEME,
  KITCHEN_FLOOR,
  LOUNGE_FLOOR,
  MAP_THEMES,
  ME_SHEET,
  MEETING_FLOOR,
  OFFICE_LAYOUTS,
  SPRITES,
} from "./map-themes";

interface MapTarget {
  point: Point;
  room: MapRoom | null;
  isSeated?: boolean;
}

interface MapActor {
  key: string;
  workspace: OfficeWorkspace;
  sheet: string;
  x: number;
  y: number;
  path: Point[];
  facing: number;
  isWalking: boolean;
  status: OfficeStatus;
  text: string;
  info: WorkspaceStatus;
  target: MapTarget;
  since: number;
  /** A session's agent (Agentes de la sesión): its own name on the label and its own session on click. */
  agent?: { number: number; sessionId: string | null };
}

export interface OfficeTeamAgent {
  key: string;
  workspaceId: string;
  number: number;
  sessionId: string | null;
  status: OfficeStatus;
  text: string;
}

interface DecorDrag {
  id: string;
  offsetX: number;
  offsetY: number;
  hasMoved: boolean;
}

export interface OfficeMapElements {
  world: HTMLDivElement;
  scene: HTMLCanvasElement;
  actorsCanvas: HTMLCanvasElement;
  labels: HTMLDivElement;
}

export interface OfficeMapCallbacks {
  onOpen: (workspaceId: string, info: WorkspaceStatus) => void;
  onOpenSession: (workspaceId: string, sessionId: string) => void;
  onDecorChange: (info: DecorInfo) => void;
}

const TILE = MAP_TILE;
const FRAMES = { down: 0, left: 3, up: 6, right: 9, dance: 12 };
const DANCE_FRAMES = 4;
const SHEET_FRAME_PX = 32;
const AVATAR_SHEET_W_PX = 512;
const GRASS_DOT_DENSITY = 3;
const ARCADE_CROP_PX = 62;
const POND_SCALE = 1.5;
const CONFERENCE_SCALE = 0.9;
const SELECTION_COLOR = "#c6f432";
const GHOST_ALPHA = 0.7;
const DECOR_ID_LENGTH = 8;
const MEETING_CHAIRS = 3;
const LIBRARY_SHELVES = 4;
const isLayoutId = (value: string | null) => OFFICE_LAYOUTS.some((option) => option.id === value);
const isTyping = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "");

const fillPattern = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  floor: FloorPattern,
) => {
  for (let tileY = 0; tileY < height; tileY += 1) {
    for (let tileX = 0; tileX < width; tileX += 1) {
      const pixelX = x + tileX * TILE;
      const pixelY = y + tileY * TILE;
      if (floor.kind === "check") {
        context.fillStyle = (tileX + tileY) % 2 ? floor.a : floor.b;
        context.fillRect(pixelX, pixelY, TILE, TILE);
        continue;
      }
      context.fillStyle = floor.a;
      context.fillRect(pixelX, pixelY, TILE, TILE);
      context.fillStyle = floor.b;
      context.beginPath();
      context.moveTo(pixelX + TILE / 2, pixelY + 3);
      context.lineTo(pixelX + TILE - 3, pixelY + TILE / 2);
      context.lineTo(pixelX + TILE / 2, pixelY + TILE - 3);
      context.lineTo(pixelX + 3, pixelY + TILE / 2);
      context.closePath();
      context.fill();
    }
  }
};

// The full-character sheets (light_* / dark_*): 16 frames of 32×32 — down 0-2, left 3-5, up 6-8, right 9-11, dance
// 12-15. Found once from the catalog so any of them can be a session's character.
let avatarPool = AVATAR_FILES.map((name) => `avatars/${name}.png`);
let avatarPoolLoad: Promise<void> | null = null;
const loadAvatarPool = () =>
  (avatarPoolLoad ??= queryClient
    .fetchQuery(gatherCatalogQuery)
    .then((entries) => {
      const sheets = entries
        .filter(
          (entry) =>
            entry.kind === "avatars" &&
            /^(light|dark)_/.test(entry.name) &&
            entry.w === AVATAR_SHEET_W_PX &&
            entry.h === SHEET_FRAME_PX,
        )
        .map((entry) => entry.file);
      if (sheets.length) avatarPool = sheets;
    })
    .catch(() => {}));
const avatarFor = (key: string) => avatarPool[hashText(key) % avatarPool.length] ?? ME_SHEET;
const allSprites = () => [
  ...Object.values(SPRITES),
  ...Object.values(MAP_THEMES)
    .flatMap((theme) => Object.values(theme.sprites))
    .filter((file): file is string => Boolean(file)),
];
const loadAll = () =>
  Promise.all([...allSprites().map(loadGatherImage), loadGatherImage(ME_SHEET), loadAvatarPool()]);

const readDecor = (): DecorItem[] => {
  const parsed = readStoredJson<unknown>(DECOR_KEY, []);
  return Array.isArray(parsed)
    ? parsed.filter(
        (item): item is DecorItem =>
          typeof item === "object" && item !== null && typeof item.file === "string",
      )
    : [];
};

// Oficina · Mapa: the office as a Gather Town map. A building on the grass with a corridor through the middle, one
// room per workspace (desks, monitors, a board with its pedidos), and a common strip with the lounge, the kitchen and
// a meeting room. Every workspace is a Gather character: it walks to its desk and types, comes out to the corridor when
// it needs you, dances when it finishes, and hangs out in the lounge when there's nothing going on. Floors and walls
// are painted; the furniture and characters are the community sprites in /gather. The scene and the characters are
// canvases redrawn every frame, so this stays imperative; React only owns the elements.
export const createOfficeMap = (
  { world, scene, actorsCanvas, labels }: OfficeMapElements,
  callbacks: OfficeMapCallbacks,
) => {
  let plan: MapPlan | null = null;
  let sceneKey = "";
  let scale = 1;
  let frame = 0;
  let isActive = false;
  let lastTime = performance.now();
  let mapTheme = MAP_THEMES[readStoredText(MAP_THEME_KEY) ?? ""]
    ? (readStoredText(MAP_THEME_KEY) ?? DEFAULT_MAP_THEME)
    : DEFAULT_MAP_THEME;
  let officeLayout = isLayoutId(readStoredText(MAP_LAYOUT_KEY))
    ? (readStoredText(MAP_LAYOUT_KEY) ?? DEFAULT_LAYOUT)
    : DEFAULT_LAYOUT;
  let decor = readDecor();
  let isEditing = false;
  let pending: string | null = null;
  let selectedId: string | null = null;
  let pointer: Point | null = null;
  let drag: DecorDrag | null = null;
  let lastStatuses = new Map<string, WorkspaceStatus>();
  let lastPedidos: (workspaceId: string) => number = () => 0;
  let workspaces: OfficeWorkspace[] = [];
  let teamAgents: OfficeTeamAgent[] = [];
  const actors = new Map<string, MapActor>();
  const allLoaded = loadAll();

  const themeOf = () => MAP_THEMES[mapTheme] ?? MAP_THEMES[DEFAULT_MAP_THEME];
  const colors = () => ({ ...BASE_COLORS, ...themeOf()?.colors });
  const floors = () => themeOf()?.floors ?? BASE_FLOORS;
  const isOpenRoom = (room: MapRoom) =>
    officeLayout === "abierto" || (officeLayout === "hibrido" && !room.isTop);
  const decorInfo = (): DecorInfo => ({
    picked: pending,
    count: decor.length,
    hasSelection: Boolean(selectedId),
  });
  const notifyDecor = () => callbacks.onDecorChange(decorInfo());

  const sprite = (
    context: CanvasRenderingContext2D,
    key: string,
    tileX: number,
    tileY: number,
    { scaleBy = 1, crop = null as number | null } = {},
  ) => {
    const file = themeOf()?.sprites[key] ?? SPRITES[key];
    const image = file ? gatherImage(file) : undefined;
    if (!image) return;
    const sourceHeight = crop ?? image.height;
    context.drawImage(
      image,
      0,
      0,
      image.width,
      sourceHeight,
      Math.round(tileX * TILE),
      Math.round(tileY * TILE),
      Math.round(image.width * scaleBy),
      Math.round(sourceHeight * scaleBy),
    );
  };
  const wallRow = (context: CanvasRenderingContext2D, x: number, y: number, width: number) => {
    const palette = colors();
    context.fillStyle = palette.wall;
    context.fillRect(x * TILE, y * TILE, width * TILE, MAP_WALL_ROWS * TILE);
    context.fillStyle = palette.wallCap;
    context.fillRect(x * TILE, y * TILE, width * TILE, 6);
    context.fillStyle = palette.wallBand;
    context.fillRect(x * TILE, (y + MAP_WALL_ROWS) * TILE - 8, width * TILE, 8);
  };
  const windowAt = (
    context: CanvasRenderingContext2D,
    tileX: number,
    tileY: number,
    widthTiles: number,
  ) => {
    const palette = colors();
    const x = tileX * TILE + 4;
    const y = tileY * TILE + 10;
    const width = widthTiles * TILE - 8;
    const height = TILE + 14;
    context.fillStyle = palette.windowFrame;
    context.fillRect(x - 3, y - 3, width + 6, height + 6);
    context.fillStyle = palette.windowGlass;
    context.fillRect(x, y, width, height);
    context.fillStyle = palette.windowShine;
    context.fillRect(x + 4, y + 4, width / 3, 4);
    context.fillStyle = palette.windowFrame;
    for (let pane = 1; pane < widthTiles; pane += 1)
      context.fillRect(x + (width / widthTiles) * pane - 1, y, 3, height);
    context.fillRect(x, y + height / 2 - 1, width, 3);
  };

  // A room: its floor, the wall face with windows along the top, thin walls on every side and a door gap toward the
  // corridor (bottom for the top row, top for the bottom row). Open rooms are a floor island with a color strip.
  const drawRoomShell = (context: CanvasRenderingContext2D, room: MapRoom, color: string) => {
    const palette = colors();
    const floorList = floors();
    const floor = room.workspace
      ? (floorList[room.slot % floorList.length] ?? BASE_FLOORS[0])
      : room.floor;
    if (!floor) return;
    if (isOpenRoom(room)) {
      fillPattern(
        context,
        (room.x + 0.5) * TILE,
        (room.y + 1) * TILE,
        room.w - 1,
        room.h - 2,
        floor,
      );
      context.fillStyle = "rgba(0,0,0,0.12)";
      context.fillRect(
        (room.x + 0.5) * TILE,
        (room.y + room.h - 1) * TILE - 3,
        (room.w - 1) * TILE,
        3,
      );
      context.fillStyle = color;
      context.fillRect((room.x + 0.5) * TILE, (room.y + 1) * TILE, (room.w - 1) * TILE, 4);
      return;
    }
    fillPattern(context, room.x * TILE, room.y * TILE, room.w, room.h, floor);
    wallRow(context, room.x, room.y, room.w);
    windowAt(context, room.x + 1, room.y, 3);
    windowAt(context, room.x + room.w - 4, room.y, 3);
    context.fillStyle = palette.wallBand;
    const left = room.x * TILE;
    const right = (room.x + room.w) * TILE;
    const top = room.y * TILE;
    const bottom = (room.y + room.h) * TILE;
    context.fillRect(left, top, 6, bottom - top);
    context.fillRect(right - 6, top, 6, bottom - top);
    const doorLeft = (room.door.x - 1) * TILE;
    const doorRight = (room.door.x + 2) * TILE;
    if (room.isTop) {
      context.fillRect(left, bottom - 6, doorLeft - left, 6);
      context.fillRect(doorRight, bottom - 6, right - doorRight, 6);
      context.fillStyle = color;
      context.fillRect(doorLeft, bottom - 4, doorRight - doorLeft, 4);
      return;
    }
    context.fillRect(left, bottom - 6, right - left, 6);
    // The door cuts the wall face: floor shows through.
    fillPattern(context, doorLeft, top, 3, MAP_WALL_ROWS, {
      kind: "check",
      a: palette.corridor,
      b: palette.corridor,
    });
    context.fillStyle = color;
    context.fillRect(doorLeft, top, doorRight - doorLeft, 4);
  };

  const drawScene = (statuses: Map<string, WorkspaceStatus>) => {
    if (!plan) return;
    const palette = colors();
    const width = plan.cols * TILE;
    const height = plan.rows * TILE;
    for (const canvas of [scene, actorsCanvas]) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width * scale}px`;
      canvas.style.height = `${height * scale}px`;
    }
    world.style.width = `${width * scale}px`;
    world.style.height = `${height * scale}px`;
    const context = scene.getContext("2d");
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.fillStyle = palette.grass;
    context.fillRect(0, 0, width, height);
    context.fillStyle = palette.grassDot;
    for (let index = 0; index < (plan.cols * plan.rows) / GRASS_DOT_DENSITY; index += 1) {
      const seed = hashText(`g${index}`);
      context.fillRect(
        (seed % plan.cols) * TILE + (seed % 23),
        ((seed >> 5) % plan.rows) * TILE + (seed % 17),
        4,
        3,
      );
    }
    const { building } = plan;
    context.fillStyle = palette.corridor;
    context.fillRect(building.x * TILE, building.y * TILE, building.w * TILE, building.h * TILE);
    context.fillStyle = palette.corridorLine;
    for (let tileY = building.y; tileY < building.y + building.h; tileY += 1)
      context.fillRect(building.x * TILE, tileY * TILE + TILE - 1, building.w * TILE, 1);
    context.strokeStyle = palette.wallBand;
    context.lineWidth = 6;
    context.strokeRect(
      building.x * TILE + 3,
      building.y * TILE + 3,
      building.w * TILE - 6,
      building.h * TILE - 6,
    );

    for (const room of plan.rooms) {
      if (!room.workspace) continue;
      drawRoomShell(context, room, room.workspace.color || OCIO_COLOR);
      sprite(context, "shelf", room.x + 4, room.y);
      sprite(context, "board", room.x + room.w - 7, room.y);
      const pedidos = lastPedidos(room.workspace.id);
      for (let index = 0; index < Math.min(pedidos, 6); index += 1) {
        context.fillStyle = NOTE_COLORS[index % NOTE_COLORS.length] ?? OCIO_COLOR;
        context.fillRect(
          (room.x + room.w - 7) * TILE + 10 + (index % 3) * 15,
          room.y * TILE + 12 + Math.floor(index / 3) * 14,
          11,
          10,
        );
      }
      sprite(context, "plant", room.x + room.w - 2, room.y + room.h - 3);
      for (const desk of deskSpots(room)) sprite(context, "chair", desk.x + 0.5, desk.y - 1.1);
      room.status = statuses.get(room.workspace.id)?.status ?? "idle";
    }
    for (const library of plan.libraries) {
      drawRoomShell(context, library, OCIO_COLOR);
      for (let index = 0; index < LIBRARY_SHELVES; index += 1)
        sprite(context, "libraryShelf", library.x + 1 + index * 2, library.y);
      sprite(context, "readingChair", library.x + 3, library.y + 5);
      sprite(context, "readingChair", library.x + 7, library.y + 5);
      sprite(context, "plant", library.x + library.w - 2, library.y + library.h - 3);
    }
    const { lounge, kitchen, meeting } = plan;
    fillPattern(context, lounge.x * TILE, lounge.y * TILE, lounge.w, lounge.h, LOUNGE_FLOOR);
    fillPattern(context, kitchen.x * TILE, kitchen.y * TILE, kitchen.w, kitchen.h, KITCHEN_FLOOR);
    fillPattern(context, meeting.x * TILE, meeting.y * TILE, meeting.w, meeting.h, MEETING_FLOOR);
    for (const area of [lounge, kitchen, meeting]) {
      context.fillStyle = palette.wallBand;
      context.fillRect(area.x * TILE, area.y * TILE, area.w * TILE, 4);
      context.fillRect(area.x * TILE, (area.y + area.h) * TILE - 4, area.w * TILE, 4);
      context.fillRect((area.x + area.w) * TILE - 2, area.y * TILE, 4, area.h * TILE);
    }
    sprite(context, "sofaDown", lounge.x + 2, lounge.y + 1);
    sprite(context, "coffeeTable", lounge.x + 3, lounge.y + 3);
    sprite(context, "sofaUp", lounge.x + 2, lounge.y + 4.6);
    sprite(context, "lamp", lounge.x + 7, lounge.y + 1);
    sprite(context, "plant", lounge.x + lounge.w - 2, lounge.y + 1);
    sprite(context, "arcadeA", lounge.x + lounge.w - 5, lounge.y + 4, { crop: ARCADE_CROP_PX });
    sprite(context, "arcadeB", lounge.x + lounge.w - 4, lounge.y + 4, { crop: ARCADE_CROP_PX });
    sprite(context, "counter", kitchen.x + 1, kitchen.y + 1);
    sprite(context, "coffee", kitchen.x + 1, kitchen.y + 1);
    sprite(context, "cooler", kitchen.x + kitchen.w - 2, kitchen.y + 1);
    sprite(context, "diningTable", kitchen.x + 2, kitchen.y + 5);
    sprite(context, "diningChair", kitchen.x + 2.5, kitchen.y + 4.2);
    sprite(context, "diningChair", kitchen.x + 3.5, kitchen.y + 4.2);
    sprite(context, "plantSmall", kitchen.x + kitchen.w - 2, kitchen.y + kitchen.h - 3);
    const tableX = meeting.x + Math.floor(meeting.w / 2) - 1;
    sprite(context, "conference", tableX, meeting.y, { scaleBy: CONFERENCE_SCALE });
    for (let index = 0; index < MEETING_CHAIRS; index += 1) {
      sprite(context, "meetingChairL", tableX - 0.55, meeting.y + 1 + index * 2);
      sprite(context, "meetingChairR", tableX + 2.25, meeting.y + 1 + index * 2);
    }
    // What you placed with Decorar, back to front.
    for (const item of [...decor].sort((first, second) => first.y - second.y)) {
      const image = gatherImage(item.file);
      if (image) context.drawImage(image, item.x, item.y);
      else void loadGatherImage(item.file).then((loaded) => loaded && redrawScene());
    }
    // A little garden in the top-left corner (the koi pond with two benches), and trees around the building.
    sprite(context, "pond", 0.3, 0.3, { scaleBy: POND_SCALE });
    sprite(context, "bench", 3.4, 0.6);
    sprite(context, "bench", 3.4, 1.8);
    for (let index = 6; index < plan.cols - 1; index += 3) {
      sprite(context, "tree", index + (hashText(`t${index}`) % 2) * 0.5, 0.4);
      sprite(context, "tree", index + 1 + (hashText(`b${index}`) % 2) * 0.5, plan.rows - 3.4);
    }
    for (let index = 4; index < plan.rows - 4; index += 3) {
      sprite(context, "tree", 0.6, index);
      sprite(context, "tree", plan.cols - 2.6, index);
    }
  };
  const redrawScene = () => {
    if (plan) drawScene(lastStatuses);
  };

  // Desks and monitors are drawn after the characters (front layer), so the desk covers a seated character's legs.
  const drawFront = (context: CanvasRenderingContext2D) => {
    for (const room of plan?.rooms ?? []) {
      deskSpots(room).forEach((desk, index) => {
        sprite(context, "desk", desk.x, desk.y);
        const isBusy = room.status && room.status !== "idle" && index === 0;
        sprite(context, isBusy ? "monitor" : "monitorOff", desk.x + 1.9, desk.y - 0.45);
      });
    }
  };

  const tilePixels = (point: Point) => ({ x: point.x * TILE, y: point.y * TILE });
  // Through the doors and along the corridor, never through walls.
  const routeBetween = (from: MapTarget | null, to: MapTarget) => {
    if (!from) return [to.point];
    const path: Point[] = [];
    if (from.room && from.room !== to.room)
      path.push(
        { x: from.room.door.x, y: from.room.door.y },
        { x: from.room.door.x, y: from.room.corridorY },
      );
    if (to.room && from.room !== to.room)
      path.push(
        { x: to.room.door.x, y: to.room.corridorY },
        { x: to.room.door.x, y: to.room.door.y },
      );
    if (!to.room && from.room) path.push({ x: to.point.x, y: from.room.corridorY });
    path.push(to.point);
    return path;
  };
  const targetFor = (workspace: OfficeWorkspace, status: OfficeStatus, slot: number): MapTarget => {
    if (!plan) return { point: { x: 0, y: 0 }, room: null };
    const room = plan.rooms.find((candidate) => candidate.workspace?.id === workspace.id);
    if (!room) return { point: { x: plan.lounge.x + 3, y: plan.lounge.y + 3 }, room: null };
    if (status === "working" || status === "error") {
      const desk = deskSpots(room)[slot % 3] ?? { x: room.x, y: room.y };
      return { point: { x: desk.x + 0.5, y: desk.y - 0.8 }, room, isSeated: true };
    }
    if (status === "approval" || status === "question")
      return { point: { x: room.door.x, y: room.corridorY }, room: null };
    if (status === "finished")
      return { point: { x: room.x + Math.floor(room.w / 2), y: room.y + room.h - 3 }, room };
    const spots = [
      { x: plan.lounge.x + 3, y: plan.lounge.y + 2 },
      { x: plan.lounge.x + 5, y: plan.lounge.y + 2 },
      { x: plan.lounge.x + 3, y: plan.lounge.y + 5 },
      { x: plan.lounge.x + 5, y: plan.lounge.y + 5 },
      { x: plan.lounge.x + plan.lounge.w - 4, y: plan.lounge.y + 6 },
      { x: plan.kitchen.x + 3, y: plan.kitchen.y + 4 },
    ];
    return {
      point: spots[(hashText(workspace.id) + slot) % spots.length] ?? spots[0] ?? { x: 0, y: 0 },
      room: null,
    };
  };

  const placeActor = (key: string, workspace: OfficeWorkspace, info: WorkspaceStatus, target: MapTarget, agent?: MapActor["agent"]) => {
    let actor = actors.get(key);
    if (!actor) {
      const start = tilePixels(target.point);
      actor = { key, workspace, sheet: avatarFor(key), x: start.x, y: start.y, path: [], facing: 0, isWalking: false, status: info.status, text: info.text, info, target, since: performance.now(), agent };
      actors.set(key, actor);
      void loadGatherImage(actor.sheet);
    }
    if (actor.target.point.x !== target.point.x || actor.target.point.y !== target.point.y) {
      actor.path = routeBetween(actor.target, target).map(tilePixels);
      actor.target = target;
    }
    if (actor.status !== info.status) actor.since = performance.now();
    Object.assign(actor, { workspace, status: info.status, text: info.text, info, agent });
  };

  const sync = (statuses: Map<string, WorkspaceStatus>) => {
    const seen = new Set<string>();
    let freeSlot = 0;
    // The agents sit at the room's other desks (the session itself takes the first) and go to the lounge when free.
    for (const teamAgent of teamAgents) {
      const workspace = workspaces.find((candidate) => candidate.id === teamAgent.workspaceId);
      if (!workspace) continue;
      seen.add(teamAgent.key);
      const info: WorkspaceStatus = { status: teamAgent.status, run: null, text: teamAgent.text };
      placeActor(teamAgent.key, workspace, info, targetFor(workspace, teamAgent.status, teamAgent.status === "idle" ? freeSlot++ : teamAgent.number), { number: teamAgent.number, sessionId: teamAgent.sessionId });
    }
    for (const workspace of workspaces) {
      const info = statuses.get(workspace.id) ?? { status: "idle", run: null, text: "" };
      seen.add(workspace.id);
      placeActor(workspace.id, workspace, info, targetFor(workspace, info.status, info.status === "idle" ? freeSlot++ : 0));
    }
    for (const key of [...actors.keys()]) if (!seen.has(key)) actors.delete(key);
  };

  const step = (seconds: number) => {
    const speed = MAP_WALK_TILES_S * TILE * seconds;
    for (const actor of actors.values()) {
      const next = actor.path[0];
      if (!next) {
        actor.isWalking = false;
        continue;
      }
      const deltaX = next.x - actor.x;
      const deltaY = next.y - actor.y;
      const distance = Math.hypot(deltaX, deltaY);
      if (distance <= speed) {
        actor.x = next.x;
        actor.y = next.y;
        actor.path.shift();
      } else {
        actor.x += (deltaX / distance) * speed;
        actor.y += (deltaY / distance) * speed;
      }
      actor.isWalking = true;
      actor.facing =
        Math.abs(deltaX) > Math.abs(deltaY)
          ? deltaX < 0
            ? FRAMES.left
            : FRAMES.right
          : deltaY < 0
            ? FRAMES.up
            : FRAMES.down;
    }
  };

  const drawEditing = (context: CanvasRenderingContext2D) => {
    if (!isEditing) return;
    const selected = decor.find((item) => item.id === selectedId);
    const selectedImage = selected ? gatherImage(selected.file) : undefined;
    if (selected && selectedImage) {
      // While dragging, the scene still shows it at the old spot: draw it where it goes.
      if (drag?.hasMoved) context.drawImage(selectedImage, selected.x, selected.y);
      context.strokeStyle = SELECTION_COLOR;
      context.lineWidth = 2;
      context.setLineDash([5, 4]);
      context.strokeRect(
        selected.x - 2,
        selected.y - 2,
        selectedImage.width + 4,
        selectedImage.height + 4,
      );
      context.setLineDash([]);
    }
    const ghost = pending ? gatherImage(pending) : undefined;
    if (ghost && pointer) {
      context.globalAlpha = GHOST_ALPHA;
      context.drawImage(
        ghost,
        snapHalfTile(pointer.x - ghost.width / 2),
        snapHalfTile(pointer.y - ghost.height / 2),
      );
      context.globalAlpha = 1;
    }
  };

  const drawActors = (now: number) => {
    const context = actorsCanvas.getContext("2d");
    if (!context || !plan) return;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, actorsCanvas.width, actorsCanvas.height);
    const tick = Math.floor(now / MAP_FRAME_MS);
    for (const actor of [...actors.values()].sort((first, second) => first.y - second.y)) {
      const sheet = gatherImage(actor.sheet);
      if (!sheet) continue;
      let frameIndex = actor.facing;
      if (actor.isWalking) frameIndex = actor.facing + 1 + (tick % 2);
      else if (actor.status === "finished" && now - actor.since < MAP_DANCE_MS)
        frameIndex = FRAMES.dance + (tick % DANCE_FRAMES);
      else if (actor.target.isSeated) frameIndex = FRAMES.down;
      // Waiting for you: a little hop so it catches the eye.
      const hop =
        !actor.isWalking && (actor.status === "approval" || actor.status === "question")
          ? Math.abs(Math.sin(now / MAP_HOP_PERIOD_MS)) * MAP_HOP_PX
          : 0;
      context.drawImage(
        sheet,
        frameIndex * SHEET_FRAME_PX,
        0,
        SHEET_FRAME_PX,
        SHEET_FRAME_PX,
        Math.round(actor.x),
        Math.round(actor.y - hop),
        SHEET_FRAME_PX,
        SHEET_FRAME_PX,
      );
    }
    drawFront(context);
    drawEditing(context);
    const me = gatherImage(ME_SHEET);
    if (me)
      context.drawImage(
        me,
        0,
        0,
        SHEET_FRAME_PX,
        SHEET_FRAME_PX,
        plan.me.x * TILE + 16,
        plan.me.y * TILE,
        SHEET_FRAME_PX,
        SHEET_FRAME_PX,
      );
  };

  // Gather's dark pills with a status dot over each character, the room signs and "Tú" at the entrance. Rebuilt each
  // frame as markup (only written when it changes), the same way the legacy did.
  const px = (value: number) => (value * scale).toFixed(1);
  const areaSign = (area: MapArea, name: string) =>
    `<span class="omap-sign is-common" style="left: ${px((area.x + area.w / 2) * TILE)}px; top: ${px((area.y + area.h) * TILE)}px; --ws: #a3a3a3">${name}</span>`;
  const renderLabels = () => {
    if (!plan) return;
    const html =
      [...actors.values()]
        .map((actor) => {
          const color = STATUS_COLORS[actor.status] ?? STATUS_COLORS.idle;
          const typing =
            actor.status === "working" && !actor.isWalking
              ? `<span class="omap-bubble" style="left: ${px(actor.x + 30)}px; top: ${px(actor.y + 2)}px"><b></b><b></b><b></b></span>`
              : "";
          const alert =
            actor.status === "approval" || actor.status === "question"
              ? '<i class="omap-alert">!</i>'
              : "";
          return `<button type="button" class="omap-label is-${actor.status}" data-omap-key="${escapeHtml(actor.key)}" style="left: ${px(actor.x + 16)}px; top: ${px(actor.y)}px" title="${escapeHtml(actor.text || STATUS_WORDS[actor.status] || "")}"><span class="omap-dot" style="background: ${color}"></span>${escapeHtml(actor.agent ? `Agente ${actor.agent.number}` : actor.workspace.name)}${alert}</button>${typing}`;
        })
        .join("") +
      plan.rooms
        .map(
          (room) =>
            `<span class="omap-sign" style="left: ${px((room.door.x + 0.5) * TILE)}px; top: ${px((room.isTop ? room.y + room.h : room.y) * TILE + (room.isTop ? 4 : -4))}px; --ws: ${room.workspace?.color || OCIO_COLOR}">${escapeHtml(room.workspace?.name ?? "")}</span>`,
        )
        .join("") +
      areaSign(plan.lounge, "Lounge") +
      areaSign(plan.kitchen, "Cocina") +
      areaSign(plan.meeting, "Reunión") +
      `<span class="omap-label is-me" style="left: ${px(plan.me.x * TILE + 32)}px; top: ${px(plan.me.y * TILE)}px"><span class="omap-dot" style="background: #3dd68c"></span>Tú</span>`;
    if (labels.dataset.html === html) return;
    labels.dataset.html = html;
    labels.innerHTML = html;
  };

  const loop = (now: number) => {
    if (!isActive) return;
    const seconds = Math.min(MAP_MAX_STEP_S, (now - lastTime) / 1000);
    lastTime = now;
    step(seconds);
    drawActors(now);
    renderLabels();
    frame = requestAnimationFrame(loop);
  };

  // Decorar: pick an object, click the map to place it (as many as you like), click one to select it, drag it to move
  // it, Supr to delete it, Esc to stop placing.
  const saveDecor = () => {
    savePref(DECOR_KEY, decor);
    redrawScene();
    notifyDecor();
  };
  const snapHalfTile = (value: number) => Math.round(value / (TILE / 2)) * (TILE / 2);
  const mapPoint = (event: PointerEvent) => {
    const rect = actorsCanvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * actorsCanvas.width,
      y: ((event.clientY - rect.top) / rect.height) * actorsCanvas.height,
    };
  };
  const itemAt = (point: Point) =>
    [...decor].reverse().find((item) => {
      const image = gatherImage(item.file);
      return (
        image &&
        point.x >= item.x &&
        point.x <= item.x + image.width &&
        point.y >= item.y &&
        point.y <= item.y + image.height
      );
    }) ?? null;
  const onPointerMove = (event: PointerEvent) => {
    if (!isEditing) return;
    pointer = mapPoint(event);
    const item = drag ? decor.find((candidate) => candidate.id === drag?.id) : undefined;
    if (drag && item) {
      item.x = snapHalfTile(pointer.x - drag.offsetX);
      item.y = snapHalfTile(pointer.y - drag.offsetY);
      drag.hasMoved = true;
    }
    world.style.cursor = pending ? "copy" : itemAt(pointer) ? "move" : "default";
  };
  const onPointerLeave = () => {
    pointer = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (!isEditing || event.button !== 0) return;
    const point = mapPoint(event);
    if (pending) {
      const image = gatherImage(pending);
      if (!image) return;
      decor.push({
        id: Math.random()
          .toString(36)
          .slice(2, 2 + DECOR_ID_LENGTH),
        file: pending,
        x: snapHalfTile(point.x - image.width / 2),
        y: snapHalfTile(point.y - image.height / 2),
      });
      saveDecor();
      return;
    }
    const item = itemAt(point);
    selectedId = item?.id ?? null;
    if (item) {
      drag = { id: item.id, offsetX: point.x - item.x, offsetY: point.y - item.y, hasMoved: false };
      world.setPointerCapture(event.pointerId);
    }
    notifyDecor();
  };
  const onPointerUp = () => {
    if (!drag) return;
    const hasMoved = drag.hasMoved;
    drag = null;
    if (hasMoved) saveDecor();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isEditing || isTyping()) return;
    if (event.key === "Escape") {
      if (pending) pending = null;
      else selectedId = null;
      notifyDecor();
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
      event.preventDefault();
      decor = decor.filter((item) => item.id !== selectedId);
      selectedId = null;
      saveDecor();
    }
  };
  const onLabelClick = (event: MouseEvent) => {
    const label =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-omap-key]") : null;
    const actor = label?.dataset.omapKey ? actors.get(label.dataset.omapKey) : undefined;
    if (actor?.agent?.sessionId) callbacks.onOpenSession(actor.workspace.id, actor.agent.sessionId);
    else if (actor && !actor.agent) callbacks.onOpen(actor.workspace.id, actor.info);
  };
  world.addEventListener("pointermove", onPointerMove);
  world.addEventListener("pointerleave", onPointerLeave);
  world.addEventListener("pointerdown", onPointerDown);
  world.addEventListener("pointerup", onPointerUp);
  document.addEventListener("keydown", onKeyDown);
  labels.addEventListener("click", onLabelClick);

  const stop = () => {
    isActive = false;
    cancelAnimationFrame(frame);
  };

  return {
    setEditing: (value: boolean) => {
      isEditing = value;
      pending = null;
      selectedId = null;
      world.classList.toggle("is-editing", value);
      world.style.cursor = "";
      notifyDecor();
    },
    pick: (file: string | null) => {
      pending = file || null;
      selectedId = null;
      if (pending) void loadGatherImage(pending);
      notifyDecor();
    },
    decorInfo,
    removeSelected: () => {
      if (!selectedId) return;
      decor = decor.filter((item) => item.id !== selectedId);
      selectedId = null;
      saveDecor();
    },
    setLayout: (id: string) => {
      if (!isLayoutId(id)) return;
      officeLayout = id;
      savePref(MAP_LAYOUT_KEY, id);
      sceneKey = "";
    },
    layout: () => officeLayout,
    theme: () => mapTheme,
    setTheme: (id: string) => {
      if (!MAP_THEMES[id]) return;
      mapTheme = id;
      savePref(MAP_THEME_KEY, id);
      sceneKey = "";
    },
    hasChosenLayout: () => Boolean(readStoredText(MAP_LAYOUT_KEY)),
    sceneCanvas: () => scene,
    // A picture of the office in each theme, for the chooser's previews (drawn with the current workspaces).
    snapshots: async (statuses: Map<string, WorkspaceStatus>) => {
      await allLoaded;
      if (!plan) return null;
      const current = mapTheme;
      const shots: Record<string, HTMLCanvasElement> = {};
      for (const id of Object.keys(MAP_THEMES)) {
        mapTheme = id;
        drawScene(statuses);
        const shot = document.createElement("canvas");
        shot.width = scene.width;
        shot.height = scene.height;
        const context = shot.getContext("2d");
        context?.drawImage(scene, 0, 0);
        if (context) drawFront(context);
        shots[id] = shot;
      }
      mapTheme = current;
      drawScene(statuses);
      return shots;
    },
    render: (
      statuses: Map<string, WorkspaceStatus>,
      nextWorkspaces: OfficeWorkspace[],
      pedidosCountOf: (workspaceId: string) => number,
      stageWidth: number,
      nextTeamAgents: OfficeTeamAgent[] = [],
    ) => {
      workspaces = nextWorkspaces;
      teamAgents = nextTeamAgents;
      lastPedidos = pedidosCountOf;
      const next = mapLayout(workspaces);
      scale = Math.max(
        MAP_MIN_SCALE,
        Math.min(MAP_MAX_SCALE, (stageWidth - MAP_STAGE_PADDING_PX) / (next.cols * TILE)),
      );
      const key = JSON.stringify([
        mapTheme,
        officeLayout,
        scale,
        next.cols,
        next.rows,
        workspaces.map((workspace) => [
          workspace.id,
          workspace.color,
          statuses.get(workspace.id)?.status !== "idle",
          pedidosCountOf(workspace.id),
        ]),
      ]);
      plan = next;
      lastStatuses = statuses;
      if (key !== sceneKey) {
        sceneKey = key;
        void allLoaded.then(redrawScene);
        drawScene(statuses);
      }
      sync(statuses);
    },
    start: () => {
      if (isActive) return;
      isActive = true;
      lastTime = performance.now();
      frame = requestAnimationFrame(loop);
    },
    stop,
    destroy: () => {
      stop();
      world.removeEventListener("pointermove", onPointerMove);
      world.removeEventListener("pointerleave", onPointerLeave);
      world.removeEventListener("pointerdown", onPointerDown);
      world.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keydown", onKeyDown);
      labels.removeEventListener("click", onLabelClick);
    },
  };
};

export type OfficeMapEngine = ReturnType<typeof createOfficeMap>;
