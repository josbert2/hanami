import { bindingFor } from "./binding-for";

const MOD_LABEL = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";

// A shortcut the way the user reads it ("Ctrl+B", "⌘+Shift+O"), with Ajustes → Atajos applied, for tooltips.
export const bindingLabel = (actionId: string, defaultBinding: string) =>
  bindingFor(actionId, defaultBinding)
    .split("+")
    .map((part) => (part === "Mod" ? MOD_LABEL : part))
    .join("+");
