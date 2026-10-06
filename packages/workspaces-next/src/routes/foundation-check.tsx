import { useQuery } from "@tanstack/react-query";
import { syncStatusQuery } from "@/api/queries";
import { Mochi } from "@/components/mochi/mochi";
import { useLiveConnectionStore } from "@/live/live-connection-store";
import { useLiveEvent } from "@/live/use-live-event";
import { useState } from "react";

const CONNECTION_LABELS = { connecting: "Conectando…", open: "Conectado", closed: "Sin conexión, reintentando" };

export const FoundationCheck = () => {
  const syncStatus = useQuery(syncStatusQuery);
  const connection = useLiveConnectionStore((store) => store.status);
  const [lastEventType, setLastEventType] = useState("");
  useLiveEvent("*", (event) => setLastEventType(event.type));

  return (
    <main className="mx-auto max-w-160 p-8">
      <section className="settings-group">
        <h2>Workspaces Next · fase 0</h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">Mochi</div>
              <div className="settings-hint">El mismo motor del legacy, con un solo bucle para todos.</div>
            </div>
            <Mochi sizePx={56} state="finished" />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">Eventos en vivo</div>
              <div className="settings-hint">{lastEventType ? `Último: ${lastEventType}` : "Esperando eventos"}</div>
            </div>
            <span className="settings-hint">{CONNECTION_LABELS[connection]}</span>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">Servidor</div>
              <div className="settings-hint">{syncStatus.isError ? syncStatus.error.message : syncStatus.data ? `Sesión: ${syncStatus.data.configured ? syncStatus.data.email : "sin iniciar"}` : "Consultando…"}</div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
