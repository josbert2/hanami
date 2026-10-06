import type { FloorPattern, MapTheme, OfficeLayoutOption } from "../office-types";

export const BASE_FLOORS: FloorPattern[] = [
  { kind: "check", a: "#8a82cf", b: "#7f77c4" },
  { kind: "check", a: "#8c9096", b: "#83878d" },
  { kind: "diamond", a: "#dcd8ee", b: "#cfcae6" },
  { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" },
  { kind: "check", a: "#9fb7c9", b: "#94adc0" },
  { kind: "diamond", a: "#d7e8f3", b: "#c8dcea" },
];
export const BASE_COLORS = {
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

export type MapColors = typeof BASE_COLORS;

// Office themes, like Gather's: the same building with its own floors, walls and furniture.
export const MAP_THEMES: Record<string, MapTheme> = {
  startup: { label: "Startup", colors: {}, floors: null, sprites: {} },
  antique: {
    label: "Antique",
    colors: {
      wall: "#4a3a2e",
      wallCap: "#3a2d23",
      wallBand: "#2b211a",
      corridor: "#efd9bd",
      corridorLine: "#e3c9a6",
    },
    floors: [
      { kind: "check", a: "#3f5f5a", b: "#38554f" },
      { kind: "diamond", a: "#8a4a45", b: "#7d413c" },
      { kind: "check", a: "#4b4038", b: "#433931" },
      { kind: "diamond", a: "#c9a77a", b: "#bd996b" },
    ],
    sprites: {
      desk: "objects/desk_drawer_darkwood_down.png",
      chair: "objects/Jugendsil_Chair_Black_Down.png",
      monitor: "objects/desktop_monitor_black_down_coding.png",
      monitorOff: "objects/desktop_monitor_black_down_coding.png",
      shelf: "objects/bookshelf_darkwood_short_down [2x2].png",
      libraryShelf: "objects/bookshelf_darkwood_short_down [2x2].png",
      sofaDown: "objects/artdeco_couch_white_down.png",
      sofaUp: "objects/artdeco_couch_white_up.png",
      plant: "objects/plant_banana_leaf_large_terracotta.png",
    },
  },
  zen: {
    label: "Zen",
    colors: {
      wall: "#6b5b48",
      wallCap: "#5a4b3a",
      wallBand: "#43382b",
      corridor: "#f3e7d3",
      corridorLine: "#e9dbc2",
    },
    floors: [
      { kind: "diamond", a: "#eeeaf6", b: "#e1dcef" },
      { kind: "check", a: "#e9dcc3", b: "#e0d1b5" },
      { kind: "diamond", a: "#f4efe4", b: "#e8e0d0" },
      { kind: "check", a: "#d9cfbd", b: "#cfc4b0" },
    ],
    sprites: {
      desk: "objects/desk_drawer_lightwood_down.png",
      chair: "objects/bamboo_chair_woven_lightwood_down.png",
      plant: "objects/bamboo_lucky.png",
      plantSmall: "objects/plant_bonsai.png",
      sofaDown: "objects/artdeco_couch_darkwood_down.png",
      sofaUp: "objects/artdeco_couch_darkwood_up.png",
    },
  },
  eco: {
    label: "Eco",
    colors: {
      wall: "#b5653d",
      wallCap: "#9c5332",
      wallBand: "#6e3a24",
      corridor: "#f1d9bb",
      corridorLine: "#e6caa6",
    },
    floors: [
      { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" },
      { kind: "check", a: "#9cc08f", b: "#91b684" },
      { kind: "diamond", a: "#e6d2a8", b: "#dac393" },
      { kind: "check", a: "#7fa97a", b: "#759f70" },
    ],
    sprites: {
      desk: "objects/desk_drawer_lightwood_down.png",
      chair: "objects/chair_mod_teal_down.png",
      sofaDown: "objects/couch_green_down.png",
      sofaUp: "objects/couch_green_up.png",
      plant: "objects/plant_banana_leaf_large_green.png",
      plantSmall: "objects/plant_banana_leaf_small_green.png",
    },
  },
};

export const DEFAULT_MAP_THEME = "startup";

export const SPRITES: Record<string, string> = {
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
export const AVATAR_FILES = [
  "dark_bald_blue",
  "light_bald_red",
  "dark_braided_green_black",
  "dark_casualjacket_blue_brown",
  "dark_dreadlocks_purple",
  "dark_female_pkmn_orange",
  "dark_formaldress_purple_gray",
  "dark_casualjacket_red_gray",
  "dark_braided_yellow_redbrown",
  "dark_bald_green",
];

// The layout, like Gather's: private rooms for every workspace, an open floor of desk pods, or a hybrid (private rooms
// on top, open pods below). Picked the first time the map opens, changed later from the header.
export const OFFICE_LAYOUTS: OfficeLayoutOption[] = [
  {
    id: "hibrido",
    label: "Híbrido (recomendado)",
    hint: "Salas privadas arriba y escritorios abiertos abajo.",
  },
  {
    id: "abierto",
    label: "Abierto",
    hint: "Todo en una planta abierta, cada workspace en su isla.",
  },
  { id: "privado", label: "Privado", hint: "Una sala cerrada con puerta para cada workspace." },
];

export const DEFAULT_LAYOUT = "hibrido";
export const ME_SHEET = "avatars/light_bald_red.png";
export const LIBRARY_FLOOR: FloorPattern = { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" };
export const LOUNGE_FLOOR: FloorPattern = { kind: "diamond", a: "#e4e4ee", b: "#d8d8e6" };
export const KITCHEN_FLOOR: FloorPattern = { kind: "check", a: "#d9d2c5", b: "#cfc7b8" };
export const MEETING_FLOOR: FloorPattern = { kind: "diamond", a: "#f2c9a4", b: "#e8bb93" };
