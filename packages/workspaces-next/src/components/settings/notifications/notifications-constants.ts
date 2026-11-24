export const NOTICE_STYLE_OPTIONS = [
  { id: "composer", label: "Sobre el cuadro de mensaje" },
  { id: "corner", label: "En la esquina" },
];

export const NOTICE_STYLE_DESCRIPTIONS: Record<string, string> = {
  composer: "Barritas apiladas sobre el cuadro de mensaje",
  corner: "Tarjetas arriba a la derecha",
};

export const NOTIFY_SWITCHES = [
  { key: "finished", label: "Cuando termina", hint: "Con el resumen de archivos cambiados y “Ver diff”." },
  { key: "approval", label: "Cuando pide permiso", hint: "Permitir o rechazar desde el aviso." },
  { key: "question", label: "Cuando pregunta", hint: "Te lleva a la tarjeta de preguntas." },
] as const;

export const SOUND_EVENTS = [
  { kind: "finished", pref: "soundFinished", label: "Terminó", hint: "Una corrida termina bien" },
  { kind: "attention", pref: "soundAttention", label: "Te necesita", hint: "Pide permiso o te hace una pregunta" },
  { kind: "error", pref: "soundError", label: "Falló", hint: "Una corrida se detiene con un error" },
  { kind: "pedido", pref: "soundPedido", label: "Pedido del tablero", hint: "Un pedido le llega a Claude mientras trabaja" },
  { kind: "send", pref: "soundSend", label: "Enviaste", hint: "Un toque suave al mandar un mensaje" },
] as const;

export const SOUND_STYLE_OPTIONS = [
  { id: "suave", label: "Suave" },
  { id: "cristal", label: "Cristal" },
  { id: "retro", label: "Retro" },
  { id: "madera", label: "Madera" },
  { id: "kit", label: "Kit" },
];

export const ISLAND_PLACES = [
  { id: "header", label: "Arriba en el header" },
  { id: "corner", label: "Abajo a la derecha" },
];

export const ISLAND_NOTICE_OPTIONS = [
  { id: "off", label: "Completo" },
  { id: "on", label: "Compacto" },
];

export const ISLAND_SIZES = [
  { id: "s", label: "Pequeño", dotPx: "10px" },
  { id: "m", label: "Mediano", dotPx: "13px" },
  { id: "l", label: "Grande", dotPx: "16px" },
];

export const SOUND_VOLUME_MIN = 0;
export const SOUND_VOLUME_MAX = 100;
export const SOUND_VOLUME_STEP = 5;
export const NOTICE_EXAMPLE_STEP_MS = 500;
export const FALLBACK_EXAMPLE_WORKSPACE = "erp";
export const CURRENT_WORKSPACE_STORAGE_KEY = "lens-ws-current";
export const NOTICE_EXAMPLES_MS = 12_000;

// Mochi's extras (mochi-extras.js and mochi-pet.js), all on by default. Nothing moves with reduced motion.
export const MOCHI_EXTRA_SWITCHES = [
  { key: "mochiOutfits", label: "Accesorios", hint: "Cada Mochi lleva los accesorios que elegiste en los ajustes de su workspace." },
  { key: "mochiDance", label: "Bailar al terminar", hint: "Cuando una corrida termina, el Mochi de ese workspace baila unos segundos." },
  { key: "mochiUpload", label: "Animación al subir archivos", hint: "Al adjuntar un archivo, el Mochi de la isla y el del hilo se lo tragan." },
  { key: "mochiGreeting", label: "Saludo al abrir", hint: "Mochi saluda una vez al abrir la app y en la pantalla de una sesión nueva." },
  { key: "mochiPet", label: "Mochi mascota en el Resumen", hint: "Su ánimo sube con las corridas del día. Acarícialo, dale una galletita o mándalo a dormir." },
] as const;
