export const LONG_MESSAGE_CHARS = 420;
export const LONG_MESSAGE_LINES = 6;
export const USER_IMAGES_SHOWN = 4;
export const RESUME_GAP_MS = 45 * 60 * 1000;
export const TURN_WINDOW = 30;
// Modo lite: a session opens with its last 200 messages; the rest only with «Cargar anteriores».
export const LITE_HISTORY_LIMIT = 200;
export const DIFF_MAX_ROWS = 40;
export const DIFF_LCS_MAX_CELLS = 40_000;
export const TRACE_ROW_DETAIL_LINES = 8;
export const SUBAGENT_DETAIL_STEPS = 8;
export const TASK_RING_SIZE_PX = 24;
export const TASK_RING_ARC_SHARE = 0.28;
export const TASK_STAGGER_MS = 80;
export const TASK_DETAIL_DELAY_BASE_MS = 120;
export const TASK_DETAIL_DELAY_STEP_MS = 100;
export const CHECKPOINT_KEY_CHARS = 160;
export const PERMISSION_WHERE_CHARS = 60;
export const TABLE_TITLE_MAX_CHARS = 60;
export const COPY_FEEDBACK_MS = 1500;
export const MESSAGE_COPIED_MS = 1400;
export const MINUTE_MS = 60_000;
export const SECOND_MS = 1000;

export const STREAM_TAIL_CHARS = 18;
// The streamed text lands at most every other frame (~30 per second); a bit under 2 × 16.7 ms so it doesn't skip to 3.
export const STREAM_FLUSH_MIN_MS = 30;
export const STREAM_SWEEP_MS = 1400;
export const STREAM_BACKLOG_MS = 900;
export const STREAM_FREEZE_MARGIN_MS = 150;
export const STREAM_CLOCK_DONE_MARGIN_MS = 200;
export const STREAM_BLOCK_GAP_MS = 250;
export const STREAM_CATCH_UP_DIVISOR = 3;
export const STREAM_DEFAULT_BLUR_PX = 5;
export const STREAM_SHIMMER_SPAN_VW = 50;
export const THINKING_TRAIL_CHARS = 2000;
export const THINKING_TRAIL_SHOWN_CHARS = 120;
export const THINKING_TICK_MS = 100;
export const LONG_THINK_MS = 20_000;
export const THINKING_GAP_PX = 18;
export const THINKING_ROOM_PX = 12;
export const THINKING_PLACE_INTERVAL_MS = 250;
export const THINKING_FADE_MS = 220;

export const ANCHOR_OFFSET_PX = 24;
export const THREAD_END_PX = 40;
export const JUMP_SHOW_DELAY_MS = 150;
export const ARRIVING_MS = 500;
export const OLDER_ROOT_MARGIN_PX = 600;
export const KEY_SCROLL_LINE_PX = 40;
export const KEY_SCROLL_PAGE_SHARE = 0.9;
export const SESSION_TAB_SCROLL_PAD_PX = 24;
export const MAX_SESSION_TABS = 10;
// Pestañas de sesiones: holding Ctrl+Alt this long shows the numbers; the hover card waits, then follows at once.
export const SESSION_TAB_NUMS_DELAY_MS = 450;
export const SESSION_TAB_CARD_DELAY_MS = 520;
export const SESSION_TAB_CARD_WARM_DELAY_MS = 60;
export const SESSION_TAB_CARD_WARM_MS = 350;
export const SESSION_TAB_CARD_WIDTH_PX = 300;
export const SESSION_TAB_CLOSE_MS = 170;
export const SESSION_TAB_NOTICE_MS = 5000;
export const SESSION_TAB_FADE_PX = 28;
// How far the pointer moves before a press on a tab becomes a drag.
export const SESSION_TAB_DRAG_START_PX = 5;
export const SESSION_TAB_DRAG_EDGE_PX = 32;
export const SESSION_TAB_DRAG_SCROLL_PX = 12;
export const SESSION_TAB_TITLE_CHARS = 34;

export const MINIMAP_BOTTOM_SLACK_PX = 48;
export const MINIMAP_LABEL_CHARS = 80;
export const MINIMAP_CARD_TEXT_CHARS = 420;
export const MINIMAP_CARD_REPLY_CHARS = 260;
export const MINIMAP_CARD_TOP_PX = 64;
export const MINIMAP_CARD_BOTTOM_PX = 16;
export const MINIMAP_POINT_RANGE_PX = 14;
export const TICK_BASE_PX = 12;
export const TICK_PEAK_PX = 36;
export const TICK_STEP_PX = 7;
export const TICK_FADE_BASE = 0.35;
export const TICK_TINT_PERCENT = 30;

export const QUESTION_AUTO_ADVANCE_MS = 480;
export const QUESTION_ROLL_MS = 350;
export const QUESTION_ROLL_SETTLE_MS = 40;
export const QUESTION_SLIDE = "360ms cubic-bezier(0.22, 1, 0.36, 1)";

export const KEEPER_AVATAR_PX = 16;
export const TASK_AGENT_AVATAR_PX = 44;
export const PERMISSION_MOCHI_PX = 32;
export const HERO_MOCHI_RESOLUTION_PX = 320;
export const EMPTY_MOCHI_RESOLUTION_PX = 192;
export const EMPTY_SUGGESTIONS_SHOWN = 3;
export const EMPTY_SUGGESTION_DELAY_MS = 70;
export const KEEPER_AVATAR = { shape: "pocket", emotion: "focused", color: "orange" };
export const URL_PILL_PATH_CHARS = 44;
export const SOURCE_URL_CHARS = 70;
export const SNIPPET_TIP_CHARS = 300;
export const FOLLOW_GLIDE_DIVISOR = 3;
export const REWIND_FILES_SHOWN = 40;

export const MOCHI_BUBBLE_MS = 2600;
export const MOCHI_BUBBLE_HOVER_MS = 1800;
export const MOCHI_BUBBLE_SLAP_MS = 1200;
export const MOCHI_BUBBLE_DIZZY_MS = 2200;
export const MOCHI_TYPE_CHAR_MS = 24;
export const MOCHI_BUBBLE_LEAVE_MS = 220;
export const MOCHI_REGREET_MS = 8000;
export const MOCHI_DIZZY_MS = 2600;
export const MOCHI_MOVE_EVERY_MS = 5200;
export const MOCHI_MOVE_EMOTE_SECONDS = 1.8;
export const MOCHI_SPEAK_CHANCE = 0.55;
export const MOCHI_MOVE_LINE_CHANCE = 0.5;
export const MOCHI_LOOK_RANGE_X_PX = 500;
export const MOCHI_LOOK_RANGE_Y_PX = 400;
export const HERO_MOVES = ["happy", "love", "wink", "proud", "surprised", "greet", "happy", "wink"];
export const MOCHI_LINES: Record<string, string[]> = {
  idle: [
    "¿Le metemos a algo?",
    "Estoy listo cuando tú digas.",
    "Pídeme lo que sea… bueno, casi.",
    "¿Arreglamos algo hoy?",
    "Tip: escribe / para ver tus comandos.",
    "Tip: con @ mencionas un archivo.",
    "Me encanta cuando los tests pasan.",
    "Puedo leerme el repo en un ratito.",
    "¿Qué hay de nuevo en {ws}?",
    "{ws} y yo nos llevamos bien.",
  ],
  hover: ["¡Hola!", "¡Ey! ¿Qué tal?", "Aquí estoy.", "¿Me necesitas?"],
  happy: ["¡Qué bien que viniste!", "Hoy se siente productivo."],
  love: ["Te quiero, eh.", "Eres mi humano favorito."],
  wink: ["Lo tengo.", "Confía en mí."],
  proud: ["Soy bueno en esto.", "Modestia aparte…"],
  surprised: ["¡Oh!", "¿Viste eso?"],
  greet: ["¡Hola, hola!", "¡Bienvenido de vuelta!"],
  slap: ["¡Ay!", "¡Oye, para!", "Eso dolió…"],
  dizzy: ["Todo da vueltas…", "¿Quién apagó la gravedad?"],
};
export const REVEAL_MAX_OLDER_LOADS = 40;
export const REVEAL_SETTLE_MS = 2000;
export const REVEAL_SMOOTH_GRACE_MS = 700;

// Answers longer than this get «Resumir» (a short summary from /api/summarize).
export const SUMMARY_MIN_CHARS = 700;
