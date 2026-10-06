import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { confirmAction } from "@/components/side-panel/confirm-dialog";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { relativeTime } from "@/utils/relative-time";
import { SyncSettingsCard } from "../sync-settings-card";
import { dbStatusQuery } from "./general-queries";
import type { DbStatus, SeedsExport, SeedsSync } from "./general-types";

interface DatabaseGroupProps {
  isSectionShown: (key: string) => boolean;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const statusText = (data: DbStatus) => {
  const counts = data.counts ?? {};
  return data.connected
    ? `Conectado a ${data.url.replace("mysql://", "")} · ${counts.ws_workspaces ?? 0} workspaces · ${counts.ws_pedidos ?? 0} pedidos · ${counts.ws_runs ?? 0} corridas · ${counts.ws_agents ?? 0} agentes · última copia ${relativeTime(data.lastSync)}`
    : `Sin conexión (${data.lastError || "MySQL no responde"}). Todo sigue guardándose en archivos y se copia apenas vuelva.`;
};

const exportSeeds = async () => {
  try {
    const result = await sendJson<SeedsExport>("/db/seeds", "POST");
    notify({ kind: "info", title: "Seeds guardados", body: `${result.agents} agentes y ${result.prefs} preferencias en packages/workspaces/seeds. Súbelos al repo para tenerlos en otra PC.` });
  } catch (error) {
    notify({ kind: "error", title: "No pude guardar los seeds", body: errorText(error) });
  }
};

// Sincronizar y subir: seeds written, the change shown, then committed (only the seeds folder) and pushed on your OK.
const syncSeeds = async () => {
  let check: SeedsSync;
  try {
    check = await sendJson<SeedsSync>("/db/seeds/sync", "POST", {});
  } catch (error) {
    return notify({ kind: "error", title: "No pude preparar los seeds", body: escapeHtml(errorText(error)) });
  }
  if (!check.changed) return notify({ kind: "info", title: "Los seeds ya estaban al día", body: `${check.agents} agentes y ${check.prefs} preferencias, igual que en el repo.` });
  const isConfirmed = await confirmAction({
    title: "¿Subo los seeds al repo?",
    detail: (
      <>
        <p>
          Se commitea solo <code>packages/workspaces/seeds</code> y se hace push. Lo demás que tengas pendiente no se toca.
        </p>
        <pre className="confirm-pre">{check.stat}</pre>
      </>
    ),
    confirmLabel: "Subir",
  });
  if (!isConfirmed) return;
  let result: SeedsSync;
  try {
    result = await sendJson<SeedsSync>("/db/seeds/sync", "POST", { push: true });
  } catch (error) {
    return notify({ kind: "error", title: "No pude subir los seeds", body: escapeHtml(errorText(error)) });
  }
  if (!result.pushed) return notify({ kind: "error", title: "Commit hecho, pero el push falló", body: `${escapeHtml(result.commit)} · ${escapeHtml(result.pushError ?? "")}. Baja los cambios y vuelve a intentar.` });
  notify({ kind: "info", title: "Seeds subidos", body: `${result.agents} agentes y ${result.prefs} preferencias · commit ${escapeHtml(result.commit)} en ${escapeHtml(result.branch)}.` });
};

// Ajustes → General → Base de datos: whether MySQL is connected and what it holds, the seeds, and Lens Sync below.
export const DatabaseGroup = ({ isSectionShown }: DatabaseGroupProps) => {
  const db = useQuery({ ...dbStatusQuery, staleTime: 0, refetchOnMount: "always" });
  const [isSyncing, setIsSyncing] = useState(false);

  return (
    <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
      <h2>Base de datos</h2>
      <div className="settings-card">
        <div className="settings-row">
          <div>
            <div className="settings-label">MySQL</div>
            <div className="settings-hint" id="db-status">
              {db.data ? statusText(db.data) : "Revisando…"}
            </div>
          </div>
          <span className="db-dot" id="db-dot" data-on={db.data ? String(db.data.connected) : undefined}></span>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Guardar como seeds</div>
            <div className="settings-hint">Copia tus agentes y tus preferencias al repo (packages/workspaces/seeds). En otra PC, Workspaces arranca con ellos.</div>
          </div>
          <div className="settings-actions">
            <button type="button" className="settings-button" id="db-export-seeds" onClick={() => void exportSeeds()}>
              Guardar seeds
            </button>
            <button
              type="button"
              className="settings-button"
              id="db-sync-seeds"
              disabled={isSyncing}
              onClick={() => {
                setIsSyncing(true);
                void syncSeeds().finally(() => setIsSyncing(false));
              }}
            >
              Sincronizar y subir
            </button>
          </div>
        </div>
      </div>
      <h3 className="settings-subhead">Sincronizar entre PCs</h3>
      <SyncSettingsCard />
    </section>
  );
};
