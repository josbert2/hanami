// Lens · nueva pestaña, en segundo plano: cada 30 s mira /api/runs y avisa con una notificación del navegador cuando
// una corrida pide permiso o pregunta, y cuando termina. Lo ya avisado queda en chrome.storage.session para no repetir.
"use strict";
importScripts("focus-bg.js", "corner-bg.js", "vault-bg.js", "lens-inject-bg.js");

const APP = "http://localhost:4360/";
const API = `${APP}api`;
// Los enlaces abren Workspaces Next (5180); los datos siguen viniendo del servidor de 4360.
const UI = "http://localhost:5180/";
const ALARM = "lens-runs";
const ICON = "icons/icon-128.png";
const SETTINGS_KEY = "lens-newtab";
const SEEN_KEY = "lens-notified";
const MAX_SEEN = 300;

const wsUrl = (workspaceId, sessionId) => `${UI}?workspace=${encodeURIComponent(workspaceId)}${sessionId ? `&session=${encodeURIComponent(sessionId)}` : ""}`;
const getJson = async (path) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${API}${path}`, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};
const notifySettings = async () => {
  const saved = (await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY];
  return { approval: saved?.notify?.approval !== false, finished: saved?.notify?.finished !== false };
};

const check = async () => {
  let runs, workspaces;
  try {
    [runs, workspaces] = await Promise.all([getJson("/runs"), getJson("/workspaces")]);
  } catch {
    return; // Workspaces apagado: nada que avisar.
  }
  const prefs = await notifySettings();
  // Modo foco: los «terminó» se silencian mientras dura (los permisos y preguntas siguen avisando).
  const focusNow = await readFocus();
  const isQuiet = focusNow.status === "focus" && focusNow.quietDone !== false;
  const store = await chrome.storage.session.get([SEEN_KEY, "lens-since", "lens-links", "lens-answers"]);
  const seen = new Set(store[SEEN_KEY] ?? []);
  const links = store["lens-links"] ?? {};
  const now = Date.now();
  // La primera vuelta solo toma nota: no avisa de lo que terminó antes de que el navegador abriera.
  const since = store["lens-since"] ?? now;
  const nameOf = (id) => workspaces.find?.((ws) => ws.id === id)?.name ?? "Workspaces";
  const notes = [];

  // Each pending permission gets its own notification; a tool permission comes with Permitir / Rechazar buttons.
  const waiting = (runs.live ?? []).filter((run) => run.state === "approval");
  const pending = waiting.length ? ((await getJson("/permissions").catch(() => null))?.permissions ?? []) : [];
  for (const run of waiting) {
    const asks = pending.filter((permission) => permission.runId === run.runId);
    const isQuestion = asks.length ? asks.every((permission) => permission.toolName === "AskUserQuestion") : /pregunta/i.test(run.activity ?? "");
    for (const permission of asks.length ? asks : [null]) {
      const key = permission ? `perm:${permission.id}` : `wait:${run.runId}:${run.activity ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!prefs.approval) continue;
      const canAnswer = permission && permission.toolName !== "AskUserQuestion";
      const isPlan = permission?.toolName === "ExitPlanMode";
      notes.push({
        key,
        run,
        permissionId: canAnswer ? permission.id : null,
        buttons: canAnswer ? [{ title: isPlan ? "Implementar" : "Permitir" }, { title: isPlan ? "Seguir planeando" : "Rechazar" }] : undefined,
        title: `${nameOf(run.workspaceId)} ${isQuestion ? "te hizo una pregunta" : isPlan ? "propone un plan" : `quiere usar ${permission?.toolName ?? "una herramienta"}`}`,
        message: permissionDetail(permission) || run.activity || run.title || "Una sesión espera por ti.",
      });
    }
  }
  for (const run of runs.recent ?? []) {
    if (!run.endedAt || run.endedAt < since || run.state !== "finished") continue;
    const key = `done:${run.runId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!prefs.finished || isQuiet) continue;
    notes.push({ key, run, title: `${nameOf(run.workspaceId)} terminó`, message: run.title || "Una sesión terminó." });
  }

  const answers = store["lens-answers"] ?? {};
  for (const note of notes) {
    const id = `lens:${note.key}`.slice(0, 500);
    links[id] = wsUrl(note.run.workspaceId, note.run.sessionId);
    if (note.permissionId) answers[id] = note.permissionId;
    const isWait = note.key.startsWith("wait:") || note.key.startsWith("perm:");
    chrome.notifications.create(id, { type: "basic", iconUrl: ICON, title: note.title, message: String(note.message).slice(0, 200), priority: isWait ? 2 : 0, requireInteraction: Boolean(note.permissionId), ...(note.buttons ? { buttons: note.buttons } : {}) });
  }
  await chrome.storage.session.set({ "lens-answers": Object.fromEntries(Object.entries(answers).slice(-50)) });
  const trimmedLinks = Object.fromEntries(Object.entries(links).slice(-50));
  await chrome.storage.session.set({ [SEEN_KEY]: [...seen].slice(-MAX_SEEN), "lens-since": store["lens-since"] ?? now, "lens-links": trimmedLinks });
};

// The command, path or plan behind a permission, in one line for the notification.
const permissionDetail = (permission) => {
  const input = permission?.input ?? {};
  const text = input.command ?? input.file_path ?? input.path ?? input.url ?? input.pattern ?? input.plan ?? input.description ?? "";
  return String(text).replace(/\s+/g, " ").trim().slice(0, 180);
};

// Permitir / Rechazar right on the notification: the answer goes to Workspaces and the notification says how it went.
chrome.notifications.onButtonClicked.addListener(async (id, index) => {
  const answers = (await chrome.storage.session.get("lens-answers"))["lens-answers"] ?? {};
  const permissionId = answers[id];
  if (!permissionId) return;
  const choice = index === 0 ? "allow" : "deny";
  chrome.notifications.clear(id);
  try {
    const res = await fetch(`${API}/permissions/${encodeURIComponent(permissionId)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice }) });
    if (res.status === 404) throw new Error("Ya no estaba pendiente: lo respondiste en otro lado.");
    if (!res.ok) throw new Error(`Workspaces respondió ${res.status}.`);
    chrome.notifications.create(`${id}:ok`, { type: "basic", iconUrl: ICON, title: choice === "allow" ? "Permitido" : "Rechazado", message: "Claude sigue con la sesión.", priority: 0 });
    setTimeout(() => chrome.notifications.clear(`${id}:ok`), 4000);
  } catch (error) {
    chrome.notifications.create(`${id}:fail`, { type: "basic", iconUrl: ICON, title: "No se pudo responder", message: error.message || "Workspaces no responde.", priority: 1 });
  }
});

chrome.notifications.onClicked.addListener(async (id) => {
  const links = (await chrome.storage.session.get("lens-links"))["lens-links"] ?? {};
  await chrome.tabs.create({ url: links[id] ?? UI });
  chrome.notifications.clear(id);
});
const ensureAlarm = async () => {
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: 0.5 });
};
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) check(); });
chrome.runtime.onInstalled.addListener(() => { ensureAlarm(); check(); });
chrome.runtime.onStartup.addListener(() => { ensureAlarm(); check(); });
ensureAlarm();

// ¿Ya la tengo? El icono de la extensión marca con ✓ la página que ya está en tus Pestañas de Workspaces; si no está,
// un clic la guarda (Workspaces lee el título y la clasifica). Con ✓, el clic abre Pestañas. Ajustes → «Detectar si
// la página ya está en Pestañas». Las URL se comparan igual que el servidor: sin www., barra final, #ancla ni utm_*.
const SAVED_KEY = "lens-saved-tabs";
const TRACKING = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src)$/i;
const BADGE_ON = "#c6f432";
const BADGE_TEXT = "#141414";
const BADGE_OFF = "#3a3a3e";
const urlKey = (value) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
    return `${url.hostname.replace(/^www\./, "").toLowerCase()}${url.port ? `:${url.port}` : ""}${url.pathname.replace(/\/+$/, "")}${url.search}`;
  } catch {
    return null;
  }
};
const detectOn = async () => (await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]?.tabsDetect !== false;

// { ok, saved: { [key]: { id, title } } }, guardado en la sesión para no preguntarle al servidor en cada cambio de pestaña.
const refreshSaved = async () => {
  try {
    const { tabs } = await getJson("/tabs");
    const saved = {};
    for (const tab of tabs ?? []) {
      const key = urlKey(tab.url);
      if (key) saved[key] = { id: tab.id, title: tab.title || tab.url };
    }
    await chrome.storage.session.set({ [SAVED_KEY]: { ok: true, saved } });
  } catch {
    await chrome.storage.session.set({ [SAVED_KEY]: { ok: false, saved: (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY]?.saved ?? {} } });
  }
};

// The saved tab for this page: the page itself, or else one of the same site (reui.io/components counts while you
// browse reui.io/components/button or reui.io/blocks), the one whose path is closest to where you are.
const siteOf = (key) => key.split(/[/?]/)[0];
const pathOf = (key) => key.slice(siteOf(key).length).split("?")[0];
const findSaved = (saved, key) => {
  if (saved[key]) return { hit: saved[key], isExact: true };
  const site = siteOf(key);
  const path = pathOf(key);
  const sameSite = Object.keys(saved).filter((candidate) => siteOf(candidate) === site);
  if (!sameSite.length) return null;
  const score = (candidate) => {
    const savedPath = pathOf(candidate);
    const isInside = !savedPath || path === savedPath || path.startsWith(`${savedPath}/`);
    return (isInside ? 1000 : 0) + (isInside ? savedPath.length : -savedPath.length);
  };
  const best = sameSite.sort((first, second) => score(second) - score(first))[0];
  return { hit: { ...saved[best], url: best }, isExact: false };
};

const paintTab = async (tab) => {
  if (!tab?.id || tab.id < 0) return;
  const clear = (title) => Promise.all([chrome.action.setBadgeText({ tabId: tab.id, text: "" }), chrome.action.setTitle({ tabId: tab.id, title })]).catch(() => {});
  if (!(await detectOn())) return clear("Lens · Nueva pestaña");
  const key = tab.url ? urlKey(tab.url) : null;
  if (!key || tab.url.startsWith(UI) || tab.url.startsWith(APP)) return clear("Lens · Nueva pestaña");
  const { ok, saved = {} } = (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY] ?? {};
  const found = findSaved(saved, key);
  if (found) {
    const { hit, isExact } = found;
    await Promise.all([
      chrome.action.setBadgeText({ tabId: tab.id, text: "✓" }),
      chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: BADGE_ON }),
      chrome.action.setBadgeTextColor?.({ tabId: tab.id, color: BADGE_TEXT }),
      chrome.action.setTitle({
        tabId: tab.id,
        title: isExact
          ? `Ya está en tus Pestañas: ${hit.title}\nClic para abrir Pestañas`
          : `Ya tienes este sitio en Pestañas: ${hit.title} (${hit.url})\nClic para abrir Pestañas · clic derecho para guardar también esta página`,
      }),
    ]).catch(() => {});
    return;
  }
  if (ok === false) return clear("Workspaces está apagado: no se puede saber si ya guardaste esta página");
  // No está: un «+» gris en el icono, que es el botón para mandarla.
  await Promise.all([
    chrome.action.setBadgeText({ tabId: tab.id, text: "+" }),
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: BADGE_OFF }),
    chrome.action.setBadgeTextColor?.({ tabId: tab.id, color: "#ededed" }),
    chrome.action.setTitle({ tabId: tab.id, title: "No está en tus Pestañas · clic para mandarla (Alt+Shift+S)" }),
  ]).catch(() => {});
};
const paintActive = async () => {
  const tabs = await chrome.tabs.query({ active: true }).catch(() => []);
  await Promise.all(tabs.map(paintTab));
};

chrome.tabs.onActivated.addListener(({ tabId }) => chrome.tabs.get(tabId).then(paintTab, () => {}));
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.url || change.status === "complete") paintTab(tab);
});
chrome.windows.onFocusChanged.addListener(() => paintActive());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[SETTINGS_KEY]) paintActive();
});

const notify = (title, message) => chrome.notifications.create(`lens:tabs:${Date.now()}`, { type: "basic", iconUrl: ICON, title, message });

// Manda una URL a Pestañas. Si ya estaba, abre Pestañas en vez de duplicarla. Con review (lo normal), primero abre la
// pestaña para revisarla; sin review, la guarda directo y Workspaces la clasifica sola.
const sendToTabs = async (url, tab, review = true) => {
  const key = url ? urlKey(url) : null;
  if (!key) return notify("No se puede guardar", "Solo se guardan páginas http o https.");
  await refreshSaved();
  const { ok, saved = {} } = (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY] ?? {};
  if (saved[key]) return chrome.tabs.create({ url: `${UI}tabs` });
  if (!ok) return notify("Workspaces está apagado", "Levántalo para guardar esta página en Pestañas.");
  // «Estás por añadir esta web»: una pestaña nueva para revisar título, descripción, categoría y etiquetas antes.
  if (review) {
    const title = tab && urlKey(tab.url ?? "") === key ? tab.title ?? "" : "";
    return chrome.tabs.create({ url: chrome.runtime.getURL(`newtab.html?add=${encodeURIComponent(url)}${title ? `&title=${encodeURIComponent(title)}` : ""}`), index: tab?.index !== undefined ? tab.index + 1 : undefined });
  }
  try {
    const res = await fetch(`${API}/tabs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls: [url] }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await refreshSaved();
    if (tab) await paintTab(tab);
    if (tab?.id) chrome.action.setTitle({ tabId: tab.id, title: "Guardada en Pestañas · Workspaces la está leyendo" }).catch(() => {});
    if (!tab || urlKey(tab.url ?? "") !== key) notify("Guardada en Pestañas", url.slice(0, 200));
  } catch {
    notify("No se pudo guardar", "Workspaces no aceptó la página. Prueba otra vez.");
  }
};

chrome.action.onClicked.addListener(async (tab) => {
  if (!(await detectOn()) || !tab.url || !urlKey(tab.url)) return chrome.tabs.create({ url: UI });
  // A page of a site you already saved: the icon shows ✓ and opens Pestañas (the context menu still saves this page).
  const { saved = {} } = (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY] ?? {};
  if (findSaved(saved, urlKey(tab.url))) return chrome.tabs.create({ url: `${UI}tabs` });
  sendToTabs(tab.url, tab);
});

// Clic derecho en la página o en un link: «Mandar a Pestañas». Y el atajo Alt+Shift+S para la página abierta.
const MENU_PAGE = "lens-tabs-page";
const MENU_LINK = "lens-tabs-link";
const buildMenus = () => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_PAGE, title: "Mandar esta página a Pestañas", contexts: ["page"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
    chrome.contextMenus.create({ id: MENU_LINK, title: "Mandar este link a Pestañas", contexts: ["link"], targetUrlPatterns: ["http://*/*", "https://*/*"] });
    chrome.contextMenus.create({ id: LENS_MENU, title: "Mochi Lens en este sitio", type: "checkbox", contexts: ["page"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
  });
};
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_PAGE) sendToTabs(info.pageUrl ?? tab?.url, tab);
  if (info.menuItemId === MENU_LINK) sendToTabs(info.linkUrl, tab);
});
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "send-to-tabs") return;
  const target = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (target?.url) sendToTabs(target.url, target);
});
chrome.runtime.onInstalled.addListener(buildMenus);
// La pestaña de «Añadir» avisa al guardar: el icono pasa a ✓ sin esperar la próxima vuelta.
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "tabs-saved") refreshSaved().then(paintActive);
  return false;
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) refreshSaved().then(paintActive);
});
chrome.runtime.onInstalled.addListener(() => refreshSaved().then(paintActive));
chrome.runtime.onStartup.addListener(() => refreshSaved().then(paintActive));
refreshSaved().then(paintActive);
