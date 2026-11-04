import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";

interface TareasStatus {
  connected: boolean;
  url: string;
  user?: { email: string; name: string };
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

const statsLabel = (stats: NonNullable<TareasStatus["stats"]>) =>
  `${stats.spaces} ${stats.spaces === 1 ? "espacio" : "espacios"} · ${stats.lists} ${stats.lists === 1 ? "lista" : "listas"} · ${stats.tasks} ${stats.tasks === 1 ? "tarea" : "tareas"} · ${stats.docs} ${stats.docs === 1 ? "documento" : "documentos"}`;

// Tareas is the brain behind the workspaces: Workspaces signs in once with the Tareas account and keeps only a token.
export const TareasGroup = ({ isSectionShown }: TareasGroupProps) => {
  const queryClient = useQueryClient();
  const status = useQuery(tareasQuery);
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const onStatus = (next: TareasStatus) => queryClient.setQueryData(tareasQuery.queryKey, next);
  const connect = useMutation({
    mutationFn: () => apiRequest<TareasStatus>("/tareas/connect", { method: "POST", body: { url: url || status.data?.url, email, password } }),
    onSuccess: (next) => (onStatus(next), setPassword("")),
  });
  const disconnect = useMutation({ mutationFn: () => apiRequest<TareasStatus>("/tareas/disconnect", { method: "POST" }), onSuccess: onStatus });
  const current = status.data;
  const isLive = Boolean(current?.connected && current.reachable);

  return (
    <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
      <h2>Tareas</h2>
      <p className="settings-hint">Tu gestor de tareas, el cerebro de tus proyectos: tareas, notas y su búsqueda. Workspaces entra una vez con tu cuenta de Tareas y guarda solo un token cifrado; la contraseña no se guarda. Lo puedes desconectar aquí o desde Tareas → Ajustes → Apps conectadas.</p>
      <div className="settings-card">
        {current?.connected ? (
          <>
            <div className="settings-row">
              <div>
                <div className="settings-label">{current.user ? `Conectado como ${current.user.name}` : "Conectado"}</div>
                <div className="settings-hint">{[current.user?.email, current.url].filter(Boolean).join(" · ")}</div>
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
                <div className="settings-label">Correo</div>
                <div className="settings-hint">El de tu cuenta de Tareas.</div>
              </div>
              <input className="settings-input" type="email" aria-label="Correo de Tareas" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            <div className="settings-row">
              <div>
                <div className="settings-label">Contraseña</div>
                <div className="settings-hint">{connect.error ? connect.error.message : "Solo para pedir el token; no se guarda."}</div>
              </div>
              <div className="flex items-center gap-[8px]">
                <input className="settings-input" type="password" aria-label="Contraseña de Tareas" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="submit" className="settings-button is-primary" disabled={!email.trim() || !password || connect.isPending}>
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
