// Oficina · Mapa: the office as a Gather Town map. A building on the grass with a corridor through the middle, one
// room per workspace (desks, monitors, a board with its pedidos), and a common strip with the lounge, the kitchen and
// a meeting room. Every live Claude session is a Gather character: it walks to its desk and types, comes out to the
// corridor when it needs you, dances when it finishes, and the workspaces with nothing going on hang out in the
// lounge. Labels are Gather's dark pills with a status dot. Floors and walls are painted; the furniture and the
// characters are the community sprites in /gather (see tools/gather-catalog.mjs).

const TILE = 32;
const ROOM_W = 12;
const ROOM_H = 9;
const WALL_ROWS = 2;
const CORRIDOR = 3;
const MARGIN = 4;
const FRAME_MS = 140;
const WALK_TILES_S = 2.6;
const STATUS_COLORS = { working: "#3b9eff", approval: "#DEDAF4", question: "#DEDAF4", finished: "#3dd68c", error: "#ff5a5f", idle: "#a78bfa" };
const STATUS_WORDS = { working: "trabajando", approval: "te necesita", question: "te pregunta", finished: "terminó", error: "se trabó", idle: "libre" };

// Painted floors (two-tone patterns) and the building colors, from the Gather office look.
const BASE_FLOORS = [
  { kind: "check", a: "#8a82cf", b: "#7f77c4" },
  { kind: "check", a: "#8c9096", b: "#83878d" },
  { kind: "diamond", a: "#dcd8ee", b: "#cfcae6" },
  { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" },
  { kind: "check", a: "#9fb7c9", b: "#94adc0" },
  { kind: "diamond", a: "#d7e8f3", b: "#c8dcea" },
];
const BASE_COLORS = {
  grass: "#cfe8c9",
  grassDot: "#bfdcb8",
  corridor: "#f1dcc0",
  corridorLine: "#e8cfae",
  wall: "#5c6b66",
  wallCap: "#46524e",
  wallBand: "#3a4340",
  windowGlass: "#9fd6ee",
  windowShine: "#c8ecf8",
  windowFrame: "#2e3a37",
  outline: "#2b2f36",
};

// Office themes, like Gather's: the same building with its own floors, walls and furniture.
export const MAP_THEMES = {
  startup: { label: "Startup", colors: {}, floors: null, sprites: {} },
  antique: {
    label: "Antique",
    colors: { wall: "#4a3a2e", wallCap: "#3a2d23", wallBand: "#2b211a", corridor: "#efd9bd", corridorLine: "#e3c9a6" },
    floors: [
      { kind: "check", a: "#3f5f5a", b: "#38554f" },
      { kind: "diamond", a: "#8a4a45", b: "#7d413c" },
      { kind: "check", a: "#4b4038", b: "#433931" },
      { kind: "diamond", a: "#c9a77a", b: "#bd996b" },
    ],
    sprites: {
      desk: "objects/desk_drawer_darkwood_down.png", chair: "objects/Jugendsil_Chair_Black_Down.png",
      monitor: "objects/desktop_monitor_black_down_coding.png", monitorOff: "objects/desktop_monitor_black_down_coding.png",
      shelf: "objects/bookshelf_darkwood_short_down [2x2].png", libraryShelf: "objects/bookshelf_darkwood_short_down [2x2].png",
      sofaDown: "objects/artdeco_couch_white_down.png", sofaUp: "objects/artdeco_couch_white_up.png", plant: "objects/plant_banana_leaf_large_terracotta.png",
    },
  },
  zen: {
    label: "Zen",
    colors: { wall: "#6b5b48", wallCap: "#5a4b3a", wallBand: "#43382b", corridor: "#f3e7d3", corridorLine: "#e9dbc2" },
    floors: [
      { kind: "diamond", a: "#eeeaf6", b: "#e1dcef" },
      { kind: "check", a: "#e9dcc3", b: "#e0d1b5" },
      { kind: "diamond", a: "#f4efe4", b: "#e8e0d0" },
      { kind: "check", a: "#d9cfbd", b: "#cfc4b0" },
    ],
    sprites: {
      desk: "objects/desk_drawer_lightwood_down.png", chair: "objects/bamboo_chair_woven_lightwood_down.png",
      plant: "objects/bamboo_lucky.png", plantSmall: "objects/plant_bonsai.png",
      sofaDown: "objects/artdeco_couch_darkwood_down.png", sofaUp: "objects/artdeco_couch_darkwood_up.png",
    },
  },
  eco: {
    label: "Eco",
    colors: { wall: "#b5653d", wallCap: "#9c5332", wallBand: "#6e3a24", corridor: "#f1d9bb", corridorLine: "#e6caa6" },
    floors: [
      { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" },
      { kind: "check", a: "#9cc08f", b: "#91b684" },
      { kind: "diamond", a: "#e6d2a8", b: "#dac393" },
      { kind: "check", a: "#7fa97a", b: "#759f70" },
    ],
    sprites: {
      desk: "objects/desk_drawer_lightwood_down.png", chair: "objects/chair_mod_teal_down.png",
      sofaDown: "objects/couch_green_down.png", sofaUp: "objects/couch_green_up.png",
      plant: "objects/plant_banana_leaf_large_green.png", plantSmall: "objects/plant_banana_leaf_small_green.png",
    },
  },
};
const THEME_KEY = "lens-ws-office-map-theme";
let mapTheme = (() => {
  try {
    return MAP_THEMES[localStorage.getItem(THEME_KEY)] ? localStorage.getItem(THEME_KEY) : "startup";
  } catch {
    return "startup";
  }
})();
let COLORS = { ...BASE_COLORS };
let FLOORS = BASE_FLOORS;
let themeSprites = {};
const applyMapTheme = () => {
  const theme = MAP_THEMES[mapTheme] ?? MAP_THEMES.startup;
  COLORS = { ...BASE_COLORS, ...theme.colors };
  FLOORS = theme.floors ?? BASE_FLOORS;
  themeSprites = theme.sprites;
};
applyMapTheme();

const SPRITES = {
  desk: "objects/desk_drawer_white_down.png",
  monitor: "objects/desktop_monitor_white_down_coding.png",
  monitorOff: "objects/desktop_monitor_white_down.png",
  chair: "objects/chair_office_rolling_black_down.png",
  plant: "objects/plant_banana_leaf_large_green.png",
  plantSmall: "objects/Plant_Stand_3.png",
  shelf: "objects/bookshelf_black_short_down [2x2].png",
  board: "assets/whiteboard_new_blank [2x2].png",
  sofaDown: "objects/couch_blue_down.png",
  sofaUp: "objects/couch_blue_up.png",
  coffeeTable: "objects/coffeetable_black_horizontal.png",
  rug: "objects/rug_chinese_art_deco_pastelblue_horizontal [3x5].png",
  diningTable: "objects/desk_round_white_down.png",
  diningChair: "objects/Jugendsil_Chair_Wood_Up.png",
  libraryShelf: "objects/bookshelf_black_short_down [2x2].png",
  readingChair: "objects/armchair_green_down.png",
  lamp: "objects/floorlamp_white_down.png",
  coffee: "objects/coffee_espresso_machine.png",
  cooler: "assets/water_cooler_better [1x2].png",
  counter: "objects/counter_darkwood_U[down].png",
  arcadeA: "objects/arcade_cabinet_pink.png",
  arcadeB: "objects/arcade_cabinet_teal.png",
  conference: "assets/table_wood_conference [3x8].png",
  meetingChairL: "objects/chair_office_rolling_black_right.png",
  meetingChairR: "objects/chair_office_rolling_black_left.png",
  tree: "objects/tree_ginkgo.png",
  treePink: "objects/tree_zen_cherryblossom.png",
  bush: "objects/plant_banana_leaf_small_green.png",
  pond: "objects/koi_pond.png",
  bench: "objects/Jugendsil_Chair_Wood_Down.png",
};
const AVATAR_FILES = [
  "dark_bald_blue", "light_bald_red", "dark_braided_green_black", "dark_casualjacket_blue_brown", "dark_dreadlocks_purple",
  "dark_female_pkmn_orange", "dark_formaldress_purple_gray", "dark_casualjacket_red_gray", "dark_braided_yellow_redbrown", "dark_bald_green",
];

// The office layout, like Gather's: private rooms for every workspace, an open floor of desk pods, or a hybrid
// (private rooms on top, open pods below). Picked the first time the map opens, changed later from the header.
export const OFFICE_LAYOUTS = [
  { id: "hibrido", label: "Híbrido (recomendado)", hint: "Salas privadas arriba y escritorios abiertos abajo." },
  { id: "abierto", label: "Abierto", hint: "Todo en una planta abierta, cada workspace en su isla." },
  { id: "privado", label: "Privado", hint: "Una sala cerrada con puerta para cada workspace." },
];
const LAYOUT_KEY = "lens-ws-office-layout";
const readLayout = () => {
  try {
    return localStorage.getItem(LAYOUT_KEY);
  } catch {
    return null;
  }
};
let officeLayout = OFFICE_LAYOUTS.some((option) => option.id === readLayout()) ? readLayout() : "hibrido";
const isOpenRoom = (room) => officeLayout === "abierto" || (officeLayout === "hibrido" && !room.isTop);

// Decorar: objects you place yourself, saved as { id, file, x, y } in map pixels (snapped to half a tile).
const DECOR_KEY = "lens-ws-office-decor";
const readDecor = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(DECOR_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.file === "string") : [];
  } catch {
    return [];
  }
};

const images = new Map();
const loading = new Map();
const imageUrl = (file) => `/gather/${file.split("/").map(encodeURIComponent).join("/")}`;
const load = (file) => {
  if (!loading.has(file)) {
    loading.set(
      file,
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
          images.set(file, image);
          resolve(image);
        };
        image.onerror = () => resolve(null);
        image.src = imageUrl(file);
      }),
    );
  }
  return loading.get(file);
};
const hash = (text) => [...String(text)].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);

// The full-character sheets (light_* / dark_*): 16 frames of 32×32 — down 0-2, left 3-5, up 6-8, right 9-11,
// dance 12-15. Found once from the catalog so any of them can be a session's character.
let avatarPool = AVATAR_FILES.map((name) => `avatars/${name}.png`);
const loadAvatarPool = fetch("/gather/catalog.json")
  .then((response) => (response.ok ? response.json() : null))
  .then((catalog) => {
    const sheets = (catalog?.entries ?? []).filter((entry) => entry.kind === "avatars" && /^(light|dark)_/.test(entry.name) && entry.w === 512 && entry.h === 32).map((entry) => entry.file);
    if (sheets.length) avatarPool = sheets;
  })
  .catch(() => {});
const avatarFor = (key) => avatarPool[hash(key) % avatarPool.length];

const fillPattern = (context, x, y, w, h, floor) => {
  for (let ty = 0; ty < h; ty += 1) {
    for (let tx = 0; tx < w; tx += 1) {
      const px = x + tx * TILE;
      const py = y + ty * TILE;
      if (floor.kind === "check") {
        context.fillStyle = (tx + ty) % 2 ? floor.a : floor.b;
        context.fillRect(px, py, TILE, TILE);
      } else {
        context.fillStyle = floor.a;
        context.fillRect(px, py, TILE, TILE);
        context.fillStyle = floor.b;
        context.beginPath();
        context.moveTo(px + TILE / 2, py + 3);
        context.lineTo(px + TILE - 3, py + TILE / 2);
        context.lineTo(px + TILE / 2, py + TILE - 3);
        context.lineTo(px + 3, py + TILE / 2);
        context.closePath();
        context.fill();
      }
    }
  }
};

export const initOfficeMap = ({ host, state, escapeHtml, openRunSession, openWorkspace, pedidosCountOf, statusOf }) => {
  host.innerHTML = '<div class="omap-world"><canvas class="omap-scene" aria-hidden="true"></canvas><canvas class="omap-actors" aria-hidden="true"></canvas><div class="omap-labels"></div></div>';
  const world = host.querySelector(".omap-world");
  const scene = host.querySelector(".omap-scene");
  const actorsCanvas = host.querySelector(".omap-actors");
  const labels = host.querySelector(".omap-labels");
  let plan = null;
  let sceneKey = "";
  let scale = 1;
  const actors = new Map();
  let frame = 0;
  let isActive = false;

  // ── Layout, in tiles: grass margin, the building, rooms on both sides of a corridor, the common strip in the middle.
  const layout = (workspaces) => {
    const perRow = Math.max(2, Math.min(4, Math.ceil(workspaces.length / 2)));
    const topCount = Math.min(perRow, workspaces.length);
    const bottomCount = perRow;
    const buildingW = perRow * ROOM_W + 2;
    const commonH = 8;
    const x0 = MARGIN;
    const y0 = MARGIN;
    const rowTop = y0 + 1;
    const corridorTop = rowTop + ROOM_H;
    const commonTop = corridorTop + CORRIDOR;
    const corridorBottom = commonTop + commonH;
    const rowBottom = corridorBottom + CORRIDOR;
    const buildingH = rowBottom + ROOM_H - y0 + 1;
    const rooms = workspaces.map((workspace, index) => {
      const isTop = index < topCount;
      const slot = isTop ? index : index - topCount;
      const x = x0 + 1 + slot * ROOM_W;
      const y = isTop ? rowTop : rowBottom;
      // Doors open onto the corridor: at the bottom of the top rooms, at the top of the bottom ones.
      const door = { x: x + Math.floor(ROOM_W / 2), y: isTop ? y + ROOM_H - 1 : y + WALL_ROWS };
      const corridorY = isTop ? corridorTop + 1 : corridorBottom + 1;
      return { workspace, index, x, y, w: ROOM_W, h: ROOM_H, isTop, door, corridorY, slot: index };
    });
    // Slots of the bottom row without a workspace are a quiet library, so the building has no empty holes.
    const libraries = [];
    for (let slot = Math.max(0, workspaces.length - topCount); slot < bottomCount; slot += 1) {
      const x = x0 + 1 + slot * ROOM_W;
      libraries.push({ isLibrary: true, x, y: rowBottom, w: ROOM_W, h: ROOM_H, isTop: false, door: { x: x + Math.floor(ROOM_W / 2), y: rowBottom + WALL_ROWS }, floor: { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" } });
    }
    const commonW = buildingW - 2;
    const loungeW = Math.floor(commonW * 0.45);
    const kitchenW = Math.floor(commonW * 0.25);
    const lounge = { x: x0 + 1, y: commonTop, w: loungeW, h: commonH };
    const kitchen = { x: lounge.x + loungeW, y: commonTop, w: kitchenW, h: commonH };
    const meeting = { x: kitchen.x + kitchenW, y: commonTop, w: commonW - loungeW - kitchenW, h: commonH };
    return {
      cols: x0 + buildingW + MARGIN,
      rows: y0 + buildingH + MARGIN,
      building: { x: x0, y: y0, w: buildingW, h: buildingH },
      rooms,
      libraries,
      corridors: [corridorTop, corridorBottom].map((y) => ({ x: x0 + 1, y, w: commonW, h: CORRIDOR })),
      lounge,
      kitchen,
      meeting,
      me: { x: x0 + 1 + Math.floor(loungeW / 2) + 2, y: commonTop + 5 },
    };
  };

  // ── Static scene: grass, trees, the building's floors and walls, then the furniture.
  const sprite = (context, key, tx, ty, { scaleBy = 1, file = themeSprites[key] ?? SPRITES[key], crop = null } = {}) => {
    const image = images.get(file);
    if (!image) return;
    const sourceH = crop ?? image.height;
    context.drawImage(image, 0, 0, image.width, sourceH, Math.round(tx * TILE), Math.round(ty * TILE), Math.round(image.width * scaleBy), Math.round(sourceH * scaleBy));
  };
  const wallRow = (context, x, y, w) => {
    context.fillStyle = COLORS.wall;
    context.fillRect(x * TILE, y * TILE, w * TILE, WALL_ROWS * TILE);
    context.fillStyle = COLORS.wallCap;
    context.fillRect(x * TILE, y * TILE, w * TILE, 6);
    context.fillStyle = COLORS.wallBand;
    context.fillRect(x * TILE, (y + WALL_ROWS) * TILE - 8, w * TILE, 8);
  };
  const windowAt = (context, tx, ty, wTiles) => {
    const x = tx * TILE + 4;
    const y = ty * TILE + 10;
    const w = wTiles * TILE - 8;
    const h = TILE + 14;
    context.fillStyle = COLORS.windowFrame;
    context.fillRect(x - 3, y - 3, w + 6, h + 6);
    context.fillStyle = COLORS.windowGlass;
    context.fillRect(x, y, w, h);
    context.fillStyle = COLORS.windowShine;
    context.fillRect(x + 4, y + 4, w / 3, 4);
    context.fillStyle = COLORS.windowFrame;
    for (let pane = 1; pane < wTiles; pane += 1) context.fillRect(x + (w / wTiles) * pane - 1, y, 3, h);
    context.fillRect(x, y + h / 2 - 1, w, 3);
  };

  // A room: its floor, the wall face with windows along the top, thin walls on every side and a door gap toward the
  // corridor (bottom for the top row, top for the bottom row).
  const drawRoomShell = (context, room, color) => {
    room.floor = room.isLibrary ? room.floor : FLOORS[(room.slot ?? 0) % FLOORS.length];
    // Open: a floor island with a low partition and a color strip, no walls or door.
    if (isOpenRoom(room)) {
      fillPattern(context, (room.x + 0.5) * TILE, (room.y + 1) * TILE, room.w - 1, room.h - 2, room.floor);
      context.fillStyle = "rgba(0,0,0,0.12)";
      context.fillRect((room.x + 0.5) * TILE, (room.y + room.h - 1) * TILE - 3, (room.w - 1) * TILE, 3);
      context.fillStyle = color;
      context.fillRect((room.x + 0.5) * TILE, (room.y + 1) * TILE, (room.w - 1) * TILE, 4);
      return;
    }
    fillPattern(context, room.x * TILE, room.y * TILE, room.w, room.h, room.floor);
    wallRow(context, room.x, room.y, room.w);
    windowAt(context, room.x + 1, room.y, 3);
    windowAt(context, room.x + room.w - 4, room.y, 3);
    context.fillStyle = COLORS.wallBand;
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
    } else {
      context.fillRect(left, bottom - 6, right - left, 6);
      // The door cuts the wall face: floor shows through.
      fillPattern(context, doorLeft, top, 3, WALL_ROWS, { kind: "check", a: COLORS.corridor, b: COLORS.corridor });
      context.fillStyle = color;
      context.fillRect(doorLeft, top, doorRight - doorLeft, 4);
    }
  };

  const drawScene = (statuses) => {
    const width = plan.cols * TILE;
    const height = plan.rows * TILE;
    for (const canvas of [scene, actorsCanvas]) {
      canvas.width = width;
      canvas.height = height;
    }
    world.style.width = `${width * scale}px`;
    world.style.height = `${height * scale}px`;
    for (const canvas of [scene, actorsCanvas]) {
      canvas.style.width = `${width * scale}px`;
      canvas.style.height = `${height * scale}px`;
    }
    const context = scene.getContext("2d");
    context.imageSmoothingEnabled = false;
    // Grass with a few darker tufts.
    context.fillStyle = COLORS.grass;
    context.fillRect(0, 0, width, height);
    context.fillStyle = COLORS.grassDot;
    for (let index = 0; index < (plan.cols * plan.rows) / 3; index += 1) {
      const seed = hash(`g${index}`);
      context.fillRect((seed % plan.cols) * TILE + (seed % 23), ((seed >> 5) % plan.rows) * TILE + (seed % 17), 4, 3);
    }
    const { building } = plan;
    // Corridor floor everywhere inside the building, then each area on top.
    context.fillStyle = COLORS.corridor;
    context.fillRect(building.x * TILE, building.y * TILE, building.w * TILE, building.h * TILE);
    context.fillStyle = COLORS.corridorLine;
    for (let ty = building.y; ty < building.y + building.h; ty += 1) context.fillRect(building.x * TILE, ty * TILE + TILE - 1, building.w * TILE, 1);
    // Outer wall line of the building.
    context.strokeStyle = COLORS.wallBand;
    context.lineWidth = 6;
    context.strokeRect(building.x * TILE + 3, building.y * TILE + 3, building.w * TILE - 6, building.h * TILE - 6);

    for (const room of plan.rooms) {
      const status = statuses.get(room.workspace.id)?.status ?? "idle";
      drawRoomShell(context, room, room.workspace.color || "#a78bfa");
      // Furniture: shelf and board on the wall, three desks with monitors and chairs, a plant and a rug.
      sprite(context, "shelf", room.x + 4, room.y + 0, {});
      sprite(context, "board", room.x + room.w - 7, room.y + 0, {});
      const pedidos = pedidosCountOf(room.workspace.id);
      const notes = ["#ffe08a", "#bfe3ff", "#f9c9db", "#a9e6c6", "#dcd2f5"];
      for (let index = 0; index < Math.min(pedidos, 6); index += 1) {
        context.fillStyle = notes[index % notes.length];
        context.fillRect((room.x + room.w - 7) * TILE + 10 + (index % 3) * 15, room.y * TILE + 12 + Math.floor(index / 3) * 14, 11, 10);
      }
      sprite(context, "plant", room.x + room.w - 2, room.y + room.h - 3, {});
      for (const desk of deskSpots(room)) sprite(context, "chair", desk.x + 0.5, desk.y - 1.1, {});
      room.status = status;
    }
    for (const library of plan.libraries) {
      drawRoomShell(context, library, "#a78bfa");
      for (let index = 0; index < 4; index += 1) sprite(context, "libraryShelf", library.x + 1 + index * 2, library.y, {});
      sprite(context, "readingChair", library.x + 3, library.y + 5, {});
      sprite(context, "readingChair", library.x + 7, library.y + 5, {});
      sprite(context, "plant", library.x + library.w - 2, library.y + library.h - 3, {});
    }
    // Common strip: lounge, kitchen, meeting room.
    const { lounge, kitchen, meeting } = plan;
    fillPattern(context, lounge.x * TILE, lounge.y * TILE, lounge.w, lounge.h, { kind: "diamond", a: "#e4e4ee", b: "#d8d8e6" });
    fillPattern(context, kitchen.x * TILE, kitchen.y * TILE, kitchen.w, kitchen.h, { kind: "check", a: "#d9d2c5", b: "#cfc7b8" });
    fillPattern(context, meeting.x * TILE, meeting.y * TILE, meeting.w, meeting.h, { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" });
    for (const area of [lounge, kitchen, meeting]) {
      context.fillStyle = COLORS.wallBand;
      context.fillRect(area.x * TILE, area.y * TILE, area.w * TILE, 4);
      context.fillRect(area.x * TILE, (area.y + area.h) * TILE - 4, area.w * TILE, 4);
      context.fillRect((area.x + area.w) * TILE - 2, area.y * TILE, 4, area.h * TILE);
    }
    sprite(context, "sofaDown", lounge.x + 2, lounge.y + 1, {});
    sprite(context, "coffeeTable", lounge.x + 3, lounge.y + 3, {});
    sprite(context, "sofaUp", lounge.x + 2, lounge.y + 4.6, {});
    sprite(context, "lamp", lounge.x + 7, lounge.y + 1, {});
    sprite(context, "plant", lounge.x + lounge.w - 2, lounge.y + 1, {});
    sprite(context, "arcadeA", lounge.x + lounge.w - 5, lounge.y + 4, { crop: 62 });
    sprite(context, "arcadeB", lounge.x + lounge.w - 4, lounge.y + 4, { crop: 62 });
    sprite(context, "counter", kitchen.x + 1, kitchen.y + 1, {});
    sprite(context, "coffee", kitchen.x + 1, kitchen.y + 1, {});
    sprite(context, "cooler", kitchen.x + kitchen.w - 2, kitchen.y + 1, {});
    sprite(context, "diningTable", kitchen.x + 2, kitchen.y + 5, {});
    sprite(context, "diningChair", kitchen.x + 2.5, kitchen.y + 4.2, {});
    sprite(context, "diningChair", kitchen.x + 3.5, kitchen.y + 4.2, {});
    sprite(context, "plantSmall", kitchen.x + kitchen.w - 2, kitchen.y + kitchen.h - 3, {});
    const tableX = meeting.x + Math.floor(meeting.w / 2) - 1;
    sprite(context, "conference", tableX, meeting.y + 0, { scaleBy: 0.9 });
    for (let index = 0; index < 3; index += 1) {
      sprite(context, "meetingChairL", tableX - 0.55, meeting.y + 1 + index * 2, {});
      sprite(context, "meetingChairR", tableX + 2.25, meeting.y + 1 + index * 2, {});
    }
    // What you placed with Decorar, back to front.
    for (const item of [...decor].sort((first, second) => first.y - second.y)) {
      const image = images.get(item.file);
      if (image) context.drawImage(image, item.x, item.y);
      else void load(item.file).then((loaded) => loaded && redrawScene());
    }
    // Trees and bushes around the building.
    // A little garden in the top-left corner: the koi pond with two benches, like Gather's offices.
    sprite(context, "pond", 0.3, 0.3, { scaleBy: 1.5 });
    sprite(context, "bench", 3.4, 0.6, {});
    sprite(context, "bench", 3.4, 1.8, {});
    for (let index = 6; index < plan.cols - 1; index += 3) {
      sprite(context, "tree", index + (hash(`t${index}`) % 2) * 0.5, 0.4, {});
      sprite(context, "tree", index + 1 + (hash(`b${index}`) % 2) * 0.5, plan.rows - 3.4, {});
    }
    for (let index = 4; index < plan.rows - 4; index += 3) {
      sprite(context, "tree", 0.6, index, {});
      sprite(context, "tree", plan.cols - 2.6, index, {});
    }
  };

  // Three desks per room in a row; the character sits at the chair behind the desk.
  const deskSpots = (room) => [0, 1, 2].map((index) => ({ x: room.x + 1 + index * 3.6, y: room.y + WALL_ROWS + 2 }));
  // Desks and monitors are drawn after the characters (front layer), so the desk covers a seated character's legs.
  const drawFront = (context) => {
    for (const room of plan.rooms) {
      deskSpots(room).forEach((desk, index) => {
        sprite(context, "desk", desk.x, desk.y, {});
        const busy = room.status && room.status !== "idle" && index === 0;
        sprite(context, busy ? "monitor" : "monitorOff", desk.x + 1.9, desk.y - 0.45, {});
      });
    }
  };

  // ── Characters
  const tilePx = (point) => ({ x: point.x * TILE, y: point.y * TILE });
  // Through the doors and along the corridor, never through walls.
  const routeBetween = (from, to) => {
    if (!from) return [to.point];
    const path = [];
    if (from.room && from.room !== to.room) path.push({ x: from.room.door.x, y: from.room.door.y }, { x: from.room.door.x, y: from.room.corridorY });
    if (to.room && from.room !== to.room) path.push({ x: to.room.door.x, y: to.room.corridorY }, { x: to.room.door.x, y: to.room.door.y });
    if (!to.room && from.room) path.push({ x: to.point.x, y: from.room.corridorY });
    path.push(to.point);
    return path;
  };
  const targetFor = (workspace, status, slot) => {
    const room = plan.rooms.find((candidate) => candidate.workspace.id === workspace.id);
    if (!room) return { point: { x: plan.lounge.x + 3, y: plan.lounge.y + 3 }, room: null };
    if (status === "working" || status === "error") {
      const desk = deskSpots(room)[slot % 3];
      return { point: { x: desk.x + 0.5, y: desk.y - 0.8 }, room, sit: true };
    }
    if (status === "approval" || status === "question") return { point: { x: room.door.x, y: room.corridorY }, room: null };
    if (status === "finished") return { point: { x: room.x + Math.floor(room.w / 2), y: room.y + room.h - 3 }, room };
    // Free: the lounge, around the sofas and the arcade.
    const spots = [
      { x: plan.lounge.x + 3, y: plan.lounge.y + 2 },
      { x: plan.lounge.x + 5, y: plan.lounge.y + 2 },
      { x: plan.lounge.x + 3, y: plan.lounge.y + 5 },
      { x: plan.lounge.x + 5, y: plan.lounge.y + 5 },
      { x: plan.lounge.x + plan.lounge.w - 4, y: plan.lounge.y + 6 },
      { x: plan.kitchen.x + 3, y: plan.kitchen.y + 4 },
    ];
    return { point: spots[(hash(workspace.id) + slot) % spots.length], room: null };
  };

  const sync = (statuses) => {
    const seen = new Set();
    let freeSlot = 0;
    for (const workspace of state.workspaces) {
      const info = statuses.get(workspace.id) ?? { status: "idle" };
      const key = workspace.id;
      seen.add(key);
      const target = targetFor(workspace, info.status, info.status === "idle" ? freeSlot++ : 0);
      let actor = actors.get(key);
      if (!actor) {
        const start = tilePx(target.point);
        actor = { key, workspace, sheet: avatarFor(workspace.id), x: start.x, y: start.y, path: [], facing: 0, status: info.status, text: info.text, run: info.run, target, since: performance.now() };
        actors.set(key, actor);
        void load(actor.sheet);
      }
      const moved = actor.target.point.x !== target.point.x || actor.target.point.y !== target.point.y;
      if (moved) {
        actor.path = routeBetween(actor.target, target).map(tilePx);
        actor.target = target;
      }
      if (actor.status !== info.status) actor.since = performance.now();
      Object.assign(actor, { workspace, status: info.status, text: info.text, run: info.run });
    }
    for (const key of [...actors.keys()]) if (!seen.has(key)) actors.delete(key);
  };

  const step = (dt) => {
    const speed = WALK_TILES_S * TILE * dt;
    for (const actor of actors.values()) {
      const next = actor.path[0];
      if (!next) {
        actor.walking = false;
        continue;
      }
      const dx = next.x - actor.x;
      const dy = next.y - actor.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= speed) {
        actor.x = next.x;
        actor.y = next.y;
        actor.path.shift();
      } else {
        actor.x += (dx / distance) * speed;
        actor.y += (dy / distance) * speed;
      }
      actor.walking = true;
      actor.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 3 : 9) : dy < 0 ? 6 : 0;
    }
  };

  const drawActors = (now) => {
    const context = actorsCanvas.getContext("2d");
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, actorsCanvas.width, actorsCanvas.height);
    const tick = Math.floor(now / FRAME_MS);
    const ordered = [...actors.values()].sort((first, second) => first.y - second.y);
    for (const actor of ordered) {
      const sheet = images.get(actor.sheet);
      if (!sheet) continue;
      let frameIndex = actor.facing;
      if (actor.walking) frameIndex = actor.facing + 1 + (tick % 2);
      else if (actor.status === "finished" && now - actor.since < 12000) frameIndex = 12 + (tick % 4);
      else if (actor.target?.sit) frameIndex = 0;
      // Waiting for you: a little hop so it catches the eye.
      const hop = !actor.walking && (actor.status === "approval" || actor.status === "question") ? Math.abs(Math.sin(now / 220)) * 4 : 0;
      context.drawImage(sheet, frameIndex * 32, 0, 32, 32, Math.round(actor.x), Math.round(actor.y - hop), 32, 32);
    }
    drawFront(context);
    drawEditing(context);
    // "Tú" at the entrance.
    const me = images.get(meSheet);
    if (me) context.drawImage(me, 0, 0, 32, 32, plan.me.x * TILE + 16, plan.me.y * TILE, 32, 32);
  };

  const meSheet = "avatars/light_bald_red.png";
  const renderLabels = () => {
    const html = [...actors.values()]
      .map((actor) => {
        const color = STATUS_COLORS[actor.status] ?? STATUS_COLORS.idle;
        const typing = actor.status === "working" && !actor.walking ? `<span class="omap-bubble" style="left: ${((actor.x + 30) * scale).toFixed(1)}px; top: ${((actor.y + 2) * scale).toFixed(1)}px"><b></b><b></b><b></b></span>` : "";
        const alert = actor.status === "approval" || actor.status === "question" ? '<i class="omap-alert">!</i>' : "";
        return `<button type="button" class="omap-label is-${actor.status}" data-omap-key="${escapeHtml(actor.key)}" style="left: ${((actor.x + 16) * scale).toFixed(1)}px; top: ${(actor.y * scale).toFixed(1)}px" title="${escapeHtml(actor.text || STATUS_WORDS[actor.status] || "")}"><span class="omap-dot" style="background: ${color}"></span>${escapeHtml(actor.workspace.name)}${alert}</button>${typing}`;
      })
      .join("") +
      plan.rooms.map((room) => `<span class="omap-sign" style="left: ${((room.door.x + 0.5) * TILE * scale).toFixed(1)}px; top: ${(((room.isTop ? room.y + room.h : room.y) * TILE + (room.isTop ? 4 : -4)) * scale).toFixed(1)}px; --ws: ${room.workspace.color || "#a78bfa"}">${escapeHtml(room.workspace.name)}</span>`).join("") +
      [[plan.lounge, "Lounge"], [plan.kitchen, "Cocina"], [plan.meeting, "Reunión"]].map(([area, name]) => `<span class="omap-sign is-common" style="left: ${((area.x + area.w / 2) * TILE * scale).toFixed(1)}px; top: ${((area.y + area.h) * TILE * scale).toFixed(1)}px; --ws: #a3a3a3">${name}</span>`).join("") +
      `<span class="omap-label is-me" style="left: ${((plan.me.x * TILE + 32) * scale).toFixed(1)}px; top: ${(plan.me.y * TILE * scale).toFixed(1)}px"><span class="omap-dot" style="background: #3dd68c"></span>Tú</span>`;
    if (labels.dataset.html !== html) {
      labels.dataset.html = html;
      labels.innerHTML = html;
    }
  };

  let lastTime = performance.now();
  const loop = (now) => {
    if (!isActive) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    drawActors(now);
    renderLabels();
    frame = requestAnimationFrame(loop);
  };

  const loadAll = Promise.all([...Object.values(SPRITES).map(load), ...Object.values(MAP_THEMES).flatMap((theme) => Object.values(theme.sprites)).map(load), load(meSheet), loadAvatarPool]);

  // ── Decorar: pick an object, click the map to place it (as many as you like), click one to select it, drag it to
  // move it, Supr to delete it, Esc to stop placing.
  let decor = readDecor();
  let editing = false;
  let pending = null;
  let selectedId = null;
  let pointer = null;
  let drag = null;
  let lastStatuses = new Map();
  let onDecorChange = () => {};
  const redrawScene = () => {
    if (plan) drawScene(lastStatuses);
  };
  const saveDecor = () => {
    try {
      localStorage.setItem(DECOR_KEY, JSON.stringify(decor));
    } catch {}
    redrawScene();
    onDecorChange();
  };
  const snap = (value) => Math.round(value / (TILE / 2)) * (TILE / 2);
  const mapPoint = (event) => {
    const rect = actorsCanvas.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * actorsCanvas.width, y: ((event.clientY - rect.top) / rect.height) * actorsCanvas.height };
  };
  const itemAt = (point) =>
    [...decor].reverse().find((item) => {
      const image = images.get(item.file);
      return image && point.x >= item.x && point.x <= item.x + image.width && point.y >= item.y && point.y <= item.y + image.height;
    }) ?? null;
  const drawEditing = (context) => {
    if (!editing) return;
    const selected = decor.find((item) => item.id === selectedId);
    const selectedImage = selected && images.get(selected.file);
    if (selectedImage) {
      // While dragging, the scene still shows it at the old spot: draw it where it goes.
      if (drag?.moved) context.drawImage(selectedImage, selected.x, selected.y);
      context.strokeStyle = "#c6f432";
      context.lineWidth = 2;
      context.setLineDash([5, 4]);
      context.strokeRect(selected.x - 2, selected.y - 2, selectedImage.width + 4, selectedImage.height + 4);
      context.setLineDash([]);
    }
    const ghost = pending && images.get(pending);
    if (ghost && pointer) {
      context.globalAlpha = 0.7;
      context.drawImage(ghost, snap(pointer.x - ghost.width / 2), snap(pointer.y - ghost.height / 2));
      context.globalAlpha = 1;
    }
  };
  world.addEventListener("pointermove", (event) => {
    if (!editing) return;
    pointer = mapPoint(event);
    if (drag) {
      const item = decor.find((candidate) => candidate.id === drag.id);
      if (item) {
        item.x = snap(pointer.x - drag.dx);
        item.y = snap(pointer.y - drag.dy);
        drag.moved = true;
      }
    }
    world.style.cursor = pending ? "copy" : itemAt(pointer) ? "move" : "default";
  });
  world.addEventListener("pointerleave", () => {
    pointer = null;
  });
  world.addEventListener("pointerdown", (event) => {
    if (!editing || event.button !== 0) return;
    const point = mapPoint(event);
    if (pending) {
      const image = images.get(pending);
      if (!image) return;
      decor.push({ id: Math.random().toString(36).slice(2, 10), file: pending, x: snap(point.x - image.width / 2), y: snap(point.y - image.height / 2) });
      saveDecor();
      return;
    }
    const item = itemAt(point);
    selectedId = item?.id ?? null;
    if (item) {
      drag = { id: item.id, dx: point.x - item.x, dy: point.y - item.y, moved: false };
      world.setPointerCapture(event.pointerId);
    }
    onDecorChange();
  });
  world.addEventListener("pointerup", () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (moved) saveDecor();
  });
  document.addEventListener("keydown", (event) => {
    if (!editing || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "")) return;
    if (event.key === "Escape") {
      if (pending) pending = null;
      else selectedId = null;
      onDecorChange();
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
      event.preventDefault();
      decor = decor.filter((item) => item.id !== selectedId);
      selectedId = null;
      saveDecor();
    }
  });

  labels.addEventListener("click", (event) => {
    const label = event.target.closest("[data-omap-key]");
    if (!label) return;
    const actor = actors.get(label.dataset.omapKey);
    if (!actor) return;
    if (actor.run) return void openRunSession(actor.run);
    void openWorkspace(actor.workspace.id);
  });

  return {
    setEditing: (value) => {
      editing = value;
      pending = null;
      selectedId = null;
      world.classList.toggle("is-editing", value);
      world.style.cursor = "";
      onDecorChange();
    },
    isEditing: () => editing,
    pick: (file) => {
      pending = file || null;
      selectedId = null;
      if (pending) void load(pending);
      onDecorChange();
    },
    picked: () => pending,
    hasSelection: () => Boolean(selectedId),
    removeSelected: () => {
      if (!selectedId) return;
      decor = decor.filter((item) => item.id !== selectedId);
      selectedId = null;
      saveDecor();
    },
    clearDecor: () => {
      decor = [];
      selectedId = null;
      saveDecor();
    },
    decorCount: () => decor.length,
    onDecorChange: (listener) => {
      onDecorChange = listener;
    },
    setLayout: (id) => {
      if (!OFFICE_LAYOUTS.some((option) => option.id === id)) return;
      officeLayout = id;
      try {
        localStorage.setItem(LAYOUT_KEY, id);
      } catch {}
      sceneKey = "";
    },
    layout: () => officeLayout,
    theme: () => mapTheme,
    setTheme: (id) => {
      if (!MAP_THEMES[id]) return;
      mapTheme = id;
      applyMapTheme();
      try {
        localStorage.setItem(THEME_KEY, id);
      } catch {}
      sceneKey = "";
    },
    // A picture of the office in each theme, for the chooser's previews (drawn with the current workspaces).
    snapshots: async (statuses) => {
      await loadAll;
      if (!plan) return null;
      const current = mapTheme;
      const shots = {};
      for (const id of Object.keys(MAP_THEMES)) {
        mapTheme = id;
        applyMapTheme();
        drawScene(statuses);
        const shot = document.createElement("canvas");
        shot.width = scene.width;
        shot.height = scene.height;
        const context = shot.getContext("2d");
        context.drawImage(scene, 0, 0);
        drawFront(context);
        shots[id] = shot;
      }
      mapTheme = current;
      applyMapTheme();
      drawScene(statuses);
      return shots;
    },
    hasChosenLayout: () => Boolean(readLayout()),
    render: (statuses, stageWidth) => {
      const next = layout(state.workspaces);
      scale = Math.max(0.6, Math.min(1.25, (stageWidth - 8) / (next.cols * TILE)));
      const key = JSON.stringify([mapTheme, officeLayout, scale, next.cols, next.rows, state.workspaces.map((workspace) => [workspace.id, workspace.color, statuses.get(workspace.id)?.status !== "idle", pedidosCountOf(workspace.id)])]);
      plan = next;
      lastStatuses = statuses;
      if (key !== sceneKey) {
        sceneKey = key;
        void loadAll.then(() => drawScene(statuses));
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
    stop: () => {
      isActive = false;
      cancelAnimationFrame(frame);
    },
    redraw: () => {
      sceneKey = "";
    },
  };
};
