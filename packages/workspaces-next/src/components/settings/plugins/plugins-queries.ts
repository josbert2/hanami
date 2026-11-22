import { queryOptions } from "@tanstack/react-query";
import { agentsRequest } from "@/components/views/agents/agents-api";

// Lo que trae /api/plugins (packages/workspaces/plugins.mjs): el catálogo local con lo instalado en cada uno.
export type PluginExecution = "data" | "sandboxed-ui" | "trusted-worker";
export type PluginCategory = "themes" | "icons" | "languages" | "commands" | "panels" | "integrations";

export interface PluginArt {
  kind: "window" | "icons" | "sketch" | "terminal" | "text";
  colors: string[];
  text?: string;
}

export interface Plugin {
  id: string;
  name: string;
  publisher: string;
  official: boolean;
  version: string;
  category: PluginCategory;
  execution: PluginExecution;
  installs: number;
  description: string;
  art: PluginArt;
  needsReview: boolean;
  installed: { version: string; enabled: boolean; installedAt: number } | null;
}

export const PLUGINS_KEY = ["settings", "plugins"] as const;

export const pluginsQuery = queryOptions({
  queryKey: PLUGINS_KEY,
  queryFn: ({ signal }) => agentsRequest<Plugin[]>("/plugins", { signal }),
});

export const installPlugin = (pluginId: string, reviewed: boolean) =>
  agentsRequest<Plugin[]>(`/plugins/${encodeURIComponent(pluginId)}/install`, { method: "POST", body: { reviewed } });

export const setPluginEnabled = (pluginId: string, enabled: boolean) =>
  agentsRequest<Plugin[]>(`/plugins/${encodeURIComponent(pluginId)}`, { method: "PATCH", body: { enabled } });

export const uninstallPlugin = (pluginId: string) =>
  agentsRequest<Plugin[]>(`/plugins/${encodeURIComponent(pluginId)}`, { method: "DELETE" });
