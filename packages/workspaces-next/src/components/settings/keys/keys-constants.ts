import { SURFACE_KEYS, SURFACE_TITLES } from "@/components/side-panel/side-panel-constants";

export interface KeyAction {
  id: string;
  label: string;
  key: string;
}

export const SURFACE_ACTION_PREFIX = "surface:";

// Same list and order as the legacy KEY_ACTIONS: "Mod" is Ctrl, or Cmd on a Mac.
export const KEY_ACTIONS: KeyAction[] = [
  { id: "palette", label: "Paleta de comandos", key: "Mod+K" },
  { id: "stash", label: "Guardar o traer un borrador", key: "Mod+S" },
  { id: "newSession", label: "Nueva sesión", key: "Mod+Shift+O" },
  { id: "toggleDev", label: "Abrir o cerrar el panel lateral", key: "Mod+J" },
  { id: "lite", label: "Modo lite", key: "Alt+L" },
  ...Object.entries(SURFACE_KEYS).map(([key, surface]) => ({ id: `${SURFACE_ACTION_PREFIX}${surface}`, label: `Panel: ${SURFACE_TITLES[surface]}`, key: key.toUpperCase() })),
];

export const FIXED_SHORTCUTS: [string, string][] = [
  ["Enviar", "Enter"],
  ["Nueva línea", "Shift + Enter"],
  ["Comandos y skills", "/"],
  ["Archivos y apps", "@"],
  ["Encolar mientras Claude trabaja", "Enter"],
  ["Cerrar menús y paneles", "Esc"],
  ["Pedidos anteriores (composer vacío)", "↑ · ↓"],
  ["Buscar en Ajustes", "/"],
];

export const KEY_SEPARATORS = ["·", "+"];
