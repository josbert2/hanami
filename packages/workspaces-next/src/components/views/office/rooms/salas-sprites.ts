import { SALAS_PIXEL } from "../office-constants";

const PIXEL = SALAS_PIXEL;

export const SALAS_PALETTE = {
  plankA: "#3b2f27",
  plankB: "#352a22",
  plankLine: "#2a211b",
  wall: "#363a46",
  wallTop: "#424756",
  wallDark: "#1b1d22",
  base: "#262932",
  trim: "#545a6b",
  sky: "#7fb2e5",
  skyDark: "#4f7fb3",
  cloud: "#e6f1fb",
  wood: "#a0714f",
  woodDark: "#6b4a33",
  woodLight: "#c28c63",
  metal: "#6b7280",
  metalDark: "#3a3f4a",
  screenOff: "#141821",
  screenOn: "#1f4b7a",
  code: "#9fd4ff",
  leaf: "#4fe39a",
  leafDark: "#24965e",
  pot: "#c86a45",
  potDark: "#8a4329",
  sofa: "#7b68b5",
  sofaDark: "#4e4180",
  cushion: "#9785d1",
  rug: "#4a3b6a",
  rugEdge: "#a78bfa",
  paper: "#f6f3ea",
  outline: "#0f1013",
  book: ["#ff8d97", "#f5a524", "#3b9eff", "#a78bfa", "#3dd68c"],
};

const P = SALAS_PALETTE;
const BOOK_COLORS = P.book;
const BOARD_NOTE_COLORS = ["#ffe08a", "#bfe3ff", "#f9c9db", "#a9e6c6", "#dcd2f5"];
const BOARD_NOTES_MAX = 8;
const SHELF_ROWS = 3;
const SHELF_BOOKS = 5;

// Pixel helpers: every sprite sits on a PIXEL grid and gets a dark outline, so it reads as a sprite at any size. These
// hand-drawn pieces are the fallback when the Gather bank isn't there.
const snap = (value: number) => Math.round(value / PIXEL) * PIXEL;
export const block = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
) => {
  context.fillStyle = color;
  context.fillRect(snap(x), snap(y), Math.max(PIXEL, snap(width)), Math.max(PIXEL, snap(height)));
};
export const sprite = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
) => {
  block(context, x - PIXEL, y - PIXEL, width + PIXEL * 2, height + PIXEL * 2, P.outline);
  block(context, x, y, width, height, color);
};

export const drawDesk = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  isScreenOn: boolean,
  glow: string,
) => {
  sprite(context, x, y + 33, 108, 27, P.wood);
  block(context, x, y + 33, 108, PIXEL * 2, P.woodLight);
  block(context, x, y + 54, 108, PIXEL * 2, P.woodDark);
  sprite(context, x + PIXEL * 2, y + 60, PIXEL * 2, 15, P.woodDark);
  sprite(context, x + 99, y + 60, PIXEL * 2, 15, P.woodDark);
  sprite(context, x + 33, y, 42, 27, P.metalDark);
  block(context, x + 36, y + 3, 36, 21, isScreenOn ? P.screenOn : P.screenOff);
  if (isScreenOn) {
    context.shadowColor = glow;
    context.shadowBlur = 16;
    block(context, x + 39, y + 6, 21, PIXEL, P.code);
    block(context, x + 42, y + 12, 15, PIXEL, glow);
    block(context, x + 39, y + 18, 24, PIXEL, P.code);
    context.shadowBlur = 0;
  }
  block(context, x + 51, y + 27, PIXEL * 2, PIXEL * 2, P.metal);
  sprite(context, x + 12, y + 39, 24, PIXEL * 2, "#d6d8dc");
  sprite(context, x + 81, y + 36, 12, 12, "#f3efe6");
  block(context, x + 84, y + 39, 6, 3, "#6b4a33");
};

export const drawChair = (context: CanvasRenderingContext2D, x: number, y: number) => {
  sprite(context, x + 3, y - 18, 30, 18, P.metalDark);
  sprite(context, x, y, 36, 12, P.metal);
  block(context, x + 15, y + 12, PIXEL * 2, 9, P.metalDark);
  block(context, x + 6, y + 21, 24, PIXEL, P.metalDark);
};

export const drawPlant = (context: CanvasRenderingContext2D, x: number, y: number) => {
  sprite(context, x + 6, y + 27, 24, 18, P.pot);
  block(context, x + 6, y + 27, 24, PIXEL * 2, P.potDark);
  sprite(context, x, y + 9, 36, 21, P.leafDark);
  sprite(context, x + 9, y, 18, 15, P.leaf);
  block(context, x + 3, y + 15, 9, 6, P.leaf);
  block(context, x + 24, y + 12, 9, 6, P.leaf);
};

export const drawShelf = (context: CanvasRenderingContext2D, x: number, y: number) => {
  sprite(context, x, y, 60, 90, P.woodDark);
  for (let row = 0; row < SHELF_ROWS; row += 1) {
    block(context, x + PIXEL, y + 27 + row * 28, 54, PIXEL * 2, P.wood);
    for (let book = 0; book < SHELF_BOOKS; book += 1)
      block(
        context,
        x + 6 + book * 10,
        y + 6 + row * 28 + (book % 2) * 3,
        7,
        21 - (book % 2) * 3,
        BOOK_COLORS[(book + row) % BOOK_COLORS.length] ?? P.wood,
      );
  }
};

export const drawBoard = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  notes: number,
) => {
  sprite(context, x, y, 108, 63, P.trim);
  block(context, x + PIXEL * 2, y + PIXEL * 2, 108 - PIXEL * 4, 63 - PIXEL * 4, P.paper);
  for (let index = 0; index < Math.min(notes, BOARD_NOTES_MAX); index += 1)
    sprite(
      context,
      x + 10 + (index % 4) * 24,
      y + 10 + Math.floor(index / 4) * 24,
      18,
      15,
      BOARD_NOTE_COLORS[index % BOARD_NOTE_COLORS.length] ?? P.paper,
    );
  block(context, x + 20, y + 63, PIXEL * 2, 12, P.metalDark);
  block(context, x + 84, y + 63, PIXEL * 2, 12, P.metalDark);
};

export const drawRug = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  block(context, x, y, width, height, P.rug);
  block(context, x + PIXEL * 2, y + PIXEL * 2, width - PIXEL * 4, PIXEL, P.rugEdge);
  block(context, x + PIXEL * 2, y + height - PIXEL * 3, width - PIXEL * 4, PIXEL, P.rugEdge);
  for (let dot = x + 12; dot < x + width - 12; dot += 24)
    block(context, dot, y + height / 2 - PIXEL, PIXEL * 2, PIXEL * 2, "rgba(167,139,250,0.5)");
};

export const drawSofa = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
) => {
  sprite(context, x, y - 24, width, 27, P.sofaDark);
  sprite(context, x, y, width, 33, P.sofa);
  for (let cushion = x + 9; cushion < x + width - 30; cushion += 54)
    block(context, cushion, y + 3, 45, 15, P.cushion);
  sprite(context, x - 12, y - 15, 15, 51, P.sofaDark);
  sprite(context, x + width - 3, y - 15, 15, 51, P.sofaDark);
};

export const drawCoffee = (context: CanvasRenderingContext2D, x: number, y: number) => {
  sprite(context, x, y, 39, 51, P.metalDark);
  block(context, x + 3, y + 3, 33, 15, P.metal);
  sprite(context, x + 15, y + 30, 9, 12, "#f3efe6");
  block(context, x + 6, y + 6, PIXEL * 2, PIXEL * 2, P.leaf);
  block(context, x + 15, y + 6, PIXEL * 2, PIXEL * 2, "#ff5a5f");
  context.fillStyle = "rgba(255,255,255,0.35)";
  context.fillRect(x + 18, y + 20, PIXEL, 6);
};

export const drawLamp = (context: CanvasRenderingContext2D, x: number, y: number) => {
  context.shadowColor = "#ffd27a";
  context.shadowBlur = 22;
  sprite(context, x + 6, y, 24, 15, "#f5d78a");
  context.shadowBlur = 0;
  block(context, x + 16, y + 15, PIXEL, 42, P.metal);
  sprite(context, x + 6, y + 57, 24, PIXEL * 2, P.metal);
};
