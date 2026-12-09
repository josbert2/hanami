import { savePref } from "@/utils/save-pref";
import { readStoredText } from "@/utils/read-stored-text";
import { CUSTOM_THEME_PREFIX, type CustomTheme, DEFAULT_KNOBS } from "./custom-themes";
import type { ClaudePluginTheme } from "@/components/settings/plugins/plugins-queries";

// Temas que traen los plugins de Claude Code prendidos (la sección `workspaces` de su plugin.json). Se pintan como un
// tema propio más: los mismos tokens sobre Grafito. Se guardan en este equipo para que index.html los pinte antes de
// cargar la app; si quitas el plugin, desaparecen la próxima vez que se lean.
export const PLUGIN_THEMES_STORAGE_KEY = "lens-ws-plugin-themes";
const PLUGIN_THEME_PREFIX = `${CUSTOM_THEME_PREFIX}plugin-`;

export interface PluginTheme extends CustomTheme {
  hint: string;
  plugin: string;
}

export const toPluginThemes = (themes: ClaudePluginTheme[]): PluginTheme[] =>
  themes.map((theme) => ({
    ...DEFAULT_KNOBS,
    id: `${PLUGIN_THEME_PREFIX}${theme.plugin}-${theme.id}`,
    name: theme.name,
    hint: theme.hint,
    plugin: theme.plugin,
    accent: theme.accent,
    overrides: theme.tokens,
  }));

export const readPluginThemes = (): PluginTheme[] => {
  try {
    const parsed: unknown = JSON.parse(readStoredText(PLUGIN_THEMES_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((theme): theme is PluginTheme => typeof theme?.id === "string" && theme.id.startsWith(PLUGIN_THEME_PREFIX)) : [];
  } catch {
    return [];
  }
};

export const savePluginThemes = (themes: PluginTheme[]) => savePref(PLUGIN_THEMES_STORAGE_KEY, themes);

// El orbe de la tarjeta: su superficie más clara sobre el fondo, como los temas de fábrica.
export const pluginThemeOrb = (theme: PluginTheme) => `radial-gradient(circle at 35% 30%, ${theme.overrides?.["--tab-on"] ?? "#444444"}, ${theme.overrides?.["--ground"] ?? "#141414"} 72%)`;
