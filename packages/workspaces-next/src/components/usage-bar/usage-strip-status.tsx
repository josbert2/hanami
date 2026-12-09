import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { appUpdateQuery } from "@/components/app-update/app-update-queries";
import { Bot, ClipboardCheck, Download, Library, Mail, Palette, PenTool, Plug, PlugAlert } from "kubai-icons-react";
import { botImage, botsQuery, openBotPanel } from "@/components/bots/bots-query";
import { tareasSpacesQuery } from "@/components/composer/tareas-picker";
import { saveEdgeSettings } from "@/components/edgenotes/edgenotes-actions";
import { useEdgeNotesStore } from "@/components/edgenotes/edgenotes-store";
import { useNalaStore } from "@/components/nala/nala-store";
import { CredentialsSearchButton } from "./credentials-search";
import { mockupListQuery } from "@/components/views/mockups/mockups-queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";

// El lado derecho de la barra de uso: actualizaciones disponibles, mockups y tareas abiertas del workspace, lienzos de Doop, conectores MCP y bots (cada
// uno lleva a su lugar), y un sobre que al pasar por encima muestra con qué correo entró Claude. Íconos Kubai: se
// mueven al pasar por el botón (trigger="parent").

interface Connector {
  name: string;
  status: string | null;
  enabled: boolean;
}

const BOTS_SHOWN = 5;
const ICON_PX = 15;
// Un mockup tocado hace menos de esto se marca como nuevo.
const FRESH_MOCKUP_MS = 30 * 60_000;
// Lens Mockups, la app aparte (packages/mockups, servicio lens-mockups).
const MOCKUPS_APP_URL = "http://localhost:4371";
const PROBLEM_STATUSES = new Set(["needs-auth", "failed"]);

// La biblioteca de referencias (packages/workspaces/referencias.mjs): fichas que los agentes miran antes de diseñar.
const referenciasQuery = queryOptions({
  queryKey: ["referencias", "estado"],
  queryFn: ({ signal }) => apiRequest<{ count: number; running: unknown[] }>("/referencias/estado", { signal }).catch(() => ({ count: 0, running: [] })),
  refetchInterval: 15_000,
});

interface DoopCanvases {
  connected: boolean;
  unreachable?: boolean;
  canvases: { id: string; name: string }[];
}
const doopCanvasesQuery = queryOptions({
  queryKey: ["doop", "canvases"],
  queryFn: ({ signal }) => apiRequest<DoopCanvases>("/doop/canvases", { signal }).catch((): DoopCanvases => ({ connected: false, canvases: [] })),
  staleTime: 60_000,
});

// Misma clave que Ajustes → Conectores, así comparten la caché.
const connectorsQuery = queryOptions({ queryKey: ["connectors"], queryFn: ({ signal }) => apiRequest<Connector[]>("/connectors", { signal }).catch((): Connector[] => []) });

const useOpenSettingsSection = () => {
  const goToView = useGoToView();
  return (section: string) => {
    savePref(SETTINGS_SECTION_STORAGE_KEY, section);
    void goToView("settings").then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-settings-nav="${section}"]`)?.click()));
  };
};

interface ClaudeAccount {
  email: string;
  name: string;
  plan: string;
  organization: string;
}

export const UsageStripStatus = ({ account }: { account: ClaudeAccount | null }) => {
  const isNalaHidden = useNalaStore((state) => state.isHidden);
  const areNotesOn = useEdgeNotesStore((state) => state.settings.enabled);
  const openSection = useOpenSettingsSection();
  const update = useQuery(appUpdateQuery(false));
  const connectors = useQuery(connectorsQuery);
  const bots = useQuery(botsQuery);
  const doop = useQuery(doopCanvasesQuery);
  const referencias = useQuery(referenciasQuery);
  const goToView = useGoToView();
  // Fuera de un workspace (Ajustes, Resumen…) cuenta los del último abierto.
  const workspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const mockups = useQuery({ ...mockupListQuery(workspaceId ?? ""), enabled: Boolean(workspaceId) });
  const tareas = useQuery({ ...tareasSpacesQuery(workspaceId ?? undefined), enabled: Boolean(workspaceId) });

  const behind = update.data?.behind ?? 0;
  const list = connectors.data ?? [];
  const problems = list.filter((connector) => connector.status && PROBLEM_STATUSES.has(connector.status));
  const botList = (bots.data?.bots ?? []).filter((bot) => bot.active !== false);
  const working = botList.filter((bot) => bot.state === "work").length;
  const mockupList = (mockups.data ?? []).filter((mockup) => mockup.isThisProject !== false);
  // El espacio de Tareas al que está vinculado el workspace (si lo apagaron en el composer, no se muestra).
  const linked = tareas.data?.current;
  const space = linked?.on ? tareas.data?.spaces.find((candidate) => candidate.id === linked.space) : undefined;
  const openTasks = space?.open;
  const openTareas = () => {
    const firstList = space?.listItems?.[0]?.id;
    window.open(`${tareas.data?.url ?? ""}/${firstList ? `#/list/${firstList}/list` : ""}`, "_blank", "noopener");
  };
  // La app de escritorio instalada; si no está, la vista Diseño de Workspaces.
  const openDoop = () => void apiRequest("/doop/open", { method: "POST" }).catch(() => goToView("doop"));
  const freshMockups = mockupList.filter((mockup) => Date.now() - (mockup.updatedAt ?? mockup.createdAt) < FRESH_MOCKUP_MS).length;

  return (
    <div className="usage-strip-status">
      {/* Nala, la gata de la esquina: la muestra o la esconde (lo mismo que «Esconderla» en su menú). */}
      <button
        type="button"
        className="usage-strip-item is-nala"
        aria-pressed={!isNalaHidden}
        title={isNalaHidden ? "Mostrar a Nala" : "Esconder a Nala"}
        onClick={() => useNalaStore.getState().setHidden(!isNalaHidden)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <ellipse cx="12" cy="16" rx="5" ry="4" />
          <circle cx="6" cy="10" r="2.2" />
          <circle cx="10" cy="6.5" r="2.2" />
          <circle cx="14" cy="6.5" r="2.2" />
          <circle cx="18" cy="10" r="2.2" />
        </svg>
        Nala
        <span className="usage-strip-switch" aria-hidden="true" />
      </button>
      {/* Buscar una credencial guardada (la bóveda) sin ir a Ajustes → Contraseñas. */}
      <CredentialsSearchButton onEdit={() => openSection("vault")} />
      {/* Las notas del borde: las muestra o las esconde (lo mismo que Ajustes → General → Notas del borde). */}
      <button type="button" className="usage-strip-item is-nala is-notes" aria-pressed={areNotesOn} title={areNotesOn ? "Esconder las notas del borde" : "Mostrar las notas del borde"} onClick={() => saveEdgeSettings({ enabled: !areNotesOn })}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 4h14a1 1 0 0 1 1 1v9l-6 6H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
          <path d="M14 20v-5a1 1 0 0 1 1-1h5" />
        </svg>
        Notas
        <span className="usage-strip-switch" aria-hidden="true" />
      </button>
      {behind ? (
        <button type="button" className="usage-strip-item is-update" title="Ver la actualización en Ajustes → General" onClick={() => openSection("general")}>
          <Download size={ICON_PX} trigger="parent" />
          {`${behind} ${behind === 1 ? "actualización" : "actualizaciones"}`}
        </button>
      ) : null}
      {mockupList.length ? (
        <button
          type="button"
          className="usage-strip-item is-mockups"
          data-level={freshMockups ? "new" : undefined}
          title={freshMockups ? `${freshMockups} ${freshMockups === 1 ? "mockup nuevo" : "mockups nuevos"} en la última media hora · abrir Lens Mockups` : "Abrir Lens Mockups"}
          onClick={() => window.open(MOCKUPS_APP_URL, "lens-mockups", "noopener")}
        >
          <Palette size={ICON_PX} trigger="parent" />
          {`${mockupList.length} ${mockupList.length === 1 ? "mockup" : "mockups"}`}
          {freshMockups ? <i className="usage-strip-dot" aria-hidden="true" /> : null}
        </button>
      ) : null}
      {referencias.data ? (
        <button
          type="button"
          className="usage-strip-item is-referencias"
          data-level={referencias.data.running.length ? "new" : undefined}
          title={referencias.data.running.length ? "Extrayendo mockups a Referencias" : "Referencias de diseño: lo que los agentes miran antes de armar un mockup"}
          onClick={() => window.open(`${MOCKUPS_APP_URL}/?vista=referencias`, "lens-referencias", "noopener")}
        >
          <Library size={ICON_PX} trigger="parent" />
          {`${referencias.data.count} ${referencias.data.count === 1 ? "referencia" : "referencias"}`}
          {referencias.data.running.length ? <i className="usage-strip-dot" aria-hidden="true" /> : null}
        </button>
      ) : null}
      {space && openTasks !== undefined ? (
        <button type="button" className="usage-strip-item is-tasks" title={`Tareas abiertas en ${space.name}`} onClick={openTareas}>
          <ClipboardCheck size={ICON_PX} trigger="parent" />
          {`${openTasks} ${openTasks === 1 ? "tarea" : "tareas"}`}
        </button>
      ) : null}
      {doop.data ? (
        <button
          type="button"
          className="usage-strip-item is-doop"
          data-level={doop.data.unreachable ? "warn" : undefined}
          title={doop.data.unreachable ? "Doop no responde · abrir la app" : "Abrir la app de Doop"}
          onClick={openDoop}
        >
          <PenTool size={ICON_PX} trigger="parent" />
          {!doop.data.connected ? "Doop" : doop.data.unreachable ? "Doop sin conexión" : `${doop.data.canvases.length} ${doop.data.canvases.length === 1 ? "lienzo" : "lienzos"}`}
        </button>
      ) : null}
      {list.length ? (
        <button
          type="button"
          className="usage-strip-item"
          data-level={problems.length ? "warn" : undefined}
          title={problems.length ? `Piden atención: ${problems.map((connector) => connector.name).join(", ")}` : "Conectores MCP"}
          onClick={() => openSection("connectors")}
        >
          {problems.length ? <PlugAlert size={ICON_PX} trigger="parent" badgeColor="currentColor" /> : <Plug size={ICON_PX} trigger="parent" />}
          {problems.length ? `${problems.length} con problemas` : `${list.filter((connector) => connector.enabled).length} conectores`}
        </button>
      ) : null}
      {botList.length ? (
        <span className="usage-strip-item is-bots" title={working ? `${working} trabajando` : "Bots"}>
          <Bot size={ICON_PX} />
          {botList.slice(0, BOTS_SHOWN).map((bot) => (
            <button type="button" key={bot.id} className="usage-strip-bot" data-state={bot.state} aria-label={bot.name} data-tip={bot.name} onClick={() => openBotPanel(bot.id)}>
              <img src={botImage(bot)} alt="" />
            </button>
          ))}
          {botList.length > BOTS_SHOWN ? <span className="usage-strip-muted">{`+${botList.length - BOTS_SHOWN}`}</span> : null}
        </span>
      ) : null}
      {account ? (
        <span className="usage-strip-item usage-strip-account" tabIndex={0} aria-label={`Cuenta de Claude: ${account.email}`}>
          <Mail size={ICON_PX} trigger="parent" />
          <span className="usage-strip-account-card" role="tooltip">
            <small>Cuenta de Claude</small>
            <b>{account.email}</b>
            {account.plan || account.organization ? <span>{[account.plan, account.organization].filter(Boolean).join(" · ")}</span> : null}
          </span>
        </span>
      ) : null}
    </div>
  );
};
