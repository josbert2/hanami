import { DEFAULT_SOUND_VOLUME, PERCENT, SOUND_CUE_PREFS, SOUND_CUES, SOUND_PEAK_GAIN, SOUND_SILENT_GAIN, SOUND_STOP_TAIL_SECONDS, SOUND_STYLES } from "../notify-constants";
import { appearanceNumber, readAppearance } from "./read-appearance";
import { KIT_FOR_CUE, kitPref, playUiSound } from "./ui-sounds";

let soundContext: AudioContext | null = null;

// Short cues synthesized on the fly (done, needs you, failed, pedido, sent), each switchable in Ajustes → Sonidos,
// in one of four timbres at your volume; "solo en segundo plano" keeps them quiet while you look at the app.
export const playCue = (kind: string, { force = false, style }: { force?: boolean; style?: string } = {}) => {
  const cue = SOUND_CUES[kind];
  if (!cue) return;
  const appearance = readAppearance();
  const pref = SOUND_CUE_PREFS[kind];
  const isMuted = appearance.sounds === "off" || (pref !== undefined && appearance[pref] === "off") || (appearance.soundHidden === "on" && document.visibilityState === "visible");
  if (!force && isMuted) return;
  const styleName = style ?? (typeof appearance.soundStyle === "string" ? appearance.soundStyle : "suave");
  // «Kit»: una muestra del kit de interfaz en vez de las notas sintetizadas.
  if (styleName === "kit") {
    const sample = appearance[kitPref(kind)];
    playUiSound(typeof sample === "string" ? sample : (KIT_FOR_CUE[kind] ?? "tick"));
    return;
  }
  const look = SOUND_STYLES[styleName] ?? SOUND_STYLES.suave;
  if (!look) return;
  const volume = (appearanceNumber("soundVolume", DEFAULT_SOUND_VOLUME) / PERCENT) * SOUND_PEAK_GAIN * (look.gain ?? 1);
  if (!volume) return;
  try {
    soundContext ??= new AudioContext();
    const now = soundContext.currentTime;
    for (const [frequency, offset] of cue) {
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = look.wave;
      oscillator.frequency.value = frequency * look.shift;
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(volume, now + offset + look.attack);
      gain.gain.exponentialRampToValueAtTime(SOUND_SILENT_GAIN, now + offset + look.length);
      oscillator.connect(gain).connect(soundContext.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + look.length + SOUND_STOP_TAIL_SECONDS);
    }
  } catch {}
};
