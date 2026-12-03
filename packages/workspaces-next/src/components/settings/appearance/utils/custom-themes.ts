import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";

// Themes you make in Ajustes → Temas → «Crear tema»: a few knobs become the same tokens the built-in palettes set
// (workspaces/ui/theme-palettes.css), on top of Grafito and only in the dark scheme. index.html applies the saved one
// before first paint with the same CSS this file builds.
export const CUSTOM_THEMES_STORAGE_KEY = "lens-ws-custom-themes";
export const CUSTOM_THEME_PREFIX = "custom-";
const STYLE_ELEMENT_ID = "lens-custom-theme";

export interface ThemeKnobs {
  hue: number;
  tint: number;
  depth: number;
  contrast: number;
  accent: string | null;
  // Colors picked by hand in the «Tema» view (token → #rrggbb), on top of the ones the knobs make.
  overrides?: Record<string, string>;
  // Colors for one element of the app (a selector and its properties), for what the tokens don't reach.
  rules?: ThemeRule[];
}

export interface ThemeRule {
  selector: string;
  props: Record<string, string>;
}

export interface CustomTheme extends ThemeKnobs {
  id: string;
  name: string;
  // «Guardar el actual» in Ajustes → Temas: a built-in theme (Vidrio, Medianoche…) with your accent and the rest of the
  // appearance, saved as they were. Picking it puts all three back; its knobs are unused.
  base?: string;
  accentId?: string;
  appearance?: Record<string, unknown>;
}

export const isSnapshotTheme = (theme: CustomTheme) => typeof theme.base === "string";

export const DEFAULT_KNOBS: ThemeKnobs = { hue: 250, tint: 30, depth: 30, contrast: 60, accent: null };

const MAX_SURFACE_CHROMA = 0.05;
const GROUND_DARKEST = 0.1;
const GROUND_LIGHTEST = 0.27;

const color = (lightness: number, chroma: number, hue: number) => `oklch(${lightness.toFixed(3)} ${chroma.toFixed(4)} ${hue.toFixed(1)})`;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
// Tokens that follow --raised unless picked on their own, like the generated ones do.
const FOLLOWS_RAISED = ["--card", "--glass", "--glass-strong"];

// Hand-picked colors over the generated ones. Only known tokens and plain hex get in (they come from synced prefs and
// end up inside a <style>); --glass-edge is drawn from --hairline-strong.
const withOverrides = (tokens: Record<string, string>, overrides: Record<string, string> | undefined) => {
  if (!overrides) return tokens;
  const picked = Object.entries(overrides).filter(([name, value]) => name in tokens && name !== "--glass-edge" && HEX_COLOR.test(value));
  if (picked.length === 0) return tokens;
  const result = { ...tokens };
  const raised = picked.find(([name]) => name === "--raised")?.[1];
  if (raised) for (const name of FOLLOWS_RAISED) result[name] = raised;
  for (const [name, value] of picked) result[name] = value;
  result["--glass-edge"] = `inset 0 0 0 1px ${result["--hairline-strong"]}`;
  return result;
};

// Surfaces climb from the ground in the same steps Grafito's palettes use; text keeps a little of the tint.
export const generatedTokens = ({ hue, tint, depth, contrast }: ThemeKnobs): Record<string, string> => {
  const chroma = (tint / 100) * MAX_SURFACE_CHROMA;
  const ground = GROUND_DARKEST + (depth / 100) * (GROUND_LIGHTEST - GROUND_DARKEST);
  const textChroma = chroma * 0.35;
  const spread = 0.85 + (contrast / 100) * 0.3;
  const surface = (step: number) => color(Math.min(0.6, ground + step * spread), chroma, hue);
  const text = (lightness: number) => color(Math.min(0.98, lightness), textChroma, hue);
  return {
    "--ground": surface(0),
    "--raised": surface(0.028),
    "--raised-2": surface(0.052),
    "--card": surface(0.028),
    "--card-flat": surface(0.018),
    "--tab-on": surface(0.068),
    "--hairline": surface(0.05),
    "--hairline-strong": surface(0.085),
    "--glass": surface(0.028),
    "--glass-strong": surface(0.028),
    "--glass-edge": `inset 0 0 0 1px ${surface(0.085)}`,
    "--ink": text(0.9 + contrast * 0.0007),
    "--ink-2": text(0.82 + contrast * 0.0007),
    "--dim": text(0.6 + contrast * 0.0012),
    "--dim-3": text(0.44 + contrast * 0.001),
  };
};

// The tokens a theme paints: the generated ones with your hand-picked colors on top.
export const themeTokens = (knobs: ThemeKnobs): Record<string, string> => withOverrides(generatedTokens(knobs), knobs.overrides);

// Tokens you can pick by hand (--glass-edge is derived, the accent lives in `accent`).
export const OVERRIDABLE_TOKENS = Object.keys(generatedTokens(DEFAULT_KNOBS)).filter((name) => name !== "--glass-edge");

// Black or white text on the accent, whichever reads (the built-in accents pair each with a near-black ink).
export const accentInk = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const luminance = 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
  return luminance > 0.45 ? "#111111" : "#ffffff";
};

const THEME_SCOPE = ':root[data-theme="grafito"][data-palette="custom"]:not([data-scheme="light"])';

// They come from synced prefs and end up inside a <style>: one plain selector each, no braces, semicolons or escapes.
const isSafeCssText = (text: unknown): text is string => typeof text === "string" && text.length <= 300 && !/[{}<;\\]/.test(text);

export const themeRulesCss = (rules: ThemeRule[] | undefined) =>
  (Array.isArray(rules) ? rules : []).flatMap((rule) => {
    if (!isSafeCssText(rule?.selector) || rule.selector.includes(",") || !rule.props) return [];
    const props = Object.entries(rule.props).filter(([name, value]) => /^-{0,2}[a-z][a-z-]*$/.test(name) && isSafeCssText(value));
    return props.length ? [`${THEME_SCOPE} ${rule.selector} { ${props.map(([name, value]) => `${name}: ${value} !important;`).join(" ")} }`] : [];
  });

export const themeCss = (knobs: ThemeKnobs) => {
  const tokens = themeTokens(knobs);
  const body = Object.entries(tokens).map(([name, value]) => `${name}: ${value};`);
  if (knobs.accent) body.push(`--accent: ${knobs.accent};`, `--accent-ink: ${accentInk(knobs.accent)};`);
  return [`${THEME_SCOPE} { ${body.join(" ")} }`, ...themeRulesCss(knobs.rules)].join("\n");
};

// The color a theme card shows for it: its ground with a lit spot of its hue, like the built-in orbs.
export const themeOrb = (knobs: ThemeKnobs) => {
  const chroma = Math.max(0.012, (knobs.tint / 100) * MAX_SURFACE_CHROMA * 1.8);
  return `radial-gradient(circle at 35% 30%, ${color(0.45, chroma, knobs.hue)}, ${themeTokens(knobs)["--ground"]} 72%)`;
};

export const readCustomThemes = (): CustomTheme[] => {
  try {
    const parsed: unknown = JSON.parse(readStoredText(CUSTOM_THEMES_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((theme): theme is CustomTheme => typeof theme?.id === "string" && typeof theme?.hue === "number") : [];
  } catch {
    return [];
  }
};

export const saveCustomThemes = (themes: CustomTheme[]) => savePref(CUSTOM_THEMES_STORAGE_KEY, themes);

export const isCustomTheme = (theme: string) => theme.startsWith(CUSTOM_THEME_PREFIX);

// Puts a theme's CSS on the page (or takes it off with null); the caller sets data-palette="custom".
export const paintCustomTheme = (knobs: ThemeKnobs | null) => {
  let style = document.getElementById(STYLE_ELEMENT_ID);
  if (!knobs) return void style?.remove();
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ELEMENT_ID;
    document.head.append(style);
  }
  style.textContent = themeCss(knobs);
};

export const randomKnobs = (): ThemeKnobs => ({
  hue: Math.round(Math.random() * 360),
  tint: 15 + Math.round(Math.random() * 55),
  depth: 10 + Math.round(Math.random() * 45),
  contrast: 40 + Math.round(Math.random() * 50),
  accent: null,
});
