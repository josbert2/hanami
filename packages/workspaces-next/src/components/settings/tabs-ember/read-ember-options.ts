import type { EmberValue } from "./tabs-ember-fields";

// The saved options (Ajustes → Pestañas), over the engine's defaults and the chosen preset.
export const readEmberOptions = (values: Record<string, string | number>): Record<string, EmberValue> => {
  const api = window.GlyphEmber;
  const preset = String(values.tabsEmber ?? "off");
  const base = api ? { ...api.BASE, ...(api.PRESETS[preset] ?? {}) } : {};
  try {
    const saved = JSON.parse(String(values.tabsEmberOptions || "{}")) as Record<string, EmberValue>;
    return { ...(base as Record<string, EmberValue>), ...saved };
  } catch {
    return base as Record<string, EmberValue>;
  }
};
