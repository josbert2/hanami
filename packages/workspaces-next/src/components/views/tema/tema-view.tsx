import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { applyTheme } from "@/components/settings/appearance/utils/apply-theme";
import {
  CUSTOM_THEME_PREFIX,
  type CustomTheme,
  DEFAULT_KNOBS,
  paintCustomTheme,
  randomKnobs,
  readCustomThemes,
  saveCustomThemes,
  themeCss,
  type ThemeKnobs,
  themeTokens,
} from "@/components/settings/appearance/utils/custom-themes";
import { readPaintedColors, toHex } from "./tema-colors";
import { type PickTarget, TemaPicker } from "./tema-picker";
import { useTouchPick } from "./tema-pick";
import { useTemaStore } from "./tema-store";
import { ACCENT_TOKEN, EDITABLE_TOKENS, tokenLabel } from "./tema-tokens";
import "@/styles/theme-generator.css";
import "@/styles/tema.css";

const DEFAULT_ACCENT_PICK = "#c6f432";

const SLIDERS: { key: "hue" | "tint" | "depth" | "contrast"; label: string; hint: string; max: number; format: (value: number) => string }[] = [
  { key: "hue", label: "Color", hint: "El tono de fondos y paneles.", max: 360, format: (value) => `${value}°` },
  { key: "tint", label: "Tinte", hint: "0 es gris puro.", max: 100, format: (value) => `${value}%` },
  { key: "depth", label: "Profundidad", hint: "Qué tan oscuro es el fondo.", max: 100, format: (value) => `${value}%` },
  { key: "contrast", label: "Contraste", hint: "Separación entre paneles y texto.", max: 100, format: (value) => `${value}%` },
];

interface Draft {
  editing: CustomTheme | null;
  name: string;
  knobs: ThemeKnobs;
  // Colors of the built-in theme you started from; the first knob you move hands them back to the generator.
  base: Record<string, string> | null;
}

const knobsOf = (theme: CustomTheme): ThemeKnobs => ({ hue: theme.hue, tint: theme.tint, depth: theme.depth, contrast: theme.contrast, accent: theme.accent, overrides: theme.overrides, rules: theme.rules });

// Editing one you made, a copy of the custom theme you have on, or the built-in palette on screen as hand-picked colors.
const startingDraft = (themeId: string | null): Draft => {
  const themes = readCustomThemes();
  const editing = themeId ? themes.find((theme) => theme.id === themeId) : undefined;
  if (editing) return { editing, name: editing.name, knobs: knobsOf(editing), base: null };
  const current = themes.find((theme) => theme.id === useAppearanceStore.getState().theme);
  if (current) return { editing: null, name: `${current.name} (copia)`, knobs: knobsOf(current), base: null };
  return { editing: null, name: "", knobs: DEFAULT_KNOBS, base: readPaintedColors() };
};

const withoutKey = (record: Record<string, string> | null | undefined, key: string) => Object.fromEntries(Object.entries(record ?? {}).filter(([name]) => name !== key));

// The theme editor floats over the real app: with «Tocar la app» on, pointing at any part of Workspaces outlines the
// theme color it uses and a click opens that color. Knobs regenerate the rest; the app previews it live and closing
// without saving puts your theme back.
export const TemaPanel = () => {
  const themeId = useTemaStore((state) => state.themeId);
  return <TemaEditor key={themeId ?? "new"} themeId={themeId} />;
};

const TemaEditor = ({ themeId }: { themeId: string | null }) => {
  const panelRef = useRef<HTMLElement>(null);
  const [isTouching, setTouching] = useState(true);
  const [draft] = useState(() => startingDraft(themeId));
  const [name, setName] = useState(draft.name);
  const [knobs, setKnobs] = useState<ThemeKnobs>(draft.knobs);
  const [base, setBase] = useState(draft.base);
  const [target, setTarget] = useState<PickTarget | null>(null);
  const isLight = document.documentElement.dataset.scheme === "light";

  // The theme as it paints: the base under your hand-picked colors.
  const effective = useMemo<ThemeKnobs>(() => ({ ...knobs, overrides: { ...base, ...knobs.overrides } }), [knobs, base]);
  const tokens = themeTokens(effective);
  const overrides = effective.overrides ?? {};
  const ignorePanel = useCallback(() => [panelRef.current], []);
  const pickZone = useCallback((token: string, x: number, y: number) => setTarget({ token, x, y }), []);
  const hovered = useTouchPick({ isOn: isTouching && !isLight, ignore: ignorePanel, onPick: pickZone });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = "grafito";
    root.dataset.palette = "custom";
    paintCustomTheme(effective);
  }, [effective]);
  // Leaving without saving: back to the theme you had (after saving, that is the new one).
  useEffect(() => () => applyTheme(useAppearanceStore.getState().theme), []);

  const colorOf = (token: string) => {
    if (token === ACCENT_TOKEN) return knobs.accent ?? toHex(getComputedStyle(document.documentElement).getPropertyValue(ACCENT_TOKEN)) ?? DEFAULT_ACCENT_PICK;
    return toHex(tokens[token] ?? "") ?? "#000000";
  };
  // Not the generated color: picked by hand, or still the one of the theme you started from.
  const isOverridden = (token: string) => (token === ACCENT_TOKEN ? Boolean(knobs.accent) : token in overrides);
  const isPickedByHand = (token: string) => (token === ACCENT_TOKEN ? Boolean(knobs.accent) : Boolean(knobs.overrides?.[token]));

  const moveKnob = (changes: Partial<ThemeKnobs>) => {
    setBase(null);
    setKnobs((current) => ({ ...current, ...changes }));
  };
  const pickColor = (token: string, hex: string) => {
    if (token === ACCENT_TOKEN) return setKnobs((current) => ({ ...current, accent: hex }));
    setKnobs((current) => ({ ...current, overrides: { ...current.overrides, [token]: hex } }));
  };
  const resetColor = (token: string) => {
    if (token === ACCENT_TOKEN) return setKnobs((current) => ({ ...current, accent: null }));
    setBase((current) => (current ? withoutKey(current, token) : current));
    setKnobs((current) => ({ ...current, overrides: withoutKey(current.overrides, token) }));
  };
  const resetAll = () => {
    setBase(null);
    setKnobs((current) => ({ ...current, accent: null, overrides: {} }));
  };

  const save = () => {
    const hasOverrides = Object.keys(overrides).length > 0;
    const theme: CustomTheme = {
      id: draft.editing?.id ?? `${CUSTOM_THEME_PREFIX}${Date.now().toString(36)}`,
      name: name.trim() || "Mi tema",
      hue: knobs.hue,
      tint: knobs.tint,
      depth: knobs.depth,
      contrast: knobs.contrast,
      accent: knobs.accent,
      ...(hasOverrides ? { overrides } : {}),
      ...(knobs.rules?.length ? { rules: knobs.rules } : {}),
    };
    const others = readCustomThemes().filter((candidate) => candidate.id !== theme.id);
    saveCustomThemes([...others, theme]);
    useAppearanceStore.getState().setTheme(theme.id);
    notify({ kind: "info", title: draft.editing ? "Cambios guardados" : "Tema guardado", body: theme.name });
    // Keep editing what you just saved.
    useTemaStore.getState().open(theme.id);
  };
  const copyCss = () =>
    navigator.clipboard.writeText(themeCss(effective)).then(
      () => notify({ kind: "info", title: "CSS del tema copiado" }),
      () => notify({ kind: "error", title: "No pude copiar el CSS" }),
    );

  const hasOwnColors = Object.keys(overrides).length > 0 || Boolean(knobs.accent);
  return (
    <>
      {hovered ? (
        <div className="tema-hover" style={{ left: hovered.rect.left, top: hovered.rect.top, width: hovered.rect.width, height: hovered.rect.height }} aria-hidden="true">
          <span>{tokenLabel(hovered.token)}</span>
        </div>
      ) : null}
        <aside ref={panelRef} className="tema-side tema-panel" aria-label="Editor del tema">
          <div className="tema-side-scroll">
            <div className="tema-panel-head">
              <h1>{draft.editing ? "Editar tema" : "Tema nuevo"}</h1>
              <button type="button" className="tema-panel-close" aria-label="Cerrar sin guardar" data-tip="Cerrar sin guardar" onClick={() => useTemaStore.getState().close()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <button type="button" className={isTouching ? "tema-touch is-on" : "tema-touch"} aria-pressed={isTouching} disabled={isLight} onClick={() => setTouching((value) => !value)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 7-6 2-2 6Z" /></svg>
              {isTouching ? "Tocando la app: haz click en cualquier parte" : "Tocar la app para elegir un color"}
            </button>
            <input className="settings-input" placeholder="Nombre del tema" aria-label="Nombre del tema" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
            {isLight ? <p className="tema-note">Estás en modo claro: los temas propios se aplican en oscuro.</p> : null}
            <div className="settings-card tema-knobs">
              {SLIDERS.map((slider) => (
                <div key={slider.key} className="settings-row is-stacked">
                  <SettingsRowText label={slider.label} hint={slider.hint} />
                  <div className={slider.key === "hue" ? "range-field theme-gen-hue" : "range-field"}>
                    <output htmlFor={`tema-${slider.key}`}>{slider.format(knobs[slider.key])}</output>
                    <RangeInput id={`tema-${slider.key}`} min={0} max={slider.max} step={1} value={knobs[slider.key]} onValue={(value) => moveKnob({ [slider.key]: value })} />
                  </div>
                </div>
              ))}
            </div>
            {base ? <p className="tema-note">Parte del tema actual. Al mover una perilla, los colores se generan de nuevo; los que elegiste a mano se quedan.</p> : null}
            <div className="tema-colors-head">
              <h2>Colores</h2>
              <button type="button" className="ghost" disabled={!hasOwnColors} onClick={resetAll}>
                Volver al generado
              </button>
            </div>
            <ul className="tema-tokens">
              {EDITABLE_TOKENS.map((token) => (
                <li key={token}>
                  <button
                    type="button"
                    className="tema-token"
                    aria-current={target?.token === token}
                    onClick={(event) => {
                      const row = event.currentTarget.getBoundingClientRect();
                      setTarget({ token, x: row.left, y: row.top, opener: event.currentTarget });
                    }}
                  >
                    <i style={{ background: token === ACCENT_TOKEN ? (knobs.accent ?? `var(${ACCENT_TOKEN})`) : tokens[token] }} />
                    <span className="tema-token-name">{tokenLabel(token)}</span>
                    {isPickedByHand(token) ? <span className="tema-token-tag">A mano</span> : null}
                    <code>{colorOf(token)}</code>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="tema-actions">
            <button type="button" className="ghost" onClick={() => moveKnob({ ...randomKnobs(), accent: knobs.accent, overrides: knobs.overrides })}>
              Al azar
            </button>
            <button type="button" className="ghost" onClick={() => void copyCss()}>
              Copiar CSS
            </button>
            <button type="button" className="ghost" onClick={() => useTemaStore.getState().close()}>
              Descartar
            </button>
            <button type="button" className="primary" onClick={save}>
              {draft.editing ? "Guardar cambios" : "Guardar tema"}
            </button>
          </div>
        </aside>
      <TemaPicker
        target={target}
        value={target ? colorOf(target.token) : "#000000"}
        isOverridden={target ? isOverridden(target.token) : false}
        onPick={(hex) => target && pickColor(target.token, hex)}
        onReset={() => target && resetColor(target.token)}
        onClose={() => setTarget(null)}
      />
    </>
  );
};
