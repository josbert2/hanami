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
export const HOVER_EDITOR_WHEEL_STEP_PX = 50;
export const HOVER_EDITOR_FADE_IN_MS = 220;
export const HOVER_EDITOR_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export const HOVER_EDITOR_SETTLE_MS = 380;
export const HOVER_EDITOR_DROP_LINE_PX = 4;
export const HOVER_EDITOR_MOVING_OPACITY = "0.5";
export const HOVER_EDITOR_PANEL_WIDTH_PX = 340;
export const HOVER_EDITOR_CARD_WIDTH_PX = 300;
export const HOVER_EDITOR_CARD_DOCK_CLEARANCE_PX = 64;
export const HOVER_EDITOR_SIDE_TOOLBAR_WIDTH_PX = 440;
export const HOVER_EDITOR_TAB_BELOW_MAX_HEIGHT_PX = 32;
export const HOVER_EDITOR_TAB_HEIGHT_PX = 18;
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
export const LENS_API_PORT = 4330;
export const REQUIREMENT_ASSISTANT_ENDPOINT = "/__react-scan/requerimiento";
export const REQUIREMENT_CLARITY_MAX_SCORE = 4;
export const REQUIREMENT_CLARITY_GOOD_RATIO = 0.75;
export const REQUIREMENT_CLARITY_FAIR_RATIO = 0.5;
export const REQUIREMENT_DETAIL_MAX_HEIGHT_PX = 240;
export const REACT_SCAN_ROOT_ID = "react-scan-root";
export const MOCKUP_MODAL_MAX_WIDTH_PX = 480;
export const MOCKUP_GENERATOR_ENDPOINT = "/__react-scan/mockup";
export const MOCKUP_GALLERY_URL = "/__react-scan/mockups";
export const MOCKUP_ARM_GRACE_MS = 15_000;
export const WORK_BOARD_MAX_WIDTH_PX = 1080;
export const THREAD_MAX_HEIGHT_PX = 260;
export const THREAD_MODAL_MAX_WIDTH_PX = 720;
export const THREAD_COMPOSER_MAX_HEIGHT_PX = 160;
export const THREAD_STREAM_DURATION_MS = 1200;
export const THREAD_STREAM_TICK_MS = 16;
export const THREAD_STREAM_FRESH_MS = 30_000;
export const THREAD_TIMER_TICK_MS = 100;
export const RECORDING_UPLOAD_ENDPOINT = "/__react-scan/grabacion";
export const RECORDING_LOCATION_POLL_MS = 500;
export const RECORDING_CHUNK_MS = 1000;
export const RECORDING_MICROPHONE_KEY = "react-scan-recording-microphone-v1";
export const WORKING_OVERLAY_Z_INDEX = 2147483000;
export const WORKING_OVERLAY_SMALL_HEIGHT_PX = 64;
export const WORKING_OVERLAY_CHIP_MIN_HEIGHT_PX = 56;
export const WORKING_OVERLAY_CHIP_MIN_WIDTH_PX = 150;
export const WORKING_OVERLAY_META_WIDTH_PX = 270;
export const WORKING_OVERLAY_GAP_PX = 10;
export const WORKING_OVERLAY_ACTIVITY_ROTATE_MS = 2500;
export const WORKING_OVERLAY_META_HEIGHT_PX = 96;
export const MOCKUP_READY_CARD_WIDTH_PX = 320;
export const MOCKUP_READY_CARD_HEIGHT_PX = 262;
export const MOCKUP_PREVIEW_SOURCE_WIDTH_PX = 1280;
export const MOCKUP_PREVIEW_SOURCE_HEIGHT_PX = 760;
export const DISMISSED_MOCKUPS_STORAGE_KEY = "react-scan-dismissed-mockups-v1";
export const DISMISSED_MOCKUPS_MAX = 200;
export const MOCKUP_READY_VISIBLE_MS = 12 * 60 * 60 * 1000;
export const RECORDING_WORKSPACE_KEY = "react-scan-recording-workspace-v1";
export const WORKSPACES_ENDPOINT = "/__react-scan/espacios";
export const RECORDING_MAX_STEPS = 200;
export const RECORDING_MODAL_MAX_WIDTH_PX = 680;
export const RECORDING_TIMER_TICK_MS = 500;
export const CAPTURE_MIN_AREA_PX = 8;
export const CAPTURE_UPLOAD_ENDPOINT = "/__react-scan/captura";
export const LENS_HISTORY_ENDPOINT = "/__react-scan/historial";
export const LIBRARY_URL = "/__react-scan/biblioteca";
export const CAPTURE_EDITOR_MAX_WIDTH_PX = 1240;
export const VIDEO_ZOOM_LEAD_SECONDS = 0.35;
export const VIDEO_ZOOM_HOLD_SECONDS = 1.6;
export const VIDEO_ZOOM_RAMP_SECONDS = 0.35;
export const VIDEO_EXPORT_ENDPOINT = "/__react-scan/grabacion-exportar";
export const VIDEO_FONTS_ENDPOINT = "/__react-scan/fuentes";
export const VIDEO_SUBTITLE_DEFAULT_SECONDS = 2.5;
export const VIDEO_STEP_SUBTITLE_SECONDS = 2;
export const WORK_BOARD_DONE_LIMIT = 8;
export const DESIGN_TOKENS_MAX_COUNT = 250;
export const TAILWIND_DEFAULT_PALETTE_PATTERN =
  /^--color-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}$/;
export const OUTPUT_PREVIEW_Z_INDEX = 2147483647;
export const OUTPUT_PREVIEW_MAX_WIDTH_PX = 720;
export const OUTPUT_PREVIEW_CHARS_PER_TOKEN = 4;
export const REQUIREMENT_MODE_STORAGE_KEY = "react-scan-requirement-mode-v1";
export const MUSIC_VIEW_MIN_WIDTH_PX = 320;
export const MUSIC_VIEW_HEIGHT_PX = 640;
export const LOFITO_ASSETS_URL = "https://pub-0f8ed9369cd240529d7b35eac377f1f9.r2.dev";
export const LOFITO_EFFECT_DEFAULT_LEVEL = 0.5;
export const MINI_STATUS_HEIGHT_PX = 40;
export const AGENTATION_STATUS_POLL_MS = 3000;
export const MOBILE_LAB_URL = "http://localhost:4340";
export const WORKSPACES_URL = "http://localhost:4360";
// Where «Ver en Workspaces» opens: Workspaces Next. The data and the API stay on WORKSPACES_URL.
export const WORKSPACES_UI_URL = "http://localhost:5180";
export const WORKSPACES_COMPANION_URL = `${WORKSPACES_URL}/api/lens/companion.mjs`;
export const WORKSPACES_POLL_MS = 2000;
export const WORKSPACES_REQUEST_TIMEOUT_MS = 1500;
// Saving logins like a password manager (utils/login-save-prompt): how long a sign-in waits across the page change
// that usually follows it, and how long "Guardado" stays before the prompt leaves.
export const LOGIN_CAPTURE_TTL_MS = 2 * 60_000;
export const LOGIN_SAVED_NOTICE_MS = 2200;
export const LOGIN_PROMPT_DELAY_MS = 350;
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
export const AGENTATION_CAPTURE_MAX_WIDTH_PX = 2400;
export const AGENTATION_CAPTURE_MAX_PIXELS = 6_000_000;
export const AGENTATION_CAPTURE_MIN_SCALE = 2;
export const AGENTATION_CAPTURE_QUALITY = 0.95;
export const AGENTATION_AFTER_CAPTURE_DELAY_MS = 1200;
export const AGENTATION_RESOLVED_FLASH_MS = 1600;
export const EDITOR_DOCK_BOTTOM_PX = 16;
export const EDITOR_DOCK_PANEL_WIDTH_PX = 360;
export const EDITOR_DOCK_PANEL_MAX_HEIGHT_VH = 60;
export const EDITOR_DOCK_FEEDBACK_MS = 1800;
export const PAGE_SCAN_ELEMENT_LIMIT = 4000;
export const DOM_NAVIGATOR_INDENT_PX = 12;

export const PERFORMANCE_ALARM_LATENCY_MS = 200;
export const PERFORMANCE_ALARM_COOLDOWN_MS = 30 * 60 * 1000;
export const PERFORMANCE_ALARM_TOP_COMPONENTS = 5;
export const PERFORMANCE_ALARM_SENT_STORAGE_KEY = "react-scan-performance-alarms-v1";
export const PERFORMANCE_ALARM_AUTO_SEND_STORAGE_KEY = "react-scan-performance-auto-send-v1";
export const PERFORMANCE_ALARM_ENABLED_STORAGE_KEY = "react-scan-performance-alarm-enabled-v1";
export const PERFORMANCE_ALARM_SILENCE_HOURS = [1, 2, 3, 4, 5, 6];
export const MS_PER_HOUR = 60 * 60 * 1000;
export const QUICK_SEND_COUNTDOWN_MS = 6000;
export const LENS_PAGE_REPORT_MS = 300;
export const LENS_APP_FRAME_MS = 100;

export const IRIS_CANVAS_PX = 26;
export const IRIS_BLINK_MS = 160;
export const IRIS_BLINK_MIN_GAP_MS = 2800;
export const IRIS_BLINK_MAX_GAP_MS = 6500;
export const IRIS_JUMP_MS = 650;
export const IRIS_LOOK_EASING = 0.18;
export const IRIS_LOOK_RANGE_PX = 220;
export const IRIS_SPARKLE_COUNT = 8;
export const IRIS_SPARKLE_LIFE_MS = 900;
export const COMPANION_ISLAND_TOP_PX = 0;
// Above the Agentation menu (124124124125), which also floats over the page.
export const REQUEST_PREVIEW_Z_INDEX = 124124124126;
export const COMPANION_ISLAND_ELEMENT_ID = "react-scan-companion-island";
export const COMPANION_ISLAND_TEXT_MAX_WIDTH_PX = 340;
export const COMPANION_ISLAND_DRAG_THRESHOLD_PX = 4;
export const COMPANION_MODULE_ENDPOINT = "/__react-scan/companion.mjs";
export const COMPANION_CANVAS_PX = 48;
export const COMPANION_MAX_FRAME_SECONDS = 0.05;
export const COMPANION_LOOK_RANGE_X_PX = 260;
export const COMPANION_LOOK_RANGE_Y_PX = 200;
export const COMPANION_PREVIEW_MS = 5000;
export const COMPANION_SIMULATION_MS = 10000;
// A claimed request whose session has said nothing for this long is probably stuck.
export const COMPANION_STUCK_AFTER_MS = 10 * 60 * 1000;
export const COMPANION_EMOTE_DELAY_MS = 120;
export const COMPANION_ATTACHMENT_ENDPOINT = "/__react-scan/adjunto";
export const COMPANION_CONFUSED_MS = 3000;
export const COMPANION_EXPANDED_CANVAS_PX = 92;
export const COMPANION_FINISHED_AUTO_CLOSE_MS = 12000;
export const COMPANION_ISLAND_EXPANDED_WIDTH_PX = 760;
export const COMPANION_ISLAND_VIEWPORT_MARGIN_PX = 16;
export const COMPANION_ISLAND_NARROW_VIEWPORT_PX = 560;
export const COMPANION_MOCKUP_THUMB_WIDTH_PX = 232;
export const COMPANION_OPENED_MOCKUPS_STORAGE_KEY = "react-scan-island-opened-mockups-v1";
export const COMPANION_OPENED_MOCKUPS_MAX = 50;
export const COMPANION_ISLAND_COMPACT_HEIGHT_PX = 40;
export const COMPANION_ISLAND_COMPACT_IDLE_WIDTH_PX = 54;
export const COMPANION_MOOD_MIN_GAP_MS = 9000;
export const COMPANION_MOOD_MAX_GAP_MS = 18000;
export const COMPANION_ABSENCE_MS = 180000;
// Tope del ancho compacto: la isla compacta se ajusta a su contenido (chip, texto, equipo) hasta este ancho.
export const COMPANION_ISLAND_COMPACT_STATUS_WIDTH_PX = 460;
export const COMPANION_CHARACTER_RESOLUTION_PX = 120;
export const COMPANION_SEARCHING_MAX_MS = 15000;
export const COMPANION_SOUND_MAX_VOLUME = 0.2;
export const COMPANION_ISLAND_MODE_STORAGE_KEY = "react-scan-companion-island-mode-v1";
// How the island tells you Claude finished, asks or failed: "full" opens it, "compact" only changes the character's face.
export const COMPANION_ISLAND_NOTICE_STORAGE_KEY = "react-scan-companion-island-notice";
export const COMPANION_SHOWN_STORAGE_KEY = "react-scan-companion-shown-v1";
export const BOTTOM_BAR_SHOWN_STORAGE_KEY = "react-scan-bottom-bar-shown-v1";
export const COMPANION_CHARACTER_STORAGE_KEY = "react-scan-companion-character-v1";
export const COMPANION_SOUND_STORAGE_KEY = "react-scan-companion-sound-v1";
export const COMPANION_WATER_STORAGE_KEY = "react-scan-companion-water-v1";
export const COMPANION_LAST_WATER_STORAGE_KEY = "react-scan-companion-last-water-v1";
export const COMPANION_WATER_CHECK_MS = 30000;
export const COMPANION_WATER_SNOOZE_MS = 10 * 60 * 1000;
export const COMPANION_ISLAND_POSITION_STORAGE_KEY = "react-scan-companion-island-position-v1";
export const QUICK_SEND_TICK_MS = 250;
export const QUICK_SEND_STRIP_HEIGHT_PX = 64;
export const QUICK_SEND_ENABLED_STORAGE_KEY = "react-scan-quick-send-v1";
export const HOVER_EDITOR_CONTROLS_REVEAL_MARGIN_PX = 56;
export const HOVER_EDITOR_IDLE_GUIDES_OPACITY = 0.1;
export const SPACING_SCALE_STEP_PX = 4;
export const SPACING_PRESET_STEPS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12];
export const RADIUS_PREVIEW_HEIGHT_PX = 96;
export const RADIUS_DRAG_MAX_PX = 200;
export const RADIUS_PRESETS = [
  { label: "none", px: 0 },
  { label: "sm", px: 4 },
  { label: "md", px: 6 },
  { label: "lg", px: 8 },
  { label: "xl", px: 12 },
  { label: "2xl", px: 16 },
  { label: "3xl", px: 24 },
  { label: "full", px: 9999 },
];
export const HOVER_EDITOR_LOCKED_HINT_MS = 1200;
export const FONT_SIZE_SLIDER_MIN_PX = 8;
export const FONT_SIZE_SLIDER_MAX_PX = 96;
export const RECENT_MOCKUPS_POLL_MS = 15000;
export const RECENT_MOCKUPS_MAX_SESSIONS = 12;
export const TRACKED_MOCKUPS_MAX = 20;
export const TRACKED_MOCKUPS_STORAGE_KEY = "react-scan-tracked-mockups-v1";
export const MOCKUP_DOCK_MAX_CARDS = 2;
export const WORKING_OVERLAY_LARGE_AREA_RATIO = 0.25;
export const HOVER_EDITOR_BUBBLE_GAP_PX = 4;
export const STYLE_TEMPLATE_STORAGE_KEY = "react-scan-style-template-v1";
export const BOARD_MODE_STORAGE_KEY = "react-scan-board-mode-v1";
export const BOARD_ARM_GRACE_MS = 8000;
export const BOARD_TITLE_MAX_CHARS = 120;
export const DRAW_OVERLAY_Z_INDEX = 2147483200;
export const AGENTATION_RECENT_PAGE_SESSIONS = 8;
export const OWN_AGENTATION_MOUNT_TIMEOUT_MS = 4000;
export const OWN_AGENTATION_POLL_MS = 60;
