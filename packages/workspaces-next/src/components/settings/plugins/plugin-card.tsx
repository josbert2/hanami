import { useState } from "react";
import type { Plugin, PluginArt, PluginCategory, PluginExecution } from "./plugins-queries";

export const CATEGORY_LABELS: Record<PluginCategory, string> = {
  themes: "Temas",
  icons: "Íconos",
  languages: "Idiomas",
  commands: "Comandos",
  panels: "Paneles",
  integrations: "Integraciones",
};

// Qué puede hacer cada nivel, en la tarjeta y al revisarlo (los mismos niveles que Orca).
const ACCESS: Record<PluginExecution, { badge: string | null; review: string }> = {
  data: { badge: null, review: "" },
  "sandboxed-ui": { badge: "Panel aislado", review: "Abre un panel propio, aislado del resto de la app y sin acceso a la red." },
  "trusted-worker": { badge: "Acceso completo", review: "Corre código con tus permisos: puede leer y escribir archivos y usar la red." },
};

const installsLabel = (installs: number) =>
  `${installs >= 1000 ? `${(installs / 1000).toLocaleString("es", { maximumFractionDigits: 1 })} mil` : installs} instalaciones`;

const FILE_ICONS = [
  ["JS", "#f7df1e"], ["TS", "#3178c6"], ["⚛", "#61dafb"], ["</>", "#e34c26"], ["#", "#264de4"], ["N", "#8cc84b"],
  ["PHP", "#ff4f64"], ["npm", "#cb3837"], ["{ }", "#ffca28"], ["MD", "#4caf50"], [".env", "#90a4ae"], ["CSS", "#ab47bc"],
];

// Miniatura de la tarjeta, dibujada con CSS: el catálogo todavía no trae capturas.
const PluginArtwork = ({ art }: { art: PluginArt }) => {
  const [base, ...accents] = art.colors;
  if (art.kind === "window") {
    return (
      <div className="plg-art" style={{ background: base }}>
        <div className="plg-win">
          <div className="plg-win-side">{accents.slice(0, 3).map((color, index) => <i key={index} style={{ background: color, width: `${80 - index * 15}%`, opacity: 0.5 }} />)}</div>
          <div className="plg-win-main">{accents.map((color, index) => <i key={index} style={{ background: color, width: `${40 + ((index * 17) % 40)}%` }} />)}</div>
        </div>
      </div>
    );
  }
  if (art.kind === "icons") {
    const isMono = base !== "#181818";
    return (
      <div className="plg-art" style={{ background: base }}>
        <div className="plg-icons">{FILE_ICONS.map(([label, color]) => <span key={label} style={isMono ? undefined : { background: color, color: "#111" }}>{label}</span>)}</div>
      </div>
    );
  }
  if (art.kind === "sketch") {
    return (
      <div className="plg-art" style={{ background: base }}>
        <svg viewBox="0 0 220 138" width="100%" height="100%" fill="none" stroke="#333" strokeWidth="1.3" aria-hidden="true">
          <rect x="14" y="58" width="44" height="22" rx="4" fill="#a5d8ff" />
          <rect x="84" y="58" width="44" height="22" rx="4" fill="#ffec99" />
          <rect x="152" y="34" width="50" height="20" rx="4" fill="#b2f2bb" />
          <rect x="152" y="86" width="50" height="20" rx="4" fill="#b2f2bb" />
          <path d="M58 69h26M128 66l24-20M128 72l24 22" />
        </svg>
      </div>
    );
  }
  if (art.kind === "terminal") {
    return (
      <div className="plg-art" style={{ background: base }}>
        <div className="plg-term"><div><b>›</b> {art.text}</div><div>build ok · 42 s</div><div><b>✓</b> listo</div></div>
      </div>
    );
  }
  return (
    <div className="plg-art plg-art-text" style={{ background: base }}>
      <span>{art.text}</span>
    </div>
  );
};

const VerifiedMark = () => (
  <svg className="plg-verified" width="14" height="14" viewBox="0 0 24 24" aria-label="Oficial">
    <path fill="currentColor" d="M12 2l2.4 2.1 3.2-.3.8 3.1 2.8 1.6-1.1 3 1.1 3-2.8 1.6-.8 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.8-3.1-2.8-1.6 1.1-3-1.1-3 2.8-1.6.8-3.1 3.2.3z" />
    <path d="m8.5 12 2.5 2.5 4.5-5" stroke="var(--card, #202020)" strokeWidth="2" fill="none" />
  </svg>
);

const Badges = ({ plugin }: { plugin: Plugin }) => {
  const access = ACCESS[plugin.execution].badge;
  return (
    <div className="plg-badges">
      <span className="plg-badge">{CATEGORY_LABELS[plugin.category]}</span>
      {access ? <span className={`plg-badge${plugin.execution === "trusted-worker" ? " is-warn" : ""}`}>{access}</span> : null}
    </div>
  );
};

interface PluginActionsProps {
  plugin: Plugin;
  isBusy: boolean;
  onInstall: (plugin: Plugin, reviewed: boolean) => void;
}

export const PluginCard = ({ plugin, isBusy, onInstall }: PluginActionsProps) => {
  const [isReviewing, setIsReviewing] = useState(false);

  return (
    <article className="plg-card">
      <PluginArtwork art={plugin.art} />
      <div className="plg-card-body">
        <div className="plg-name">{plugin.name}{plugin.official ? <VerifiedMark /> : null}</div>
        <div className="plg-meta">{plugin.publisher} · {installsLabel(plugin.installs)}</div>
        {isReviewing ? (
          <p className="plg-review">{ACCESS[plugin.execution].review}</p>
        ) : (
          <>
            <p className="plg-desc">{plugin.description}</p>
            <Badges plugin={plugin} />
          </>
        )}
        <div className="plg-card-foot">
          {plugin.installed ? (
            <span className="plg-installed">Instalado</span>
          ) : isReviewing ? (
            <>
              <button type="button" className="settings-button is-ghost" onClick={() => setIsReviewing(false)}>Cancelar</button>
              <button type="button" className="settings-button is-primary" disabled={isBusy} onClick={() => onInstall(plugin, true)}>Instalar igual</button>
            </>
          ) : (
            <button type="button" className="settings-button" disabled={isBusy} onClick={() => (plugin.needsReview ? setIsReviewing(true) : onInstall(plugin, false))}>
              {plugin.needsReview ? "Revisar e instalar" : "Instalar"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

interface PluginRowProps extends PluginActionsProps {
  onToggle: (plugin: Plugin) => void;
  onUninstall: (plugin: Plugin) => void;
}

export const PluginRow = ({ plugin, isBusy, onInstall, onToggle, onUninstall }: PluginRowProps) => {
  const [isReviewing, setIsReviewing] = useState(false);

  return (
    <div className="settings-row plg-row">
      <span className="plg-row-swatch" style={{ background: plugin.art.colors[0] }}>
        <i style={{ background: plugin.art.colors[3] ?? plugin.art.colors[1] ?? "var(--dim)" }} />
      </span>
      <div className="plg-row-text">
        <div className="settings-label plg-name">{plugin.name}{plugin.official ? <VerifiedMark /> : null}</div>
        <div className="settings-hint plg-row-desc">{isReviewing ? ACCESS[plugin.execution].review : plugin.description}</div>
      </div>
      <div className="plg-row-side">
        {plugin.installed ? (
          <>
            <span className="plg-badge">{CATEGORY_LABELS[plugin.category]}</span>
            <span className="settings-hint">v{plugin.installed.version}</span>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={plugin.installed.enabled}
              aria-label={`${plugin.installed.enabled ? "Apagar" : "Prender"} ${plugin.name}`}
              disabled={isBusy}
              onClick={() => onToggle(plugin)}
            >
              <i />
            </button>
            <button type="button" className="settings-button is-quiet" disabled={isBusy} onClick={() => onUninstall(plugin)}>Quitar</button>
          </>
        ) : isReviewing ? (
          <>
            <button type="button" className="settings-button is-ghost" onClick={() => setIsReviewing(false)}>Cancelar</button>
            <button type="button" className="settings-button is-primary" disabled={isBusy} onClick={() => onInstall(plugin, true)}>Instalar igual</button>
          </>
        ) : (
          <>
            <span className="settings-hint">{installsLabel(plugin.installs).replace(" instalaciones", "")}</span>
            <button type="button" className="settings-button" disabled={isBusy} onClick={() => (plugin.needsReview ? setIsReviewing(true) : onInstall(plugin, false))}>
              {plugin.needsReview ? "Revisar e instalar" : "Instalar"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
