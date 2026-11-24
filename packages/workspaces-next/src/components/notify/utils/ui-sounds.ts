import { DEFAULT_SOUND_VOLUME, PERCENT } from "../notify-constants";
import { appearanceNumber, readAppearance } from "./read-appearance";

// El kit de sonidos de interfaz (30 .wav en public/ui-sounds, de sounds.json): suena en los avisos con el estilo
// «Kit» y, con «Sonidos de interfaz», al tocar cada cosa: botones, interruptores, pestañas, menús y enlaces.
export const UI_SOUNDS = [
  { id: "glint", label: "Glint", group: "Selección" },
  { id: "clack", label: "Clack", group: "Selección" },
  { id: "tick", label: "Tick", group: "Selección" },
  { id: "latch", label: "Latch", group: "Selección" },
  { id: "dial", label: "Dial", group: "Progreso" },
  { id: "crinkle", label: "Crinkle", group: "Acciones" },
  { id: "plop", label: "Plop", group: "Acciones" },
  { id: "toss", label: "Toss", group: "Movimiento" },
  { id: "drift", label: "Drift", group: "Movimiento" },
  { id: "wisp", label: "Wisp", group: "Movimiento" },
  { id: "lull", label: "Lull", group: "Movimiento" },
  { id: "float", label: "Float", group: "Movimiento" },
  { id: "wander", label: "Wander", group: "Movimiento" },
  { id: "drape", label: "Drape", group: "Movimiento" },
  { id: "till", label: "Till", group: "Respuesta" },
  { id: "paid", label: "Paid", group: "Respuesta" },
  { id: "landed", label: "Landed", group: "Respuesta" },
  { id: "sigh", label: "Sigh", group: "Respuesta" },
  { id: "buzz", label: "Buzz", group: "Respuesta" },
  { id: "bump", label: "Bump", group: "Respuesta" },
  { id: "beacon", label: "Beacon", group: "Avisos" },
  { id: "perk", label: "Perk", group: "Avisos" },
  { id: "hail", label: "Hail", group: "Avisos" },
  { id: "hush", label: "Hush", group: "Sistema" },
  { id: "purr", label: "Purr", group: "Sistema" },
  { id: "boot", label: "Boot", group: "Sistema" },
  { id: "drone", label: "Drone", group: "Sistema" },
  { id: "whisk", label: "Whisk", group: "Navegación" },
  { id: "glide", label: "Glide", group: "Navegación" },
  { id: "step", label: "Step", group: "Navegación" },] as const;

// Qué suena en cada aviso con el estilo «Kit» (se cambia por aviso en Ajustes → Sonidos).
export const KIT_FOR_CUE: Record<string, string> = { finished: "landed", attention: "beacon", error: "buzz", pedido: "perk", send: "toss" };
export const kitPref = (kind: string) => `soundKit${kind[0]!.toUpperCase()}${kind.slice(1)}`;

// Qué suena al tocar cada cosa.
export const UI_ACTIONS = [
  { label: "Botón", sound: "tick" },
  { label: "Encender", sound: "latch" },
  { label: "Apagar", sound: "hush" },
  { label: "Pestaña u opción", sound: "step" },
  { label: "Menú", sound: "glint" },
  { label: "Enlace", sound: "whisk" },
  { label: "Desactivado", sound: "bump" },
] as const;

const UI_GAIN = 0.45;
const UI_GAP_MS = 35;
let context: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const load = (id: string) => {
  let buffer = buffers.get(id);
  if (!buffer) {
    context ??= new AudioContext();
    const ctx = context;
    buffer = fetch(`/ui-sounds/${id}.wav`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(id, buffer);
  }
  return buffer;
};

// Volumen 0..1 sobre el volumen de Ajustes → Sonidos.
export const playUiSound = (id: string, gain = 1) => {
  const volume = (appearanceNumber("soundVolume", DEFAULT_SOUND_VOLUME) / PERCENT) * gain;
  if (!volume) return;
  void load(id).then((buffer) => {
    if (!buffer || !context) return;
    if (context.state === "suspended") void context.resume();
    const source = context.createBufferSource();
    const level = context.createGain();
    source.buffer = buffer;
    level.gain.value = volume;
    source.connect(level).connect(context.destination);
    source.start();
  });
};

const soundFor = (target: Element): string | null => {
  const element = target.closest<HTMLElement>('button, [role="button"], [role="switch"], [role="tab"], [role="radio"], [role="menuitem"], [role="option"], input[type="checkbox"], input[type="radio"], a[href], summary');
  if (!element || element.closest("[data-no-ui-sound]")) return null;
  if (element.matches(":disabled, [aria-disabled='true']")) return "bump";
  const role = element.getAttribute("role");
  if (role === "switch" || element.matches('input[type="checkbox"], [aria-pressed]')) {
    const isOn = element.getAttribute("aria-checked") === "true" || element.getAttribute("aria-pressed") === "true" || (element instanceof HTMLInputElement && !element.checked);
    return isOn ? "hush" : "latch";
  }
  if (role === "tab" || role === "radio" || role === "option" || element.matches('input[type="radio"]')) return "step";
  if (role === "menuitem") return "glint";
  if (element.matches("a[href]")) return "whisk";
  return "tick";
};

// Un solo oyente en el documento: se lee Ajustes en cada toque, así que prenderlo o apagarlo aplica al instante.
export const installUiSounds = () => {
  let last = 0;
  // pointerdown: los botones desactivados no disparan click. Con teclado (Enter/Espacio) va por click.
  const onPress = (event: Event) => {
    if (event instanceof MouseEvent && event.type === "click" && event.detail !== 0) return;
    if (event instanceof PointerEvent && event.button !== 0) return;
    const appearance = readAppearance();
    if (appearance.sounds === "off" || appearance.soundUi === "off") return;
    const now = performance.now();
    if (now - last < UI_GAP_MS || !(event.target instanceof Element)) return;
    const sound = soundFor(event.target);
    if (!sound) return;
    last = now;
    playUiSound(sound, UI_GAIN);
  };
  document.addEventListener("pointerdown", onPress, true);
  document.addEventListener("click", onPress, true);
};
