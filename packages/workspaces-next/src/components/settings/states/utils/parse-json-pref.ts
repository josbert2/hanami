// Ajustes → Estados keeps its maps (colors, loaders, Mochi by state) as JSON strings in the appearance prefs.
export const parseJsonPref = (text: unknown): Record<string, unknown> => {
  try {
    const value: unknown = typeof text === "string" ? JSON.parse(text || "{}") : {};
    return value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : {};
  } catch {
    return {};
  }
};
