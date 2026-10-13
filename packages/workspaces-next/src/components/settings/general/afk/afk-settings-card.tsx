import { MOCHI_3D_MATERIALS, MOCHI_3D_MODES, MOCHI_3D_PALETTES } from "@legacy-ui/afk-3d.js";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/api/client";
import { useShallow } from "zustand/react/shallow";
import { AppearancePicker } from "../../appearance/appearance-picker";
import { SwitchButton } from "../../appearance/switch-button";
import { AFK_3D_TEMPLATE, AFK_WALLPAPER_TEMPLATE, AFK_WALLPAPERS_QUERY_KEY, AFK_MESSAGE_MAX_LENGTH, AFK_MINUTE_OPTIONS, AFK_MOCHI_COLORS, AFK_PALETTES, AFK_TEMPLATES } from "./afk-constants";
import { AfkPreview } from "./afk-preview";
import { useAfkStore } from "./afk-store";
import { afkWallpaperPosterUrl, afkWallpaperUrl } from "./utils/afk-wallpaper-url";

interface Wallpaper {
  id: string;
  name: string;
  category: string;
}

interface WallpaperList {
  folder: string;
  videos: Wallpaper[];
}

const wallpaperLabel = (name: string) => name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");

// A wallpaper in the picker: its poster, and the video itself playing while the pointer is over it.
const WallpaperTile = ({ wallpaper, isChosen, onChoose }: { wallpaper: Wallpaper; isChosen: boolean; onChoose: () => void }) => {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <button type="button" role="radio" aria-checked={isChosen} className="afk-wall-tile" onClick={onChoose} onPointerEnter={() => setIsHovered(true)} onPointerLeave={() => setIsHovered(false)}>
      <span className="afk-wall-thumb" style={{ backgroundImage: `url("${afkWallpaperPosterUrl(wallpaper.id)}")` }}>
        {isHovered ? <video src={afkWallpaperUrl(wallpaper.id)} autoPlay muted loop playsInline aria-hidden="true"></video> : null}
        {/60\s*fps/i.test(wallpaper.name) ? <i className="afk-wall-badge">60 fps</i> : null}
      </span>
      {wallpaperLabel(wallpaper.name)}
    </button>
  );
};

const MINUTE_OPTIONS = AFK_MINUTE_OPTIONS.map((minutes) => ({ id: String(minutes), label: `${minutes} min` }));

const SettingsText = ({ label, hint }: { label: string; hint: string }) => (
  <div>
    <div className="settings-label">{label}</div>
    <div className="settings-hint">{hint}</div>
  </div>
);

// Ajustes → General → Modo ausente: on/off, after how long, template (with a live preview), palette or the 3D scene's
// material, background and colors, Mochi's color, the message and the activity summary.
export const AfkSettingsCard = () => {
  const { settings, save, saveThree, enter } = useAfkStore(useShallow((state) => ({ settings: state.settings, save: state.save, saveThree: state.saveThree, enter: state.enter })));
  const [didPreviewFail3d, setDidPreviewFail3d] = useState(false);
  const is3d = settings.template === AFK_3D_TEMPLATE;
  const isWallpaper = settings.template === AFK_WALLPAPER_TEMPLATE;
  const three = settings.three;
  const wallpapers = useQuery({ queryKey: AFK_WALLPAPERS_QUERY_KEY, queryFn: () => apiRequest<WallpaperList>("/afk/fondos"), enabled: isWallpaper });
  const videos = wallpapers.data?.videos ?? [];
  const categories = [...new Set(videos.map((video) => video.category))];
  // The wallpaper template with none chosen (or one that was deleted) takes the first in the folder.
  useEffect(() => {
    const [first] = videos;
    if (isWallpaper && first && !videos.some((video) => video.id === settings.wallpaper)) save({ wallpaper: first.id });
  }, [isWallpaper, videos, settings.wallpaper, save]);

  return (
    <div className="settings-card afk-settings" id="afk-settings">
      <div className="afk-settings-grid">
        <div className="afk-settings-rows">
          <div className="settings-row">
            <SettingsText label="Activar modo ausente" hint="Mochi se duerme cuando no tocas nada. Cualquier tecla te devuelve." />
            <SwitchButton id="afk-enabled" label="Activar modo ausente" isOn={settings.enabled} onToggle={() => save({ enabled: !settings.enabled })} />
          </div>
          <div className="settings-row">
            <SettingsText label="Entrar después de" hint="Sin teclado ni mouse." />
            <AppearancePicker id="afk-minutes" title="Entrar después de" srLabel="Entrar después de" options={MINUTE_OPTIONS} value={String(settings.minutes)} onChange={(value) => save({ minutes: Number(value) })} />
          </div>
          <div className="settings-row">
            <SettingsText label="Plantilla" hint="Cómo se ve la pantalla." />
          </div>
          <div className="afk-template-grid" id="afk-template-grid" role="radiogroup" aria-label="Plantilla">
            {Object.entries(AFK_TEMPLATES).map(([id, label]) => (
              <button
                type="button"
                key={id}
                role="radio"
                className="afk-thumb"
                data-afk-template={id}
                aria-checked={id === settings.template}
                onClick={() => {
                  setDidPreviewFail3d(false);
                  save({ template: id });
                }}
              >
                <span className="afk-thumb-art" data-art={id} style={id === AFK_WALLPAPER_TEMPLATE && settings.wallpaper ? { backgroundImage: `url("${afkWallpaperPosterUrl(settings.wallpaper)}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
                  <i></i>
                </span>
                {label}
              </button>
            ))}
          </div>
          <div className="afk-wall-picker" id="afk-wallpaper-row" hidden={!isWallpaper}>
            <SettingsText label="Fondo" hint={wallpapers.data ? `Cada carpeta en ${wallpapers.data.folder} es una categoría.` : "Videos de la carpeta de fondos."} />
            {categories.map((category) => (
              <div className="afk-wall-category" key={category}>
                <span className="afk-wall-category-name">{category}</span>
                <div className="afk-wall-grid" role="radiogroup" aria-label={`Fondos de ${category}`}>
                  {videos
                    .filter((video) => video.category === category)
                    .map((video) => (
                      <WallpaperTile key={video.id} wallpaper={video} isChosen={video.id === settings.wallpaper} onChoose={() => save({ wallpaper: video.id })} />
                    ))}
                </div>
              </div>
            ))}
            {!videos.length ? <span className="settings-hint">{wallpapers.isLoading ? "Buscando…" : "La carpeta está vacía: suelta ahí un .mp4 o .webm."}</span> : null}
          </div>
          <div className="settings-row" id="afk-palette-row" hidden={is3d || isWallpaper}>
            <SettingsText label="Paleta" hint="Los colores del fondo." />
            <div className="afk-palettes" id="afk-palettes" role="radiogroup" aria-label="Paleta">
              {Object.entries(AFK_PALETTES).map(([id, label]) => (
                <button type="button" key={id} role="radio" className="afk-palette" data-afk-palette={id} aria-checked={id === settings.palette} title={label} aria-label={label} onClick={() => save({ palette: id })}>
                  <i data-palette={id}></i>
                </button>
              ))}
            </div>
          </div>
          <div className="afk-3d-options" id="afk-3d-options" hidden={!is3d}>
            <div className="settings-row">
              <SettingsText label="Material" hint="De qué está hecho Mochi." />
              <div className="afk-3d-chips" id="afk-3d-materials" role="radiogroup" aria-label="Material">
                {Object.entries(MOCHI_3D_MATERIALS).map(([id, label]) => (
                  <button type="button" key={id} role="radio" className="afk-3d-chip" data-afk3d-material={id} aria-checked={id === three.material} onClick={() => saveThree({ material: id })}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsText label="Fondo" hint="El tipo de gradiente que se mueve detrás." />
              <div className="afk-3d-chips is-wrap" id="afk-3d-modes" role="radiogroup" aria-label="Fondo">
                {MOCHI_3D_MODES.map((label, index) => (
                  <button type="button" key={label} role="radio" className="afk-3d-chip" data-afk3d-mode={index} aria-checked={index === Number(three.mode)} onClick={() => saveThree({ mode: index })}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsText label="Colores del fondo" hint="Mochi también los refleja." />
              <div className="afk-3d-palettes" id="afk-3d-palettes" role="radiogroup" aria-label="Colores del fondo">
                {Object.entries(MOCHI_3D_PALETTES).map(([id, palette]) => (
                  <button
                    type="button"
                    key={id}
                    role="radio"
                    className="afk-3d-palette"
                    data-afk3d-palette={id}
                    aria-checked={id === three.palette}
                    title={palette.label}
                    aria-label={palette.label}
                    style={{ "--g": `linear-gradient(135deg, ${palette.c[1]}, ${palette.c[2]} 55%, ${palette.c[3]})` }}
                    onClick={() => saveThree({ palette: id })}
                  ></button>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsText label="Grano" hint="Textura de película sobre el fondo." />
              <input className="afk-3d-range" type="range" id="afk-3d-grain" min="0" max="1" step="0.05" aria-label="Grano" value={three.grain} onChange={(event) => saveThree({ grain: Number(event.target.value) })} />
            </div>
            <div className="settings-row">
              <SettingsText label="Movimiento del fondo" hint="Más lento cuesta menos." />
              <input className="afk-3d-range" type="range" id="afk-3d-speed" min="0" max="3" step="0.1" aria-label="Movimiento del fondo" value={three.speed} onChange={(event) => saveThree({ speed: Number(event.target.value) })} />
            </div>
          </div>
          <div className="settings-row">
            <SettingsText label="Color de Mochi" hint="Solo en la pantalla de ausente." />
            <div className="afk-mochi-colors" id="afk-mochi-colors" role="radiogroup" aria-label="Color de Mochi">
              {AFK_MOCHI_COLORS.map(([color, label]) => (
                <button
                  type="button"
                  key={label}
                  role="radio"
                  className="afk-swatch"
                  data-afk-mochi={color}
                  aria-checked={color === settings.mochiColor}
                  title={label}
                  aria-label={`Mochi ${label.toLowerCase()}`}
                  style={color ? { "--swatch": color } : undefined}
                  onClick={() => save({ mochiColor: color })}
                ></button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <SettingsText label="Mensaje" hint="Lo que dice la pantalla." />
            <input className="afk-message" id="afk-message" maxLength={AFK_MESSAGE_MAX_LENGTH} placeholder="Fui por un café" autoComplete="off" value={settings.message} onChange={(event) => save({ message: event.target.value.slice(0, AFK_MESSAGE_MAX_LENGTH) })} />
          </div>
          <div className="settings-row">
            <SettingsText label="Mostrar lo que sigue corriendo" hint="Sesiones trabajando, lo que terminó y lo que te espera." />
            <SwitchButton id="afk-showRuns" label="Mostrar lo que sigue corriendo" isOn={settings.showRuns} onToggle={() => save({ showRuns: !settings.showRuns })} />
          </div>
          <div className="settings-row">
            <SettingsText label="Entrar ahora" hint="Para irte sin esperar." />
            <kbd>Alt A</kbd>
          </div>
        </div>
        <div className="afk-preview-box">
          <div className="settings-label">Vista previa</div>
          <AfkPreview settings={settings} didFail3d={didPreviewFail3d} onFail3d={() => setDidPreviewFail3d(true)} />
          <button
            type="button"
            className="settings-button"
            id="afk-try"
            onClick={(event) => {
              event.stopPropagation();
              window.setTimeout(() => enter(true), 0);
            }}
          >
            Probar ahora
          </button>
        </div>
      </div>
    </div>
  );
};
