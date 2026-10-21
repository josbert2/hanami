import { notify } from "@/components/notify/notify";
import { useAppearanceStore } from "../appearance-store";
import { liteModeChanges } from "./lite-mode-changes";

// The same switch as Ajustes → Apariencia → Movimiento, for the shortcut and the palette: says what it just did.
export const toggleLiteMode = () => {
  const { values, setAppearance } = useAppearanceStore.getState();
  const changes = liteModeChanges(values);
  setAppearance(changes);
  const isOn = changes.lite === "on";
  notify({ kind: "info", title: isOn ? "Modo lite prendido" : "Modo lite apagado", body: isOn ? "Sin animaciones, blur ni fondo animado." : "Todo volvió como estaba." });
};
