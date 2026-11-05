import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useGoToView } from "@/hooks/use-go-to-view";
import { doopQuery } from "@/components/settings/integrations/doop-group";

const DEFAULT_WEB_URL = "http://localhost:4300";

// Diseño: Doop, the canvas where agents design with you (packages/doop), inside Workspaces.
// The agents reach it through the "doop" MCP once it is connected in Ajustes → Integraciones.
export const DoopView = () => {
  const status = useQuery(doopQuery);
  const goToView = useGoToView();
  const [frameKey, setFrameKey] = useState(0);
  const webUrl = status.data?.webUrl ?? DEFAULT_WEB_URL;
  const isConnected = Boolean(status.data?.connected);
  const isLive = Boolean(status.data?.reachable);

  return (
    <section className="copy-view" id="doop-view">
      <header className="cv-head">
        <div className="cv-title">
          <h1>Diseño</h1>
          <span className="cv-status" data-tone={isLive ? "ok" : "wait"}>
            <i />
            {isLive ? "Agentes conectados" : isConnected ? "Doop no responde" : "Agentes sin conectar"}
          </span>
        </div>
        <div className="cv-actions">
          {!isConnected && (
            <button type="button" className="cv-btn" title="Pega la agent key de Doop para que los agentes diseñen aquí" onClick={() => goToView("settings")}>
              Conectar agentes
            </button>
          )}
          <button type="button" className="cv-btn" title="Recargar Doop" onClick={() => setFrameKey((current) => current + 1)}>
            Recargar
          </button>
          <a className="cv-btn is-primary" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={webUrl} target="_blank" rel="noreferrer">
            Abrir aparte
          </a>
        </div>
      </header>
      <div className="cv-body">
        <iframe key={frameKey} src={webUrl} className="cv-frame" title="Doop" allow="clipboard-read; clipboard-write; fullscreen" />
      </div>
    </section>
  );
};
