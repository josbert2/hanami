import type { CharacterFacing } from "./team-characters";

// What a free agent does once it's been idle a while (3 minutes): talk with another one, play ping-pong together, or
// use something of the office — the coffee machine, the books, a plant, the whiteboard, a couch — and now and then
// come ask you for work.
export const IDLE_AFTER_MS = 3 * 60_000;
export const IDLE_ACTIVITY_MIN_MS = 50_000;
export const IDLE_ACTIVITY_MAX_MS = 95_000;
export const TALK_LINE_MS = 4500;

export type WorldThingKind = "coffee" | "read" | "water" | "rest" | "board" | "play" | "arcade";

export interface WorldThing {
  kind: WorldThingKind;
  left: number;
  top: number;
  width: number;
  height: number;
}

export type IdleKind = "talk" | "play-pair" | "use" | "visit" | "stroll";

export const THING_LINES: Record<WorldThingKind, readonly string[]> = {
  coffee: ["Un café y vuelvo", "¿Alguien quiere café?", "Cargando energía"],
  read: ["Leyendo la documentación", "Repasando el CONTEXTO", "Este libro está bueno"],
  water: ["Regando la planta", "Esta planta necesita agua", "Cuidando el jardín"],
  rest: ["Descansando un rato", "Pausa corta", "Estirando las piernas"],
  board: ["Revisando el plan", "¿Qué sigue en el plan?", "Anotando ideas"],
  play: ["¡Saque!", "¡Punto!", "¡Buena esa!"],
  arcade: ["Jugando un rato", "¡Nuevo récord!", "Una partida más"],
};

const TALKS: readonly (readonly string[])[] = [
  ["¿Qué tal tu última tarea?", "Bien, aunque el build tardó.", "Pasa seguido.", "Sí, ya lo anoté en APRENDIDO."],
  ["¿Viste el plan de hoy?", "Sí, quedan varias por hacer.", "Ojalá nos asignen pronto.", "Estoy listo cuando quieran."],
  ["Hoy el repo está tranquilo.", "Mejor así, sin pruebas rojas.", "No lo digas muy fuerte.", "Jaja, cierto."],
  ["¿Sabes por qué falló la prueba ayer?", "Creo que era el caché.", "Siempre es el caché.", "O los tipos."],
  ["¿Probaste el modo Director?", "Sí, ordena bastante el trabajo.", "Y deja todo documentado.", "Eso me gusta."],
];

export const talkLines = (lastTask: string | null): readonly string[] =>
  lastTask && Math.random() < 0.5 ? [`Terminé «${lastTask}».`, "¡Bien ahí! ¿Costó?", "Un poco, pero quedó.", "Buenísimo."] : (TALKS[Math.floor(Math.random() * TALKS.length)] ?? TALKS[0] ?? []);

export const VISIT_LINES = ["¿Me das algo que hacer?", "Estoy libre, ¿te ayudo?", "¿Hay alguna tarea para mí?"];

export const pickOne = <Item>(items: readonly Item[]): Item | undefined => items[Math.floor(Math.random() * items.length)];

export interface IdlePlan {
  kind: IdleKind;
  spot: { left: number; top: number } | null;
  facing: CharacterFacing;
  startedAt: number;
  until: number;
  lines: readonly string[];
  /** In a pair (talking, ping-pong): 0 speaks first, 1 answers. */
  role: 0 | 1;
  partner: number | null;
  thing: WorldThing | null;
}
