import type { NotificationPreferences, NotifyKind } from "./notify-types";

// The desktop app lives in the tray, so its system notifications start on; in the browser you opt in.
export const DESKTOP_NOTIFY_DEFAULT = window.workspacesDesktop ? "on" : "off";
export const TOAST_LIFETIME_MS = 7000;
export const TOAST_LEAVE_MS = 260;
export const TOAST_MOCHI_PX = 44;
export const NOTICE_SOUND_VOLUME = 0.35;
export const MAX_KEY_HINTS = 9;
export const DEFAULT_NOTICE_ID = "aviso";
export const NOTICE_STYLE_KEY = "lens-ws-notice-style";
export const APPEARANCE_KEY = "lens-ws-appearance";
export const OPEN_DIFF_DELAY_MS = 150;
export const DESKTOP_COMMAND_CHARS = 120;
export const MS_PER_SECOND = 1000;

export const SOUND_FOR: Partial<Record<NotifyKind, string>> = { finished: "finish", approval: "approval", question: "question", error: "error" };
export const MOCHI_FOR: Partial<Record<NotifyKind, string>> = { finished: "finished", approval: "approval", question: "question", error: "error" };
export const SWITCHABLE_KINDS = ["finished", "approval", "question"] as const;
export const DEFAULT_PREFERENCES: NotificationPreferences = { finished: true, approval: true, question: true, sounds: true, onlyWhenHidden: false };

export const SOUND_CUES: Record<string, [frequency: number, offsetSeconds: number][]> = {
  finished: [
    [660, 0],
    [880, 0.09],
  ],
  attention: [
    [740, 0],
    [740, 0.16],
  ],
  error: [
    [520, 0],
    [360, 0.12],
  ],
  pedido: [
    [587, 0],
    [784, 0.07],
    [988, 0.14],
  ],
  send: [[440, 0]],
};
export const SOUND_CUE_PREFS: Record<string, string> = { finished: "soundFinished", attention: "soundAttention", error: "soundError", pedido: "soundPedido", send: "soundSend" };
export const SOUND_STYLES: Record<string, { wave: OscillatorType; attack: number; length: number; shift: number; gain?: number }> = {
  suave: { wave: "sine", attack: 0.015, length: 0.22, shift: 1 },
  cristal: { wave: "triangle", attack: 0.004, length: 0.42, shift: 2 },
  retro: { wave: "square", attack: 0.002, length: 0.12, shift: 1, gain: 0.35 },
  madera: { wave: "triangle", attack: 0.002, length: 0.07, shift: 0.5 },
};
export const DEFAULT_SOUND_VOLUME = 60;
export const SOUND_PEAK_GAIN = 0.12;
export const SOUND_SILENT_GAIN = 0.0001;
export const SOUND_STOP_TAIL_SECONDS = 0.03;
export const PERCENT = 100;
export const SPOKEN_TEXT_MAX_CHARS = 700;
