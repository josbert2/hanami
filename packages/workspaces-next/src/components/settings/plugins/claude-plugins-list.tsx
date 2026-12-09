import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { compactTokens } from "@/components/composer/utils/compact-tokens";
import { SettingsPicker } from "@/components/settings/general/settings-picker";
import { CLAUDE_PLUGINS_KEY, claudePluginsQuery, runClaudePluginAction, setWorkspaceClaudePlugin } from "./plugins-queries";
import type { AvailableClaudePlugin, ClaudePluginAction, ClaudePluginComponents, InstalledClaudePlugin } from "./plugins-queries";

// Los plugins de Claude Code: los mismos que cargan las sesiones de Workspaces. Todo pasa por `claude plugin` en el
// backend y aplica en las sesiones que se abran después.
const AVAILABLE_SHOWN = 30;

const COMPONENT_LABELS: [keyof ClaudePluginComponents, string, string][] = [
  ["skills", "skill", "skills"],
  ["commands", "comando", "comandos"],
  ["agents", "agente", "agentes"],
  ["hookEvents", "hook", "hooks"],
  ["mcpServers", "MCP", "MCP"],
  ["lspServers", "LSP", "LSP"],
  ["themes", "tema", "temas"],
];

const componentsLabel = (components: ClaudePluginComponents) => {
  const parts = COMPONENT_LABELS.filter(([key]) => components[key] > 0).map(([key, one, many]) => `${components[key]} ${components[key] === 1 ? one : many}`);
  return parts.length ? parts.join(" · ") : "Sin skills ni agentes";
};

// Lo que cuesta tenerlo prendido: lo que el modelo lee de este plugin en cada sesión.
const contextLabel = (plugin: InstalledClaudePlugin) => {
  const { skills, autoSkills } = plugin.components;
  const manual = skills - autoSkills;
  const tokens = plugin.contextTokens ? `~${compactTokens(plugin.contextTokens)} tokens por sesión` : "No ocupa contexto";
  return manual > 0 ? `${tokens} · ${manual} de ${skills} skills solo al llamarlas` : tokens;
};

const needsReview = (components: ClaudePluginComponents | null) => !components || components.hookEvents > 0 || components.mcpServers > 0 || components.lspServers > 0;

// Qué mirar antes de instalar: lo que corre por su cuenta, no las skills.
const reviewText = (plugin: AvailableClaudePlugin) => {
  if (!plugin.components) return `Su código está en ${plugin.source || "otro repo"} y no se puede ver qué trae hasta instalarlo. Revisalo ahí si no lo conoces.`;
  const runs = [
    plugin.components.hookEvents ? `${plugin.components.hookEvents === 1 ? "un hook que corre" : `${plugin.components.hookEvents} hooks que corren`} comandos solos en cada sesión` : "",
    plugin.components.mcpServers ? `${plugin.components.mcpServers === 1 ? "un servidor MCP" : `${plugin.components.mcpServers} servidores MCP`}` : "",
    plugin.components.lspServers ? `${plugin.components.lspServers === 1 ? "un servidor de lenguaje" : `${plugin.components.lspServers} servidores de lenguaje`}` : "",
  ].filter(Boolean);
  return `Trae ${runs.join(", ")}: programas que corren con tus permisos.`;
};

interface RowActions {
  busyId: string | null;
  run: (action: ClaudePluginAction, pluginId: string, reviewed?: boolean) => void;
  // Solo con un workspace elegido: fija (true/false) o suelta (null) el plugin en ese workspace.
  pin: ((pluginId: string, enabled: boolean | null) => void) | null;
}

const FROM_LABELS = { local: "Solo en este workspace", project: "Lo fija el repo", user: "Como en general" } as const;

const InstalledRow = ({ plugin, busyId, run, pin }: { plugin: InstalledClaudePlugin } & RowActions) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const isBusy = busyId !== null;
  const isOn = plugin.workspace ? plugin.workspace.enabled : plugin.enabled;
  const toggle = () => (pin ? pin(plugin.id, !isOn) : run(plugin.enabled ? "disable" : "enable", plugin.id));

  return (
    <div className="settings-row plg-row">
      <div className="plg-row-text">
        <div className="settings-label plg-name">{plugin.name}</div>
        <div className="settings-hint plg-row-desc">
          {isConfirming ? `Se borra de Claude Code (${plugin.marketplace}). Lo puedes volver a instalar desde Disponibles.` : plugin.description || componentsLabel(plugin.components)}
        </div>
        <div className="settings-hint plg-row-meta">
          {componentsLabel(plugin.components)} · {contextLabel(plugin)}
        </div>
      </div>
      <div className="plg-row-side">
        {isConfirming ? (
          <>
            <button type="button" className="settings-button is-ghost" onClick={() => setIsConfirming(false)}>Cancelar</button>
            <button type="button" className="settings-button is-primary" disabled={isBusy} onClick={() => run("uninstall", plugin.id)}>
              {busyId === plugin.id ? "Quitando…" : "Quitar"}
            </button>
          </>
        ) : (
          <>
            <span className="plg-badge">{plugin.marketplace}</span>
            {plugin.version ? <span className="settings-hint">v{plugin.version}</span> : null}
            {plugin.workspace ? (
              plugin.workspace.from === "local" && pin ? (
                <button type="button" className="settings-button is-quiet" disabled={isBusy} onClick={() => pin(plugin.id, null)} title="Volver a lo general">
                  {FROM_LABELS.local}
                </button>
              ) : (
                <span className="settings-hint">{FROM_LABELS[plugin.workspace.from]}</span>
              )
            ) : null}
            <button type="button" className="switch" role="switch" aria-checked={isOn} aria-label={`${isOn ? "Apagar" : "Prender"} ${plugin.name}`} disabled={isBusy} onClick={toggle}>
              <i />
            </button>
            {plugin.workspace ? null : (
              <button type="button" className="settings-button is-quiet" disabled={isBusy} onClick={() => setIsConfirming(true)}>Quitar</button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const AvailableRow = ({ plugin, busyId, run }: { plugin: AvailableClaudePlugin } & RowActions) => {
  const [isReviewing, setIsReviewing] = useState(false);
  const isBusy = busyId !== null;
  const isInstalling = busyId === plugin.id;

  return (
    <div className="settings-row plg-row">
      <div className="plg-row-text">
        <div className="settings-label plg-name">{plugin.name}</div>
        <div className="settings-hint plg-row-desc">{isReviewing ? reviewText(plugin) : plugin.description}</div>
        {plugin.components && !isReviewing ? <div className="settings-hint plg-row-meta">{componentsLabel(plugin.components)}</div> : null}
      </div>
      <div className="plg-row-side">
        {isReviewing ? (
          <>
            <button type="button" className="settings-button is-ghost" onClick={() => setIsReviewing(false)}>Cancelar</button>
            <button type="button" className="settings-button is-primary" disabled={isBusy} onClick={() => run("install", plugin.id, true)}>
              {isInstalling ? "Instalando…" : "Instalar igual"}
            </button>
          </>
        ) : (
          <>
            <span className="plg-badge">{plugin.marketplace}</span>
            {plugin.version ? <span className="settings-hint">v{plugin.version}</span> : null}
            <button type="button" className="settings-button" disabled={isBusy} onClick={() => (needsReview(plugin.components) ? setIsReviewing(true) : run("install", plugin.id))}>
              {isInstalling ? "Instalando…" : needsReview(plugin.components) ? "Revisar e instalar" : "Instalar"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

const GENERAL = "general";

export const ClaudePluginsList = () => {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState(GENERAL);
  const workspaceId = scope === GENERAL ? null : scope;
  const plugins = useQuery(claudePluginsQuery(workspaceId));
  const workspaces = useQuery(workspacesQuery);
  const [search, setSearch] = useState("");
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const action = useMutation({
    mutationFn: ({ action, pluginId, reviewed }: { action: ClaudePluginAction; pluginId: string; reviewed: boolean }) => runClaudePluginAction(action, pluginId, reviewed),
    onSuccess: (_result, { action, pluginId }) => {
      const name = pluginId.split("@")[0];
      setDone(`${name} ${{ install: "instalado", uninstall: "quitado", enable: "prendido", disable: "apagado" }[action]}. Aplica en las sesiones nuevas.`);
      return queryClient.invalidateQueries({ queryKey: CLAUDE_PLUGINS_KEY });
    },
    onMutate: () => setDone(null),
  });
  const pinning = useMutation({
    mutationFn: ({ pluginId, enabled }: { pluginId: string; enabled: boolean | null }) => setWorkspaceClaudePlugin(workspaceId ?? "", pluginId, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAUDE_PLUGINS_KEY }),
    onMutate: () => setDone(null),
  });
  const actions: RowActions = {
    busyId: action.isPending ? action.variables.pluginId : pinning.isPending ? pinning.variables.pluginId : null,
    run: (next, pluginId, reviewed = false) => action.mutate({ action: next, pluginId, reviewed }),
    pin: workspaceId ? (pluginId, enabled) => pinning.mutate({ pluginId, enabled }) : null,
  };
  const scopeOptions = [{ id: GENERAL, label: "General" }, ...(workspaces.data ?? []).map((workspace) => ({ id: workspace.id, label: workspace.name }))];
  const scopePicker = (
    <SettingsPicker
      labelClassName="settings-field select plg-scope"
      labelContent={<span>Aplicar en</span>}
      ariaLabel="Aplicar en"
      title="Aplicar en"
      options={scopeOptions}
      value={scope}
      describe={(option) => ({ description: option === GENERAL ? "Todas las sesiones, salvo los workspaces que digan otra cosa" : "Solo las sesiones de este workspace" })}
      onChange={setScope}
    />
  );

  if (plugins.isPending) return <p className="settings-hint plg-empty">Leyendo los plugins de Claude Code…</p>;
  if (plugins.isError) return <p className="settings-hint plg-empty">No pude leer los plugins de Claude Code.</p>;

  const { installed, available, marketplaces } = plugins.data;
  const isOn = (plugin: InstalledClaudePlugin) => (plugin.workspace ? plugin.workspace.enabled : plugin.enabled);
  const onTokens = installed.filter(isOn).reduce((sum, plugin) => sum + plugin.contextTokens, 0);
  const query = search.trim().toLowerCase();
  const found = available.filter((plugin) => !query || `${plugin.name} ${plugin.description} ${plugin.marketplace} ${plugin.author}`.toLowerCase().includes(query));
  const shown = isShowingAll || query ? found : found.slice(0, AVAILABLE_SHOWN);

  return (
    <>
      <div className="plg-section-head">
        <h3>Instalados en Claude Code</h3>
        <span>
          {installed.filter(isOn).length} prendidos · ~{compactTokens(onTokens)} tokens por sesión
        </span>
      </div>
      {scopePicker}
      {workspaceId ? <p className="settings-hint plg-done">Se guarda en .claude/settings.local.json del workspace, que no se sube al repo.</p> : null}
      {(action.error ?? pinning.error) ? <p className="plg-error" role="alert">{(action.error ?? pinning.error)?.message}</p> : null}
      {done ? <p className="settings-hint plg-done" role="status">{done}</p> : null}
      {installed.length ? (
        <div className="settings-card">{installed.map((plugin) => <InstalledRow key={plugin.id} plugin={plugin} {...actions} />)}</div>
      ) : (
        <p className="settings-hint plg-empty">Todavía no hay plugins de Claude Code instalados.</p>
      )}

      <div className="plg-section-head">
        <h3>Disponibles</h3>
        <span>
          {available.length} en {marketplaces.length} marketplaces
        </span>
      </div>
      <label className="plg-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar en los marketplaces" aria-label="Buscar en los marketplaces" />
      </label>
      {shown.length ? (
        <div className="settings-card">{shown.map((plugin) => <AvailableRow key={plugin.id} plugin={plugin} {...actions} />)}</div>
      ) : (
        <p className="settings-hint plg-empty">Ningún plugin coincide con lo que buscas.</p>
      )}
      {!query && !isShowingAll && found.length > AVAILABLE_SHOWN ? (
        <button type="button" className="settings-button is-quiet plg-more" onClick={() => setIsShowingAll(true)}>
          Ver los {found.length}
        </button>
      ) : null}
    </>
  );
};
