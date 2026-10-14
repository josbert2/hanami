import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { apiRequest } from "@/api/client";
import { DIFF_OPTIONS, GLASS_MODES, NAV_STYLES, TABS_EMBER_OPTIONS, PINNED_ASK_MODES, UNREAD_MODES } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { appearanceNumber, appearanceText, useAppearanceStore } from "./appearance-store";
import { PressedOptions } from "./pressed-options";
import { RangeInput } from "./range-input";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";

const describeDiff = (value: string) => ({ description: value === "colorblind" ? "Para daltonismo rojo-verde" : "El clásico de GitHub" });

export const InterfaceGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const contrast = appearanceNumber(values, "contrast");
  const glass = appearanceNumber(values, "glass");
  const glassMode = appearanceText(values, "glassMode") || "off";
  const glassTint = appearanceNumber(values, "glassTint");
  const wallpapers = useQuery({
    queryKey: ["afk", "fondos"],
    queryFn: () => apiRequest<{ videos: { id: string; name: string; category: string }[] }>("/afk/fondos"),
    enabled: glassMode === "video",
  });
  const videoOptions = (wallpapers.data?.videos ?? []).map((video) => ({ id: video.id, label: `${video.category} · ${video.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ")}` }));
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Interfaz</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Contraste" hint="Ajusta el contraste de colores y bordes en toda la interfaz." />
          <div className="range-field">
            <output id="out-contrast">{`${contrast}%`}</output>
            <RangeInput id="pref-contrast" min={50} max={200} step={5} value={contrast} onValue={(value) => setAppearance({ contrast: value })} />
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Opacidad del vidrio" hint="Más alto: menús, diálogos y el cuadro de mensaje más sólidos." />
          <div className="range-field">
            <output id="out-glass">{`${glass}%`}</output>
            <RangeInput id="pref-glass" min={40} max={100} step={5} value={glass} onValue={(value) => setAppearance({ glass: value })} />
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Modo vidrio" hint="Detrás de toda la app, desenfocado: tu fondo de escritorio o un fondo animado (los del modo ausente). La interfaz se vuelve translúcida encima." />
          <PressedOptions label="Modo vidrio" dataKey="data-glass-mode" options={GLASS_MODES} value={glassMode} onPick={(value) => setAppearance({ glassMode: value })} />
        </div>
        {glassMode === "video" ? (
          <div className="settings-row">
            <SettingsRowText label="Fondo animado" hint="Se pausa cuando la ventana no se ve." />
            {videoOptions.length ? (
              <AppearancePicker id="pref-glass-video" title="Fondo animado" srLabel="Fondo animado" options={videoOptions} value={appearanceText(values, "glassVideo") || videoOptions[0]?.id || ""} onChange={(value) => setAppearance({ glassVideo: value })} />
            ) : (
              <span className="settings-hint">{wallpapers.isLoading ? "Buscando…" : "No hay fondos: ponlos en Ajustes → Modo ausente"}</span>
            )}
          </div>
        ) : null}
        {glassMode !== "off" ? (
          <div className="settings-row">
            <SettingsRowText label="Tinte del vidrio" hint="Más alto: la interfaz más oscura y el fondo más tenue." />
            <div className="range-field">
              <output id="out-glass-tint">{`${glassTint}%`}</output>
              <RangeInput id="pref-glass-tint" min={30} max={90} step={2} value={glassTint} onValue={(value) => setAppearance({ glassTint: value })} />
            </div>
          </div>
        ) : null}
        <div className="settings-row">
          <SettingsRowText label="Fondo de las pestañas" hint="Glyph Ember detrás de las pestañas de sesión: glifos animados en el estilo que elijas." />
          <AppearancePicker id="pref-tabs-ember" title="Fondo de las pestañas" srLabel="Fondo de las pestañas" options={TABS_EMBER_OPTIONS} value={appearanceText(values, "tabsEmber") || "off"} onChange={(value) => setAppearance({ tabsEmber: value })} />
        </div>
        {(appearanceText(values, "tabsEmber") || "off") !== "off" ? (
          <div className="settings-row">
            <SettingsRowText label="Fondo de las pestañas quieto" hint="Un solo cuadro, sin animación." />
            <SwitchButton id="pref-tabs-ember-still" label="Fondo de las pestañas quieto" isOn={appearanceText(values, "tabsEmberStill") === "on"} onToggle={() => setAppearance({ tabsEmberStill: appearanceText(values, "tabsEmberStill") === "on" ? "off" : "on" })} />
          </div>
        ) : null}
        <div className="settings-row">
          <SettingsRowText label="Colores del diff" hint="Cómo se marcan las líneas agregadas y quitadas." />
          <AppearancePicker id="pref-diff" title="Colores del diff" srLabel="Colores del diff" options={DIFF_OPTIONS} value={appearanceText(values, "diff")} describe={describeDiff} onChange={(value) => setAppearance({ diff: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Respuestas nuevas" hint="Cómo se marcan las sesiones con una respuesta que no viste: cada sesión y un número en su workspace, solo un punto en el workspace, o nada." />
          <PressedOptions label="Respuestas nuevas" dataKey="data-unread-mode" options={UNREAD_MODES} value={appearanceText(values, "unreadMode")} onPick={(value) => setAppearance({ unreadMode: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Mensaje fijado" hint="Cuando tu último mensaje queda fuera de vista, arriba aparece lo que pediste en pocas palabras y cómo va Claude con sus tareas. Un clic te lleva al mensaje." />
          <PressedOptions label="Mensaje fijado" dataKey="data-pinned-ask" options={PINNED_ASK_MODES} value={appearanceText(values, "pinnedAsk")} onPick={(value) => setAppearance({ pinnedAsk: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Navegación" hint="Barra lateral: los workspaces son la navegación, cuatro secciones abajo y todas en Ctrl K. Rail de iconos: todas las secciones en la columna de la izquierda." />
          <PressedOptions label="Navegación" dataKey="data-nav-style" options={NAV_STYLES} value={appearanceText(values, "navStyle")} onPick={(value) => setAppearance({ navStyle: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Pestañas de sesiones" hint="Las sesiones que abres quedan como pestañas arriba, estilo Chrome, aunque sean de otro workspace." />
          <SwitchButton id="pref-sessionTabs" label="Pestañas de sesiones" isOn={values.sessionTabs === "on"} onToggle={() => setAppearance({ sessionTabs: values.sessionTabs === "on" ? "off" : "on" })} />
        </div>
        {values.sessionTabs === "on" ? (
          <div className="settings-row">
            <SettingsRowText label="Barra lateral angosta con pestañas" hint="Con las pestañas activas, la barra de workspaces se achica y muestra solo sus Mochis; el nombre sale al pasar el mouse." />
            <SwitchButton id="pref-sidebarMini" label="Barra lateral angosta con pestañas" isOn={values.sidebarMini !== "off"} onToggle={() => setAppearance({ sidebarMini: values.sidebarMini === "off" ? "on" : "off" })} />
          </div>
        ) : null}
        <div className="settings-row">
          <SettingsRowText label="Ocultar la barra lateral" hint="También con Ctrl+B o el botón de la barra en el encabezado de la conversación." />
          <SwitchButton id="pref-sidebarHidden" label="Ocultar la barra lateral" isOn={values.sidebarHidden === "on"} onToggle={() => setAppearance({ sidebarHidden: values.sidebarHidden === "on" ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Línea de tiempo de la conversación" hint="Marcas de tus mensajes a la izquierda; aparece al pasar el mouse por la conversación." />
          <SwitchButton id="pref-minimap" label="Línea de tiempo de la conversación" isOn={values.minimap !== "off"} onToggle={() => setAppearance({ minimap: values.minimap === "off" ? "on" : "off" })} />
        </div>
      </div>
    </section>
  );
};
