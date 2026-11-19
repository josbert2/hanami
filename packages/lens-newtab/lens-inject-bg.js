// Mochi Lens en cualquier web, en segundo plano. La barra de mochi-lens tiene que cargar antes que el React de la
// página, así que no se inyecta en el momento: se registra un content script en el mundo de la página
// (MAIN, document_start) para el sitio, y cada carga de ese sitio la trae desde el principio.
// Se prende desde Workspaces (botón del rail → abre http://localhost:4360/api/mochi-lens/abrir?url=…, que esta
// extensión intercepta) o con el clic derecho «Mochi Lens en este sitio». Lo carga background.js con importScripts.
"use strict";

const LENS_OPEN_PREFIX = "http://localhost:4360/api/mochi-lens/abrir";
const LENS_SITES_KEY = "lens-inject-sites";
const LENS_MENU = "lens-inject-site";
const LENS_SCRIPTS = ["lens-config.js", "lens-toolbar.js", "lens-start.js"];

const lensOriginOf = (rawUrl) => {
  try {
    const url = new URL(rawUrl);
    return ["http:", "https:"].includes(url.protocol) && url.origin !== "http://localhost:4360" ? url.origin : "";
  } catch {
    return "";
  }
};
const lensScriptId = (origin) => `mochi-lens:${origin}`;
const lensSites = async () => (await chrome.storage.local.get(LENS_SITES_KEY))[LENS_SITES_KEY] ?? [];

// Workspaces and the lens server only answer pages they trust: they learn these sites from here.
const lensShareSites = async () => {
  await fetch("http://localhost:4360/api/mochi-lens/sitios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sitios: await lensSites() }),
  }).catch(() => {});
};

const lensEnable = async (origin) => {
  const sites = await lensSites();
  if (!sites.includes(origin)) await chrome.storage.local.set({ [LENS_SITES_KEY]: [...sites, origin] });
  await lensShareSites();
  const [registered] = await chrome.scripting.getRegisteredContentScripts({ ids: [lensScriptId(origin)] });
  if (registered) return;
  await chrome.scripting.registerContentScripts([
    { id: lensScriptId(origin), matches: [`${origin}/*`], js: LENS_SCRIPTS, runAt: "document_start", world: "MAIN", allFrames: false, persistAcrossSessions: true },
  ]);
};
const lensDisable = async (origin) => {
  await chrome.storage.local.set({ [LENS_SITES_KEY]: (await lensSites()).filter((site) => site !== origin) });
  await lensShareSites();
  await chrome.scripting.unregisterContentScripts({ ids: [lensScriptId(origin)] }).catch(() => {});
};

// Workspaces asked for a site: turn it on and go there (the page then loads with the bar from its first script).
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (!change.url?.startsWith(LENS_OPEN_PREFIX)) return;
  const target = new URL(change.url).searchParams.get("url") ?? "";
  const origin = lensOriginOf(target);
  if (!origin) return;
  lensEnable(origin).then(() => chrome.tabs.update(tabId, { url: target }));
});

// Right click: «Mochi Lens en este sitio» (created in background.js's buildMenus), checked where it is on; toggling
// it reloads the tab.
const lensPaintMenu = async (tab) => {
  const origin = lensOriginOf(tab?.url ?? "");
  const isOn = Boolean(origin) && (await lensSites()).includes(origin);
  chrome.contextMenus.update(LENS_MENU, { checked: isOn }, () => void chrome.runtime.lastError);
};
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== LENS_MENU || !tab?.id) return;
  const origin = lensOriginOf(info.pageUrl ?? tab.url ?? "");
  if (!origin) return;
  if (info.checked) await lensEnable(origin);
  else await lensDisable(origin);
  chrome.tabs.reload(tab.id);
});
chrome.tabs.onActivated.addListener(({ tabId }) => chrome.tabs.get(tabId, (tab) => void lensPaintMenu(tab)));
chrome.tabs.onUpdated.addListener((_tabId, change, tab) => {
  if (change.status === "complete" && tab.active) void lensPaintMenu(tab);
});

// Registered scripts survive restarts, but not a reload of the unpacked extension: put back what storage says.
// Re-registering also updates the script list after an update of the extension.
chrome.runtime.onInstalled.addListener(async () => {
  for (const origin of await lensSites()) {
    await chrome.scripting.unregisterContentScripts({ ids: [lensScriptId(origin)] }).catch(() => {});
    await lensEnable(origin).catch(() => {});
  }
});
chrome.runtime.onStartup.addListener(() => void lensShareSites());
