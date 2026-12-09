import { queryOptions } from "@tanstack/react-query";
import { agentsRequest } from "@/components/views/agents/agents-api";

// /api/plugins/claude (packages/workspaces/claude-plugins.mjs): los plugins de Claude Code, que son los que cargan las
// sesiones. `contextTokens`: lo que ocupan sus descripciones en cada sesión, antes de que escribas nada.
export interface ClaudePluginComponents {
  skills: number;
  autoSkills: number;
  commands: number;
  agents: number;
  hookEvents: number;
  mcpServers: number;
  lspServers: number;
  // Extras de Workspaces (la sección `workspaces` de su plugin.json).
  themes: number;
}

export interface InstalledClaudePlugin {
  id: string;
  name: string;
  marketplace: string;
  version: string;
  description: string;
  author: string;
  scope: string;
  enabled: boolean;
  // Con ?workspace=: lo que vale en ese workspace y de dónde sale (local: Workspaces; project: el .claude/settings.json
  // del repo; user: lo general).
  workspace: { enabled: boolean; from: "local" | "project" | "user" } | null;
  installedAt: string | null;
  components: ClaudePluginComponents;
  contextTokens: number;
  // "claude": el número de `claude plugin details`; "estimate": caracteres / 4, si eso falló.
  tokensSource: "claude" | "estimate";
}

export interface AvailableClaudePlugin {
  id: string;
  name: string;
  marketplace: string;
  version: string;
  description: string;
  author: string;
  category: string;
  // null: el código vive en otro repo y no se sabe qué trae hasta instalarlo.
  components: ClaudePluginComponents | null;
  source: string;
}

export interface ClaudePlugins {
  installed: InstalledClaudePlugin[];
  available: AvailableClaudePlugin[];
  marketplaces: { name: string; source: string; updatedAt: string | null; count: number }[];
  extras: { themes: ClaudePluginTheme[] };
}

// Un tema de un plugin prendido: tokens #rrggbb para el modo oscuro (packages/workspaces/plugins-marketplace/README.md).
export interface ClaudePluginTheme {
  id: string;
  name: string;
  hint: string;
  accent: string | null;
  tokens: Record<string, string>;
  plugin: string;
}

export const claudePluginsQuery = (workspaceId: string | null) =>
  queryOptions({
    queryKey: ["settings", "plugins", "claude", workspaceId ?? "general"],
    queryFn: ({ signal }) => agentsRequest<ClaudePlugins>(`/plugins/claude${workspaceId ? `?workspace=${encodeURIComponent(workspaceId)}` : ""}`, { signal }),
  });

export type ClaudePluginAction = "install" | "uninstall" | "enable" | "disable";

export const CLAUDE_PLUGINS_KEY = ["settings", "plugins", "claude"] as const;

export const runClaudePluginAction = (action: ClaudePluginAction, pluginId: string, reviewed = false) =>
  agentsRequest<{ ok: boolean }>(`/plugins/claude/${encodeURIComponent(pluginId)}/${action}`, { method: "POST", body: { reviewed } });

// null: el workspace vuelve a lo general.
export const setWorkspaceClaudePlugin = (workspaceId: string, pluginId: string, enabled: boolean | null) =>
  agentsRequest<{ ok: boolean }>(`/plugins/claude/${encodeURIComponent(pluginId)}/workspace?workspace=${encodeURIComponent(workspaceId)}`, { method: "PATCH", body: { enabled } });
