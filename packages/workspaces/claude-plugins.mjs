// Ajustes → Plugins: los plugins de Claude Code (los mismos que cargan las sesiones de Workspaces, que leen la
// configuración de usuario). La fuente es la instalación de Claude Code: los marketplaces que conoce
// (~/.claude/plugins/known_marketplaces.json), lo instalado (installed_plugins.json) y lo prendido (enabledPlugins en
// ~/.claude/settings.json). De cada instalado se lista qué trae y cuánto contexto ocupa antes de que escribas nada:
// las descripciones de sus skills, comandos y agentes que el modelo ve en cada sesión.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";

const CLAUDE_DIRECTORY = join(homedir(), ".claude");
const PLUGINS_DIRECTORY = join(CLAUDE_DIRECTORY, "plugins");
// Una aproximación: ~4 caracteres por token en texto mixto de inglés y código.
const CHARS_PER_TOKEN = 4;
const PLUGIN_ID = /^[\w.-]+@[\w.-]+$/;

export class ClaudePluginsError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// `claude plugin …` con --json: la primera línea de stdout trae el resultado ({outcome, message, failureCode…}). Sin -y,
// a propósito: un plugin que se instala corriendo un comando del marketplace falla acá y se instala desde la terminal.
const runClaude = (args, timeout = 120_000) =>
  new Promise((done) => {
    execFile("claude", ["plugin", ...args], { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => done({ error, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") }));
  });

const readJson = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
};

const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

// La cabecera de un SKILL.md, un agente o un comando, sin parser de YAML: varias de las que hay instaladas no son YAML
// válido (descripciones con «: » sin comillas) y Claude Code las lee igual, línea por línea.
const readFrontmatter = (path) => {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  if (!text.startsWith("---")) return { fields: {}, visibleChars: 0 };
  const end = text.indexOf("\n---", 3);
  const lines = (end < 0 ? "" : text.slice(3, end)).split("\n");
  const fields = {};
  let key = null;
  for (const line of lines) {
    const match = /^([A-Za-z][\w-]*):\s?(.*)$/.exec(line);
    if (match) {
      key = match[1];
      fields[key] = match[2];
    } else if (key && /^\s/.test(line)) fields[key] += `\n${line.trim()}`;
  }
  const isManual = /^true$/i.test(String(fields["disable-model-invocation"] ?? "").trim());
  const visibleChars = isManual ? 0 : `${fields.name ?? ""} ${fields.description ?? ""}`.length;
  return { fields, isManual, visibleChars };
};

const markdownFiles = (directory) => {
  if (!isDirectory(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
};

// Rutas de un componente: las del manifiesto (string o lista, relativas a la carpeta) más la carpeta por defecto.
const componentPaths = (root, manifestValue, fallback) => {
  const listed = (Array.isArray(manifestValue) ? manifestValue : manifestValue ? [manifestValue] : []).filter((value) => typeof value === "string");
  return [...new Set([join(root, fallback), ...listed.map((value) => join(root, value))])];
};

const countServers = (root, manifestValue, file) => {
  if (manifestValue && typeof manifestValue === "object") return Object.keys(manifestValue.mcpServers ?? manifestValue).length;
  const path = typeof manifestValue === "string" ? join(root, manifestValue) : join(root, file);
  const data = readJson(path, null);
  return data ? Object.keys(data.mcpServers ?? data).length : 0;
};

// `listed` es la entrada del marketplace: algunos plugins (los LSP oficiales) declaran ahí sus servidores, no en su carpeta.
const describeInstall = (root, listed = {}) => {
  const manifest = { ...listed, ...(readJson(join(root, ".claude-plugin", "plugin.json"), null) ?? readJson(join(root, "plugin.json"), {})) };
  const skills = componentPaths(root, manifest.skills, "skills").flatMap((directory) =>
    isDirectory(directory)
      ? readdirSync(directory, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && existsSync(join(directory, entry.name, "SKILL.md")))
          .map((entry) => readFrontmatter(join(directory, entry.name, "SKILL.md")))
      : [],
  );
  const commands = componentPaths(root, manifest.commands, "commands").flatMap(markdownFiles).map(readFrontmatter);
  // Los agentes no se pueden ocultar al modelo: su descripción siempre entra en la lista de subagentes.
  const agents = componentPaths(root, manifest.agents, "agents").flatMap(markdownFiles).map(readFrontmatter);
  const hooksFile = typeof manifest.hooks === "string" ? join(root, manifest.hooks) : join(root, "hooks", "hooks.json");
  const hooks = manifest.hooks && typeof manifest.hooks === "object" ? manifest.hooks.hooks ?? manifest.hooks : readJson(hooksFile, {})?.hooks ?? {};
  const present = (list) => list.filter(Boolean);
  const visibleChars = [...present(skills), ...present(commands)].reduce((sum, entry) => sum + entry.visibleChars, 0) + present(agents).reduce((sum, entry) => sum + `${entry.fields.name ?? ""} ${entry.fields.description ?? ""}`.length, 0);
  return {
    manifest,
    components: {
      skills: present(skills).length,
      autoSkills: present(skills).filter((entry) => !entry.isManual).length,
      commands: present(commands).length,
      agents: present(agents).length,
      hookEvents: Object.keys(hooks).length,
      mcpServers: countServers(root, manifest.mcpServers, ".mcp.json"),
      lspServers: countServers(root, manifest.lspServers, ".lsp.json"),
      themes: workspacesThemes(manifest, "").length,
    },
    contextTokens: Math.round(visibleChars / CHARS_PER_TOKEN),
  };
};

// El costo que calcula Claude Code (`claude plugin details`, con su tokenizador y contando todo lo que entra a la
// sesión, también los nombres de las skills manuales). Se guarda por instalación: solo cambia al actualizar el plugin.
const detailsCache = new Map();
const claudeContextTokens = async (id, installKey) => {
  const cached = detailsCache.get(id);
  if (cached?.key === installKey) return cached.tokens;
  const { stdout } = await runClaude(["details", id], 30_000);
  const match = /Always-on:\s*~?([\d.,]+)\s*tok/i.exec(stdout);
  const tokens = match ? Number(match[1].replace(/[.,]/g, "")) : null;
  if (tokens !== null) detailsCache.set(id, { key: installKey, tokens });
  return tokens;
};

// Lo que trae un plugin del marketplace antes de instalarlo: solo se puede ver si su código vive dentro del clon del
// marketplace (source "./carpeta"); los que vienen de otro repo o URL se conocen recién instalados.
const describeListed = (installLocation, plugin) => {
  if (typeof plugin.source !== "string" || !installLocation) return null;
  const root = resolve(installLocation, plugin.source);
  if (root !== resolve(installLocation) && !root.startsWith(resolve(installLocation) + sep)) return null;
  return isDirectory(root) ? describeInstall(root, plugin).components : null;
};

// Los extras de Workspaces: la sección `workspaces` del plugin.json, que Claude Code ignora al cargar
// (plugins-marketplace/README.md). Terminan dentro de un <style>: solo entran colores #rrggbb en tokens --nombre.
const HEX = /^#[0-9a-f]{6}$/i;
const workspacesThemes = (manifest, pluginName) =>
  (Array.isArray(manifest.workspaces?.themes) ? manifest.workspaces.themes : []).flatMap((theme) => {
    if (typeof theme?.id !== "string" || !/^[a-z0-9-]+$/.test(theme.id) || typeof theme.name !== "string") return [];
    const tokens = Object.fromEntries(Object.entries(theme.tokens ?? {}).filter(([name, value]) => /^--[a-z0-9-]+$/.test(name) && HEX.test(String(value))));
    return [{ id: theme.id, name: theme.name.slice(0, 60), hint: typeof theme.hint === "string" ? theme.hint.slice(0, 80) : "", accent: HEX.test(String(theme.accent)) ? theme.accent : null, tokens, plugin: pluginName }];
  });

const sourceLabel = (source) => {
  if (!source) return "";
  if (source.repo) return source.repo;
  return source.url ?? source.path ?? "";
};

// Por workspace: Claude Code mezcla enabledPlugins de usuario, proyecto (.claude/settings.json) y local
// (.claude/settings.local.json), y gana el más cercano. Workspaces escribe solo en el local, que no va al git del repo.
const workspaceLayers = (path) => ({
  project: readJson(join(path, ".claude", "settings.json"), {})?.enabledPlugins ?? {},
  local: readJson(join(path, ".claude", "settings.local.json"), {})?.enabledPlugins ?? {},
});

const workspaceState = (layers, id, userEnabled) => {
  if (typeof layers.local[id] === "boolean") return { enabled: layers.local[id], from: "local" };
  if (typeof layers.project[id] === "boolean") return { enabled: layers.project[id], from: "project" };
  return { enabled: userEnabled, from: "user" };
};

// enabled: true/false lo fija para este workspace; null lo saca y vuelve a valer lo general (o lo del proyecto).
export const setWorkspacePlugin = (path, id, enabled) => {
  if (!PLUGIN_ID.test(id)) throw new ClaudePluginsError(400, "El plugin va como nombre@marketplace");
  if (enabled !== null && typeof enabled !== "boolean") throw new ClaudePluginsError(400, "enabled va como true, false o null");
  const file = join(path, ".claude", "settings.local.json");
  const settings = readJson(file, {}) ?? {};
  const next = { ...(settings.enabledPlugins ?? {}) };
  if (enabled === null) delete next[id];
  else next[id] = enabled;
  if (Object.keys(next).length) settings.enabledPlugins = next;
  else delete settings.enabledPlugins;
  mkdirSync(join(path, ".claude"), { recursive: true });
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
  return { ok: true, id, enabled };
};

export const listClaudePlugins = async ({ workspacePath } = {}) => {
  const layers = workspacePath ? workspaceLayers(workspacePath) : null;
  const known = readJson(join(PLUGINS_DIRECTORY, "known_marketplaces.json"), {});
  const installedFile = readJson(join(PLUGINS_DIRECTORY, "installed_plugins.json"), {});
  const installedById = installedFile.plugins ?? {};
  const enabled = readJson(join(CLAUDE_DIRECTORY, "settings.json"), {}).enabledPlugins ?? {};

  const marketplaces = Object.entries(known).map(([name, entry]) => {
    const listing = readJson(join(entry.installLocation ?? "", ".claude-plugin", "marketplace.json"), {});
    return { name, installLocation: entry.installLocation ?? "", source: sourceLabel(entry.source), updatedAt: entry.lastUpdated ?? null, plugins: Array.isArray(listing.plugins) ? listing.plugins : [] };
  });

  const themes = [];
  const installed = Object.entries(installedById).flatMap(([id, installs]) => {
    // Hay una entrada por alcance (usuario, proyecto): la de usuario es la que ven todas las sesiones.
    const install = (Array.isArray(installs) ? installs : []).find((entry) => entry.scope === "user") ?? installs?.[0];
    if (!install?.installPath) return [];
    const [name, marketplace] = id.split("@");
    const listed = marketplaces.find((entry) => entry.name === marketplace)?.plugins.find((plugin) => plugin.name === name) ?? {};
    const { manifest, components, contextTokens } = describeInstall(install.installPath, listed);
    if (enabled[id] === true) themes.push(...workspacesThemes(manifest, name));
    return [
      {
        id,
        name,
        marketplace,
        version: install.version ?? manifest.version ?? "",
        description: manifest.description ?? listed.description ?? "",
        author: manifest.author?.name ?? listed.author?.name ?? "",
        scope: install.scope ?? "user",
        enabled: enabled[id] === true,
        workspace: layers ? workspaceState(layers, id, enabled[id] === true) : null,
        installedAt: install.installedAt ?? null,
        installKey: `${install.installPath}:${install.version ?? ""}:${install.lastUpdated ?? install.installedAt ?? ""}`,
        components,
        contextTokens,
        tokensSource: "estimate",
      },
    ];
  });

  const available = marketplaces.flatMap((marketplace) =>
    marketplace.plugins
      .filter((plugin) => plugin?.name && !installedById[`${plugin.name}@${marketplace.name}`])
      .map((plugin) => ({
        id: `${plugin.name}@${marketplace.name}`,
        name: plugin.name,
        marketplace: marketplace.name,
        version: plugin.version ?? "",
        description: plugin.description ?? "",
        author: plugin.author?.name ?? "",
        category: plugin.category ?? "",
        components: describeListed(marketplace.installLocation, plugin),
        source: typeof plugin.source === "string" ? `${marketplace.name}/${plugin.source.replace(/^\.\//, "")}` : sourceLabel(plugin.source),
      })),
  );

  await Promise.all(
    installed.map(async (plugin) => {
      const tokens = await claudeContextTokens(plugin.id, plugin.installKey).catch(() => null);
      if (tokens !== null) Object.assign(plugin, { contextTokens: tokens, tokensSource: "claude" });
      delete plugin.installKey;
    }),
  );

  return {
    installed: installed.sort((first, second) => Number(second.enabled) - Number(first.enabled) || first.name.localeCompare(second.name)),
    available: available.sort((first, second) => first.name.localeCompare(second.name)),
    marketplaces: marketplaces.map(({ name, source, updatedAt, plugins }) => ({ name, source, updatedAt, count: plugins.length })),
    // De los plugins prendidos en general: los temas valen para toda la app, no por workspace.
    extras: { themes },
  };
};

// Si un plugin (por nombre, de cualquier marketplace) está prendido en general: lo usa el modo Poteto (pstack).
export const isClaudePluginOn = (name) =>
  Object.entries(readJson(join(CLAUDE_DIRECTORY, "settings.json"), {})?.enabledPlugins ?? {}).some(([id, on]) => on === true && id.split("@")[0] === name);

// Si al instalar algo hay que mirarlo antes: los hooks corren comandos solos en cada sesión y los MCP son programas
// aparte. Si no se puede ver qué trae (viene de otro repo), también.
export const needsReview = (components) => !components || components.hookEvents > 0 || components.mcpServers > 0 || components.lspServers > 0;

const ACTIONS = {
  install: (id) => ["install", "--json", "--scope", "user", id],
  uninstall: (id) => ["uninstall", "--json", "--scope", "user", id],
  enable: (id) => ["enable", "--json", id],
  disable: (id) => ["disable", "--json", id],
};

// Instalar, quitar, prender y apagar, siempre con `claude plugin` (escribe lo mismo que /plugin: installed_plugins.json
// y enabledPlugins). Aplica en las sesiones que se abran después.
export const runClaudePluginAction = async (action, id, { reviewed = false } = {}) => {
  if (!ACTIONS[action]) throw new ClaudePluginsError(404, "Acción desconocida");
  if (!PLUGIN_ID.test(id)) throw new ClaudePluginsError(400, "El plugin va como nombre@marketplace");
  if (action === "install" && !reviewed) {
    const [name, marketplace] = id.split("@");
    const known = readJson(join(PLUGINS_DIRECTORY, "known_marketplaces.json"), {})[marketplace];
    const listing = readJson(join(known?.installLocation ?? "", ".claude-plugin", "marketplace.json"), {});
    const plugin = (listing.plugins ?? []).find((entry) => entry?.name === name);
    if (!plugin) throw new ClaudePluginsError(404, `No encontré ${id} en los marketplaces`);
    if (needsReview(describeListed(known.installLocation, plugin))) throw new ClaudePluginsError(409, "Este plugin corre hooks o servidores, o no se puede ver qué trae: revisalo antes de instalarlo");
  }
  const { error, stdout, stderr } = await runClaude(ACTIONS[action](id));
  let result = null;
  try {
    result = JSON.parse(stdout.split("\n").find((line) => line.trim().startsWith("{")) ?? "null");
  } catch {}
  if (result?.alreadyInGoalState) return { ok: true, id, action };
  if (error || result?.outcome === "failed") {
    const message = result?.message ?? stderr.trim().split("\n").pop() ?? error?.message;
    throw new ClaudePluginsError(result?.failureCode === "not_installed" ? 404 : 400, message || "claude plugin falló");
  }
  detailsCache.delete(id);
  return { ok: true, id, action };
};
