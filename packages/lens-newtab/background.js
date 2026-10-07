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
