import { Mochi } from "@/components/mochi/mochi";
import { AFK_3D_TEMPLATE, AFK_WALLPAPER_TEMPLATE, AFK_BUBBLES, AFK_FLIES, AFK_MOCHI_SIZES_PX, AFK_STARS, AFK_WALK_LINES, AFK_WORKING_COLOR, MINUTE_MS, ONE_DECIMAL, PERCENT, TWO_DECIMALS } from "./afk-constants";
import type { AfkSettings } from "./afk-store";
import { afkClock } from "./utils/afk-clock";
import { afkWallpaperUrl } from "./utils/afk-wallpaper-url";
import { afkScatter } from "./utils/afk-scatter";

export interface AfkActivityItem {
  color: string;
  text: string;
  at?: string;
}

interface AfkScreenProps {
  settings: AfkSettings;
  since: number;
  now: number;
  activity: AfkActivityItem[];
  walkLine?: string;
  isWalkLineNew?: boolean;
}

const AfkMochi = ({ settings, sizePx, state = "sleeping" }: { settings: AfkSettings; sizePx: number; state?: string }) => (
  <Mochi className="afk-mochi" state={state} color={settings.mochiColor} sizePx={sizePx} resolutionPx={sizePx} />
);

const AfkZs = () => (
  <span className="afk-z">
    <i>z</i>
    <i>z</i>
    <i>z</i>
  </span>
);

const AfkPills = ({ activity }: { activity: AfkActivityItem[] }) =>
  activity.length ? (
    <div className="afk-pills">
      {activity.map((item, index) => (
        <span className="afk-pill" key={index}>
          <i style={{ background: item.color }}></i>
          {item.text}
        </span>
      ))}
    </div>
  ) : null;

// The legacy afkMarkup as JSX: what each template shows, for the real screen and the preview in Ajustes.
export const AfkScreen = ({ settings, since, now, activity, walkLine = AFK_WALK_LINES[0], isWalkLineNew = false }: AfkScreenProps) => {
  const message = settings.message.trim() || "Ausente";
  const minutes = Math.max(1, Math.round((now - since) / MINUTE_MS));
  const sinceText = `desde las ${afkClock(since)}`;
  const clock = afkClock(now);

  if (settings.template === "tarjeta") {
    return (
      <>
        <div className="afk-veil"></div>
        <div className="afk-card">
          <div className="afk-mochi-wrap">
            <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.tarjeta} />
            <AfkZs />
          </div>
          <span className="afk-status">
            <i></i>
            {`Ausente · ${minutes} min`}
          </span>
          <h2>{message}</h2>
          <p>Claude sigue trabajando; te aviso cuando necesite algo.</p>
          {activity.length ? (
            <div className="afk-summary">
              {activity.map((item, index) => (
                <div key={index}>
                  <i style={{ background: item.color }}></i>
                  <span>{item.text}</span>
                  {item.at ? <small>{item.at}</small> : null}
                </div>
              ))}
            </div>
          ) : null}
          <button type="button" className="afk-back primary" data-afk-exit="">
            Volver
          </button>
        </div>
      </>
    );
  }
  if (settings.template === "paseo") {
    const working = activity.filter((item) => item.color === AFK_WORKING_COLOR).length;
    return (
      <>
        <div className="afk-big">
          <b data-afk-clock="">{clock}</b>
          <span>{`${message} · desde las ${afkClock(since)}`}</span>
        </div>
        {working ? (
          <span className="afk-tag">
            <i></i>
            {working === 1 ? "1 sesión trabajando" : `${working} sesiones trabajando`}
          </span>
        ) : null}
        <div className="afk-floor"></div>
        <span className="afk-yarn"></span>
        <div className="afk-walker">
          <span className={`afk-bubble${isWalkLineNew ? " is-new" : ""}`} data-afk-line="" key={walkLine}>
            {walkLine}
          </span>
          <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.paseo} state="idle" />
        </div>
        <div className="afk-hint">Mueve el mouse para volver</div>
      </>
    );
  }
  if (settings.template === AFK_3D_TEMPLATE) {
    return (
      <>
        <canvas className="afk-3d-canvas" data-afk-3d="" aria-label="Mochi en 3D"></canvas>
        <div className="afk-3d-top">
          <b data-afk-clock="">{clock}</b>
          <span>{`${message} · ${sinceText}`}</span>
          <AfkPills activity={activity} />
        </div>
        <div className="afk-3d-zzz" data-afk-3d-zzz="">
          <i>z</i>
          <i>z</i>
          <i>z</i>
        </div>
        <div className="afk-3d-bubble" data-afk-3d-bubble=""></div>
        <div className="afk-3d-foot">
          <span>
            Toca a Mochi, arrástralo o acarícialo · <kbd>Esc</kbd> o cualquier tecla para volver
          </span>
          <button type="button" className="primary" data-afk-exit="">
            Volver
          </button>
        </div>
      </>
    );
  }
  // A live wallpaper (a video from the fondos folder) under a small glass panel in the corner.
  if (settings.template === AFK_WALLPAPER_TEMPLATE) {
    return (
      <>
        {settings.wallpaper ? (
          <video className="afk-video" src={afkWallpaperUrl(settings.wallpaper)} autoPlay muted loop playsInline aria-hidden="true"></video>
        ) : (
          <div className="afk-video is-empty">Elige un fondo en Ajustes → Modo ausente</div>
        )}
        <div className="afk-glass afk-wall-panel">
          <div className="afk-wall-top">
            <div className="afk-mochi-wrap">
              <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.fondo} />
              <AfkZs />
            </div>
            <b className="afk-glass-clock" data-afk-clock="">
              {clock}
            </b>
          </div>
          <h2>{message}</h2>
          <p>{`Ausente ${sinceText}`}</p>
          <AfkPills activity={activity} />
        </div>
        <div className="afk-hint">Toca cualquier tecla para volver</div>
      </>
    );
  }
  if (settings.template === "aurora") {
    return (
      <>
        <div className="afk-aurora">
          <i></i>
          <i></i>
          <i></i>
          <i></i>
        </div>
        <div className="afk-grain"></div>
        <div className="afk-glass">
          <div className="afk-mochi-wrap">
            <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.aurora} />
            <AfkZs />
          </div>
          <b className="afk-glass-clock" data-afk-clock="">
            {clock}
          </b>
          <h2>{message}</h2>
          <p>{`Ausente ${sinceText}`}</p>
          <AfkPills activity={activity} />
        </div>
        <div className="afk-hint">Toca cualquier tecla para volver</div>
      </>
    );
  }
  if (settings.template === "pecera") {
    return (
      <>
        <div className="afk-rays">
          <i></i>
          <i></i>
          <i></i>
        </div>
        <div className="afk-bubbles">
          {afkScatter(AFK_BUBBLES.count, AFK_BUBBLES.seed).map(({ x, y, index }) => {
            const sizePx = `${AFK_BUBBLES.sizeBasePx + Math.round(y * AFK_BUBBLES.sizeSpanPx)}px`;
            return (
              <i
                key={index}
                style={{
                  left: `${(x * PERCENT).toFixed(ONE_DECIMAL)}%`,
                  width: sizePx,
                  height: sizePx,
                  animationDuration: `${AFK_BUBBLES.durationBaseSeconds + y * AFK_BUBBLES.durationSpanSeconds}s`,
                  animationDelay: `-${(x * AFK_BUBBLES.delaySpanSeconds).toFixed(ONE_DECIMAL)}s`,
                }}
              ></i>
            );
          })}
        </div>
        <div className="afk-weeds">
          <i></i>
          <i></i>
          <i></i>
          <i></i>
          <i></i>
        </div>
        <div className="afk-center afk-float">
          <div className="afk-mochi-wrap">
            <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.pecera} />
          </div>
          <h2>{message}</h2>
          <p>
            {`Ausente ${sinceText} · `}
            <span data-afk-clock="">{clock}</span>
          </p>
          <AfkPills activity={activity} />
        </div>
        <div className="afk-hint">Toca cualquier tecla para volver</div>
      </>
    );
  }
  if (settings.template === "minimal") {
    const date = new Date(now).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
    return (
      <>
        <div className="afk-min">
          <b data-afk-clock="">{clock}</b>
          <span>{date}</span>
          <em>{`${message} · ${sinceText}`}</em>
          <AfkPills activity={activity} />
        </div>
        <div className="afk-min-mochi">
          <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.minimal} />
          <AfkZs />
        </div>
      </>
    );
  }
  return (
    <>
      <div className="afk-sky"></div>
      <div className="afk-band"></div>
      <div className="afk-stars">
        {afkScatter(AFK_STARS.count, AFK_STARS.seed).map(({ x, y, index }) => {
          const sizePx = `${index % AFK_STARS.bigEvery === 0 ? AFK_STARS.bigPx : index % AFK_STARS.mediumEvery === 0 ? AFK_STARS.mediumPx : AFK_STARS.smallPx}px`;
          return (
            <i
              key={index}
              style={{
                left: `${(x * PERCENT).toFixed(ONE_DECIMAL)}%`,
                top: `${(y * AFK_STARS.skyPercent).toFixed(ONE_DECIMAL)}%`,
                width: sizePx,
                height: sizePx,
                animationDelay: `${(y * AFK_STARS.delaySeconds).toFixed(TWO_DECIMALS)}s`,
              }}
            ></i>
          );
        })}
      </div>
      <span className="afk-shooting"></span>
      <span className="afk-shooting is-late"></span>
      <span className="afk-moon"></span>
      <div className="afk-hills">
        <i></i>
        <i></i>
        <i></i>
      </div>
      <div className="afk-flies">
        {afkScatter(AFK_FLIES.count, AFK_FLIES.seed).map(({ x, y, index }) => (
          <i
            key={index}
            style={{
              left: `${(AFK_FLIES.leftStartPercent + x * AFK_FLIES.leftSpanPercent).toFixed(ONE_DECIMAL)}%`,
              top: `${(AFK_FLIES.topStartPercent + y * AFK_FLIES.topSpanPercent).toFixed(ONE_DECIMAL)}%`,
              animationDelay: `-${(x * AFK_FLIES.delaySpanSeconds).toFixed(ONE_DECIMAL)}s`,
              animationDuration: `${AFK_FLIES.durationBaseSeconds + y * AFK_FLIES.durationSpanSeconds}s`,
            }}
          ></i>
        ))}
      </div>
      <div className="afk-clock" data-afk-clock="">
        {clock}
      </div>
      <div className="afk-center">
        <div className="afk-mochi-wrap">
          <AfkMochi settings={settings} sizePx={AFK_MOCHI_SIZES_PX.noche} />
          <AfkZs />
        </div>
        <h2>{message}</h2>
        <p>{`Ausente ${sinceText}`}</p>
        <AfkPills activity={activity} />
      </div>
      <div className="afk-hint">
        Toca cualquier tecla para volver · <kbd>Esc</kbd>
      </div>
    </>
  );
};
