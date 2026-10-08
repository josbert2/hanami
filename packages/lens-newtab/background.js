// Lens · nueva pestaña, en segundo plano: cada 30 s mira /api/runs y avisa con una notificación del navegador cuando
// una corrida pide permiso o pregunta, y cuando termina. Lo ya avisado queda en chrome.storage.session para no repetir.
"use strict";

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
  const store = await chrome.storage.session.get([SEEN_KEY, "lens-since", "lens-links"]);
  const seen = new Set(store[SEEN_KEY] ?? []);
  const links = store["lens-links"] ?? {};
  const now = Date.now();
  // La primera vuelta solo toma nota: no avisa de lo que terminó antes de que el navegador abriera.
  const since = store["lens-since"] ?? now;
  const nameOf = (id) => workspaces.find?.((ws) => ws.id === id)?.name ?? "Workspaces";
  const notes = [];

  for (const run of runs.live ?? []) {
    if (run.state !== "approval") continue;
    const isQuestion = /pregunta/i.test(run.activity ?? "");
    const key = `wait:${run.runId}:${run.activity ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!prefs.approval) continue;
    notes.push({ key, run, title: `${nameOf(run.workspaceId)} ${isQuestion ? "te hizo una pregunta" : "necesita tu permiso"}`, message: run.activity || run.title || "Una sesión espera por ti." });
  }
  for (const run of runs.recent ?? []) {
    if (!run.endedAt || run.endedAt < since || run.state !== "finished") continue;
    const key = `done:${run.runId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!prefs.finished) continue;
    notes.push({ key, run, title: `${nameOf(run.workspaceId)} terminó`, message: run.title || "Una sesión terminó." });
  }

  for (const note of notes) {
    const id = `lens:${note.key}`.slice(0, 500);
    links[id] = wsUrl(note.run.workspaceId, note.run.sessionId);
    chrome.notifications.create(id, { type: "basic", iconUrl: ICON, title: note.title, message: String(note.message).slice(0, 200), priority: note.key.startsWith("wait:") ? 2 : 0 });
  }
  const trimmedLinks = Object.fromEntries(Object.entries(links).slice(-50));
  await chrome.storage.session.set({ [SEEN_KEY]: [...seen].slice(-MAX_SEEN), "lens-since": store["lens-since"] ?? now, "lens-links": trimmedLinks });
};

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

const paintTab = async (tab) => {
  if (!tab?.id || tab.id < 0) return;
  const clear = (title) => Promise.all([chrome.action.setBadgeText({ tabId: tab.id, text: "" }), chrome.action.setTitle({ tabId: tab.id, title })]).catch(() => {});
  if (!(await detectOn())) return clear("Lens · Nueva pestaña");
  const key = tab.url ? urlKey(tab.url) : null;
  if (!key || tab.url.startsWith(UI) || tab.url.startsWith(APP)) return clear("Lens · Nueva pestaña");
  const { ok, saved = {} } = (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY] ?? {};
  const hit = saved[key];
  if (hit) {
    await Promise.all([
      chrome.action.setBadgeText({ tabId: tab.id, text: "✓" }),
      chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: BADGE_ON }),
      chrome.action.setBadgeTextColor?.({ tabId: tab.id, color: BADGE_TEXT }),
      chrome.action.setTitle({ tabId: tab.id, title: `Ya está en tus Pestañas: ${hit.title}\nClic para abrir Pestañas` }),
    ]).catch(() => {});
    return;
  }
  return clear(ok === false ? "Workspaces está apagado: no se puede saber si ya guardaste esta página" : "No está en tus Pestañas · clic para guardarla");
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

chrome.action.onClicked.addListener(async (tab) => {
  const key = tab.url ? urlKey(tab.url) : null;
  if (!(await detectOn()) || !key) return chrome.tabs.create({ url: UI });
  await refreshSaved();
  const { ok, saved = {} } = (await chrome.storage.session.get(SAVED_KEY))[SAVED_KEY] ?? {};
  if (saved[key]) return chrome.tabs.create({ url: `${UI}tabs` });
  if (!ok) {
    chrome.notifications.create(`lens:tabs-off:${Date.now()}`, { type: "basic", iconUrl: ICON, title: "Workspaces está apagado", message: "Levántalo para guardar esta página en Pestañas." });
    return;
  }
  try {
    const res = await fetch(`${API}/tabs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls: [tab.url] }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await refreshSaved();
    await paintTab(tab);
    chrome.action.setTitle({ tabId: tab.id, title: "Guardada en Pestañas · Workspaces la está leyendo" }).catch(() => {});
  } catch {
    chrome.notifications.create(`lens:tabs-fail:${Date.now()}`, { type: "basic", iconUrl: ICON, title: "No se pudo guardar", message: "Workspaces no aceptó la página. Prueba otra vez." });
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) refreshSaved().then(paintActive);
});
chrome.runtime.onInstalled.addListener(() => refreshSaved().then(paintActive));
chrome.runtime.onStartup.addListener(() => refreshSaved().then(paintActive));
refreshSaved().then(paintActive);
