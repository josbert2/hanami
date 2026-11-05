import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";

interface DoopStatus {
  connected: boolean;
  url: string;
  webUrl: string;
  keyStart?: string;
  connectedAt?: string;
  reachable?: boolean;
  revoked?: boolean;
  error?: string;
}

interface DoopGroupProps {
  isSectionShown: (key: string) => boolean;
}

export const doopQuery = queryOptions({ queryKey: ["doop"], queryFn: ({ signal }) => apiRequest<DoopStatus>("/doop", { signal }) });

const DEFAULT_WEB_URL = "http://localhost:4300";

// Doop is the design canvas (packages/doop): you mint an agent key there and paste it here.
export const DoopGroup = ({ isSectionShown }: DoopGroupProps) => {
  const queryClient = useQueryClient();
  const status = useQuery(doopQuery);
  const [key, setKey] = useState("");
  const onStatus = (next: DoopStatus) => queryClient.setQueryData(doopQuery.queryKey, next);
  const connect = useMutation({
    mutationFn: () => apiRequest<DoopStatus>("/doop/connect", { method: "POST", body: { url: status.data?.url, key } }),
    onSuccess: (next) => (onStatus(next), setKey("")),
  });
  const disconnect = useMutation({ mutationFn: () => apiRequest<DoopStatus>("/doop/disconnect", { method: "POST" }), onSuccess: onStatus });
  const current = status.data;
  const webUrl = current?.webUrl ?? DEFAULT_WEB_URL;
  const isLive = Boolean(current?.connected && current.reachable);

  return (
    <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
      <h2>Doop</h2>
      <p className="settings-hint">
        El lienzo de diseño donde los agentes diseñan contigo en vivo, con HTML real. Crea una agent key en Doop → Ajustes → Agent keys y pégala aquí: queda cifrada en este computador. Con Doop conectado, cada sesión nueva puede diseñar en el lienzo de su workspace.
      </p>
      <div className="settings-card">
        {current?.connected ? (
          <>
            <div className="settings-row">
              <div>
                <div className="settings-label">Conectado</div>
                <div className="settings-hint">{[current.keyStart && `Key ${current.keyStart}…`, current.url].filter(Boolean).join(" · ")}</div>
              </div>
              <span className="settings-dot" data-connected={String(isLive)}></span>
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">{isLive ? "En línea" : current.revoked ? "Conexión cortada" : "Sin respuesta"}</div>
                <div className="settings-hint">{isLive ? `El lienzo se abre en ${webUrl}` : current.error}</div>
              </div>
              <div className="flex items-center gap-[8px]">
                <a className="settings-button is-ghost" href={webUrl} target="_blank" rel="noreferrer">
                  Abrir Doop
                </a>
                <button type="button" className="settings-button is-ghost" disabled={status.isFetching} onClick={() => void status.refetch()}>
                  {status.isFetching ? "Probando…" : "Probar"}
                </button>
                <button type="button" className="settings-button" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>
                  {disconnect.isPending ? "Desconectando…" : "Desconectar"}
                </button>
              </div>
            </div>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              connect.mutate();
            }}
          >
            <div className="settings-row">
              <div>
                <div className="settings-label">Agent key</div>
                <div className="settings-hint">
                  {connect.error ? (
                    connect.error.message
                  ) : (
                    <>
                      Créala en{" "}
                      <a className="underline" href={`${webUrl}/settings`} target="_blank" rel="noreferrer">
                        Doop → Ajustes → Agent keys
                      </a>
                      . Empieza con dpk_.
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-[8px]">
                <input className="settings-input mono" type="password" aria-label="Agent key de Doop" autoComplete="off" placeholder="dpk_…" required value={key} onChange={(event) => setKey(event.target.value)} />
                <button type="submit" className="settings-button is-primary" disabled={!key.trim() || connect.isPending}>
                  {connect.isPending ? "Conectando…" : "Conectar"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
