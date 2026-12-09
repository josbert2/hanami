// Oficina: the workspaces as rooms of a pixel-art office and their Claude sessions as Mochis that work, get stuck and
// play, driven by the live run state. The furniture is drawn as pixel sprites on one canvas (redrawn only when the
// layout or a screen changes); the Mochis are the real engine canvases on top, so they keep every mood. A Mochi
// working sits typing at its desk, one waiting for you walks to your spot with a sign, one that just finished
// celebrates, and the idle ones go to the sofa in the Ocio corner. Clicking a Mochi opens its session.

const PIXEL = 3;
const ROOM_W = 300;
const ROOM_H = 210;
const GAP = 18;
const WALL_H = 70;
const OCIO_W = 260;
const RECENT_MS = 2 * 60 * 1000;
const FEED_LIMIT = 6;
const WALK_SPEED_PX_S = 70;
const WANDER_MIN_MS = 5000;
const WANDER_MAX_MS = 11000;
const NAP_CHANCE = 0.35;

const PALETTE = {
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
  book: ["#ff8d97", "#DEDAF4", "#3b9eff", "#a78bfa", "#3dd68c"],
};

// Pixel helpers: every sprite sits on a PIXEL grid and gets a dark outline, so it reads as a sprite at any size.
const snap = (value) => Math.round(value / PIXEL) * PIXEL;
const block = (context, x, y, width, height, color) => {
  context.fillStyle = color;
  context.fillRect(snap(x), snap(y), Math.max(PIXEL, snap(width)), Math.max(PIXEL, snap(height)));
};
const sprite = (context, x, y, width, height, color) => {
  block(context, x - PIXEL, y - PIXEL, width + PIXEL * 2, height + PIXEL * 2, PALETTE.outline);
  block(context, x, y, width, height, color);
};

const themeColor = (name) => OFFICE_THEMES[officeTheme]?.colors?.[name] ?? PALETTE[name];
const drawFloor = (context, width, height) => {
  const plank = PIXEL * 8;
  for (let y = WALL_H, row = 0; y < height; y += plank, row += 1) {
    block(context, 0, y, width, plank, row % 2 ? themeColor("plankA") : themeColor("plankB"));
    block(context, 0, y + plank - PIXEL, width, PIXEL, themeColor("plankLine"));
    for (let x = (row % 3) * 40; x < width; x += 120) block(context, x, y, PIXEL, plank, themeColor("plankLine"));
  }
};
const drawWall = (context, width) => {
  block(context, 0, 0, width, WALL_H, themeColor("wall"));
  block(context, 0, 0, width, PIXEL * 3, themeColor("wallTop"));
  block(context, 0, WALL_H - PIXEL * 5, width, PIXEL * 5, themeColor("base"));
  block(context, 0, WALL_H - PIXEL, width, PIXEL, PALETTE.wallDark);
  for (let x = 60; x < width - 110; x += 180) {
    sprite(context, x, 12, 102, 40, PALETTE.trim);
    block(context, x + PIXEL * 2, 12 + PIXEL * 2, 102 - PIXEL * 4, 40 - PIXEL * 4, PALETTE.sky);
    block(context, x + PIXEL * 2, 12 + 26, 102 - PIXEL * 4, 40 - 26 - PIXEL * 2, PALETTE.skyDark);
    block(context, x + 18, 20, 21, 6, PALETTE.cloud);
    block(context, x + 24, 17, 12, 6, PALETTE.cloud);
    block(context, x + 50, 12, PIXEL, 40, PALETTE.trim);
  }
};
const drawRoom = (context, x, y, color) => {
  context.fillStyle = "rgba(0,0,0,0.18)";
  context.fillRect(x, y, ROOM_W, ROOM_H);
  block(context, x, y, ROOM_W, PIXEL * 2, color);
  block(context, x, y, PIXEL, ROOM_H, "rgba(255,255,255,0.08)");
  block(context, x + ROOM_W - PIXEL, y, PIXEL, ROOM_H, "rgba(255,255,255,0.08)");
  block(context, x, y + ROOM_H - PIXEL, ROOM_W, PIXEL, "rgba(255,255,255,0.08)");
};
const drawDesk = (context, x, y, isScreenOn, glow) => {
  sprite(context, x, y + 33, 108, 27, PALETTE.wood);
  block(context, x, y + 33, 108, PIXEL * 2, PALETTE.woodLight);
  block(context, x, y + 54, 108, PIXEL * 2, PALETTE.woodDark);
  sprite(context, x + PIXEL * 2, y + 60, PIXEL * 2, 15, PALETTE.woodDark);
  sprite(context, x + 99, y + 60, PIXEL * 2, 15, PALETTE.woodDark);
  sprite(context, x + 33, y, 42, 27, PALETTE.metalDark);
  block(context, x + 36, y + 3, 36, 21, isScreenOn ? PALETTE.screenOn : PALETTE.screenOff);
  if (isScreenOn) {
    context.shadowColor = glow;
    context.shadowBlur = 16;
    block(context, x + 39, y + 6, 21, PIXEL, PALETTE.code);
    block(context, x + 42, y + 12, 15, PIXEL, glow);
    block(context, x + 39, y + 18, 24, PIXEL, PALETTE.code);
    context.shadowBlur = 0;
  }
  block(context, x + 51, y + 27, PIXEL * 2, PIXEL * 2, PALETTE.metal);
  sprite(context, x + 12, y + 39, 24, PIXEL * 2, "#d6d8dc");
  sprite(context, x + 81, y + 36, 12, 12, "#f3efe6");
  block(context, x + 84, y + 39, 6, 3, "#6b4a33");
};
const drawChair = (context, x, y) => {
  sprite(context, x + 3, y - 18, 30, 18, PALETTE.metalDark);
  sprite(context, x, y, 36, 12, PALETTE.metal);
  block(context, x + 15, y + 12, PIXEL * 2, 9, PALETTE.metalDark);
  block(context, x + 6, y + 21, 24, PIXEL, PALETTE.metalDark);
};
const drawPlant = (context, x, y) => {
  sprite(context, x + 6, y + 27, 24, 18, PALETTE.pot);
  block(context, x + 6, y + 27, 24, PIXEL * 2, PALETTE.potDark);
  sprite(context, x, y + 9, 36, 21, PALETTE.leafDark);
  sprite(context, x + 9, y, 18, 15, PALETTE.leaf);
  block(context, x + 3, y + 15, 9, 6, PALETTE.leaf);
  block(context, x + 24, y + 12, 9, 6, PALETTE.leaf);
};
const drawShelf = (context, x, y) => {
  sprite(context, x, y, 60, 90, PALETTE.woodDark);
  for (let row = 0; row < 3; row += 1) {
    block(context, x + PIXEL, y + 27 + row * 28, 54, PIXEL * 2, PALETTE.wood);
    for (let book = 0; book < 5; book += 1) block(context, x + 6 + book * 10, y + 6 + row * 28 + (book % 2) * 3, 7, 21 - (book % 2) * 3, PALETTE.book[(book + row) % 5]);
  }
};
const drawBoard = (context, x, y, notes) => {
  sprite(context, x, y, 108, 63, PALETTE.trim);
  block(context, x + PIXEL * 2, y + PIXEL * 2, 108 - PIXEL * 4, 63 - PIXEL * 4, PALETTE.paper);
  const colors = ["#ffe08a", "#bfe3ff", "#f9c9db", "#a9e6c6", "#dcd2f5"];
  for (let index = 0; index < Math.min(notes, 8); index += 1) sprite(context, x + 10 + (index % 4) * 24, y + 10 + Math.floor(index / 4) * 24, 18, 15, colors[index % colors.length]);
  block(context, x + 20, y + 63, PIXEL * 2, 12, PALETTE.metalDark);
  block(context, x + 84, y + 63, PIXEL * 2, 12, PALETTE.metalDark);
};
const drawRug = (context, x, y, width, height) => {
  block(context, x, y, width, height, PALETTE.rug);
  block(context, x + PIXEL * 2, y + PIXEL * 2, width - PIXEL * 4, PIXEL, PALETTE.rugEdge);
  block(context, x + PIXEL * 2, y + height - PIXEL * 3, width - PIXEL * 4, PIXEL, PALETTE.rugEdge);
  for (let dot = x + 12; dot < x + width - 12; dot += 24) block(context, dot, y + height / 2 - PIXEL, PIXEL * 2, PIXEL * 2, "rgba(167,139,250,0.5)");
};
const drawSofa = (context, x, y, width) => {
  sprite(context, x, y - 24, width, 27, PALETTE.sofaDark);
  sprite(context, x, y, width, 33, PALETTE.sofa);
  for (let cushion = x + 9; cushion < x + width - 30; cushion += 54) block(context, cushion, y + 3, 45, 15, PALETTE.cushion);
  sprite(context, x - 12, y - 15, 15, 51, PALETTE.sofaDark);
  sprite(context, x + width - 3, y - 15, 15, 51, PALETTE.sofaDark);
};
const drawCoffee = (context, x, y) => {
  sprite(context, x, y, 39, 51, PALETTE.metalDark);
  block(context, x + 3, y + 3, 33, 15, PALETTE.metal);
  sprite(context, x + 15, y + 30, 9, 12, "#f3efe6");
  block(context, x + 6, y + 6, PIXEL * 2, PIXEL * 2, PALETTE.leaf);
  block(context, x + 15, y + 6, PIXEL * 2, PIXEL * 2, "#ff5a5f");
  context.fillStyle = "rgba(255,255,255,0.35)";
  context.fillRect(x + 18, y + 20, PIXEL, 6);
};
const drawLamp = (context, x, y) => {
  context.shadowColor = "#ffd27a";
  context.shadowBlur = 22;
  sprite(context, x + 6, y, 24, 15, "#f5d78a");
  context.shadowBlur = 0;
  block(context, x + 16, y + 15, PIXEL, 42, PALETTE.metal);
  sprite(context, x + 6, y + 57, 24, PIXEL * 2, PALETTE.metal);
};

// Gather Town furniture (the community asset bank, kept outside the repo in ~/.local/share/react-scan-lens/gather
// and served at /gather/ through a symlink; see tools/gather-catalog.mjs). Each piece is drawn at 1.5× (a 32 px tile
// becomes 48 px, about one Mochi). While the images load, or if the bank is missing, the hand-drawn pixel
// furniture above is used instead.
const GATHER_SCALE = 1.5;
// Six offices to pick from (Oficina → the chips in the header). Each one names the Gather sprite for every spot and
// its floor and wall colors; a spot can carry its own scale when the sprite is drawn bigger or smaller than 1.5×.
export const OFFICE_THEMES = {
  clasica: {
    label: "Clásica",
    colors: { plankA: "#3b2f27", plankB: "#352a22", plankLine: "#2a211b", wall: "#363a46", wallTop: "#424756", base: "#262932" },
    pieces: {
      desk: "objects/bauhaus_desk_black_down.png", monitor: "objects/desktop_monitor_black_down_coding.png", chair: "objects/chair_office_rolling_black_up.png",
      plant: "objects/plant_banana_leaf_large_black.png", board: "assets/whiteboard_new_blank [2x2].png",
      roomRug: ["objects/rug_chinese_art_deco_pastelblue_horizontal [3x3].png", 1], rug: ["objects/rug_chinese_art_deco_purple_horizontal [3x3].png", 1],
      shelf: "objects/bookshelf_black_short_down [2x2].png", sofa: "objects/artdeco_couch_viridian_down.png", lamp: "objects/floorlamp_black_down.png",
      coffee: "objects/coffee_espresso_machine.png", cooler: "assets/water_cooler_better [1x2].png",
    },
  },
  neon: {
    label: "Cyberpunk",
    colors: { plankA: "#1c1530", plankB: "#18122a", plankLine: "#2b1f48", wall: "#141024", wallTop: "#2a1d4a", base: "#0d0a18" },
    pieces: {
      desk: ["objects/desk_cyberpunk_blue_down.png", 1], monitor: "objects/desktop_set_black_down_coding.png", chair: "objects/chair_neonoir_black_up.png",
      plant: "objects/CyberpunkStreetlight_Cyan.png", board: "assets/whiteboard_new_blank [2x2].png",
      roomRug: ["objects/rug_chinese_art_deco_purple_horizontal [3x3].png", 1], rug: ["objects/rug_chinese_art_deco_pastelblue_horizontal [3x3].png", 1],
      shelf: ["objects/arcade_cabinet_pink.png", 1.5, 62], sofa: "objects/couch_cyberpunk_blue_down.png", lamp: "objects/CyberpunkStreetlight_Lilac.png",
      coffee: ["objects/arcade_cabinet_teal.png", 1.5, 62], cooler: "objects/CyberpunkStreetlight_Cyan.png",
    },
  },
  zen: {
    label: "Zen",
    colors: { plankA: "#6b5b3e", plankB: "#62533a", plankLine: "#4f4330", wall: "#3a3226", wallTop: "#4a4031", base: "#2a241b" },
    pieces: {
      desk: "objects/table_zen_1x2_darkwood_horizontal.png", monitor: "objects/desktop_monitor_white_down_coding.png", chair: "objects/cushion_zen.png",
      plant: "objects/plant_bonsai.png", board: ["objects/zen_screen_horizontal.png", 1],
      roomRug: null, rug: null,
      shelf: ["objects/tree_zen_cherryblossom.png", 1], sofa: "objects/artdeco_couch_darkwood_down.png", lamp: "objects/statue_zen_lantern.png",
      coffee: "objects/teaset_zen_down.png", cooler: "objects/lamp_zen.png",
    },
  },
  playa: {
    label: "Playa",
    colors: { plankA: "#c9b27c", plankB: "#c2aa73", plankLine: "#b09862", wall: "#4f8fc8", wallTop: "#7fb2e5", base: "#2f6aa3" },
    pieces: {
      desk: ["objects/desk_round_white_down.png", 1], monitor: "objects/desktop_monitor_white_down_coding.png", chair: "objects/chair_andirondack_slatted_pastelblue_up.png",
      plant: ["objects/tree_palm_0.png", 0.75], board: "assets/whiteboard_new_blank [2x2].png",
      roomRug: ["objects/rug_chinese_art_deco_pastelblue_horizontal [3x3].png", 1], rug: ["objects/rug_chinese_art_deco_pastelgreen_horizontal [3x3].png", 1],
      shelf: ["objects/beach_umbrella_thatched.png", 1], sofa: "objects/couch_blue_down.png", lamp: "objects/surfboard_white.png",
      coffee: "objects/sand_castle.png", cooler: "objects/beach_barrel.png",
    },
  },
  arcade: {
    label: "Arcade",
    colors: { plankA: "#26262e", plankB: "#1f1f26", plankLine: "#34343f", wall: "#2a1f2e", wallTop: "#3d2c44", base: "#18121c" },
    pieces: {
      desk: ["objects/desk_drawer_black_down.png", 1], monitor: "objects/desktop_set_black_down_coding.png", chair: "objects/chair_eames_black_up.png",
      plant: "objects/jukebox_tan.png", board: "assets/whiteboard_new_blank [2x2].png",
      roomRug: ["objects/rug_chinese_art_deco_red_horizontal [3x3].png", 1], rug: ["objects/rug_chinese_art_deco_purple_horizontal [3x3].png", 1],
      shelf: ["objects/piano_inactive_down.png", 1], sofa: "objects/couch_black_down.png", lamp: "objects/floorlamp_red_down.png",
      coffee: ["objects/arcade_cabinet_pink.png", 1.5, 62], cooler: ["objects/arcade_cabinet_teal.png", 1.5, 62],
    },
  },
  cafe: {
    label: "Café",
    colors: { plankA: "#4a3426", plankB: "#432f22", plankLine: "#33241a", wall: "#5a3e2e", wallTop: "#6e4c38", base: "#3a271c" },
    pieces: {
      desk: ["objects/desk_round_darkwood_down.png", 1], monitor: "objects/desktop_monitor_black_down_coding.png", chair: "objects/Jugendsil_Chair_Wood_Up.png",
      plant: "objects/Plant_Stand_3.png", board: "assets/whiteboard_new_blank [2x2].png",
      roomRug: ["objects/rug_chinese_art_deco_tan_horizontal [3x3].png", 1], rug: ["objects/rug_chinese_art_deco_red_horizontal [3x3].png", 1],
      shelf: "objects/jukebox_darkwood.png", sofa: "objects/artdeco_couch_red_down.png", lamp: "objects/Lamp_Floor_Glass_Stained_1.png",
      coffee: "objects/coffee_espresso_machine.png", cooler: "assets/water_cooler_better [1x2].png",
    },
  },
};
const THEME_KEY = "lens-ws-office-theme";
let officeTheme = (() => {
  try {
    return OFFICE_THEMES[localStorage.getItem(THEME_KEY)] ? localStorage.getItem(THEME_KEY) : "clasica";
  } catch {
    return "clasica";
  }
})();
// null in a theme means "nothing here" (not even the hand-drawn fallback).
const pieceOf = (key) => {
  const piece = OFFICE_THEMES[officeTheme].pieces[key];
  if (piece === null) return { file: null };
  if (!piece) return null;
  // [file, scale, cropHeight]: the crop drops a sprite's baked-in floor glow (the arcade cabinets have one).
  return Array.isArray(piece) ? { file: piece[0], scale: piece[1] ?? GATHER_SCALE, cropH: piece[2] } : { file: piece, scale: GATHER_SCALE };
};
const gatherImages = new Map();
const gatherLoads = new Map();
const loadImage = (file) => {
  if (!gatherLoads.has(file)) {
    gatherLoads.set(
      file,
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
          gatherImages.set(file, image);
          resolve();
        };
        image.onerror = () => resolve();
        image.src = `/gather/${file.split("/").map(encodeURIComponent).join("/")}`;
      }),
    );
  }
  return gatherLoads.get(file);
};
const loadTheme = () => Promise.all(Object.keys(OFFICE_THEMES[officeTheme].pieces).map((key) => pieceOf(key)).filter((piece) => piece?.file).map((piece) => loadImage(piece.file)));
// Draws the theme's piece for this spot with its top-left at (x, y); false when it isn't loaded (or the theme has
// none there), so the caller can fall back. `fit` scales against the theme's own scale for that piece.
const gather = (context, key, x, y, fit = 1) => {
  const piece = pieceOf(key);
  if (piece && !piece.file) return true;
  const image = piece && gatherImages.get(piece.file);
  if (!image) return false;
  const scale = piece.scale * fit;
  const height = piece.cropH ?? image.height;
  context.drawImage(image, 0, 0, image.width, height, Math.round(x), Math.round(y), Math.round(image.width * scale), Math.round(height * scale));
  return true;
};

import { MAP_THEMES, OFFICE_LAYOUTS, initOfficeMap } from "./office-map.js";

const MODE_KEY = "lens-ws-office-mode";
const moodOf = (status) =>
  status === "working" ? "working" : status === "approval" ? "approval" : status === "question" ? "question" : status === "finished" ? "finished" : status === "error" ? "error" : "sleeping";

export const initOffice = ({ state, escapeHtml, mochiAttrs, openWorkspace, openRunSession, pedidosCountOf }) => {
  const view = document.getElementById("office-view");
  if (!view) return { render: () => {}, isOpen: () => false, pushFeed: () => {} };
  const stage = view.querySelector(".office-stage");
  const canvas = view.querySelector(".office-canvas");
  const actors = view.querySelector(".office-actors");
  const feedBox = view.querySelector(".office-feed");
  let sceneKey = "";
  const feed = [];

  const statusOf = (workspace) => {
    const live = [...state.runs.values()].filter((run) => run.workspaceId === workspace.id);
    const permission = [...state.permissions.values()].find((candidate) => candidate.workspaceId === workspace.id);
    if (permission) return { status: permission.toolName === "AskUserQuestion" ? "question" : "approval", run: live[0], text: permission.toolName === "AskUserQuestion" ? "Te hace una pregunta" : `Quiere: ${permission.summary || permission.toolName}` };
    if (live.length) return { status: "working", run: live[0], text: live[0].activity || "Trabajando…", hasHelper: /subagente/i.test(live[0].activity ?? "") };
    const recent = [...state.finishedRuns.values()].filter((run) => run.workspaceId === workspace.id && Date.now() - (run.endedAt ?? 0) < RECENT_MS).sort((first, second) => (second.endedAt ?? 0) - (first.endedAt ?? 0))[0];
    if (recent?.state === "error") return { status: "error", run: recent, text: "Se trabó con un error" };
    if (recent?.state === "finished") return { status: "finished", run: recent, text: "¡Listo!" };
    return { status: "idle", run: null, text: "" };
  };

  const layout = (workspaces, width) => {
    const usable = Math.max(ROOM_W, width - OCIO_W - GAP * 3);
    const columns = Math.max(1, Math.floor((usable + GAP) / (ROOM_W + GAP)));
    const rooms = workspaces.map((workspace, index) => ({
      workspace,
      x: GAP + (index % columns) * (ROOM_W + GAP),
      y: WALL_H + GAP + Math.floor(index / columns) * (ROOM_H + GAP),
    }));
    const rows = Math.max(1, Math.ceil(workspaces.length / columns));
    const ocio = { x: GAP + columns * (ROOM_W + GAP), y: WALL_H + GAP, w: OCIO_W, h: Math.max(ROOM_H * 2 + GAP, rows * (ROOM_H + GAP) - GAP) };
    const height = Math.max(ocio.y + ocio.h, WALL_H + GAP + rows * (ROOM_H + GAP)) + GAP;
    const me = { x: ocio.x + 40, y: ocio.y + ocio.h - 70 };
    return { rooms, ocio, me, width: ocio.x + OCIO_W + GAP, height };
  };

  const drawScene = (plan, statuses) => {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = plan.width * ratio;
    canvas.height = plan.height * ratio;
    canvas.style.width = `${plan.width}px`;
    canvas.style.height = `${plan.height}px`;
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.imageSmoothingEnabled = false;
    drawFloor(context, plan.width, plan.height);
    drawWall(context, plan.width);
    for (const room of plan.rooms) {
      const status = statuses.get(room.workspace.id)?.status ?? "idle";
      drawRoom(context, room.x, room.y, room.workspace.color);
      if (!gather(context, "roomRug", room.x + 70, room.y + 108)) drawRug(context, room.x + 60, room.y + 120, 150, 54);
      // The Mochi working sits at (x + 70, y + 92): desk above it, the chair under it.
      if (gather(context, "desk", room.x + 40, room.y + 44)) {
        // The monitor on the desk; when Claude works its screen glows with the workspace color.
        if (status !== "idle") {
          context.shadowColor = room.workspace.color;
          context.shadowBlur = 18;
        }
        gather(context, "monitor", room.x + 64, room.y + 18);
        context.shadowBlur = 0;
        gather(context, "chair", room.x + 64, room.y + 78);
      } else {
        drawDesk(context, room.x + 40, room.y + 40, status !== "idle", room.workspace.color);
        drawChair(context, room.x + 72, room.y + 128);
      }
      if (gather(context, "board", room.x + ROOM_W - 118, room.y + 12)) {
        const colors = ["#ffe08a", "#bfe3ff", "#f9c9db", "#a9e6c6", "#dcd2f5"];
        for (let index = 0; index < Math.min(pedidosCountOf(room.workspace.id), 6); index += 1) sprite(context, room.x + ROOM_W - 104 + (index % 3) * 22, room.y + 26 + Math.floor(index / 3) * 22, 15, 12, colors[index % colors.length]);
      } else drawBoard(context, room.x + ROOM_W - 120, room.y + 18, pedidosCountOf(room.workspace.id));
      if (!gather(context, "plant", room.x + ROOM_W - 56, room.y + ROOM_H - 104)) drawPlant(context, room.x + ROOM_W - 42, room.y + ROOM_H - 50);
    }
    const ocio = plan.ocio;
    drawRoom(context, ocio.x, ocio.y, "#a78bfa");
    if (!gather(context, "shelf", ocio.x + ocio.w - 108, ocio.y + 14)) drawShelf(context, ocio.x + ocio.w - 66, ocio.y + 18);
    if (!gather(context, "coffee", ocio.x + 16, ocio.y + 14)) drawCoffee(context, ocio.x + 18, ocio.y + 24);
    gather(context, "cooler", ocio.x + 66, ocio.y + 14);
    if (!gather(context, "lamp", ocio.x + 116, ocio.y + 14)) drawLamp(context, ocio.x + 70, ocio.y + 18);
    if (!gather(context, "rug", ocio.x + (ocio.w - 160) / 2, ocio.y + 128)) drawRug(context, ocio.x + 14, ocio.y + 128, ocio.w - 28, 96);
    if (!gather(context, "sofa", ocio.x + (ocio.w - 192) / 2, ocio.y + 146)) drawSofa(context, ocio.x + 30, ocio.y + 164, ocio.w - 60);
    if (!gather(context, "plant", ocio.x + ocio.w - 56, ocio.y + 104)) drawPlant(context, ocio.x + ocio.w - 46, ocio.y + 130);
    drawRug(context, plan.me.x - 30, plan.me.y - 10, 120, 50);
  };

  const pushFeed = (text, color) => {
    feed.unshift({ text, color, at: Date.now() });
    feed.length = Math.min(feed.length, FEED_LIMIT);
    if (!view.hidden) renderFeed();
  };
  const renderFeed = () => {
    const next = feed.length
      ? feed.map((entry) => `<div class="office-feed-item"><i style="background: ${entry.color}"></i><span>${entry.text}</span></div>`).join("")
      : '<div class="office-feed-item is-quiet"><span>Todo tranquilo por ahora.</span></div>';
    if (feedBox.dataset.html !== next) {
      feedBox.dataset.html = next;
      feedBox.innerHTML = next;
    }
  };

  const lastStatus = new Map();
  // Idle Mochis stroll: each picks a spot (a window, the coffee machine, between rooms, the rug) and walks there,
  // waits a bit and picks another; now and then it naps on the sofa.
  const wander = new Map();
  const lastPosition = new Map();
  const randomBetween = (low, high) => low + Math.random() * (high - low);
  const wanderSpots = (plan) => {
    const spots = [
      { x: plan.ocio.x + 40, y: plan.ocio.y + 96, mood: "idle" },
      { x: plan.ocio.x + plan.ocio.w / 2, y: plan.ocio.y + 250, mood: "idle" },
      { x: plan.me.x - 50, y: plan.me.y - 10, mood: "idle" },
    ];
    for (const room of plan.rooms) {
      spots.push({ x: room.x + ROOM_W / 2, y: room.y + ROOM_H + GAP / 2, mood: "idle" });
      spots.push({ x: room.x + 40, y: WALL_H + 6, mood: "idle" });
      spots.push({ x: room.x + ROOM_W - 70, y: room.y + 110, mood: "idle" });
    }
    return spots.map((spot) => ({ ...spot, x: Math.max(30, Math.min(plan.width - 30, spot.x)), y: Math.max(WALL_H + 4, Math.min(plan.height - 30, spot.y)) }));
  };
  const wanderPosition = (workspaceId, plan, seat) => {
    const now = Date.now();
    let current = wander.get(workspaceId);
    if (!current || now > current.until) {
      const nap = Math.random() < NAP_CHANCE;
      const spots = wanderSpots(plan);
      const spot = nap ? { ...seat, mood: "sleeping" } : spots[Math.floor(Math.random() * spots.length)];
      current = { ...spot, x: spot.x + randomBetween(-12, 12), y: spot.y + randomBetween(-6, 6), until: now + randomBetween(WANDER_MIN_MS, WANDER_MAX_MS) * (nap ? 2 : 1) };
      wander.set(workspaceId, current);
    }
    return current;
  };

  // Once the theme's Gather furniture is in, the scene is drawn again with it.
  const redrawWithTheme = () =>
    loadTheme().then(() => {
      sceneKey = "";
      render();
    });
  void redrawWithTheme();
  // Two ways to see it: the Gather map (default) or the old rooms with their six styles.
  let mode = (() => {
    try {
      return localStorage.getItem(MODE_KEY) === "salas" ? "salas" : "mapa";
    } catch {
      return "mapa";
    }
  })();
  const mapHost = document.createElement("div");
  mapHost.className = "office-map";
  stage.append(mapHost);
  const map = initOfficeMap({ host: mapHost, state, escapeHtml, openRunSession, openWorkspace, pedidosCountOf, statusOf });
  // "Elige el diseño de tu oficina": a card over the map the first time, then the "Diseño" button in the header.
  const layoutCard = document.createElement("div");
  layoutCard.className = "office-layout-card";
  layoutCard.hidden = true;
  stage.append(layoutCard);
  const layoutButton = view.querySelector(".office-layout-button");
  // Two steps, like Gather's onboarding: the theme (with the four offices as pictures on the right), then the layout.
  let layoutStep = "theme";
  let shots = null;
  const currentStatuses = () => new Map(state.workspaces.map((workspace) => [workspace.id, statusOf(workspace)]));
  const paintLayout = () => {
    const isTheme = layoutStep === "theme";
    const options = isTheme
      ? Object.entries(MAP_THEMES).map(([id, theme]) => ({ id, label: theme.label, hint: "", checked: id === map.theme(), attr: "data-office-map-theme" }))
      : OFFICE_LAYOUTS.map((option) => ({ ...option, checked: option.id === map.layout(), attr: "data-office-layout" }));
    layoutCard.innerHTML = `<div class="office-onboard" role="dialog" aria-label="${isTheme ? "Tema de la oficina" : "Diseño de la oficina"}">
      <div class="office-onboard-side">
        <span class="office-onboard-step">Paso ${isTheme ? 1 : 2} de 2</span>
        <h2>${isTheme ? "Elige el tema de tu oficina" : "Elige el diseño de tu oficina"}</h2>
        <p>${isTheme ? "Puedes cambiarlo cuando quieras desde «Diseño»." : "Elige el diseño de espacio de trabajo que mejor se adapte a tus workspaces. Puedes cambiarlo cuando quieras desde «Diseño»."}</p>
        <div class="office-layout-options" role="radiogroup">${options.map((option) => `<button type="button" role="radio" aria-checked="${option.checked}" ${option.attr}="${option.id}"><span class="office-layout-check" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="m8.5 12.5 2.5 2.5 4.5-5"></path></svg></span><b>${option.label}</b>${option.hint ? `<small>${option.hint}</small>` : ""}</button>`).join("")}</div>
        <div class="office-onboard-actions">${isTheme ? "" : '<button type="button" class="office-onboard-back" data-office-step="theme">Atrás</button>'}<button type="button" class="office-layout-done" ${isTheme ? 'data-office-step="layout"' : "data-office-layout-done"}>${isTheme ? "Continuar" : "Listo"}</button></div>
      </div>
      <div class="office-onboard-preview" aria-hidden="true">${isTheme ? Object.keys(MAP_THEMES).map((id, index) => `<figure class="office-shot is-${index}${id === map.theme() ? " is-on" : ""}" data-shot="${id}"><figcaption>${MAP_THEMES[id].label}</figcaption></figure>`).join("") : '<figure class="office-shot is-single" data-shot="live"></figure>'}</div>
    </div>`;
    // The pictures: one per theme on the theme step, the office as it will look on the layout step.
    for (const figure of layoutCard.querySelectorAll("[data-shot]")) {
      const shot = figure.dataset.shot === "live" ? stage.querySelector(".omap-scene") : shots?.[figure.dataset.shot];
      if (!shot) continue;
      const copy = document.createElement("canvas");
      copy.width = shot.width;
      copy.height = shot.height;
      copy.getContext("2d").drawImage(shot, 0, 0);
      figure.prepend(copy);
    }
    if (layoutButton) layoutButton.querySelector("span").textContent = `${MAP_THEMES[map.theme()]?.label ?? "Startup"} · ${OFFICE_LAYOUTS.find((option) => option.id === map.layout())?.label.replace(/ \(.*\)$/, "") ?? "Híbrido"}`;
  };
  const openOnboard = async (step = "theme") => {
    layoutStep = step;
    layoutCard.hidden = false;
    paintLayout();
    // The map may not be laid out yet (first open): try again shortly.
    for (let attempt = 0; attempt < 10 && !shots; attempt += 1) {
      shots = await map.snapshots(currentStatuses());
      if (!shots) await new Promise((resolve) => setTimeout(resolve, 300));
    }
    if (!layoutCard.hidden) paintLayout();
  };
  if (!map.hasChosenLayout()) void openOnboard("theme");
  else paintLayout();
  layoutButton?.addEventListener("click", () => {
    if (layoutCard.hidden) void openOnboard("theme");
    else layoutCard.hidden = true;
  });
  layoutCard.addEventListener("click", (event) => {
    const theme = event.target.closest("[data-office-map-theme]");
    if (theme) {
      map.setTheme(theme.dataset.officeMapTheme);
      render();
      return paintLayout();
    }
    const option = event.target.closest("[data-office-layout]");
    if (option) {
      map.setLayout(option.dataset.officeLayout);
      render();
      requestAnimationFrame(paintLayout);
      return;
    }
    const step = event.target.closest("[data-office-step]");
    if (step) {
      layoutStep = step.dataset.officeStep;
      return requestAnimationFrame(paintLayout);
    }
    if (event.target.closest("[data-office-layout-done]") || event.target === layoutCard) {
      if (!map.hasChosenLayout()) map.setLayout(map.layout());
      layoutCard.hidden = true;
    }
  });
  // Decorar: a panel over the map to search the Gather objects and drop them anywhere (office-map.js places them).
  const decorButton = view.querySelector(".office-decor-button");
  const decorPanel = document.createElement("aside");
  decorPanel.className = "office-decor";
  decorPanel.hidden = true;
  decorPanel.setAttribute("aria-label", "Decorar la oficina");
  decorPanel.innerHTML = `<header><strong>Decorar</strong><button type="button" class="office-decor-close" data-decor-close>Listo</button></header>
    <label class="office-decor-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><input data-decor-search placeholder="Buscar: planta, sofá, arcade, rug…" autocomplete="off" spellcheck="false"></label>
    <div class="office-decor-chips" data-decor-chips></div>
    <p class="office-decor-hint" data-decor-hint></p>
    <div class="office-decor-grid" data-decor-grid></div>
    <footer><span data-decor-count></span><button type="button" data-decor-delete disabled>Quitar el elegido</button></footer>`;
  stage.append(decorPanel);
  const DECOR_CHIPS = [["", "Todo"], ["plant", "Plantas"], ["couch|sofa|armchair|chair", "Asientos"], ["desk|table", "Mesas"], ["rug", "Alfombras"], ["lamp|light|lantern", "Luces"], ["shelf|bookcase", "Libreros"], ["arcade|piano|jukebox|tv|game", "Juegos"], ["tree|bush|flower|pond", "Exterior"]];
  let catalog = null;
  let decorQuery = "";
  let decorChip = "";
  const loadCatalog = async () => {
    if (catalog) return catalog;
    const data = await fetch("/gather/catalog.json").then((response) => (response.ok ? response.json() : null)).catch(() => null);
    // Single objects only: the big sprite sheets (the "all hands" boards, tile sets) don't make sense as one piece.
    catalog = (data?.entries ?? []).filter((entry) => entry.kind !== "avatars" && entry.w <= 256 && entry.h <= 288 && !/sheet|tileset|items|exploration|consolidation/i.test(entry.name));
    return catalog;
  };
  const decorUrl = (file) => `/gather/${file.split("/").map(encodeURIComponent).join("/")}`;
  const paintDecor = async () => {
    const entries = await loadCatalog();
    const words = decorQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const chip = decorChip ? new RegExp(decorChip, "i") : null;
    const found = entries.filter((entry) => (!chip || chip.test(entry.name)) && words.every((word) => entry.name.toLowerCase().includes(word)));
    const shown = found.slice(0, 90);
    decorPanel.querySelector("[data-decor-chips]").innerHTML = DECOR_CHIPS.map(([value, label]) => `<button type="button" data-decor-chip="${value}" aria-pressed="${value === decorChip}">${label}</button>`).join("");
    decorPanel.querySelector("[data-decor-grid]").innerHTML = shown.length
      ? shown.map((entry) => `<button type="button" class="office-decor-item${map.picked() === entry.file ? " is-on" : ""}" data-decor-file="${escapeHtml(entry.file)}" title="${escapeHtml(entry.name)}"><img src="${decorUrl(entry.file)}" alt="" loading="lazy"></button>`).join("")
      : '<p class="office-decor-empty">Nada con ese nombre. Prueba en inglés: «plant», «couch», «lamp».</p>';
    decorPanel.querySelector("[data-decor-hint]").textContent = map.picked() ? "Haz clic en el mapa para ponerlo; puedes poner varios. Esc para soltarlo." : found.length > shown.length ? `${found.length} objetos · mostrando ${shown.length}. Afina la búsqueda para ver más.` : `${found.length} objetos. Elige uno y haz clic en el mapa.`;
    paintDecorFooter();
  };
  const paintDecorFooter = () => {
    const count = map.decorCount();
    decorPanel.querySelector("[data-decor-count]").textContent = count ? `${count} ${count === 1 ? "objeto puesto" : "objetos puestos"}` : "Todavía no pusiste nada";
    decorPanel.querySelector("[data-decor-delete]").disabled = !map.hasSelection();
    for (const item of decorPanel.querySelectorAll("[data-decor-file]")) item.classList.toggle("is-on", item.dataset.decorFile === map.picked());
  };
  map.onDecorChange(paintDecorFooter);
  const setDecorOpen = (open) => {
    decorPanel.hidden = !open;
    map.setEditing(open);
    decorButton?.setAttribute("aria-pressed", String(open));
    if (open) void paintDecor();
  };
  decorButton?.addEventListener("click", () => setDecorOpen(decorPanel.hidden));
  let decorTimer = 0;
  decorPanel.addEventListener("input", (event) => {
    if (!event.target.matches("[data-decor-search]")) return;
    decorQuery = event.target.value.trim();
    clearTimeout(decorTimer);
    decorTimer = setTimeout(() => void paintDecor(), 150);
  });
  decorPanel.addEventListener("click", (event) => {
    if (event.target.closest("[data-decor-close]")) return setDecorOpen(false);
    const chip = event.target.closest("[data-decor-chip]");
    if (chip) {
      decorChip = chip.dataset.decorChip;
      return void paintDecor();
    }
    const item = event.target.closest("[data-decor-file]");
    if (item) {
      map.pick(map.picked() === item.dataset.decorFile ? null : item.dataset.decorFile);
      return void paintDecor();
    }
    if (event.target.closest("[data-decor-delete]")) map.removeSelected();
  });
  const modesBox = view.querySelector(".office-modes");
  const paintModes = () => {
    if (modesBox) modesBox.innerHTML = [["mapa", "Mapa"], ["salas", "Salas"]].map(([id, label]) => `<button type="button" role="radio" aria-checked="${id === mode}" data-office-mode="${id}">${label}</button>`).join("");
    view.dataset.officeMode = mode;
  };
  paintModes();
  modesBox?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-office-mode]");
    if (!button || button.dataset.officeMode === mode) return;
    mode = button.dataset.officeMode;
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {}
    paintModes();
    sceneKey = "";
    render();
  });
  const themesBox = view.querySelector(".office-themes");
  const paintThemes = () => {
    if (!themesBox) return;
    themesBox.innerHTML = Object.entries(OFFICE_THEMES).map(([id, theme]) => `<button type="button" role="radio" aria-checked="${id === officeTheme}" data-office-theme="${id}" style="--a: ${theme.colors.wallTop}; --b: ${theme.colors.plankA}">${theme.label}</button>`).join("");
  };
  paintThemes();
  themesBox?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-office-theme]");
    if (!button || button.dataset.officeTheme === officeTheme) return;
    officeTheme = button.dataset.officeTheme;
    try {
      localStorage.setItem(THEME_KEY, officeTheme);
    } catch {}
    paintThemes();
    sceneKey = "";
    render();
    void redrawWithTheme();
  });
  const render = () => {
    if (view.hidden) {
      map?.stop();
      return;
    }
    const workspaces = state.workspaces;
    const statuses = new Map(workspaces.map((workspace) => [workspace.id, statusOf(workspace)]));
    const plan = layout(workspaces, stage.clientWidth || 1100);
    const key = JSON.stringify([plan.width, plan.height, workspaces.map((workspace) => [workspace.id, workspace.color, statuses.get(workspace.id).status !== "idle", pedidosCountOf(workspace.id)])]);
    if (key !== sceneKey) {
      sceneKey = key;
      drawScene(plan, statuses);
    }
    actors.style.width = `${plan.width}px`;
    actors.style.height = `${plan.height}px`;
    // Seats on the sofa, then standing around the rug, so idle Mochis never cover each other's names.
    const sofaSeats = [
      { x: plan.ocio.x + 64, y: plan.ocio.y + 150 },
      { x: plan.ocio.x + plan.ocio.w - 64, y: plan.ocio.y + 150 },
      { x: plan.ocio.x + plan.ocio.w / 2, y: plan.ocio.y + 150 },
      { x: plan.ocio.x + 60, y: plan.ocio.y + 250 },
      { x: plan.ocio.x + plan.ocio.w - 60, y: plan.ocio.y + 250 },
    ];
    let seat = 0;
    const html = plan.rooms
      .map((room) => {
        const { workspace } = room;
        const info = statuses.get(workspace.id);
        const previous = lastStatus.get(workspace.id);
        if (previous && previous !== info.status) {
          const name = `<b>${escapeHtml(workspace.name)}</b>`;
          if (info.status === "working") pushFeed(`${name} se puso a trabajar`, "#3b9eff");
          if (info.status === "approval" || info.status === "question") pushFeed(`${name} fue a tu lugar: ${escapeHtml(info.text)}`, "#DEDAF4");
          if (info.status === "finished") pushFeed(`${name} terminó`, "#3dd68c");
          if (info.status === "error") pushFeed(`${name} se trabó con un error`, "#ff5a5f");
          if (info.status === "idle" && previous !== "idle") pushFeed(`${name} se fue al sofá`, "#a78bfa");
        }
        lastStatus.set(workspace.id, info.status);
        const atDesk = { x: room.x + 70, y: room.y + 92 };
        if (info.status !== "idle") wander.delete(workspace.id);
        const position =
          info.status === "approval" || info.status === "question"
            ? { x: plan.me.x + 46, y: plan.me.y - 30 }
            : info.status === "idle"
              ? wanderPosition(workspace.id, plan, sofaSeats[seat++ % sofaSeats.length])
              : atDesk;
        // A new spot starts a walk (its length by distance); re-renders on the way keep it walking until it arrives.
        const previousPosition = lastPosition.get(workspace.id);
        const distance = previousPosition ? Math.hypot(position.x - previousPosition.x, position.y - previousPosition.y) : 0;
        let walk = previousPosition ?? { x: position.x, y: position.y, walkMs: 0, arriveAt: 0, facesLeft: false };
        if (distance > 4) {
          const walkMs = Math.round(Math.max(300, (distance / WALK_SPEED_PX_S) * 1000));
          walk = { x: position.x, y: position.y, walkMs, arriveAt: Date.now() + walkMs, facesLeft: position.x < previousPosition.x - 2 };
        }
        lastPosition.set(workspace.id, walk);
        const isWalking = Date.now() < walk.arriveAt;
        const walkMs = walk.walkMs;
        const facesLeft = walk.facesLeft;
        const mood = info.status === "idle" ? (position.mood === "sleeping" && !isWalking ? "sleeping" : "idle") : moodOf(info.status);
        const bubbleTone = { approval: "warn", question: "warn", finished: "ok", error: "err" }[info.status] ?? "";
        const label = `<span class="office-name" style="--ws: ${workspace.color}">${escapeHtml(workspace.name)}</span>`;
        return `<button type="button" class="office-actor is-${info.status}${isWalking ? " is-walking" : ""}${facesLeft ? " faces-left" : ""}" data-office-workspace="${workspace.id}" data-arrive="${walk.arriveAt}" style="left: ${position.x.toFixed(1)}px; top: ${position.y.toFixed(1)}px; --walk-ms: ${walkMs}ms" title="Abrir ${escapeHtml(workspace.name)}">
            <canvas class="mochi office-mochi" data-mochi="${mood}"${mochiAttrs(workspace)} width="96" height="96"></canvas>
            ${info.text ? `<span class="office-bubble ${bubbleTone}">${escapeHtml(info.text.slice(0, 48))}</span>` : ""}
            ${label}
          </button>${info.hasHelper ? `<span class="office-helper" style="left: ${room.x + 190}px; top: ${room.y + 120}px"><canvas class="mochi" data-mochi="working"${mochiAttrs(workspace)} width="64" height="64"></canvas></span>` : ""}`;
      })
      .join("");
    if (mode === "mapa") {
      map.render(statuses, stage.clientWidth || 1100);
      map.start();
    } else map.stop();
    const meHtml = `<span class="office-me" style="left: ${plan.me.x}px; top: ${plan.me.y}px">Tú</span>`;
    const next = html + meHtml;
    if (actors.dataset.html !== next) {
      actors.dataset.html = next;
      morph(actors, next);
    }
    renderFeed();
  };

  // Keep each actor element (and its Mochi canvas) when only its position or text changes, so it walks there
  // with a CSS transition instead of popping.
  const morph = (container, html) => {
    const incoming = document.createElement("div");
    incoming.innerHTML = html;
    const keyOf = (element) => element.dataset.officeWorkspace ?? `${element.className}|${element.getAttribute("style")}|${element.innerHTML}`;
    const existing = new Map([...container.children].map((element) => [keyOf(element), element]));
    const keep = new Set();
    for (const element of [...incoming.children]) {
      const key = keyOf(element);
      const current = existing.get(key);
      if (!current) {
        container.append(element);
        keep.add(element);
        continue;
      }
      keep.add(current);
      if (!element.dataset.officeWorkspace) continue;
      if (current.className !== element.className) current.className = element.className;
      if (current.getAttribute("style") !== element.getAttribute("style")) current.setAttribute("style", element.getAttribute("style"));
      if (current.title !== element.title) current.title = element.title;
      const currentCanvas = current.querySelector("canvas");
      const nextCanvas = element.querySelector("canvas");
      for (const attribute of ["data-mochi", "data-mochi-color", "data-mochi-emote"]) {
        const value = nextCanvas.getAttribute(attribute);
        if (value === null) currentCanvas.removeAttribute(attribute);
        else if (currentCanvas.getAttribute(attribute) !== value) currentCanvas.setAttribute(attribute, value);
      }
      // Bubble and name are replaced only when their text changes, so their pop-in doesn't replay every second.
      const extrasOf = (actor) => [...actor.children].filter((child) => child.tagName !== "CANVAS");
      const nextExtras = extrasOf(element).map((child) => child.outerHTML).join("");
      if (extrasOf(current).map((child) => child.outerHTML).join("") !== nextExtras) {
        for (const child of extrasOf(current)) child.remove();
        for (const child of extrasOf(element)) current.append(child);
      }
      clearTimeout(Number(current.dataset.walkTimer));
      const remainingMs = Number(element.dataset.arrive) - Date.now();
      if (remainingMs > 0) current.dataset.walkTimer = String(setTimeout(() => current.classList.remove("is-walking"), remainingMs));
    }
    for (const element of [...container.children]) if (!keep.has(element)) element.remove();
  };

  actors.addEventListener("click", (event) => {
    const actor = event.target.closest("[data-office-workspace]");
    if (!actor) return;
    const workspaceId = actor.dataset.officeWorkspace;
    const run = [...state.runs.values()].find((candidate) => candidate.workspaceId === workspaceId);
    if (run) return void openRunSession(run);
    void openWorkspace(workspaceId);
  });
  new ResizeObserver(() => render()).observe(stage);
  setInterval(() => {
    if (!view.hidden && !document.hidden) render();
  }, 1000);

  return { render, isOpen: () => !view.hidden, pushFeed };
};
