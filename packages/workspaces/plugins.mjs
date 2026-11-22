// Ajustes → Plugins (inspirado en Ajustes → Plugins de Orca): un catálogo local (plugins-catalog.json) y lo instalado
// en ~/.config/react-scan-lens/plugins.lock.json. Los de solo datos (temas, íconos, idiomas) se instalan con un clic;
// los que corren algo (paneles, comandos, integraciones) piden revisarlos antes, como en Orca.
// Por ahora solo se anotan: todavía no se cargan en la app.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_FILE = join(dirname(fileURLToPath(import.meta.url)), "plugins-catalog.json");
const LOCK_FILE = join(homedir(), ".config", "react-scan-lens", "plugins.lock.json");

export class PluginsError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const readCatalog = () => JSON.parse(readFileSync(CATALOG_FILE, "utf8")).plugins ?? [];

const readLock = () => {
  if (!existsSync(LOCK_FILE)) return { version: 1, plugins: {} };
  try {
    const lock = JSON.parse(readFileSync(LOCK_FILE, "utf8"));
    return { version: 1, plugins: lock.plugins ?? {} };
  } catch {
    return { version: 1, plugins: {} };
  }
};

const writeLock = (lock) => {
  mkdirSync(dirname(LOCK_FILE), { recursive: true });
  const temporary = `${LOCK_FILE}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(lock, null, 2)}\n`);
  renameSync(temporary, LOCK_FILE);
};

const findPlugin = (pluginId) => {
  const plugin = readCatalog().find((candidate) => candidate.id === pluginId);
  if (!plugin) throw new PluginsError(404, "No existe ese plugin");
  return plugin;
};

export const listPlugins = () => {
  const installed = readLock().plugins;
  return readCatalog().map((plugin) => ({
    ...plugin,
    needsReview: plugin.execution !== "data",
    installed: installed[plugin.id] ?? null,
  }));
};

// `reviewed` llega en true cuando el usuario aceptó los permisos en la tarjeta («Revisar e instalar»).
export const installPlugin = (pluginId, { reviewed = false } = {}) => {
  const plugin = findPlugin(pluginId);
  if (plugin.execution !== "data" && !reviewed) throw new PluginsError(409, "Este plugin corre código: revísalo antes de instalarlo");
  const lock = readLock();
  lock.plugins[plugin.id] = { version: plugin.version, enabled: true, execution: plugin.execution, installedAt: Date.now() };
  writeLock(lock);
  return listPlugins();
};

export const setPluginEnabled = (pluginId, enabled) => {
  const lock = readLock();
  if (!lock.plugins[pluginId]) throw new PluginsError(404, "Ese plugin no está instalado");
  lock.plugins[pluginId] = { ...lock.plugins[pluginId], enabled: Boolean(enabled) };
  writeLock(lock);
  return listPlugins();
};

export const uninstallPlugin = (pluginId) => {
  const lock = readLock();
  if (!lock.plugins[pluginId]) throw new PluginsError(404, "Ese plugin no está instalado");
  delete lock.plugins[pluginId];
  writeLock(lock);
  return listPlugins();
};
