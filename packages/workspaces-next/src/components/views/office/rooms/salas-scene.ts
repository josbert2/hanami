import { gatherImage, loadGatherImage } from "../gather-images";
import {
  GATHER_SCALE,
  NOTE_COLORS,
  OCIO_COLOR,
  SALAS_GAP,
  SALAS_OCIO_W,
  SALAS_PIXEL,
  SALAS_ROOM_H,
  SALAS_ROOM_W,
  SALAS_WALL_H,
} from "../office-constants";
import type { OfficeWorkspace, SalasPlan, SalasTheme, WorkspaceStatus } from "../office-types";
import { DEFAULT_SALAS_THEME, SALAS_THEMES } from "./salas-themes";
import {
  SALAS_PALETTE,
  block,
  drawBoard,
  drawChair,
  drawCoffee,
  drawDesk,
  drawLamp,
  drawPlant,
  drawRug,
  drawShelf,
  drawSofa,
  sprite,
} from "./salas-sprites";

const PIXEL = SALAS_PIXEL;
const PLANK_PX = PIXEL * 8;
const WINDOW_SPACING_PX = 180;
const PLANK_SEAM_SPACING_PX = 120;
const BOARD_NOTES_MAX = 6;

interface Piece {
  file: string | null;
  scale: number;
  cropHeight?: number;
}

export const salasThemeOf = (themeId: string): SalasTheme =>
  SALAS_THEMES[themeId] ??
  SALAS_THEMES[DEFAULT_SALAS_THEME] ?? { label: "", colors: SALAS_PALETTE, pieces: {} };

const pieceOf = (theme: SalasTheme, key: string): Piece | null => {
  const piece = theme.pieces[key];
  if (piece === null) return { file: null, scale: GATHER_SCALE };
  if (!piece) return null;
  if (typeof piece === "string") return { file: piece, scale: GATHER_SCALE };
  return { file: piece[0], scale: piece[1] ?? GATHER_SCALE, cropHeight: piece[2] };
};

export const loadSalasTheme = (themeId: string) => {
  const theme = salasThemeOf(themeId);
  return Promise.all(
    Object.keys(theme.pieces)
      .map((key) => pieceOf(theme, key)?.file)
      .filter((file): file is string => Boolean(file))
      .map(loadGatherImage),
  );
};

// Draws the theme's piece for this spot with its top-left at (x, y); false when it isn't loaded (or the theme has
// none there), so the caller can fall back. `fit` scales against the theme's own scale for that piece.
const drawGather = (
  context: CanvasRenderingContext2D,
  theme: SalasTheme,
  key: string,
  x: number,
  y: number,
  fit = 1,
) => {
  const piece = pieceOf(theme, key);
  if (piece && !piece.file) return true;
  const image = piece?.file ? gatherImage(piece.file) : undefined;
  if (!piece || !image) return false;
  const scale = piece.scale * fit;
  const height = piece.cropHeight ?? image.height;
  context.drawImage(
    image,
    0,
    0,
    image.width,
    height,
    Math.round(x),
    Math.round(y),
    Math.round(image.width * scale),
    Math.round(height * scale),
  );
  return true;
};

const drawFloor = (
  context: CanvasRenderingContext2D,
  theme: SalasTheme,
  width: number,
  height: number,
) => {
  for (let y = SALAS_WALL_H, row = 0; y < height; y += PLANK_PX, row += 1) {
    block(context, 0, y, width, PLANK_PX, row % 2 ? theme.colors.plankA : theme.colors.plankB);
    block(context, 0, y + PLANK_PX - PIXEL, width, PIXEL, theme.colors.plankLine);
    for (let x = (row % 3) * 40; x < width; x += PLANK_SEAM_SPACING_PX)
      block(context, x, y, PIXEL, PLANK_PX, theme.colors.plankLine);
  }
};

const drawWall = (context: CanvasRenderingContext2D, theme: SalasTheme, width: number) => {
  const palette = SALAS_PALETTE;
  block(context, 0, 0, width, SALAS_WALL_H, theme.colors.wall);
  block(context, 0, 0, width, PIXEL * 3, theme.colors.wallTop);
  block(context, 0, SALAS_WALL_H - PIXEL * 5, width, PIXEL * 5, theme.colors.base);
  block(context, 0, SALAS_WALL_H - PIXEL, width, PIXEL, palette.wallDark);
  for (let x = 60; x < width - 110; x += WINDOW_SPACING_PX) {
    sprite(context, x, 12, 102, 40, palette.trim);
    block(context, x + PIXEL * 2, 12 + PIXEL * 2, 102 - PIXEL * 4, 40 - PIXEL * 4, palette.sky);
    block(context, x + PIXEL * 2, 12 + 26, 102 - PIXEL * 4, 40 - 26 - PIXEL * 2, palette.skyDark);
    block(context, x + 18, 20, 21, 6, palette.cloud);
    block(context, x + 24, 17, 12, 6, palette.cloud);
    block(context, x + 50, 12, PIXEL, 40, palette.trim);
  }
};

const drawRoom = (context: CanvasRenderingContext2D, x: number, y: number, color: string) => {
  context.fillStyle = "rgba(0,0,0,0.18)";
  context.fillRect(x, y, SALAS_ROOM_W, SALAS_ROOM_H);
  block(context, x, y, SALAS_ROOM_W, PIXEL * 2, color);
  block(context, x, y, PIXEL, SALAS_ROOM_H, "rgba(255,255,255,0.08)");
  block(context, x + SALAS_ROOM_W - PIXEL, y, PIXEL, SALAS_ROOM_H, "rgba(255,255,255,0.08)");
  block(context, x, y + SALAS_ROOM_H - PIXEL, SALAS_ROOM_W, PIXEL, "rgba(255,255,255,0.08)");
};

// Rooms in a grid on the left (as many columns as fit), the Ocio corner on the right, your spot at its bottom.
export const salasLayout = (workspaces: OfficeWorkspace[], width: number): SalasPlan => {
  const usable = Math.max(SALAS_ROOM_W, width - SALAS_OCIO_W - SALAS_GAP * 3);
  const columns = Math.max(1, Math.floor((usable + SALAS_GAP) / (SALAS_ROOM_W + SALAS_GAP)));
  const rooms = workspaces.map((workspace, index) => ({
    workspace,
    x: SALAS_GAP + (index % columns) * (SALAS_ROOM_W + SALAS_GAP),
    y: SALAS_WALL_H + SALAS_GAP + Math.floor(index / columns) * (SALAS_ROOM_H + SALAS_GAP),
  }));
  const rows = Math.max(1, Math.ceil(workspaces.length / columns));
  const ocio = {
    x: SALAS_GAP + columns * (SALAS_ROOM_W + SALAS_GAP),
    y: SALAS_WALL_H + SALAS_GAP,
    w: SALAS_OCIO_W,
    h: Math.max(SALAS_ROOM_H * 2 + SALAS_GAP, rows * (SALAS_ROOM_H + SALAS_GAP) - SALAS_GAP),
  };
  const height =
    Math.max(ocio.y + ocio.h, SALAS_WALL_H + SALAS_GAP + rows * (SALAS_ROOM_H + SALAS_GAP)) +
    SALAS_GAP;
  return {
    rooms,
    ocio,
    me: { x: ocio.x + 40, y: ocio.y + ocio.h - 70 },
    width: ocio.x + SALAS_OCIO_W + SALAS_GAP,
    height,
  };
};

// The furniture as pixel sprites on one canvas, redrawn only when the layout or a screen changes.
export const drawSalasScene = (
  canvas: HTMLCanvasElement,
  themeId: string,
  plan: SalasPlan,
  statuses: Map<string, WorkspaceStatus>,
  pedidosCountOf: (workspaceId: string) => number,
) => {
  const theme = salasThemeOf(themeId);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = plan.width * ratio;
  canvas.height = plan.height * ratio;
  canvas.style.width = `${plan.width}px`;
  canvas.style.height = `${plan.height}px`;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.imageSmoothingEnabled = false;
  drawFloor(context, theme, plan.width, plan.height);
  drawWall(context, theme, plan.width);
  for (const room of plan.rooms) {
    const status = statuses.get(room.workspace.id)?.status ?? "idle";
    drawRoom(context, room.x, room.y, room.workspace.color);
    if (!drawGather(context, theme, "roomRug", room.x + 70, room.y + 108))
      drawRug(context, room.x + 60, room.y + 120, 150, 54);
    // The Mochi working sits at (x + 70, y + 92): desk above it, the chair under it.
    if (drawGather(context, theme, "desk", room.x + 40, room.y + 44)) {
      // When Claude works, the monitor's screen glows with the workspace color.
      if (status !== "idle") {
        context.shadowColor = room.workspace.color;
        context.shadowBlur = 18;
      }
      drawGather(context, theme, "monitor", room.x + 64, room.y + 18);
      context.shadowBlur = 0;
      drawGather(context, theme, "chair", room.x + 64, room.y + 78);
    } else {
      drawDesk(context, room.x + 40, room.y + 40, status !== "idle", room.workspace.color);
      drawChair(context, room.x + 72, room.y + 128);
    }
    if (drawGather(context, theme, "board", room.x + SALAS_ROOM_W - 118, room.y + 12)) {
      for (
        let index = 0;
        index < Math.min(pedidosCountOf(room.workspace.id), BOARD_NOTES_MAX);
        index += 1
      )
        sprite(
          context,
          room.x + SALAS_ROOM_W - 104 + (index % 3) * 22,
          room.y + 26 + Math.floor(index / 3) * 22,
          15,
          12,
          NOTE_COLORS[index % NOTE_COLORS.length] ?? OCIO_COLOR,
        );
    } else
      drawBoard(
        context,
        room.x + SALAS_ROOM_W - 120,
        room.y + 18,
        pedidosCountOf(room.workspace.id),
      );
    if (
      !drawGather(context, theme, "plant", room.x + SALAS_ROOM_W - 56, room.y + SALAS_ROOM_H - 104)
    )
      drawPlant(context, room.x + SALAS_ROOM_W - 42, room.y + SALAS_ROOM_H - 50);
  }
  const { ocio } = plan;
  drawRoom(context, ocio.x, ocio.y, OCIO_COLOR);
  if (!drawGather(context, theme, "shelf", ocio.x + ocio.w - 108, ocio.y + 14))
    drawShelf(context, ocio.x + ocio.w - 66, ocio.y + 18);
  if (!drawGather(context, theme, "coffee", ocio.x + 16, ocio.y + 14))
    drawCoffee(context, ocio.x + 18, ocio.y + 24);
  drawGather(context, theme, "cooler", ocio.x + 66, ocio.y + 14);
  if (!drawGather(context, theme, "lamp", ocio.x + 116, ocio.y + 14))
    drawLamp(context, ocio.x + 70, ocio.y + 18);
  if (!drawGather(context, theme, "rug", ocio.x + (ocio.w - 160) / 2, ocio.y + 128))
    drawRug(context, ocio.x + 14, ocio.y + 128, ocio.w - 28, 96);
  if (!drawGather(context, theme, "sofa", ocio.x + (ocio.w - 192) / 2, ocio.y + 146))
    drawSofa(context, ocio.x + 30, ocio.y + 164, ocio.w - 60);
  if (!drawGather(context, theme, "plant", ocio.x + ocio.w - 56, ocio.y + 104))
    drawPlant(context, ocio.x + ocio.w - 46, ocio.y + 130);
  drawRug(context, plan.me.x - 30, plan.me.y - 10, 120, 50);
};
