import { FEATURES } from "@legacy-ui/features/data.js";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const ALL_AREAS = "Todo";
const NEW_DATE_MARK = "4 oct";
const AREAS = [ALL_AREAS, ...new Set(FEATURES.map((feature) => feature.area))];

const shotUrl = (image: string) => `/features/img/${image}.jpg`;

// Novedades: the feature log inside Ajustes (same data as /features/), with its cropped screenshots and a zoom.
export const FeatureLog = () => {
  const [area, setArea] = useState(ALL_AREAS);
  const [missingShots, setMissingShots] = useState<ReadonlySet<string>>(new Set());
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const shown = FEATURES.filter((feature) => area === ALL_AREAS || feature.area === area);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setZoomUrl(null);
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div id="settings-features">
      <div className="features-filters">
        {AREAS.map((candidate) => (
          <button type="button" key={candidate} className="loader-family" data-feature-area={candidate} aria-selected={candidate === area} onClick={() => setArea(candidate)}>
            {candidate}
          </button>
        ))}
      </div>
      <div className="features-grid">
        {shown.map((feature) => (
          <article className="feature-card" key={`${feature.area}:${feature.title}`}>
            {feature.img ? (
              <button
                type="button"
                className={`feature-shot${missingShots.has(feature.img) ? " is-missing" : ""}`}
                data-feature-zoom={shotUrl(feature.img)}
                aria-label={`Ver captura de ${feature.title}`}
                onClick={() => feature.img && setZoomUrl(shotUrl(feature.img))}
              >
                {missingShots.has(feature.img) ? null : <img src={shotUrl(feature.img)} alt="" loading="lazy" onError={() => feature.img && setMissingShots((current) => new Set(current).add(feature.img ?? ""))} />}
              </button>
            ) : null}
            <div className="feature-body">
              <div className="feature-title">
                <b>{feature.title}</b>
                <span className={`feature-date${feature.date.includes(NEW_DATE_MARK) ? " is-new" : ""}`}>{feature.date}</span>
              </div>
              <p>{feature.desc}</p>
              {feature.how ? <p className="feature-how" dangerouslySetInnerHTML={{ __html: feature.how }}></p> : null}
              {feature.from ? <span className="feature-from">{`Idea de ${feature.from}`}</span> : null}
            </div>
          </article>
        ))}
      </div>
      {createPortal(
        <div className="feature-zoom" hidden={!zoomUrl} onClick={() => setZoomUrl(null)}>
          <img alt="" src={zoomUrl ?? undefined} />
        </div>,
        document.body,
      )}
    </div>
  );
};
