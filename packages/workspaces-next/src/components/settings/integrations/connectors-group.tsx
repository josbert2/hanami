import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { SwitchButton } from "../appearance/switch-button";
import { serverSettingsQuery } from "../general/general-queries";
import { useSaveServerSettings } from "../general/use-save-server-settings";

interface Connector {
  name: string;
  status: string | null;
  source: string;
  enabled: boolean;
}

interface ConnectorsGroupProps {
  isSectionShown: (key: string) => boolean;
}

const connectorsQuery = queryOptions({ queryKey: ["connectors"], queryFn: ({ signal }) => apiRequest<Connector[]>("/connectors", { signal }).catch((): Connector[] => []) });

const STATUS_LABELS: Record<string, string> = {
  connected: "Conectado la última vez",
  "needs-auth": "Pide iniciar sesión",
  failed: "No pudo conectar la última vez",
  pending: "Visto al arrancar una sesión",
  disabled: "Apagado en Claude Code",
};

export const ConnectorsGroup = ({ isSectionShown }: ConnectorsGroupProps) => {
  const connectors = useQuery(connectorsQuery);
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const disabled = settings.data?.disabledConnectors ?? [];
  const toggle = (name: string) => saveSettings.mutate({ disabledConnectors: disabled.includes(name) ? disabled.filter((other) => other !== name) : [...disabled, name] });
  const list = connectors.data ?? [];

  return (
    <section className="settings-group" data-settings-section="connectors" hidden={!isSectionShown("connectors")}>
      <h2>Conectores</h2>
      <p className="settings-hint">Los servidores MCP con los que arranca cada sesión de Workspaces. Apagar los que no usas acelera el arranque y le deja más contexto a Claude. Las sesiones de la terminal no cambian.</p>
      <div className="settings-card">
        {list.length ? (
          list.map((connector) => (
            <div className="settings-row" key={connector.name}>
              <div>
                <div className="settings-label">{connector.name}</div>
                <div className="settings-hint">{[connector.source, connector.status ? STATUS_LABELS[connector.status] ?? connector.status : "Todavía no arrancó con él"].join(" · ")}</div>
              </div>
              <SwitchButton id={`connector-${connector.name}`} label={connector.name} isOn={!disabled.includes(connector.name)} onToggle={() => toggle(connector.name)} />
            </div>
          ))
        ) : (
          <div className="settings-row">
            <div className="settings-hint">{connectors.isPending ? "Cargando…" : "Aparecen aquí después de la primera sesión que arranque Workspaces."}</div>
          </div>
        )}
      </div>
    </section>
  );
};
