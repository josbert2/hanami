export const SAFE_AREA = 24;
export const COPY_FEEDBACK_DURATION_MS = 600;
export const MIN_SIZE = {
  width: 550,
  height: 350,
  initialHeight: 400,
} as const;

export const MIN_CONTAINER_WIDTH = 240;

export const LOCALSTORAGE_KEY = "react-scan-widget-settings-v2";
export const LOCALSTORAGE_COLLAPSED_KEY = "react-scan-widget-collapsed-v1";
export const LOCALSTORAGE_LAST_VIEW_KEY = "react-scan-widget-last-view-v1";

// CSS selector for elements inside #react-scan-toolbar that should NOT
// trigger drag and SHOULD allow native text selection / focus (#415).
// Keep in sync with the matching CSS rule in styles.tailwind.css.
export const TOOLBAR_INTERACTIVE_SELECTOR =
  "button, a, input, textarea, select, pre, [contenteditable], [data-react-scan-selectable]";

export const HOVER_EDITOR_TOOLBAR_HEIGHT_PX = 36;
export const HOVER_EDITOR_TOOLBAR_GAP_PX = 8;
export const HOVER_EDITOR_BUBBLE_SIZE_PX = 20;
export const HOVER_EDITOR_OUTLINE_COLOR = "#2ba3dd";
export const HOVER_EDITOR_GUIDE_COLOR = "#e8503a";
export const HOVER_EDITOR_GLIDE_MS = 320;
export const HOVER_EDITOR_FADE_IN_MS = 220;
export const HOVER_EDITOR_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export const HOVER_EDITOR_SETTLE_MS = 380;
export const HOVER_EDITOR_DROP_LINE_PX = 4;
export const HOVER_EDITOR_MOVING_OPACITY = "0.5";
export const HOVER_EDITOR_PANEL_WIDTH_PX = 340;
export const HOVER_EDITOR_PANEL_MIN_HEIGHT_PX = 200;
export const HOVER_EDITOR_DRAG_THRESHOLD_PX = 3;
export const HOVER_EDITOR_PX_PER_STEP = 2;
export const HOVER_EDITOR_INSERT_MENU_WIDTH_PX = 240;
export const HOVER_EDITOR_EDGE_ZONE_RATIO = 0.25;
export const HOVER_EDITOR_EDGE_ZONE_MIN_PX = 6;
export const HOVER_EDITOR_EDGE_ZONE_MAX_PX = 24;
export const HOVER_EDITOR_PANEL_OPEN_MS = 250;
export const HOVER_EDITOR_PANEL_CONTENT_DELAY_MS = 150;
export const HOVER_EDITOR_WIDGET_EASING = "cubic-bezier(0, 0, 0.2, 1)";
export const HOVER_EDITOR_PANEL_COLLAPSED_WIDTH_PX = 180;
export const HOVER_EDITOR_PANEL_COLLAPSED_HEIGHT_PX = 44;
export const HOVER_EDITOR_WIDGET_MAX_HEIGHT_PX = 760;
export const HOVER_EDITOR_MENU_OPEN_MS = 120;
export const HOVER_EDITOR_FAST_DRAG_MULTIPLIER = 10;
export const HOVER_EDITOR_SHADOW_PAD_HEIGHT_PX = 96;
export const HOVER_EDITOR_SHADOW_PAD_RANGE_PX = 40;
export const HOVER_EDITOR_COLOR_PALETTE_HEIGHT_PX = 120;
export const HOVER_EDITOR_TEXT_SHADOW_PRESETS_KEY = "react-scan-text-shadow-presets-v1";
export const HOVER_EDITOR_BOX_SHADOW_PRESETS_KEY = "react-scan-box-shadow-presets-v1";
export const HOVER_EDITOR_COLOR_TOOLTIP_WIDTH_PX = 240;
export const HOVER_EDITOR_TOOLTIP_ARROW_PX = 10;
export const HOVER_EDITOR_TOOLTIP_OPEN_MS = 180;
export const AGENTATION_ENDPOINT = "http://localhost:4747";
export const MUSIC_VIEW_MIN_WIDTH_PX = 320;
export const MUSIC_VIEW_HEIGHT_PX = 640;
export const LOFITO_ASSETS_URL = "https://pub-0f8ed9369cd240529d7b35eac377f1f9.r2.dev";
export const LOFITO_EFFECT_DEFAULT_LEVEL = 0.5;
export const MINI_STATUS_HEIGHT_PX = 40;
export const AGENTATION_STATUS_POLL_MS = 3000;
export const MOBILE_LAB_URL = "http://localhost:4340";
export const AGENTATION_POLL_MS = 1500;
export const AGENTATION_DETAIL_LEVEL_KEY = "react-scan-agentation-detail-v1";
export const AGENTATION_HISTORY_MAX_HEIGHT_PX = 360;
export const AGENTATION_OPEN_AFTER_SCROLL_MS = 350;
export const AGENTATION_REVEAL_FLASH_MS = 1200;
export const AGENTATION_AGENT_ALIVE_MS = 90_000;
export const AGENTATION_AGENT_OPEN_MS = 12 * 60 * 60 * 1000;
export const AGENTATION_RECENTLY_DONE_MS = 6000;
export const AGENTATION_SETTINGS_REFRESH_MS = 400;
export const AGENTATION_PALETTE_BOTTOM_PX = 112;
export const AGENTATION_SOUND_DEFAULT_VOLUME = 0.6;
export const AGENTATION_SOUND_VOLUME_STEP = 0.05;
export const AGENTATION_PORTAL_SELECTOR = "[data-agentation-portal]";
export const AGENTATION_CAPTURE_MAX_WIDTH_PX = 480;
export const AGENTATION_CAPTURE_QUALITY = 0.8;
export const AGENTATION_AFTER_CAPTURE_DELAY_MS = 1200;
export const AGENTATION_RESOLVED_FLASH_MS = 1600;
export const EDITOR_DOCK_BOTTOM_PX = 16;
export const EDITOR_DOCK_PANEL_WIDTH_PX = 360;
export const EDITOR_DOCK_PANEL_MAX_HEIGHT_VH = 60;
export const EDITOR_DOCK_FEEDBACK_MS = 1800;
export const PAGE_SCAN_ELEMENT_LIMIT = 4000;
export const DOM_NAVIGATOR_INDENT_PX = 12;
