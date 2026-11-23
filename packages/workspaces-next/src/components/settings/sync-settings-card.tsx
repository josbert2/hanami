import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { apiRequest } from "@/api/client";
import { syncCheckQuery, syncDevicesQuery, syncStatusQuery, workspacesQuery } from "@/api/queries";
import type { SyncStatus } from "@/api/types";
import { relativeTime } from "@/utils/relative-time";
import { SyncCheckList } from "./sync-check-list";

const INTERVAL_LABELS: Record<string, string> = { realtime: "En tiempo real", "5m": "Cada 5 minutos", "10m": "Cada 10 minutos", "30m": "Cada 30 minutos", manual: "Solo cuando lo pida" };

export const syncStateLine = (status: SyncStatus) => {
  if (status.running) return { tone: "busy", text: "Sincronizando…" };
  if (status.lastError) return { tone: "error", text: status.lastError };
  if (!status.enabled) return { tone: "off", text: "En pausa: los cambios se guardan aquí y suben cuando la actives" };
  if (status.pending) return { tone: "pending", text: `${status.pending} ${status.pending === 1 ? "cambio espera" : "cambios esperan"} para subir` };
  return { tone: "ok", text: status.lastSyncAt ? `Al día · ${relativeTime(status.lastSyncAt)}` : "Al día" };
};

export const SyncSettingsCard = () => {
  const queryClient = useQueryClient();
  const status = useQuery(syncStatusQuery);
  const devices = useQuery({ ...syncDevicesQuery, enabled: Boolean(status.data?.configured) });
  const [error, setError] = useState("");
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);

  const writeStatus = (next: SyncStatus) => queryClient.setQueryData(syncStatusQuery.queryKey, next);
  const onError = (failure: Error) => setError(failure.message);
  const configure = useMutation({ mutationFn: (body: Record<string, unknown>) => apiRequest<SyncStatus>("/sync", { method: "PUT", body }), onSuccess: writeStatus, onError });
  const syncNow = useMutation({
    mutationFn: () => apiRequest<SyncStatus>("/sync/now", { method: "POST" }),
    onSuccess: (next) => {
      writeStatus(next);
      void queryClient.invalidateQueries({ queryKey: syncCheckQuery.queryKey });
    },
    onError,
  });
  const revoke = useMutation({ mutationFn: (id: string) => apiRequest(`/sync/devices/${id}`, { method: "DELETE" }), onSuccess: () => void devices.refetch(), onError });
  const placeWorkspace = useMutation({
    mutationFn: ({ id, path }: { id: string; path: string }) => apiRequest<SyncStatus>(`/sync/workspaces/${encodeURIComponent(id)}`, { method: "PUT", body: { path } }),
    onSuccess: (next) => {
      writeStatus(next);
      void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    },
    onError,
  });
  const changePassword = useMutation({
    mutationFn: (body: { current: string; next: string }) => apiRequest("/sync/password", { method: "POST", body }),
    onSuccess: () => {
      setIsPasswordOpen(false);
      setIsPasswordChanged(true);
    },
    onError,
  });
  const logout = useMutation({ mutationFn: () => apiRequest<SyncStatus>("/sync/logout", { method: "POST" }), onSuccess: writeStatus, onError });

  if (!status.data) {
    return (
      <div className="settings-card" id="settings-sync">
        <div className="settings-row">
          <div className="settings-hint">Cargando…</div>
        </div>
      </div>
    );
  }
  const current = status.data;
  const line = syncStateLine(current);
  const submitPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    changePassword.mutate({ current: String(form.get("current") ?? ""), next: String(form.get("next") ?? "") });
  };

  return (
    <div className="settings-card" id="settings-sync">
      <div className="settings-row">
        <div className="sync-state">
          <span className={`sync-dot is-${line.tone}`} />
          <div>
            <div className="settings-label">{line.text}</div>
            <div className="settings-hint">
              {current.email} · {current.deviceName}
            </div>
          </div>
        </div>
        <button type="button" className="ghost" disabled={current.running || syncNow.isPending} onClick={() => syncNow.mutate()}>
          Sincronizar ahora
        </button>
      </div>
      {error ? (
        <div className="settings-row">
          <div className="settings-hint sync-error">{error}</div>
        </div>
      ) : null}
      <SyncCheckList />
      <div className="settings-row">
        <div>
          <div className="settings-label">Subir cambios</div>
          <div className="settings-hint">Además, siempre sube al terminar una corrida de Claude y al cerrar Workspaces.</div>
        </div>
        <select className="settings-input" id="sync-interval" value={current.interval} onChange={(event) => configure.mutate({ interval: event.target.value })}>
          {current.intervals.map((interval) => (
            <option key={interval} value={interval}>
              {INTERVAL_LABELS[interval] ?? interval}
            </option>
          ))}
        </select>
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Sincronización activa</div>
          <div className="settings-hint">Apagada, todo se sigue guardando en esta PC y sube al volver a prenderla.</div>
        </div>
        <button type="button" className="switch" id="sync-enabled" role="switch" aria-checked={current.enabled} onClick={() => configure.mutate({ enabled: !current.enabled })}>
          <i />
        </button>
      </div>
      {current.remoteWorkspaces.length ? (
        <div className="settings-row sync-stack">
          <div>
            <div className="settings-label">Workspaces de otras PCs</div>
            <div className="settings-hint">Aparecen en la barra cuando les eliges una carpeta en esta PC.</div>
          </div>
          <div className="sync-remote">
            {current.remoteWorkspaces.map((workspace) => (
              <form
                key={workspace.id}
                className="sync-remote-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  placeWorkspace.mutate({ id: workspace.id, path: String(new FormData(event.currentTarget).get("path") ?? "").trim() });
                }}
              >
                <b>{workspace.name}</b>
                <input className="settings-input mono" name="path" placeholder={`/home/jos/dev/${workspace.name}`} />
                <button type="submit" className="ghost">
                  Usar esta carpeta
                </button>
              </form>
            ))}
          </div>
        </div>
      ) : null}
      <div className="settings-row sync-stack">
        <div>
          <div className="settings-label">Tus PCs</div>
          <div className="settings-hint">Para sumar otra, inicia sesión con tu correo en esa PC.</div>
        </div>
        <div className="sync-devices">
          {devices.data ? (
            devices.data
              .filter((device) => !device.revoked)
              .map((device) => (
                <div key={device.id} className="sync-device">
                  <span className={`sync-dot is-${device.isYou ? "ok" : "off"}`} />
                  <b>{device.name}</b>
                  <span className="settings-hint">{device.isYou ? "Esta PC" : device.lastSeen ? `Vista ${relativeTime(device.lastSeen)}` : "Nunca se conectó"}</span>
                  {device.isYou ? null : (
                    <button type="button" className="settings-remove" onClick={() => revoke.mutate(device.id)}>
                      Cerrar su sesión
                    </button>
                  )}
                </div>
              ))
          ) : (
            <div className="settings-hint">Cargando…</div>
          )}
        </div>
      </div>
      <div className="settings-row sync-stack">
        <div className="sync-check-head">
          <div>
            <div className="settings-label">Contraseña</div>
            <div className="settings-hint">{isPasswordChanged ? "Contraseña cambiada." : "Mínimo 10 caracteres."}</div>
          </div>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setIsPasswordOpen((isOpen) => !isOpen);
              setIsPasswordChanged(false);
              setError("");
            }}
          >
            {isPasswordOpen ? "Cancelar" : "Cambiar"}
          </button>
        </div>
        {isPasswordOpen ? (
          <form className="sync-password" onSubmit={submitPassword}>
            <input className="settings-input" name="current" type="password" placeholder="Contraseña actual" autoComplete="current-password" required />
            <input className="settings-input" name="next" type="password" placeholder="Nueva contraseña" autoComplete="new-password" minLength={10} required />
            <button type="submit" className="ghost" disabled={changePassword.isPending}>
              Guardar
            </button>
          </form>
        ) : null}
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Cerrar sesión en esta PC</div>
          <div className="settings-hint">Sube lo pendiente y deja de sincronizar. Tus archivos quedan como están.</div>
        </div>
        <button type="button" className="settings-remove" onClick={() => confirm("¿Cerrar la sesión de esta PC? Lo pendiente se sube antes y tus archivos quedan como están.") && logout.mutate()}>
          Cerrar sesión
        </button>
      </div>
    </div>
  );
};
