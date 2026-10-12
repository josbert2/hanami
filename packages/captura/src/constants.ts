import type { WallpaperPreset } from "@/types";

export const CAPTURE_PROTOCOL_ORIGIN = "http://captura.localhost";

export const BAR_HEIGHT_PX = 66;
export const BAR_POPOVER_GAP_PX = 8;

export const OVERLAY_DIM_OPACITY = 0.38;
export const MIN_SELECTION_PX = 4;
export const SELECTION_HANDLE_PX = 9;
export const SELECTION_TOOLBAR_GAP_PX = 10;
export const SELECTION_TOOLBAR_HEIGHT_PX = 40;
export const CURSOR_HINT_OFFSET_PX = 18;
export const MIN_CAPTURE_SIDE_PX = 8;

export const QUICK_CARD_WIDTH_PX = 248;
export const QUICK_CARD_HEIGHT_PX = 156;
export const QUICK_CARD_GAP_PX = 10;
export const QUICK_TOAST_HEIGHT_PX = 64;
export const QUICK_MAX_CARDS = 5;
export const QUICK_SWIPE_DISMISS_PX = 60;
export const QUICK_DRAG_START_PX = 6;
export const TOAST_DURATION_MS = 3200;

export const QUICK_DISMISS_DELAY_MS: Record<string, number> = {
  threeSeconds: 3000,
  fiveSeconds: 5000,
  tenSeconds: 10000,
};

export const TRAY_UNDO_DURATION_MS = 4000;

export const SECOND_MS = 1000;
export const RECORDING_TICK_MS = 250;
export const CAMERA_PREVIEW_CONSTRAINTS = { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: "user" };

export const PIN_ZOOM_STEP = 0.1;
export const PIN_MIN_ZOOM = 0.25;
export const PIN_MAX_ZOOM = 3;
export const PIN_MIN_OPACITY = 0.2;
export const PIN_VIDEO_SEEK_S = 15;

export const TIMER_OPTIONS = [
  { seconds: 0, label: "Sin temporizador" },
  { seconds: 3, label: "3 segundos" },
  { seconds: 5, label: "5 segundos" },
  { seconds: 10, label: "10 segundos" },
];

export const ASPECT_RATIOS = [
  { id: "custom", label: "Libre", ratio: 0 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "3:4", label: "3:4", ratio: 3 / 4 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
];

export const QUICK_DISMISS_OPTIONS = [
  { id: "none", label: "Nunca" },
  { id: "threeSeconds", label: "3 segundos" },
  { id: "fiveSeconds", label: "5 segundos" },
  { id: "tenSeconds", label: "10 segundos" },
];

export const HISTORY_RETENTION_OPTIONS = [
  { id: "never", label: "Nunca" },
  { id: "1day", label: "1 día" },
  { id: "3days", label: "3 días" },
  { id: "1week", label: "1 semana" },
  { id: "1month", label: "1 mes" },
  { id: "forever", label: "Siempre" },
];

export const SHUTTER_SOUND_DURATION_S = 0.09;
export const TICK_SOUND_DURATION_S = 0.05;
export const TICK_SOUND_FREQUENCY_HZ = 1320;
export const SOUND_VOLUME = 0.22;

export const EDITOR_DEFAULT_COLOR = "#FF3B30";

export const ANNOTATION_COLORS = [
  "#FF3B30",
  "#FF9500",
  "#FFCC00",
  "#34C759",
  "#30B0C7",
  "#007AFF",
  "#AF52DE",
  "#FF2D55",
  "#1E1E1E",
  "#8E8E93",
  "#FFFFFF",
];

export const STROKE_WIDTH_UNITS = { thin: 4, regular: 8, thick: 14 };
export const MARKER_WIDTH_MULTIPLIER = 3;
export const MARKER_OPACITY = 0.45;
export const MIN_UNIT = 0.6;
export const UNIT_REFERENCE_PX = 1000;
export const TEXT_SIZE_UNIT = 0.8;
export const TEXT_LINE_HEIGHT = 1.25;
export const TEXT_PADDING_EM = 0.35;
export const TEXT_SIZE_PRESETS = [
  { id: "small", label: "S", size: 24 },
  { id: "medium", label: "M", size: 40 },
  { id: "large", label: "L", size: 64 },
];
export const COUNTER_RADIUS_UNIT = 0.6;
export const ARROW_HEAD_STROKE_MULTIPLIER = 4;
export const ARROW_HEAD_BASE_UNITS = 10;
export const DASH_STROKE_MULTIPLIER = 2.5;
export const TRANSLUCENT_FILL_OPACITY = 0.25;
export const PIXELATE_BLOCK_UNITS = 2;
export const HIT_TOLERANCE_PX = 8;
export const EDITOR_HANDLE_PX = 9;
export const MIN_ANNOTATION_PX = 3;
export const IMAGE_ANNOTATION_WIDTH_RATIO = 0.4;
export const MIN_CROP_PX = 16;
export const PASTE_OFFSET_UNITS = 20;

export const EDITOR_ZOOM_STEP = 1.2;
export const EDITOR_MIN_ZOOM = 0.1;
export const EDITOR_MAX_ZOOM = 8;
export const EDITOR_STAGE_MARGIN_PX = 48;
export const JPEG_QUALITY = 0.92;
export const HISTORY_LIMIT = 100;

export const PADDING_SIDE_RATIO = 0.01;
export const BORDER_THICKNESS_UNIT = 0.5;
export const SHADOW_BLUR_UNIT = 1;
export const SHADOW_OFFSET_UNIT = 0.3;
export const BACKGROUND_BLUR_UNIT = 0.3;
export const NOISE_TILE_PX = 128;
export const NOISE_MAX_OPACITY = 0.25;
export const BROWSER_BAR_UNITS = 38;
export const BROWSER_RADIUS_UNITS = 10;
export const WATERMARK_WIDTH_RATIO = 0.15;
export const WATERMARK_INSET_RATIO = 0.002;

export const BACKGROUND_DEFAULTS_ON_ENABLE = { padding: 8, radius: 12, shadowOpacity: 35, shadowBlur: 40, shadowPosition: 20 };

const blob = (color: string, x: number, y: number, radius: number) => ({ color, x, y, radius });

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { name: "Amanecer", base: "#FDE7D6", blobs: [blob("#FF8A65", 0.15, 0.2, 0.6), blob("#FFD166", 0.85, 0.15, 0.55), blob("#F06292", 0.6, 0.95, 0.65)] },
  { name: "Laguna", base: "#CDEFF5", blobs: [blob("#3FC1E8", 0.1, 0.85, 0.65), blob("#7BE0B8", 0.9, 0.25, 0.6), blob("#4F7CF7", 0.55, 0.05, 0.5)] },
  { name: "Lavanda", base: "#E9E2FB", blobs: [blob("#A78BFA", 0.2, 0.15, 0.6), blob("#F0ABFC", 0.9, 0.7, 0.6), blob("#93C5FD", 0.35, 1, 0.55)] },
  { name: "Bosque", base: "#0F2A22", blobs: [blob("#1F8A5B", 0.2, 0.8, 0.65), blob("#7DD3A8", 0.85, 0.2, 0.45), blob("#14532D", 0.7, 0.9, 0.6)] },
  { name: "Medianoche", base: "#0B1026", blobs: [blob("#3B4CCA", 0.15, 0.2, 0.6), blob("#9333EA", 0.85, 0.8, 0.6), blob("#0EA5E9", 0.75, 0.1, 0.4)] },
  { name: "Brasa", base: "#2A0E0A", blobs: [blob("#EA580C", 0.2, 0.85, 0.65), blob("#DC2626", 0.85, 0.3, 0.55), blob("#FBBF24", 0.5, 0.05, 0.4)] },
  { name: "Algodón", base: "#FFF1F5", blobs: [blob("#FBCFE8", 0.1, 0.1, 0.6), blob("#BFDBFE", 0.9, 0.9, 0.65), blob("#FDE68A", 0.85, 0.1, 0.45)] },
  { name: "Aurora", base: "#06141B", blobs: [blob("#22D3EE", 0.1, 0.3, 0.55), blob("#4ADE80", 0.55, 0.15, 0.5), blob("#A855F7", 0.9, 0.85, 0.6)] },
  { name: "Durazno", base: "#FFE4CC", blobs: [blob("#FDBA74", 0.85, 0.85, 0.65), blob("#FCA5A5", 0.1, 0.6, 0.55), blob("#FEF3C7", 0.5, 0.05, 0.5)] },
  { name: "Océano", base: "#04223F", blobs: [blob("#0284C7", 0.2, 0.15, 0.6), blob("#06B6D4", 0.85, 0.75, 0.55), blob("#1E3A8A", 0.5, 1, 0.55)] },
  { name: "Grafito", base: "#18181B", blobs: [blob("#52525B", 0.15, 0.15, 0.6), blob("#3F3F46", 0.9, 0.9, 0.6), blob("#71717A", 0.8, 0.1, 0.35)] },
  { name: "Niebla", base: "#F4F4F5", blobs: [blob("#E4E4E7", 0.2, 0.8, 0.6), blob("#DBEAFE", 0.85, 0.2, 0.55), blob("#F5F5F4", 0.5, 0.5, 0.4)] },
];

export const GRADIENT_PRESETS = [
  ["#111111", "#444444"],
  ["#888888", "#BBBBBB"],
  ["#EEEEEE", "#FFFFFF"],
  ["#F3D7EA", "#E436AB", "#710BB9", "#150631"],
  ["#FCBF49", "#FEE2AD"],
  ["#EEDAF1", "#EEA0BD", "#6B35B5"],
  ["#FF6433", "#7B2EFF"],
  ["#E9EDC9", "#FFFFFF"],
  ["#7207B9", "#47BFE3", "#7DFADB"],
  ["#108658", "#B5CF00", "#F9F935"],
  ["#B30C4E", "#5A507F", "#038DAA"],
  ["#E4668D", "#8C34AC", "#4B1074"],
  ["#041068", "#00A3CF", "#C1EDF6"],
  ["#0D071D", "#9A0309", "#FDB307"],
  ["#3F37C9", "#8C87DF"],
  ["#127881", "#F0F1F2", "#E59B80"],
  ["#ECDFD0", "#9C6644"],
  ["#D1F0D7", "#50B386", "#0B251B"],
  ["#160033", "#7629BA", "#DBA2FF"],
  ["#00511B", "#199702", "#BFFB2D"],
  ["#FF2567", "#FADBDF"],
  ["#CCD5AE", "#D4A373"],
  ["#FF4D00", "#FFB202"],
  ["#73E8CE", "#E7CDF7", "#7360F1"],
  ["#0DCBFE", "#4660FF"],
  ["#43E97E", "#36F9D4"],
  ["#789B8B", "#F5FEF9"],
  ["#B16735", "#183741"],
  ["#EDF2FB", "#ABC4FF"],
];

export const FRAME_PRESETS = [
  { id: "wide", group: "Estándar", title: "Ancho", ratioLabel: "16:9", width: 1920, height: 1080 },
  { id: "vertical", group: "Estándar", title: "Vertical", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "square", group: "Estándar", title: "Cuadrado", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "classic", group: "Estándar", title: "Clásico", ratioLabel: "3:4", width: 1080, height: 1440 },
  { id: "portrait", group: "Estándar", title: "Retrato", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "tall", group: "Estándar", title: "Alto", ratioLabel: "2:3", width: 1080, height: 1620 },
  { id: "insta-post", group: "Instagram", title: "Publicación", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "insta-portrait", group: "Instagram", title: "Retrato", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "insta-story", group: "Instagram", title: "Historia", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "x-post", group: "X (Twitter)", title: "Publicación", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "x-wide-post", group: "X (Twitter)", title: "Publicación ancha", ratioLabel: "16:9", width: 1200, height: 675 },
  { id: "x-cover", group: "X (Twitter)", title: "Portada", ratioLabel: "3:1", width: 1500, height: 500 },
  { id: "yt-banner", group: "YouTube", title: "Banner", ratioLabel: "16:9", width: 2560, height: 1440 },
  { id: "yt-thumbnail", group: "YouTube", title: "Miniatura", ratioLabel: "16:9", width: 1280, height: 720 },
  { id: "yt-video", group: "YouTube", title: "Video", ratioLabel: "16:9", width: 1920, height: 1080 },
];

export const BROWSER_FRAMES = [
  { id: "none", label: "Ninguno", bar: "", field: "", text: "", isCentered: false },
  { id: "chromeLight", label: "Chrome claro", bar: "#DEE1E6", field: "#FFFFFF", text: "#5F6368", isCentered: false },
  { id: "chromeDark", label: "Chrome oscuro", bar: "#202124", field: "#35363A", text: "#9AA0A6", isCentered: false },
  { id: "safariLight", label: "Safari claro", bar: "#F2EDE7", field: "#FFFFFF", text: "#73737D", isCentered: true },
  { id: "safariDark", label: "Safari oscuro", bar: "#2B2B2E", field: "#3A3A3D", text: "#9F9F9F", isCentered: true },
  { id: "arcLight", label: "Arc claro", bar: "#ECE4EB", field: "#F2EDE7", text: "#808089", isCentered: true },
  { id: "arcDark", label: "Arc oscuro", bar: "#3B3340", field: "#4A4150", text: "#9F9F9F", isCentered: true },
] as const;

export const TRAFFIC_LIGHT_COLORS = ["#FF5F57", "#FEBC2E", "#28C840"];

export const DEFAULT_TOOL_DEFAULTS = {
  shapeKind: "rectangle",
  shapeColor: EDITOR_DEFAULT_COLOR,
  shapeStrokeWidth: "thin",
  shapeFillType: "noFill",
  shapeBorderStyle: "solid",
  arrowType: "standard",
  textColor: EDITOR_DEFAULT_COLOR,
  fontStyle: "simple",
  fontSize: 40,
  textStyle: "standard",
  textAlign: "left",
  pixelationLevel: 8,
  counterType: "numbers",
  counterSize: 30,
  counterColor: EDITOR_DEFAULT_COLOR,
  counterStart: 1,
  drawColor: EDITOR_DEFAULT_COLOR,
  drawStrokeWidth: "thin",
  markerColor: "#FFCC00",
  markerStrokeWidth: "thin",
} as const;

export const TOOL_DEFAULTS_STORAGE_KEY = "captura.editor.tools";
export const WATERMARKS_STORAGE_KEY = "captura.editor.watermarks";

export const FONT_FAMILIES = {
  simple: '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
  mono: '"Cascadia Code", Consolas, monospace',
  rounded: '"Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif',
  scribbled: '"Segoe Print", "Comic Sans MS", cursive',
};

export const AUTO_ZOOM_LEAD_MS = 600;
export const AUTO_ZOOM_HOLD_MS = 1800;
export const AUTO_ZOOM_MERGE_GAP_MS = 1200;
export const AUTO_ZOOM_SCALE = 2;
export const ZOOM_TRANSITION_MS = 450;
export const ZOOM_MIN_SCALE = 1;
export const ZOOM_MAX_SCALE = 4;
export const NEW_ZOOM_DURATION_MS = 2000;
export const CURSOR_FOLLOW_SMOOTHING_MS = 350;
export const MIN_SEGMENT_MS = 100;
export const SEGMENT_SPEEDS = [0.5, 1, 1.5, 2, 4];
export const MOTION_FRAME_RATES = [10, 20, 24, 25, 30, 50, 60];
export const MOTION_RESOLUTIONS = [
  { id: 720, label: "720p" },
  { id: 1080, label: "1080p" },
  { id: 1440, label: "1440p" },
];
export const GIF_MAX_SIDE_PX = 640;
export const GIF_DEFAULT_FRAME_RATE = 15;
export const GIF_MAX_COLORS = 256;
export const TIMELINE_PIXELS_PER_SECOND = 80;
export const TIMELINE_MIN_PIXELS_PER_SECOND = 8;
export const TIMELINE_MAX_PIXELS_PER_SECOND = 400;
export const MOTION_EXPORT_STORAGE_KEY = "captura.motion.export";
export const VIDEO_KEY_FRAME_INTERVAL_S = 2;
export const TRACK_HEIGHT_PX = 44;
export const RULER_HEIGHT_PX = 22;
export const MIN_ZOOM_MS = 300;
export const RULER_STEP_CANDIDATES_S = [0.5, 1, 2, 5, 10, 15, 30, 60];
export const MIN_RULER_STEP_PX = 56;

export const FOLDER_COLORS = ["#FF2754", "#FE2C90", "#EC2EF9", "#9544FF", "#4E3DF8", "#0277FE", "#01A9FF", "#02B7C3", "#02B372", "#00C43E", "#60C701", "#F3A801", "#FF8F00", "#FF5D05", "#CFA742", "#C77E41"];
export const BASE_SIDEBAR_WIDTH_PX = 232;
export const BASE_DETAILS_WIDTH_PX = 340;
export const BASE_CARD_MIN_WIDTH_PX = 220;
export const BYTES_PER_GB = 1024 * 1024 * 1024;
export const APP_VERSION = "0.1.0";

export const WEB_DEVICES = [
  { id: "desktop", label: "Escritorio (1920×1080)" },
  { id: "tablet", label: "Tablet (768×1024)" },
  { id: "mobile", label: "Móvil (375×812)" },
] as const;
