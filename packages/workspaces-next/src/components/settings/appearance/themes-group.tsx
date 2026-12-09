import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import "@/styles/theme-generator.css";
import { useShallow } from "zustand/react/shallow";
import { useTemaStore } from "@/components/views/tema/tema-store";
import { useGoToView } from "@/hooks/use-go-to-view";
import { ACCENT_OPTIONS, THEME_CARDS, THEME_OPTIONS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { type AppearanceChanges, useAppearanceStore } from "./appearance-store";
import { claudePluginsQuery } from "@/components/settings/plugins/plugins-queries";
import { CUSTOM_THEME_PREFIX, type CustomTheme, DEFAULT_KNOBS, isSnapshotTheme, readCustomThemes, saveCustomThemes, themeOrb } from "./utils/custom-themes";
import { pluginThemeOrb, readPluginThemes, savePluginThemes, toPluginThemes } from "./utils/plugin-themes";

export const ThemesGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { theme, setTheme, accent, values } = useAppearanceStore(useShallow((state) => ({ theme: state.theme, setTheme: state.setTheme, accent: state.accent, values: state.values })));
  const [customThemes, setCustomThemes] = useState(readCustomThemes);
  const goToView = useGoToView();
  // Los temas de los plugins prendidos (Ajustes → Plugins). Mientras se leen, los que quedaron guardados en este equipo.
  const plugins = useQuery(claudePluginsQuery(null));
  const pluginThemes = plugins.data ? toPluginThemes(plugins.data.extras.themes) : readPluginThemes();
  const pluginThemesText = JSON.stringify(pluginThemes);
  // index.html y applyTheme los leen del almacenamiento: se guarda cada vez que cambia lo que traen los plugins.
  useEffect(() => {
    if (plugins.data) savePluginThemes(JSON.parse(pluginThemesText));
  }, [plugins.data, pluginThemesText]);
  const options = [
    ...THEME_OPTIONS,
    ...customThemes.filter((custom) => !isSnapshotTheme(custom)).map((custom) => ({ id: custom.id, label: custom.name, description: "Hecho por ti" })),
    ...pluginThemes.map((pluginTheme) => ({ id: pluginTheme.id, label: pluginTheme.name, description: `Del plugin ${pluginTheme.plugin}` })),
  ];
  const describeTheme = (value: string) => ({ description: options.find((option) => option.id === value)?.description });
  const remove = (custom: CustomTheme) => {
    const rest = customThemes.filter((candidate) => candidate.id !== custom.id);
    saveCustomThemes(rest);
    setCustomThemes(rest);
    if (theme === custom.id) setTheme("grafito");
  };
  // «Guardar el actual»: the built-in theme on screen, its accent and the appearance, as one more card.
  const saveCurrent = () => {
    const baseLabel = THEME_OPTIONS.find((option) => option.id === theme)?.label ?? theme;
    const accentLabel = ACCENT_OPTIONS.find((option) => option.id === accent)?.label ?? accent;
    const snapshot: CustomTheme = { ...DEFAULT_KNOBS, id: `${CUSTOM_THEME_PREFIX}${Date.now().toString(36)}`, name: `${baseLabel} ${accentLabel.toLowerCase()}`, base: theme, accentId: accent, appearance: { ...values } };
    const next = [...customThemes, snapshot];
    saveCustomThemes(next);
    setCustomThemes(next);
  };
  const pickSnapshot = (snapshot: CustomTheme) => {
    const store = useAppearanceStore.getState();
    store.setTheme(snapshot.base ?? "grafito");
    if (snapshot.accentId) store.setAccent(snapshot.accentId);
    if (snapshot.appearance) store.setAppearance(snapshot.appearance as AppearanceChanges);
  };
  const isSnapshotOn = (snapshot: CustomTheme) => snapshot.base === theme && snapshot.accentId === accent;
  // A theme you made is on screen, or a built-in one that is already saved: nothing new to save.
  const canSaveCurrent = !theme.startsWith(CUSTOM_THEME_PREFIX) && !customThemes.some((custom) => isSnapshotTheme(custom) && isSnapshotOn(custom));
  // Making or editing a theme happens over the real app (views/tema): back to the workspaces with the editor floating.
  const openEditor = (themeId: string | null) => {
    useTemaStore.getState().open(themeId);
    void goToView("workspaces");
  };

  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Temas</h2>
      <div className="theme-cards" id="theme-cards">
        {THEME_CARDS.map((card) => (
          <button key={card.id} type="button" className={card.id === theme ? "theme-card is-on" : "theme-card"} data-theme-pick={card.id} onClick={() => setTheme(card.id)}>
            <span className="theme-orbs">
              {card.orbs.map((orb) => (
                <i key={orb} style={{ background: orb }}></i>
              ))}
              {card.orbs.length === 1 ? <i className="is-accent"></i> : null}
            </span>
            <strong>{card.label}</strong>
            <span>{card.hint}</span>
          </button>
        ))}
        {customThemes.map((custom) => {
          const snapshotOrbs = isSnapshotTheme(custom) ? (THEME_CARDS.find((card) => card.id === custom.base)?.orbs ?? []) : null;
          const accentColor = isSnapshotTheme(custom) ? ACCENT_OPTIONS.find((option) => option.id === custom.accentId)?.color : custom.accent;
          const isOn = isSnapshotTheme(custom) ? isSnapshotOn(custom) : custom.id === theme;
          return (
            <div key={custom.id} className="theme-card-custom">
              <button type="button" className={isOn ? "theme-card is-on" : "theme-card"} data-theme-pick={custom.id} onClick={() => (isSnapshotTheme(custom) ? pickSnapshot(custom) : setTheme(custom.id))}>
                <span className="theme-orbs">
                  {snapshotOrbs ? snapshotOrbs.slice(0, 1).map((orb) => <i key={orb} style={{ background: orb }}></i>) : <i style={{ background: themeOrb(custom) }}></i>}
                  <i className="is-accent" style={accentColor ? { background: accentColor } : undefined}></i>
                </span>
                <strong>{custom.name}</strong>
                <span>{isSnapshotTheme(custom) ? "Guardado por ti" : "Hecho por ti"}</span>
              </button>
              <div className="theme-card-tools">
                {!isSnapshotTheme(custom) && (
                  <button type="button" aria-label={`Editar ${custom.name}`} data-tip="Editar" onClick={() => openEditor(custom.id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /></svg>
                  </button>
                )}
                <button type="button" aria-label={`Borrar ${custom.name}`} data-tip="Borrar" onClick={() => remove(custom)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                </button>
              </div>
            </div>
          );
        })}
        {pluginThemes.map((pluginTheme) => (
          <button key={pluginTheme.id} type="button" className={pluginTheme.id === theme ? "theme-card is-on" : "theme-card"} data-theme-pick={pluginTheme.id} onClick={() => setTheme(pluginTheme.id)}>
            <span className="theme-orbs">
              <i style={{ background: pluginThemeOrb(pluginTheme) }}></i>
              <i className="is-accent" style={pluginTheme.accent ? { background: pluginTheme.accent } : undefined}></i>
            </span>
            <strong>{pluginTheme.name}</strong>
            <span>{pluginTheme.hint || `Del plugin ${pluginTheme.plugin}`}</span>
          </button>
        ))}
        {canSaveCurrent && (
          <button type="button" className="theme-card theme-card-new" onClick={saveCurrent}>
            <span className="theme-orbs">
              <i>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h9l3 3v13H6zM9 4v5h6M9 20v-6h6v6" /></svg>
              </i>
            </span>
            <strong>Guardar el actual</strong>
            <span>Tema, acento y apariencia de ahora</span>
          </button>
        )}
        <button type="button" className="theme-card theme-card-new" onClick={() => openEditor(null)}>
          <span className="theme-orbs">
            <i>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </i>
          </span>
          <strong>Crear tema</strong>
          <span>Toca y cambia cada color</span>
        </button>
      </div>
      <AppearancePicker id="theme" title="Tema" isLabelHidden options={options} value={theme} describe={describeTheme} onChange={setTheme} />
    </section>
  );
};
