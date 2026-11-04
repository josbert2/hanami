import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";

interface TareasStatus {
  connected: boolean;
  url: string;
  user?: { email: string; name: string };
  app?: { id: string; name: string; scopes: string[]; expires_at: string | null };
  connectedAt?: string;
  stats?: { spaces: number; lists: number; tasks: number; docs: number };
  reachable?: boolean;
  revoked?: boolean;
  error?: string;
}

interface TareasGroupProps {
  isSectionShown: (key: string) => boolean;
}

const tareasQuery = queryOptions({ queryKey: ["tareas"], queryFn: ({ signal }) => apiRequest<TareasStatus>("/tareas", { signal }) });

const SCOPE_LABELS: Record<string, string> = {
  "tasks:read": "leer tareas", "tasks:write": "escribir tareas", "notes:read": "leer apuntes", "notes:write": "escribir apuntes",
  search: "buscar", "projects:write": "crear proyectos", full: "acceso total",
};
const appLabel = (app: NonNullable<TareasStatus["app"]>) =>
  `Token «${app.name}»: ${app.scopes.map((scope) => SCOPE_LABELS[scope] ?? scope).join(", ")} · ${app.expires_at ? `vence el ${new Date(app.expires_at).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" })}` : "no vence"}`;

const statsLabel = (stats: NonNullable<TareasStatus["stats"]>) =>
  `${stats.spaces} ${stats.spaces === 1 ? "espacio" : "espacios"} · ${stats.lists} ${stats.lists === 1 ? "lista" : "listas"} · ${stats.tasks} ${stats.tasks === 1 ? "tarea" : "tareas"} · ${stats.docs} ${stats.docs === 1 ? "documento" : "documentos"}`;

// Tareas is the brain behind the workspaces: you make a token there with its permissions and paste it here.
export const TareasGroup = ({ isSectionShown }: TareasGroupProps) => {
  const queryClient = useQueryClient();
  const status = useQuery(tareasQuery);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const onStatus = (next: TareasStatus) => queryClient.setQueryData(tareasQuery.queryKey, next);
  const connect = useMutation({
    mutationFn: () => apiRequest<TareasStatus>("/tareas/connect", { method: "POST", body: { url: url || status.data?.url, token } }),
    onSuccess: (next) => (onStatus(next), setToken("")),
  });
  const disconnect = useMutation({ mutationFn: () => apiRequest<TareasStatus>("/tareas/disconnect", { method: "POST" }), onSuccess: onStatus });
  const current = status.data;
  const isLive = Boolean(current?.connected && current.reachable);

  return (
    <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
      <h2>Tareas</h2>
      <p className="settings-hint">Tu gestor de tareas, el cerebro de tus proyectos: tareas, notas y su búsqueda. Crea un token en Tareas → Ajustes → Apps conectadas, eligiendo qué puede hacer, y pégalo aquí: queda cifrado en este computador. Con Tareas conectado, cada sesión nueva puede crear y leer las tareas y apuntes de su proyecto.</p>
      <div className="settings-card">
        {current?.connected ? (
          <>
            <div className="settings-row">
              <div>
                <div className="settings-label">{current.user ? `Conectado como ${current.user.name}` : "Conectado"}</div>
                <div className="settings-hint">{[current.user?.email, current.url].filter(Boolean).join(" · ")}</div>
                {current.app && <div className="settings-hint">{appLabel(current.app)}</div>}
              </div>
              <span className="settings-dot" data-connected={String(isLive)}></span>
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">{isLive ? "En línea" : current.revoked ? "Conexión cortada" : "Sin respuesta"}</div>
                <div className="settings-hint">{isLive && current.stats ? statsLabel(current.stats) : current.error}</div>
              </div>
              <div className="flex items-center gap-[8px]">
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
                <div className="settings-label">Dirección</div>
                <div className="settings-hint">Donde corre Tareas. En este computador, http://127.0.0.1:4460.</div>
              </div>
              <input className="settings-input mono" type="url" aria-label="Dirección de Tareas" placeholder={current?.url ?? "http://127.0.0.1:4460"} value={url} onChange={(event) => setUrl(event.target.value)} />
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">Token</div>
                <div className="settings-hint">{connect.error ? connect.error.message : "Créalo en Tareas → Ajustes → Apps conectadas → Crear token. Empieza con tar_."}</div>
              </div>
              <div className="flex items-center gap-[8px]">
                <input className="settings-input mono" type="password" aria-label="Token de Tareas" autoComplete="off" placeholder="tar_…" required value={token} onChange={(event) => setToken(event.target.value)} />
                <button type="submit" className="settings-button is-primary" disabled={!token.trim() || connect.isPending}>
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
