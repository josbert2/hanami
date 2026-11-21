import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { TickIcon } from "./bot-icons";
import { botConnectorsKey, type ComposioApp } from "./bot-apps";
import { AppLogo } from "./bot-apps-dialog";
import type { Bot } from "./bots-query";

// «Más apps con Composio» (como en Orca): sin clave, un campo para pegar la API key de tu proyecto de Composio; con
// clave, cada app se conecta con su link de inicio de sesión (se abre en otra pestaña) y Workspaces pregunta cada 2 s
// hasta que queda activa. El bot las usa por su conector «composio» (bot-composio.mjs).

interface ComposioConnection {
  id: string;
  app: string;
  status: "active" | "pending" | "failed" | "expired";
  label: string | null;
}

interface BotComposioResponse {
  hasKey: boolean;
  connections: ComposioConnection[];
}

interface Waiting {
  accountId: string;
  url: string;
  startedAt: number;
}

const POLL_MS = 2000;
const WAIT_LIMIT_MS = 10 * 60_000;
const composioKey = (botId: string) => ["bot-composio", botId] as const;

export const ComposioSection = ({ bot, apps }: { bot: Bot; apps: ComposioApp[] }) => {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: composioKey(bot.id), queryFn: () => apiRequest<BotComposioResponse>(`/bots/${bot.id}/composio`) });
  const [apiKey, setApiKey] = useState("");
  const [waiting, setWaiting] = useState<Record<string, Waiting>>({});
  const [error, setError] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: composioKey(bot.id) });

  const saveKey = useMutation({
    mutationFn: () => apiRequest("/composio", { method: "PUT", body: { key: apiKey } }),
    onSuccess: () => {
      setApiKey("");
      void refresh();
    },
  });

  // Mientras esperas el inicio de sesión de una app: pregunta por su cuenta hasta que deja de estar «pending».
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;
  useEffect(() => {
    if (!Object.keys(waiting).length) return;
    const timer = window.setInterval(async () => {
      for (const [app, wait] of Object.entries(waitingRef.current)) {
        const connection = await apiRequest<ComposioConnection>(`/bots/${bot.id}/composio/cuentas/${wait.accountId}`).catch(() => null);
        const isOver = Date.now() - wait.startedAt > WAIT_LIMIT_MS;
        if ((connection && connection.status !== "pending") || isOver) {
          setWaiting(({ [app]: _, ...rest }) => rest);
          if (connection?.status === "failed") setError("Composio no pudo conectar la app. Prueba de nuevo.");
          void refresh();
        }
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [Object.keys(waiting).join()]);

  const connect = async (app: ComposioApp) => {
    setError("");
    // La pestaña se abre en el clic (si no, el navegador la bloquea) y recibe el link cuando llega.
    const tab = window.open("about:blank", "_blank");
    try {
      const link = await apiRequest<{ url: string; accountId: string | null }>(`/bots/${bot.id}/composio/conectar`, { method: "POST", body: { app: app.id } });
      if (tab) tab.location.href = link.url;
      else window.open(link.url, "_blank");
      if (link.accountId) setWaiting((current) => ({ ...current, [app.id]: { accountId: link.accountId!, url: link.url, startedAt: Date.now() } }));
      void queryClient.invalidateQueries({ queryKey: botConnectorsKey(bot.id) });
    } catch (caught) {
      tab?.close();
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const disconnect = useMutation({
    mutationFn: (accountId: string) => apiRequest<BotComposioResponse>(`/bots/${bot.id}/composio/cuentas/${accountId}`, { method: "DELETE" }),
    onSuccess: (result) => queryClient.setQueryData(composioKey(bot.id), result),
    onError: (caught) => setError(caught.message),
  });

  const hasKey = state.data?.hasKey;
  const activeOf = (app: string) => state.data?.connections.find((connection) => connection.app === app && connection.status === "active");

  const action = (app: ComposioApp) => {
    if (!hasKey) return null;
    const active = activeOf(app.id);
    if (active)
      return (
        <button type="button" className="bot-app-add is-added" onClick={() => disconnect.mutate(active.id)} disabled={disconnect.isPending} title={active.label ?? undefined}>
          <TickIcon />
          <span>Conectada</span>
          <em>Quitar</em>
        </button>
      );
    const wait = waiting[app.id];
    if (wait)
      return (
        <span className="bot-composio-wait">
          <a href={wait.url} target="_blank" rel="noreferrer">
            Esperando el inicio de sesión…
          </a>
          <button type="button" onClick={() => setWaiting(({ [app.id]: _, ...rest }) => rest)}>
            Cancelar
          </button>
        </span>
      );
    return (
      <button type="button" className="bot-app-add" onClick={() => void connect(app)}>
        Conectar
      </button>
    );
  };

  return (
    <section data-section="composio" className="bot-apps-composio">
      <h3 className="is-plain">Más apps con Composio</h3>
      {state.isPending ? null : hasKey ? (
        <p>
          Se conectan con tu cuenta de Composio; {bot.name} las usa por su conector «composio».{" "}
          <button type="button" className="bot-composio-link" onClick={() => void apiRequest("/composio", { method: "DELETE" }).then(refresh)}>
            Quitar la clave
          </button>
        </p>
      ) : (
        <form
          className="bot-composio-key"
          onSubmit={(event) => {
            event.preventDefault();
            saveKey.mutate();
          }}
        >
          <p>
            Pega la API key de tu proyecto en Composio. Queda guardada solo en este equipo.{" "}
            <a href="https://dashboard.composio.dev/" target="_blank" rel="noreferrer">
              Sacar la clave
            </a>
          </p>
          <div>
            <input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="ak_…" aria-label="API key de Composio" autoComplete="off" spellCheck={false} />
            <button type="submit" className="bot-app-add" disabled={!apiKey.trim() || saveKey.isPending}>
              {saveKey.isPending ? "Probando…" : "Guardar"}
            </button>
          </div>
          {saveKey.error ? <p className="bot-apps-error">{saveKey.error.message}</p> : null}
        </form>
      )}
      {error ? <p className="bot-apps-error">{error}</p> : null}
      {state.error ? <p className="bot-apps-error">{state.error.message}</p> : null}
      <ul>
        {apps.map((app) => (
          <li key={app.id} className="bot-app-row">
            <AppLogo logo={app.id} />
            <span className="bot-app-text">
              <strong>{app.name}</strong>
              <em>{activeOf(app.id)?.label ?? app.line}</em>
            </span>
            {action(app)}
          </li>
        ))}
      </ul>
    </section>
  );
};
