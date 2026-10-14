// Lens · nueva pestaña. Lee Workspaces en localhost:4360 y lo pinta en uno de tres diseños.
"use strict";

const APP = "http://localhost:4360/";
const API = `${APP}api`;
// Los enlaces abren Workspaces Next (5180); los datos siguen viniendo del servidor de 4360.
const UI = "http://localhost:5180/";
const START_CMD = "cd ~/root/personal/react-scan-lens/packages/workspaces && node server.mjs";
const REFRESH_MS = 15000;
const SESSIONS_TTL_MS = 60000;
const WAKE_MS = 6000;
const DANCE_MS = 4500;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// ── Ajustes (chrome.storage.local, con localStorage de respaldo) ──────────────
const DEFAULTS = { layout: "welcome", seconds: false, sleepIdle: true, talk: true, outfits: true, dance: true, name: "", sections: { resume: true, tabs: true, live: true, pet: true }, clock: { preset: "grafito", from: "#ffffff", to: "#c6f432", shine: true }, notify: { approval: true, finished: true }, tabsDetect: true, corner: { enabled: true, side: "right", pops: true }, sounds: true, background: "none", bgPalette: "aurora", glyphPreset: "spirit", glyphStill: false };
const STORE_KEY = "lens-newtab";
const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage?.local;
const loadSettings = async () => {
  let saved = null;
  try {
    if (hasChromeStorage) saved = (await chrome.storage.local.get(STORE_KEY))[STORE_KEY];
  } catch {}
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch {}
  }
  return { ...DEFAULTS, ...(saved ?? {}), sections: { ...DEFAULTS.sections, ...(saved?.sections ?? {}) }, clock: { ...DEFAULTS.clock, ...(saved?.clock ?? {}) }, notify: { ...DEFAULTS.notify, ...(saved?.notify ?? {}) }, corner: { ...DEFAULTS.corner, ...(saved?.corner ?? {}) } };
};
const saveSettings = (value) => {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(value)); } catch {}
  try { if (hasChromeStorage) chrome.storage.local.set({ [STORE_KEY]: value }); } catch {}
};

// ── Estado ───────────────────────────────────────────────────────────────────
const state = {
  settings: { ...DEFAULTS },
  status: "loading", // loading | ready | offline
  workspaces: [],
  profiles: [],
  live: [],
  recentRuns: [],
  tabs: [],
  sessionsByWs: new Map(), // id -> { at, list }
  query: "",
  selected: 0,
  confirm: null, // { kind: "board" | "claude", ws, text } mientras pides confirmación de un pedido
  woke: new Map(), // workspaceId -> hasta cuándo su Mochi muestra "finished" tras terminar
};
// Ganchos para live.js (permisos, sonidos, sincronización, fondo): se llaman después de cada refresco y render.
const hooks = { afterRefresh: [], afterRender: [], afterSettings: [] };

// ── Utilidades ───────────────────────────────────────────────────────────────
const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icon = (name, size = 18) => `<svg class="ic s${size}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// The profiles that list this workspace; one without its own list (Principal) only counts when no other claims it.
const profilesOf = (ws) => {
  const own = state.profiles.filter((p) => Array.isArray(p.workspaceIds) && p.workspaceIds.includes(ws.id));
  return own.length ? own : state.profiles.filter((p) => !Array.isArray(p.workspaceIds));
};
const profileTag = (ws) => profilesOf(ws).map((p) => `<span class="slot-profile" style="--p:${esc(p.color)}"><i></i>${esc(p.name)}</span>`).join("");
const wsUrl = (workspaceId, sessionId) => `${UI}?workspace=${encodeURIComponent(workspaceId)}${sessionId ? `&session=${encodeURIComponent(sessionId)}` : ""}`;
const NEW_WS_URL = `${UI}?new=workspace`;
const pad = (n) => String(n).padStart(2, "0");
const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dateLabel = (d) => `${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const hhmm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const greeting = () => {
  const h = new Date().getHours();
  const base = h >= 5 && h < 12 ? "Buenos días" : h >= 12 && h < 20 ? "Buenas tardes" : "Buenas noches";
  const name = state.settings.name.trim();
  return name ? `${base}, ${name}` : base;
};
const ago = (t) => {
  if (!t) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "recién";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 172800) return "ayer";
  return `hace ${Math.floor(s / 86400)} días`;
};
const since = (t) => { const m = Math.max(0, Math.floor((Date.now() - t) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const hexToRgb = (hex) => {
  const v = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(v)) return null;
  return [0, 2, 4].map((o) => parseInt(v.slice(o, o + 2), 16) / 255);
};
const mixWhite = (hex, amount) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return "";
  return `#${rgb.map((c) => Math.round((c + (1 - c) * amount) * 255).toString(16).padStart(2, "0")).join("")}`;
};
// El Mochi de cada workspace: su color propio si lo eligió en la app, si no un tinte suave del color del workspace.
const mochiBody = (ws) => {
  const choice = ws?.mochiColor;
  if (choice && choice !== "classic" && choice !== "workspace" && hexToRgb(choice)) return choice;
  return ws?.color ? mixWhite(ws.color, 0.5) : "";
};
// Sus accesorios (los que eligió en los ajustes del workspace de la app), como "crown,scarf".
const mochiOutfit = (ws) => {
  if (!state.settings.outfits) return "";
  const value = ws?.mochiOutfit;
  return (Array.isArray(value) ? value : value ? [value] : []).filter((id) => typeof id === "string").join(",");
};

// ── Datos ────────────────────────────────────────────────────────────────────
const getJson = async (path, timeout = 4000) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`${API}${path}`, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};
const cleanTitle = (title) => {
  const t = String(title || "").trim();
  if (!t || t.startsWith("[")) return "";
  return t;
};

const refresh = async () => {
  try {
    const [workspaces, runs, tabs, profiles] = await Promise.all([
      getJson("/workspaces"),
      getJson("/runs").catch(() => ({ live: [], recent: [] })),
      getJson("/tabs").catch(() => ({ tabs: [] })),
      getJson("/profiles").catch(() => ({ profiles: [] })),
    ]);
    const before = state.status === "ready" ? new Map(state.workspaces.map((ws) => [ws.id, wsStatus(ws).key])) : null;
    state.workspaces = Array.isArray(workspaces) ? workspaces : [];
    state.live = runs.live ?? [];
    if (before) {
      for (const ws of state.workspaces) {
        const was = before.get(ws.id);
        const now = liveOf(ws.id).length ? "busy" : "rest";
        if ((was === "working" || was === "approval") && now === "rest") {
          state.woke.set(ws.id, Date.now() + WAKE_MS);
          setTimeout(render, WAKE_MS + 50);
          for (const fn of hooks.afterRefresh) fn({ type: "finished", ws });
        }
      }
    }
    state.recentRuns = runs.recent ?? [];
    state.tabs = tabs.tabs ?? [];
    state.profiles = profiles.profiles ?? [];
    state.status = "ready";
    await loadSessionTitles();
  } catch {
    state.status = "offline";
  }
  render();
  for (const fn of hooks.afterRefresh) fn({ type: "refresh" });
};
// Títulos de sesión: /workspaces/:id/sessions, solo de los workspaces con actividad reciente y con caché de un minuto.
const loadSessionTitles = async () => {
  const now = Date.now();
  const targets = [...state.workspaces].sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0)).slice(0, 6);
  await Promise.all(targets.map(async (ws) => {
    const cached = state.sessionsByWs.get(ws.id);
    const newest = ws.recentSessions?.[0]?.mtime ?? 0;
    if (cached && now - cached.at < SESSIONS_TTL_MS && cached.newest === newest) return;
    const list = await getJson(`/workspaces/${ws.id}/sessions`).catch(() => null);
    if (list) state.sessionsByWs.set(ws.id, { at: now, newest, list });
  }));
};

// ── Derivados ────────────────────────────────────────────────────────────────
const wsById = (id) => state.workspaces.find((w) => w.id === id);
const liveOf = (id) => state.live.filter((r) => r.workspaceId === id);
const wsStatus = (ws) => {
  const runs = liveOf(ws.id);
  const waiting = runs.filter((r) => r.state === "approval" || r.state === "question").length;
  const working = runs.filter((r) => r.state === "working").length;
  const dirty = ws.git?.dirtyFiles ?? 0;
  if (waiting) return { key: "approval", mochi: "approval", label: "Esperando permiso", dot: "wait" };
  if (working) return { key: "working", mochi: "working", label: `Trabajando${working > 1 ? ` · ${working}` : ""}`, dot: "work" };
  // Recién terminó: se despierta un rato con "finished" antes de volver a dormir.
  if ((state.woke.get(ws.id) ?? 0) > Date.now()) return { key: dirty ? "dirty" : "idle", mochi: "finished", label: "Terminó", dot: "ok" };
  // Not working: the Mochi naps (closed eyes, a slow breath and «z») unless you turn it off in the settings.
  const rest = state.settings.sleepIdle ? "sleeping" : "idle";
  if (dirty) return { key: "dirty", mochi: rest, label: `${dirty} sin commit`, git: true };
  return { key: "idle", mochi: rest, label: "Al día" };
};
const sortedWorkspaces = () => {
  const rank = { approval: 0, working: 1, dirty: 2, idle: 3 };
  return [...state.workspaces].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const r = rank[wsStatus(a).key] - rank[wsStatus(b).key];
    return r || (b.lastActivity ?? 0) - (a.lastActivity ?? 0);
  });
};
const recentSessions = (limit = 6) => {
  const runTitle = new Map();
  for (const run of [...state.recentRuns, ...state.live]) if (run.sessionId && run.title && !runTitle.has(run.sessionId)) runTitle.set(run.sessionId, run.title);
  const all = [];
  for (const ws of state.workspaces) {
    const archived = new Set(ws.archivedSessions ?? []);
    const titles = new Map((state.sessionsByWs.get(ws.id)?.list ?? []).map((s) => [s.sessionId, s]));
    const pool = titles.size
      ? [...titles.values()].map((s) => ({ id: s.sessionId, mtime: s.lastModified, title: s.title }))
      : (ws.recentSessions ?? []).map((s) => ({ id: s.id, mtime: s.mtime }));
    for (const s of pool.slice(0, 8)) {
      if (archived.has(s.id)) continue;
      const title = cleanTitle(s.title) || cleanTitle(runTitle.get(s.id)) || "Sesión sin título";
      all.push({ ws, id: s.id, mtime: s.mtime, title });
    }
  }
  return all.sort((a, b) => b.mtime - a.mtime).slice(0, limit);
};
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const tabName = (t) => t.siteName || t.title || hostOf(t.url);
const fav = (t) => `<span class="fav">${t.favicon ? `<img src="${esc(t.favicon)}" alt="" loading="lazy">` : esc(tabName(t).charAt(0).toUpperCase())}</span>`;

// ── Mochi (motor real de la app, con respaldo) ───────────────────────────────
const engines = new Map(); // key -> { engine, state, color }
const mochi = (key, size, mochiState, ws, extra = "") => {
  const scale = 2;
  return `<canvas class="mochi ${extra}" data-key="${esc(key)}" data-mochi="${mochiState}" data-color="${esc(ws && mochiState !== "sleeping" ? mochiBody(ws) : "")}" data-outfit="${esc(mochiOutfit(ws))}" width="${size * scale}" height="${size * scale}" style="width:${size}px;height:${size}px" aria-hidden="true"></canvas>`;
};
let lastPaint = 0;
// Con mochi-extras.js: accesorios y baile. Al terminar una corrida su Mochi baila unos segundos en vez de la vuelta
// del motor (setState("finished") gira; esa única vez el giro se salta). Con movimiento reducido, como siempre.
const wearOutfit = (extras, engine, outfit, animated) => {
  const ids = outfit ? outfit.split(",") : [];
  if (extras.setOutfits) extras.setOutfits(engine, ids, { animated });
  else extras.setOutfit(engine, ids[0] ?? null, { animated });
};
const paint = (time) => {
  const lib = window.MochiEngine;
  const extras = window.MochiExtras;
  const calmStep = reducedMotion.matches ? 1000 : 33;
  if (lib && time - lastPaint >= calmStep) {
    const step = Math.min(0.1, (time - (lastPaint || time)) / 1000);
    lastPaint = time;
    for (const canvas of document.querySelectorAll("canvas.mochi")) {
      const key = canvas.dataset.key;
      let entry = engines.get(key);
      if (!entry) {
        entry = { engine: new lib.BotEngine(), state: null, color: null, outfit: null, danceUntil: 0 };
        engines.set(key, entry);
      }
      const engine = entry.engine;
      const wanted = canvas.dataset.mochi || "idle";
      if (entry.state !== wanted) {
        const finishing = entry.state !== null && entry.state !== "finished" && wanted === "finished";
        if (finishing && extras && state.settings.dance && !reducedMotion.matches) {
          engine.doRoll = () => {};
          try { engine.setState(wanted); } finally { delete engine.doRoll; }
          extras.setDancing(engine, true);
          entry.danceUntil = time + DANCE_MS;
        } else engine.setState(wanted, entry.state === null);
        entry.state = wanted;
      }
      if (entry.danceUntil && time >= entry.danceUntil) {
        extras?.setDancing(engine, false);
        entry.danceUntil = 0;
      }
      const color = canvas.dataset.color || "";
      if (entry.color !== color) {
        entry.color = color;
        engine.bodyColor = color ? hexToRgb(color) : null;
      }
      const outfit = canvas.dataset.outfit || "";
      if (extras && entry.outfit !== outfit) {
        wearOutfit(extras, engine, outfit, entry.outfit !== null && !reducedMotion.matches);
        entry.outfit = outfit;
      }
      const dt = reducedMotion.matches ? 0.016 : step;
      if (extras) extras.update(engine, dt); else engine.update(dt);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (extras) extras.draw(ctx, engine, canvas.width, canvas.height); else engine.draw(ctx, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(paint);
};

// ── Bento de la Escena: «Seguir donde quedaste» + Mochi mascota (docs/mockups/20261007-seguir-y-mascota.html, variante 3) ──
// La sesión más reciente va grande con el color de su workspace, la mascota ocupa el bloque de la derecha
// y las demás sesiones llenan lo que queda; al final, un acceso a todas las sesiones en Workspaces.
const bentoTile = (s, cls = "") => `<a class="tile ${cls}" href="${wsUrl(s.ws.id, s.id)}" style="--ws:${esc(s.ws.color)}">
  <span class="tile-when tnum"><i class="tl-dot"></i>${hhmm(s.mtime)} · ${ago(s.mtime)}</span>
  <span class="tile-t">${esc(s.title)}</span>
  <span class="tile-ws">${mochi(`bento-${s.id}`, 22, cls === "big" ? "finished" : "idle", s.ws)}<span class="trunc">${esc(s.ws.name)}${profilesOf(s.ws).length ? ` · ${esc(profilesOf(s.ws).map((p) => p.name).join(", "))}` : ""}</span>${icon("arrow-right", 16)}</span>
</a>`;
const bento = (sessions) => {
  if (state.status !== "ready") return "";
  const resume = sec("resume") ? sessions : [];
  const showPet = sec("pet");
  if (!resume.length && !showPet) return "";
  const [first, ...rest] = resume;
  const pet = showPet ? `<div class="tile pet-tile pet-card">${petSlot()}</div>` : "";
  const sizes = ["", "", "wide"];
  return `<div class="sec-head"><h3>${resume.length ? "Seguir donde quedaste" : "Mochi mascota"}</h3></div>
    <div class="bento">
      ${first ? bentoTile(first, "big") : ""}${pet}
      ${rest.map((s, i) => bentoTile(s, sizes[i] ?? "")).join("")}
      ${resume.length ? `<a class="tile wide tile-all" href="${UI}"><span class="tile-t">Ver todas las sesiones</span><span class="m">Abre Workspaces</span></a>` : ""}
    </div>`;
};

// ── Mochi mascota (mochi-pet.js, la misma del showcase de la app) ────────────
// Un solo widget que se muda al hueco [data-pet-slot] de cada diseño después de cada render, para no perder su estado.
let pet = null;
const petSlot = () => `<div class="pet-slot" data-pet-slot></div>`;
const placePet = () => {
  const slot = document.querySelector("[data-pet-slot]");
  if (!state.settings.sections.pet) { pet?.destroy(); pet = null; return; }
  if (!slot || !window.MochiPet || !window.MochiEngine) { pet?.element.remove(); return; }
  if (!pet) {
    const holder = document.createElement("div");
    pet = window.MochiPet.mount(holder, { api: API, size: 170, storageKey: "lens-newtab-mascota" });
  }
  if (pet.element.parentElement !== slot) slot.append(pet.element);
};
hooks.afterRender.push(placePet);

// ── Piezas compartidas ───────────────────────────────────────────────────────
const pill = (st) => {
  if (st.dot) return `<span class="pill"><i class="dot dot-${st.dot}"></i>${esc(st.label)}</span>`;
  if (st.git) return `<span class="pill">${icon("git", 14)}${esc(st.label)}</span>`;
  return `<span class="pill pill-quiet">${esc(st.label)}</span>`;
};
const summary = () => {
  const working = state.live.filter((r) => r.state === "working").length;
  const waiting = state.live.filter((r) => r.state === "approval" || r.state === "question").length;
  const parts = [];
  if (working) parts.push(`${plural(working, "sesión trabajando", "sesiones trabajando")}`);
  if (waiting) parts.push(`${waiting} ${waiting === 1 ? "espera" : "esperan"} tu permiso`);
  return parts.join(" · ");
};
// ── Reloj grande: Sora con gradiente elegible y brillo que pasa ──────────────
// Todos los gradientes van de claro arriba a su color abajo, para leerse bien sobre #1a1a1a.
const CLOCK_PRESETS = [
  { key: "grafito", name: "Grafito", fill: "linear-gradient(180deg, #fff 22%, #e2dbcf 58%, color-mix(in srgb, #c6f432 60%, #e2dbcf) 88%)" },
  { key: "lima", name: "Lima", fill: "linear-gradient(180deg, #f3ffd1 12%, #c6f432 82%)" },
  { key: "cian", name: "Cian", fill: "linear-gradient(180deg, #e6fbff 12%, #22d3ee 85%)" },
  { key: "atardecer", name: "Atardecer", fill: "linear-gradient(180deg, #f5a524 15%, #f472b6 88%)" },
  { key: "aurora", name: "Aurora", fill: "linear-gradient(180deg, #c6f432 10%, #22d3ee 52%, #a78bfa 92%)" },
  { key: "mono", name: "Mono", fill: null },
  { key: "mochi", name: "Mochi", fill: null },
];
const HEX = /^#[0-9a-f]{6}$/i;
const safeColor = (c, fallback) => (typeof c === "string" && CSS.supports("color", c) && !/[;"<>]/.test(c) ? c : fallback);
const mochiFill = () => {
  const c = safeColor(sortedWorkspaces()[0]?.color, "#c6f432");
  return `linear-gradient(180deg, color-mix(in srgb, ${c} 30%, #fff) 12%, color-mix(in srgb, ${c} 85%, #fff) 88%)`;
};
const customFill = (from, to) => `linear-gradient(180deg, ${HEX.test(from) ? from : "#ffffff"} 15%, ${HEX.test(to) ? to : "#c6f432"} 88%)`;
const clockFill = () => {
  const c = state.settings.clock;
  if (c.preset === "custom") return customFill(c.from, c.to);
  if (c.preset === "mochi") return mochiFill();
  return CLOCK_PRESETS.find((p) => p.key === c.preset)?.fill ?? null;
};
// Cada carácter en su caja: el reloj sólo cambia el texto de las que cambian, así la entrada y el brillo no se reinician.
const clockChars = (d) => ({ main: `${pad(d.getHours())}:${pad(d.getMinutes())}`, sec: state.settings.seconds ? pad(d.getSeconds()) : "" });
// With Number Flow (vendored in number-flow.js) each part is an animated number: digits roll to the next value.
const hasNumberFlow = () => Boolean(window.NumberFlow && customElements.get("number-flow"));
const clockDigits = (d) => {
  const { main, sec } = clockChars(d);
  if (hasNumberFlow()) {
    const flow = (part, i) => `<number-flow class="d nf" data-part="${part}" style="--i:${i}"></number-flow>`;
    // The gradient can't reach Number Flow's digits (they live in its shadow tree), so they're drawn white on black and
    // a gradient layer multiplies over them; the block then screens onto the page, where its black disappears.
    return `<span class="nf-main">${flow("h", 0)}<span class="d" style="--i:2">:</span>${flow("m", 3)}<i class="nf-tint" aria-hidden="true"></i></span>${sec ? `<span class="sec">${flow("s", 5)}</span>` : ""}`;
  }
  const box = (ch, i) => `<span class="d" style="--i:${i}">${ch}</span>`;
  return [...main].map(box).join("") + (sec ? `<span class="sec">${[...sec].map((ch, i) => box(ch, main.length + i)).join("")}</span>` : "");
};
const syncFlows = (d) => {
  const values = { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() };
  for (const el of document.querySelectorAll("number-flow.nf")) {
    const value = values[el.dataset.part];
    if (!el._lensReady) {
      el.format = { minimumIntegerDigits: 2, useGrouping: false };
      el.trend = 1;
      el.animated = !reducedMotion.matches;
      // Seconds change every second: a short roll, so they're readable instead of always mid-spin.
      if (el.dataset.part === "s") el.spinTiming = el.transformTiming = { duration: 380, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };
      el._lensReady = true;
      el.update(value);
    } else if (el.value !== value) el.update(value);
  }
};
const bigClock = (d) => {
  const fill = clockFill();
  const shine = state.settings.clock.shine && fill !== null && !reducedMotion.matches;
  // With Number Flow the shine runs inside the gradient layer (a white band that sweeps across), not as a copy on top.
  return `<div class="clock tnum${shine && hasNumberFlow() ? " is-shine" : ""}" data-fill="${fill ? "grad" : "mono"}"${fill ? ` style="--clock-fill:${esc(fill)}"` : ""} role="timer" aria-label="${clockChars(d).main}">
    <span class="clock-face js-clock-face" aria-hidden="true">${clockDigits(d)}</span>${shine && !hasNumberFlow() ? `<span class="clock-glint" aria-hidden="true"><span class="clock-glint-in js-clock-face">${clockDigits(d)}</span></span>` : ""}</div>`;
};
// Entrada sólo al abrir la pestaña. Si se repinta a mitad, --intro-t la deja seguir donde iba.
const INTRO_MS = 2600;
let introStart = 0;
const intro = () => !reducedMotion.matches && performance.now() - introStart < INTRO_MS;
const words = (text, start, step = 80) => intro() ? text.split(" ").map((w, i) => `<span class="intro-w" style="--d:${start + i * step}ms">${esc(w)}</span>`).join(" ") : esc(text);

const clockText = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}${state.settings.seconds ? `:${pad(d.getSeconds())}` : ""}`;
const offlineBlock = (size = 72) => `
  <div class="offline">
    ${mochi("offline", size, "sleeping", null)}
    <h4>Workspaces está apagado</h4>
    <p>No hay respuesta en localhost:4360. Levántalo en una terminal y esta pestaña se actualiza sola.</p>
    <div class="code mono"><span>${esc(START_CMD)}</span><button class="icon-btn" type="button" data-copy aria-label="Copiar comando">${icon("copy", 16)}</button></div>
    <div class="row-actions"><button class="btn" type="button" data-wake ${wake.busy ? "disabled" : ""}>${icon("terminal", 16)}${wake.busy ? "Levantando…" : "Levantar Workspaces"}</button><button class="btn ghost" type="button" data-retry>${icon("refresh-2", 16)}Reintentar</button></div>
    ${wake.note ? `<p class="muted wake-note">${wake.note}</p>` : ""}
  </div>`;
// «Levantar Workspaces»: asks the native helper (native/install.sh, once per PC) to start the service, then waits for it.
const NATIVE_HOST = "dev.josbert.lens";
const wake = { busy: false, note: "" };
const wakeWorkspaces = () => {
  if (wake.busy) return;
  if (!globalThis.chrome?.runtime?.sendNativeMessage) {
    wake.note = "Esto funciona solo con la extensión instalada.";
    return render();
  }
  wake.busy = true;
  wake.note = "";
  render();
  chrome.runtime.sendNativeMessage(NATIVE_HOST, { cmd: "start" }, async (reply) => {
    const error = chrome.runtime.lastError;
    if (error || !reply?.ok) {
      wake.busy = false;
      wake.note = error
        ? `Falta el ayudante de Lens en esta PC. Instálalo una vez con <code class="mono">packages/lens-newtab/native/install.sh</code> y recarga la extensión.`
        : `No pude levantarlo: ${esc(reply?.error || "sin detalle")}`;
      return render();
    }
    // The server takes a few seconds: try every second for up to 30 s.
    for (let attempt = 0; attempt < 30 && state.status === "offline"; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await refresh();
    }
    wake.busy = false;
    if (state.status === "offline") wake.note = "Arrancó, pero todavía no responde. Revisa el log del servicio.";
    render();
  });
};
const launcherInput = (placeholder) => `<input id="q" type="text" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" aria-label="Buscar" aria-controls="results" value="${esc(state.query)}">`;
const sec = (name) => state.settings.sections[name];

// ── Diseño 1 · Bienvenida ────────────────────────────────────────────────────
const welcome = () => {
  const ready = state.status === "ready";
  const list = sortedWorkspaces();
  const lead = list[0];
  const sessions = recentSessions(5);
  const sub = `<span class="js-clock">${clockText()}</span> · ${dateLabel(new Date())}${ready && summary() ? ` · ${summary()}` : ""}`;
  const body = state.status === "loading"
    ? `<div class="w-ws">${'<div class="sk-card"><div class="sk blob"></div><div class="sk line"></div><div class="sk line s"></div></div>'.repeat(5)}</div>`
    : state.status === "offline" ? `<div class="card">${offlineBlock(110)}</div>`
    : `<div class="w-ws">
        ${list.map((ws) => { const st = wsStatus(ws); return `<a class="ws-card" href="${wsUrl(ws.id)}">
          <div class="ws-top">${mochi(`ws-${ws.id}`, 72, st.mochi, ws)}<span class="when tnum">${ago(ws.lastActivity)}</span></div>
          <strong class="trunc">${esc(ws.name)}</strong><span class="path mono trunc">${esc(ws.git?.branch ? `${ws.displayPath} · ${ws.git.branch}` : ws.displayPath)}</span>
          <div class="ws-foot">${pill(st)}</div></a>`; }).join("")}
      </div>
      ${sec("resume") || sec("tabs") || sec("pet") ? `<div class="w-bottom">
        ${sec("resume") ? `<div class="card list"><div class="card-head"><h3>Seguir donde quedaste</h3><span class="muted">Últimas sesiones</span></div>
          ${sessions.length ? sessions.map((s) => `<a class="row" href="${wsUrl(s.ws.id, s.id)}">${mochi(`row-${s.ws.id}`, 38, "idle", s.ws)}<span class="grow"><span class="t trunc">${esc(s.title)}</span><span class="m">${esc(s.ws.name)} · ${ago(s.mtime)}</span></span>${icon("arrow-right", 16)}</a>`).join("") : `<p class="row m">Todavía no hay sesiones. Abre un workspace y empieza una.</p>`}
        </div>` : ""}
        ${sec("tabs") ? `<div class="card list"><div class="card-head"><h3>Pestañas guardadas</h3><span class="muted">${icon("bookmark", 14)} ${plural(state.tabs.length, "guardada", "guardadas")}</span></div>
          ${state.tabs.length ? state.tabs.slice(0, 5).map((t) => `<a class="row" href="${esc(t.url)}">${fav(t)}<span class="grow"><span class="t trunc">${esc(tabName(t))}</span><span class="m trunc">${esc(hostOf(t.url))}</span></span>${t.category ? `<span class="pill pill-quiet">${esc(t.category)}</span>` : ""}</a>`).join("") : `<p class="row m">Las pestañas que guardes desde Lens aparecen aquí.</p>`}
        </div>` : ""}
        ${sec("pet") ? `<div class="card pet-card"><div class="card-head"><h3>Mochi mascota</h3><span class="muted">Su ánimo sigue tus corridas de hoy</span></div>${petSlot()}</div>` : ""}
      </div>` : ""}`;
  return `<div class="l-welcome">
    <div class="topbar">
      <span class="brand">${mochi("brand", 32, "idle", { color: "#c6f432" })}Lens Workspaces</span>
      <span class="spacer"></span>
      <span class="live"><i class="dot ${ready ? "dot-ok" : "dot-off"}"></i>${ready ? "En línea" : state.status === "offline" ? "Apagado" : "Conectando"} · localhost:4360</span>
      <a class="btn ghost" href="${UI}">Abrir Workspaces ${icon("arrow-right", 16)}</a>
    </div>
    <div class="w-hero">
      <div class="hero-stage" style="--ws:${esc(lead?.color ?? "#c6f432")}"><div class="hero-glow"></div>
        ${ready && lead ? `<p class="bubble">¿Seguimos con ${esc(lead.name)}?</p>` : ""}
        ${mochi("hero", 200, state.status === "offline" ? "sleeping" : "idle", lead ?? null, "float")}
      </div>
      <h1>${words(greeting(), 200)}</h1>
      <p class="sub tnum intro-fade" style="--d:480ms">${sub}</p>
      <label class="launcher">${icon("search", 20)}${launcherInput("Salta a un workspace, una sesión o una pestaña guardada")}<kbd>/</kbd><div class="results" id="results" role="listbox" hidden></div></label>
      <div class="hero-actions">
        <a class="btn primary" href="${NEW_WS_URL}">${icon("add", 16)}Nuevo workspace</a>
      </div>
    </div>
    <div class="w-body">${body}</div>
  </div>`;
};

// ── Diseño 2 · Lo vivo primero ───────────────────────────────────────────────
const liveFirst = () => {
  const list = sortedWorkspaces();
  const runs = [...state.live].sort((a, b) => (a.state === "approval" ? -1 : 0) - (b.state === "approval" ? -1 : 0) || b.startedAt - a.startedAt);
  const waiting = runs.filter((r) => r.state === "approval" || r.state === "question").length;
  const working = runs.filter((r) => r.state === "working").length;
  const sessions = recentSessions(6);
  let main;
  if (state.status === "loading") main = `<section><div class="sec-head"><h3>Ahora mismo</h3></div>${'<div class="live-card ghost"><div class="sk blob"></div><div class="grow"><div class="sk line"></div><div class="sk line s"></div></div></div>'.repeat(3)}</section>`;
  else if (state.status === "offline") main = `<section><div class="sec-head"><h3>Ahora mismo</h3><span class="muted">Sin conexión</span></div><div class="card">${offlineBlock(80)}</div></section>`;
  else main = `
    ${sec("live") ? `<section><div class="sec-head"><h3>Ahora mismo</h3><span class="muted">${runs.length ? [waiting && `${waiting} ${waiting === 1 ? "espera" : "esperan"} tu permiso`, working && `${working} trabajando`].filter(Boolean).join(" · ") : "Todo tranquilo"}</span></div>
      ${runs.length ? runs.map((run) => { const ws = wsById(run.workspaceId); const wait = run.state === "approval" || run.state === "question"; return `<div class="live-card ${wait ? "is-wait" : ""}">
        ${mochi(`run-${run.runId}`, 72, wait ? "approval" : "working", ws)}
        <div class="grow"><div class="lc-top">${wait ? `<span class="pill"><i class="dot dot-wait"></i>${run.state === "question" ? "Tiene una pregunta" : "Esperando permiso"}</span>` : `<span class="pill"><i class="dot dot-work"></i>Trabajando · ${since(run.startedAt)}</span>`}<span class="m">${esc(ws?.name ?? "")}${ws?.git?.branch ? ` · ${esc(ws.git.branch)}` : ""}</span></div>
          <p class="lc-title trunc">${esc(run.title || "Sesión nueva")}</p>${run.activity ? `<p class="lc-act mono trunc">${esc(run.activity)}</p>` : ""}</div>
        <a class="btn ${wait ? "light" : "ghost"}" href="${wsUrl(run.workspaceId, run.sessionId)}">${wait ? "Revisar" : "Abrir"} ${icon("arrow-right", 16)}</a>
      </div>`; }).join("") : `<div class="live-card ghost">${mochi("calm", 56, "idle", null)}<div class="grow"><p class="lc-title">Ninguna sesión está trabajando</p><p class="m">Las corridas y los permisos aparecen aquí apenas empiezan.</p></div></div>`}
    </section>` : ""}
    ${sec("resume") ? `<section><div class="sec-head"><h3>Seguir donde quedaste</h3></div>
      <div class="card timeline">${sessions.length ? sessions.map((s) => `<a class="tl-row" href="${wsUrl(s.ws.id, s.id)}"><span class="tl-h tnum">${Date.now() - s.mtime < 86400000 ? hhmm(s.mtime) : ago(s.mtime)}</span><span class="tl-dot" style="--ws:${esc(s.ws.color)}"></span><span class="grow t trunc">${esc(s.title)}</span><span class="m">${esc(s.ws.name)}</span>${icon("arrow-right", 16)}</a>`).join("") : `<p class="tl-row m">Todavía no hay sesiones.</p>`}</div>
    </section>` : ""}`;
  const rail = state.status !== "ready" ? "" : `
    <div class="card rail"><div class="card-head"><h3>Workspaces</h3><span class="muted">${list.length}</span></div>
      ${list.map((ws) => { const st = wsStatus(ws); return `<a class="rw" href="${wsUrl(ws.id)}">${mochi(`rail-${ws.id}`, 42, st.mochi, ws)}<span class="grow"><span class="t trunc">${esc(ws.name)}</span><span class="m mono trunc">${esc(ws.git ? `${ws.git.branch}${ws.git.dirtyFiles ? ` · ${ws.git.dirtyFiles} sin commit` : ""}` : ws.displayPath)}</span></span>${st.dot ? `<i class="dot dot-${st.dot}" title="${esc(st.label)}"></i>` : ""}</a>`; }).join("")}
      <a class="rw add" href="${NEW_WS_URL}">${icon("add")}<span class="grow t">Nuevo workspace</span></a>
    </div>
    ${sec("pet") ? `<div class="card rail pet-card"><div class="card-head"><h3>Mochi mascota</h3></div>${petSlot()}</div>` : ""}
    ${sec("tabs") && state.tabs.length ? `<div class="card rail"><div class="card-head"><h3>Pestañas guardadas</h3><span class="muted">${state.tabs.length}</span></div>
      <div class="tab-grid">${state.tabs.slice(0, 6).map((t) => `<a class="tab-tile" href="${esc(t.url)}">${fav(t)}<span class="t trunc">${esc(tabName(t))}</span><span class="m trunc">${esc(t.category || hostOf(t.url))}</span></a>`).join("")}</div>
    </div>` : ""}`;
  return `<div class="l-live">
    <div class="v2-top">
      <div><h1>${words(greeting(), 120)}</h1><p class="sub tnum intro-fade" style="--d:360ms"><span class="js-clock">${clockText()}</span> · ${dateLabel(new Date())}</p></div>
      <label class="launcher slim">${icon("search")}${launcherInput("Buscar workspace, sesión o pestaña")}<kbd>Ctrl K</kbd><div class="results" id="results" role="listbox" hidden></div></label>
      <a class="btn primary" href="${NEW_WS_URL}">${icon("add", 16)}Nuevo workspace</a>
    </div>
    <div class="v2-grid"><div class="v2-main">${main}</div><aside class="v2-rail">${rail}</aside></div>
  </div>`;
};

// ── Diseño 3 · Escena de Mochis ──────────────────────────────────────────────
const scene = () => {
  const list = sortedWorkspaces().slice(0, 6);
  const sessions = recentSessions(4);
  const working = state.live.filter((r) => r.state === "working").length;
  const waitingRuns = state.live.filter((r) => r.state === "approval" || r.state === "question");
  const waitWs = waitingRuns[0] ? wsById(waitingRuns[0].workspaceId) : null;
  let line = "Todos tus Mochis están tranquilos.";
  if (state.status === "offline") line = "Workspaces está apagado. Tus Mochis duermen.";
  else if (state.status === "loading") line = "Despertando a tus Mochis…";
  else if (working || waitingRuns.length) {
    const bits = [];
    if (working) bits.push(`${plural(working, "Mochi trabajando", "Mochis trabajando")}`);
    if (waitingRuns.length) bits.push(`${waitingRuns.length} esperando tu permiso${waitWs ? ` en ${waitWs.name}` : ""}`);
    line = `Tienes ${bits.join(" y ")}.`;
  }
  const outline = `<svg class="outline" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 22 C100 22 110 30 110 62 C110 94 100 102 60 102 C20 102 10 94 10 62 C10 30 20 22 60 22 Z" fill="#202020" stroke="#3a3a3a" stroke-width="1.2" stroke-dasharray="4 4"/></svg>`;
  let shelf;
  if (state.status === "loading") shelf = `${'<div class="mochi-slot"><div class="sk blob" style="width:110px;height:92px;border-radius:40px"></div><span class="slot-shadow"></span><div class="sk line" style="width:90px"></div></div>'.repeat(5)}`;
  else if (state.status === "offline") shelf = `${["a", "b", "c"].map((k) => `<div class="mochi-slot">${mochi(`off-${k}`, 156, "sleeping", null)}<span class="slot-shadow"></span><strong>&nbsp;</strong></div>`).join("")}
      <div class="mochi-slot" style="grid-column: span 3; align-items: stretch; text-align: left; justify-content: center">${offlineBlock(0).replace(/<canvas[^>]*><\/canvas>/, "")}</div>`;
  // A sleeping Mochi loses its color (body and glow) so the awake ones stand out.
  else shelf = list.map((ws) => { const st = wsStatus(ws); return `<a class="mochi-slot ${st.key === "approval" ? "is-wait" : ""}${st.mochi === "sleeping" ? " is-asleep" : ""}" href="${wsUrl(ws.id)}" style="--ws:${st.mochi === "sleeping" ? "#5c6068" : esc(ws.color)}">
      ${st.key === "approval" ? `<p class="bubble">Necesito tu permiso</p>` : ""}
      <div class="slot-glow"></div>${mochi(`scene-${ws.id}`, 156, st.mochi, ws, st.key === "approval" ? "hop" : "")}
      <span class="slot-shadow"></span><strong class="trunc">${esc(ws.name)}</strong>${profileTag(ws)}${pill(st)}</a>`; }).join("") +
    `<a class="mochi-slot new" href="${NEW_WS_URL}"><div class="ghost-mochi">${outline}${icon("add", 28)}</div><span class="slot-shadow"></span><strong>Nuevo workspace</strong><span class="m">Una carpeta, sus sesiones</span></a>`;
  const d = new Date();
  return `<div class="l-scene ${state.status === "offline" ? "scene-off" : ""}">
    <div class="v3-head">
      ${bigClock(d)}
      <div class="v3-greet"><p class="date intro-fade">${cap(dateLabel(d))}</p><h1>${words(`${greeting()}.`, 340)}</h1><p class="sub">${words(line, 340 + (greeting().split(" ").length + 1) * 80, 80)}</p></div>
      <a class="btn ghost v3-open intro-fade" style="--d:520ms" href="${UI}">Abrir Workspaces ${icon("arrow-right", 16)}</a>
    </div>
    <div class="shelf">${shelf}${state.status === "ready" ? '<div class="floor"></div>' : ""}</div>
    <div class="v3-bottom">
      ${bento(sessions)}
      <label class="launcher cmdline"><span class="prompt" aria-hidden="true">›</span>${launcherInput("Escribe para saltar a un workspace o una sesión")}
        ${sec("tabs") && state.tabs.length ? `<span class="tabs-inline">${icon("bookmark", 14)}${state.tabs.slice(0, 4).map((t) => `<a class="chip" href="${esc(t.url)}">${esc(tabName(t))}</a>`).join("")}</span>` : ""}
        <kbd>↵ abrir</kbd><div class="results up" id="results" role="listbox" hidden></div></label>
    </div>
  </div>`;
};

// ── Lanzador ─────────────────────────────────────────────────────────────────
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const mark = (text, q) => {
  const i = norm(text).indexOf(q);
  if (i < 0 || !q) return esc(text);
  return `${esc(text.slice(0, i))}<b>${esc(text.slice(i, i + q.length))}</b>${esc(text.slice(i + q.length))}`;
};
// "workspace: texto" manda un pedido a ese workspace (nombre exacto, o el único que empieza así).
const pedidoTarget = () => {
  const m = state.query.match(/^\s*([^:]{1,60}):\s*([\s\S]*)$/);
  if (!m) return null;
  const name = norm(m[1].trim());
  if (!name) return null;
  const exact = state.workspaces.find((w) => norm(w.name) === name);
  const starts = state.workspaces.filter((w) => norm(w.name).startsWith(name));
  const ws = exact ?? (starts.length === 1 ? starts[0] : null);
  return ws ? { ws, text: m[2].trim() } : null;
};
const search = () => {
  const q = norm(state.query.trim());
  if (!q) return [];
  const target = pedidoTarget();
  if (target) {
    const { ws, text } = target;
    const busy = liveOf(ws.id).length > 0;
    if (!text) return [{ group: `Pedido para ${ws.name}`, hint: true, html: `${icon("note-2", 16)}<span class="grow"><span class="t">Escribe el pedido después de los dos puntos</span><span class="m">Enter lo anota en el tablero; también puedes mandárselo a Claude</span></span>` }];
    return [
      { group: `Pedido para ${ws.name}`, act: "board", ws, text, html: `${icon("note-2", 16)}<span class="grow"><span class="t">Al tablero</span><span class="m trunc">Anota «${esc(text)}» como pedido pendiente</span></span>` },
      { group: `Pedido para ${ws.name}`, act: "claude", ws, text, html: `${mochi(`res-${ws.id}`, 34, "working", ws)}<span class="grow"><span class="t">Mandar a Claude</span><span class="m trunc">${busy ? "Está trabajando: entra cuando termine lo actual" : "Arranca una corrida con este pedido"}</span></span>` },
    ];
  }
  const out = [];
  for (const ws of sortedWorkspaces()) if (norm(ws.name).includes(q) || norm(ws.displayPath).includes(q)) out.push({ group: "Workspaces", ws, url: wsUrl(ws.id), html: `${mochi(`res-${ws.id}`, 34, wsStatus(ws).mochi, ws)}<span class="grow"><span class="t">${mark(ws.name, q)}</span><span class="m trunc">${esc(wsStatus(ws).label)} · ${esc(ws.displayPath)}</span></span>` });
  const seen = new Set();
  const sessions = [];
  for (const ws of state.workspaces) for (const s of state.sessionsByWs.get(ws.id)?.list ?? []) {
    const title = cleanTitle(s.title);
    if (!title || seen.has(s.sessionId) || (ws.archivedSessions ?? []).includes(s.sessionId)) continue;
    seen.add(s.sessionId);
    if (norm(title).includes(q)) sessions.push({ ws, s, title });
  }
  for (const run of [...state.live, ...state.recentRuns]) {
    if (!run.sessionId || seen.has(run.sessionId) || !norm(run.title).includes(q)) continue;
    const ws = wsById(run.workspaceId);
    if (!ws) continue;
    seen.add(run.sessionId);
    sessions.push({ ws, s: { sessionId: run.sessionId, lastModified: run.endedAt || run.startedAt }, title: run.title });
  }
  sessions.sort((a, b) => (b.s.lastModified ?? 0) - (a.s.lastModified ?? 0));
  for (const { ws, s, title } of sessions.slice(0, 6)) out.push({ group: "Sesiones", url: wsUrl(ws.id, s.sessionId), html: `${icon("clock", 16)}<span class="grow"><span class="t">${mark(title, q)}</span><span class="m">${esc(ws.name)} · ${ago(s.lastModified)}</span></span>` });
  for (const t of state.tabs) if ([tabName(t), t.title, t.url, t.category, ...(t.tags ?? [])].some((v) => norm(v).includes(q))) out.push({ group: "Pestañas guardadas", url: t.url, html: `${fav(t)}<span class="grow"><span class="t">${mark(tabName(t), q)}</span><span class="m trunc">${esc(t.purpose || hostOf(t.url))}</span></span>` });
  out.push({ group: "Acciones", url: NEW_WS_URL, html: `${icon("add", 16)}<span class="grow"><span class="t">Nuevo workspace</span></span>` });
  return out.slice(0, 14);
};
let results = [];
const renderResults = () => {
  const box = $("#results");
  if (!box) return;
  results = state.status === "ready" ? search() : [];
  if (!state.query.trim()) { box.hidden = true; return; }
  state.selected = Math.min(state.selected, Math.max(0, results.length - 1));
  let group = "";
  const c = state.confirm;
  const tabHint = results[state.selected]?.ws ? `<p class="res-foot"><kbd>Tab</kbd> para escribirle un pedido a ${esc(results[state.selected].ws.name)}</p>` : "";
  box.innerHTML = state.status !== "ready"
    ? `<p class="res-empty">Workspaces está apagado, no hay nada que buscar todavía.</p>`
    : c ? `<div class="confirm" role="alertdialog" aria-label="Confirmar pedido">
        <p class="confirm-q">${c.kind === "claude" ? `¿Mandar a Claude en <b>${esc(c.ws.name)}</b>?` : `¿Anotar en el tablero de <b>${esc(c.ws.name)}</b>?`}</p>
        <p class="confirm-text">${esc(c.text)}</p>
        <div class="confirm-actions"><button type="button" class="btn ghost" data-confirm="no">Cancelar <kbd>Esc</kbd></button><button type="button" class="btn primary" data-confirm="yes">${c.kind === "claude" ? "Mandar" : "Anotar"} <kbd>↵</kbd></button></div>
      </div>`
    : results.map((r, i) => `${r.group !== group ? `<span class="rg">${esc((group = r.group))}</span>` : ""}${r.hint ? `<div class="res is-hint">${r.html}</div>` : `<a class="res ${i === state.selected ? "on" : ""}" role="option" aria-selected="${i === state.selected}" ${r.act ? `href="#" data-act="${r.act}"` : `href="${esc(r.url)}"`} data-i="${i}">${r.html}<kbd>↵</kbd></a>`}`).join("") + tabHint;
  box.hidden = false;
};
const wireLauncher = () => {
  const input = $("#q");
  if (!input) return;
  input.addEventListener("input", () => { state.query = input.value; state.selected = 0; state.confirm = null; renderResults(); });
  input.addEventListener("keydown", (e) => {
    if (state.confirm) {
      if (e.key === "Enter") { e.preventDefault(); confirmPedido(); }
      else if (e.key === "Escape") { e.preventDefault(); state.confirm = null; renderResults(); }
      else if (e.key.length === 1 || e.key === "Backspace") { state.confirm = null; }
      return;
    }
    if (e.key === "Tab" && results[state.selected]?.ws) {
      e.preventDefault();
      input.value = state.query = `${results[state.selected].ws.name}: `;
      state.selected = 0;
      renderResults();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!results.length) return;
      state.selected = (state.selected + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      renderResults();
    } else if (e.key === "Enter") {
      const hit = results[state.selected] ?? results[0];
      if (hit?.act) { e.preventDefault(); askPedido(hit); }
      else if (hit?.url) location.href = hit.url;
    } else if (e.key === "Escape") {
      state.query = ""; input.value = ""; renderResults(); input.blur();
    }
  });
  input.addEventListener("blur", () => setTimeout(() => { const box = $("#results"); if (box && document.activeElement !== input) box.hidden = true; }, 150));
  input.addEventListener("focus", renderResults);
};

// ── Pedidos desde el lanzador ────────────────────────────────────────────────
const postJson = async (path, body) => {
  const res = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
  return data;
};
let toastTimer = 0;
const toast = (text, tone = "") => {
  let el = $("#toast");
  if (!el) { el = Object.assign(document.createElement("div"), { id: "toast", className: "toast" }); el.setAttribute("role", "status"); document.body.append(el); }
  el.className = `toast ${tone}`;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4200);
};
const askPedido = (hit) => {
  state.confirm = { kind: hit.act, ws: hit.ws, text: hit.text };
  renderResults();
};
const confirmPedido = async () => {
  const c = state.confirm;
  if (!c || c.sending) return;
  c.sending = true;
  const title = c.text.length > 200 ? `${c.text.slice(0, 197)}…` : c.text;
  const detail = c.text.length > 200 ? c.text : "";
  try {
    // "Al tablero" queda en espera ("hold") hasta que lo mandes; "Mandar a Claude" lo crea y lo envía.
    const pedido = await postJson(`/workspaces/${c.ws.id}/pedidos`, { title, detail, delivery: c.kind === "board" ? "hold" : null });
    if (c.kind === "claude") {
      const sent = await postJson(`/workspaces/${c.ws.id}/pedidos/${pedido.id}/send`, { delivery: "queue" });
      toast(sent.queued ? `${c.ws.name} está trabajando: el pedido #${pedido.number} entra cuando termine.` : `Claude empezó con el pedido #${pedido.number} en ${c.ws.name}.`);
    } else {
      toast(`Pedido #${pedido.number} anotado en el tablero de ${c.ws.name}.`);
    }
    state.query = "";
    state.confirm = null;
    const input = $("#q");
    if (input) { input.value = ""; input.blur(); }
    renderResults();
    refresh();
  } catch (error) {
    c.sending = false;
    toast(`No se pudo mandar el pedido: ${error.message}`, "is-error");
  }
};
document.addEventListener("mousedown", (e) => {
  // mousedown y no click: el blur del input cierra los resultados antes del click.
  const act = e.target.closest(".res[data-act]");
  if (act) { e.preventDefault(); const hit = results[Number(act.dataset.i)]; if (hit) askPedido(hit); return; }
  const ok = e.target.closest("[data-confirm]");
  if (ok) { e.preventDefault(); if (ok.dataset.confirm === "yes") confirmPedido(); else { state.confirm = null; renderResults(); } }
});

// ── Render ───────────────────────────────────────────────────────────────────
const LAYOUTS = { welcome, live: liveFirst, scene };
let lastHtml = "";
const render = () => {
  const app = $("#app");
  const hadFocus = document.activeElement?.id === "q";
  const caret = hadFocus ? document.activeElement.selectionStart : null;
  const html = (LAYOUTS[state.settings.layout] ?? welcome)();
  // Sin cambios no se toca el DOM: así no saltan las animaciones ni el hover en cada refresco.
  if (html === lastHtml) return;
  lastHtml = html;
  if (!introStart) introStart = performance.now();
  app.classList.toggle("is-intro", intro());
  app.style.setProperty("--intro-t", `${-Math.round(performance.now() - introStart)}ms`);
  app.innerHTML = html;
  wireLauncher();
  for (const fn of hooks.afterRender) fn();
  if (hadFocus) {
    const input = $("#q");
    input.focus();
    if (caret != null) input.setSelectionRange(caret, caret);
    renderResults();
  }
  syncFlows(new Date());
  // Los motores de Mochis que ya no están en pantalla se sueltan.
  const keys = new Set([...document.querySelectorAll("canvas.mochi")].map((c) => c.dataset.key));
  for (const key of engines.keys()) if (!keys.has(key) && !key.startsWith("res-")) engines.delete(key);
};
const tickClock = () => {
  const d = new Date();
  for (const el of document.querySelectorAll(".js-clock")) el.textContent = clockText(d);
  const { main, sec } = clockChars(d);
  const chars = [...main, ...sec];
  syncFlows(d);
  for (const face of document.querySelectorAll(".js-clock-face")) {
    if (face.querySelector("number-flow")) {
      if (Boolean(face.querySelector('[data-part="s"]')) !== Boolean(sec)) face.innerHTML = clockDigits(d), syncFlows(d);
      continue;
    }
    const boxes = face.querySelectorAll(".d");
    if (boxes.length !== chars.length) { face.innerHTML = clockDigits(d); continue; }
    boxes.forEach((box, i) => { if (box.textContent !== chars[i]) box.textContent = chars[i]; });
  }
  const big = $(".clock[role=timer]");
  if (big && big.getAttribute("aria-label") !== main) big.setAttribute("aria-label", main);
};

// ── Panel de ajustes ─────────────────────────────────────────────────────────
const THUMBS = {
  welcome: `<i class="mo" style="left:41%;top:12px;width:18%;height:14px"></i><i style="left:22%;top:32px;width:56%;height:8px"></i><i class="ac" style="left:40%;top:44px;width:20%;height:5px"></i><i style="left:12%;top:55px;width:16%;height:9px"></i><i style="left:31%;top:55px;width:16%;height:9px"></i><i style="left:50%;top:55px;width:16%;height:9px"></i><i style="left:69%;top:55px;width:16%;height:9px"></i>`,
  live: `<i style="left:8%;top:8px;width:26%;height:6px"></i><i style="left:38%;top:8px;width:30%;height:6px"></i><i class="ac" style="left:76%;top:8px;width:16%;height:6px"></i><i style="left:8%;top:22px;width:58%;height:11px"></i><i style="left:8%;top:37px;width:58%;height:11px"></i><i style="left:8%;top:52px;width:58%;height:11px"></i><i style="left:70%;top:22px;width:22%;height:41px"></i>`,
  scene: `<i style="left:8%;top:9px;width:28%;height:14px"></i><i class="mo" style="left:8%;top:34px;width:15%;height:12px"></i><i class="mo" style="left:29%;top:34px;width:15%;height:12px"></i><i class="mo" style="left:50%;top:34px;width:15%;height:12px"></i><i class="mo" style="left:71%;top:34px;width:15%;height:12px"></i><i style="left:8%;top:58px;width:84%;height:6px"></i>`,
};
const LAYOUT_NAMES = { welcome: "Bienvenida", live: "Lo vivo primero", scene: "Escena de Mochis" };
const BACKGROUNDS = [["none", "Ninguno"], ["liquid", "Líquido"], ["blur", "Blur"], ["mesh", "Malla"], ["aurora", "Aurora boreal"], ["waves", "Ondas"], ["bokeh", "Bokeh"], ["glyph", "Glyph Ember"]];
const SECTION_NAMES = { resume: "Seguir donde quedaste", tabs: "Pestañas guardadas", live: "Ahora mismo", pet: "Mochi mascota" };
const renderPanel = () => {
  const s = state.settings;
  $("#panel").innerHTML = `
    <h2>Ajustes de la nueva pestaña</h2>
    <div class="panel-sec"><span class="panel-label">Diseño</span>
      <div class="thumbs" role="radiogroup" aria-label="Diseño">${Object.keys(LAYOUTS).map((k) => `<button type="button" class="thumb" role="radio" aria-checked="${s.layout === k}" data-layout="${k}"><span class="art">${THUMBS[k]}</span>${LAYOUT_NAMES[k]}</button>`).join("")}</div>
    </div>
    <div class="panel-sec"><label class="panel-label" for="set-name">Tu nombre en el saludo</label>
      <input class="text-input" id="set-name" type="text" placeholder="Por ejemplo, Jos" value="${esc(s.name)}" autocomplete="off"></div>
    <div class="panel-sec"><span class="panel-label">Color del reloj <span class="muted">· en Escena de Mochis · ${esc(clockPresetName())}</span></span>
      <div class="swatches" role="radiogroup" aria-label="Color del reloj">
        ${CLOCK_PRESETS.map((p) => { const fill = p.key === "mochi" ? mochiFill() : p.fill ?? "var(--ink)"; return `<button type="button" class="swatch" role="radio" aria-checked="${s.clock.preset === p.key}" data-clock="${p.key}" aria-label="${p.name}" title="${p.name}" style="--sw:${esc(fill)}"><i></i></button>`; }).join("")}
        <button type="button" class="swatch custom" role="radio" aria-checked="${s.clock.preset === "custom"}" data-clock="custom" aria-label="Personalizado" title="Personalizado" style="--sw:${esc(customFill(s.clock.from, s.clock.to))}"><i></i></button>
      </div>
      ${s.clock.preset === "custom" ? `<div class="color-row">
        <label class="color-field">De<input type="color" data-clock-color="from" value="${esc(s.clock.from)}" aria-label="Color de arriba"></label>
        <label class="color-field">A<input type="color" data-clock-color="to" value="${esc(s.clock.to)}" aria-label="Color de abajo"></label>
      </div>` : ""}
      <label class="toggle-row">Brillo que pasa<input class="switch" type="checkbox" data-set="shine" ${s.clock.shine ? "checked" : ""}></label>
    </div>
    <div class="panel-sec">
      <label class="toggle-row">Mostrar segundos<input class="switch" type="checkbox" data-set="seconds" ${s.seconds ? "checked" : ""}></label>
      <label class="toggle-row">Mochis dormidos si no trabajan<input class="switch" type="checkbox" data-set="sleepIdle" ${s.sleepIdle ? "checked" : ""}></label>
      <label class="toggle-row">Mochis que hablan<input class="switch" type="checkbox" data-set="talk" ${s.talk ? "checked" : ""}></label>
      <label class="toggle-row">Accesorios <span class="muted grow">· los que elegiste para cada workspace en la app</span><input class="switch" type="checkbox" data-set="outfits" ${s.outfits ? "checked" : ""}></label>
      <label class="toggle-row">Bailar al terminar <span class="muted grow">· en vez de dar la vuelta</span><input class="switch" type="checkbox" data-set="dance" ${s.dance ? "checked" : ""}></label>
    </div>
    <div class="panel-sec"><span class="panel-label">Fondo</span>
      <div class="chips" role="radiogroup" aria-label="Fondo">${BACKGROUNDS.map(([k, label]) => `<button type="button" class="chip-opt" role="radio" aria-checked="${s.background === k}" data-bg="${k}">${label}</button>`).join("")}</div>
      ${s.background === "glyph" ? `<div class="swatches" role="radiogroup" aria-label="Estilo de Glyph Ember">${Object.entries(window.GlyphEmber?.PRESETS ?? {}).map(([k, p]) => { const look = { ...window.GlyphEmber.BASE, ...p }; const label = k[0].toUpperCase() + k.slice(1); return `<button type="button" class="swatch" role="radio" aria-checked="${s.glyphPreset === k}" data-glyph-preset="${k}" aria-label="${esc(label)}" title="${esc(label)}" style="--sw:linear-gradient(135deg, ${look.background}, ${look.body} 45%, ${look.core})"><i></i></button>`; }).join("")}</div>
      <label class="toggle-row">Quieto <span class="muted grow">· un cuadro fijo, sin movimiento</span><input class="switch" type="checkbox" data-set="glyphStill" ${s.glyphStill ? "checked" : ""}></label>` : ""}
      ${s.background !== "none" && s.background !== "glyph" ? `<div class="swatches" role="radiogroup" aria-label="Paleta del fondo">${Object.entries(window.LensBackground?.palettes ?? {}).map(([k, p]) => `<button type="button" class="swatch" role="radio" aria-checked="${s.bgPalette === k}" data-bg-palette="${k}" aria-label="${esc(p.label)}" title="${esc(p.label)}" style="--sw:linear-gradient(135deg, ${p.c[1]}, ${p.c[2]} 50%, ${p.c[3]})"><i></i></button>`).join("")}</div>` : ""}
    </div>
    <div class="panel-sec"><span class="panel-label">Avisarme cuando…</span>
      <label class="toggle-row">Una sesión pide permiso o pregunta<input class="switch" type="checkbox" data-notify="approval" ${s.notify.approval ? "checked" : ""}></label>
      <label class="toggle-row">Una sesión termina<input class="switch" type="checkbox" data-notify="finished" ${s.notify.finished ? "checked" : ""}></label>
      <label class="toggle-row">Sonidos <span class="muted grow">· solo con la pestaña a la vista</span><input class="switch" type="checkbox" data-set="sounds" ${s.sounds ? "checked" : ""}></label>
      <label class="toggle-row">Detectar si la página ya está en Pestañas <span class="muted grow">· ✓ en el icono; si no está, «+»: un clic, Alt+Shift+S o clic derecho la manda</span><input class="switch" type="checkbox" data-set="tabsDetect" ${s.tabsDetect ? "checked" : ""}></label>
      <button class="btn ghost" type="button" data-test-done>Probar el efecto de «Terminó»</button>
    </div>
    <div class="panel-sec"><span class="panel-label">Mochi en las webs</span>
      <label class="toggle-row">Mochi asomado del borde <span class="muted grow">· en cada web, según tus sesiones</span><input class="switch" type="checkbox" data-corner="enabled" ${s.corner.enabled ? "checked" : ""}></label>
      ${s.corner.enabled ? `<label class="toggle-row">Salir cuando pide permiso, pregunta o termina<input class="switch" type="checkbox" data-corner="pops" ${s.corner.pops ? "checked" : ""}></label>
      <div class="chips" role="radiogroup" aria-label="Borde">${[["left", "Borde izquierdo"], ["right", "Borde derecho"]].map(([k, label]) => `<button type="button" class="chip-opt" role="radio" aria-checked="${s.corner.side === k}" data-corner-side="${k}">${label}</button>`).join("")}</div>` : ""}
    </div>
    <div class="panel-sec"><span class="panel-label">Secciones</span>
      ${Object.entries(SECTION_NAMES).map(([k, label]) => `<label class="toggle-row">${label}${k === "live" ? ' <span class="muted grow">· en Lo vivo primero</span>' : ""}<input class="switch" type="checkbox" data-section="${k}" ${s.sections[k] ? "checked" : ""}></label>`).join("")}
    </div>`;
};
const clockPresetName = () => (state.settings.clock.preset === "custom" ? "Personalizado" : CLOCK_PRESETS.find((p) => p.key === state.settings.clock.preset)?.name ?? "Grafito");
const updateSettings = (patch) => {
  state.settings = { ...state.settings, ...patch, sections: { ...state.settings.sections, ...(patch.sections ?? {}) }, clock: { ...state.settings.clock, ...(patch.clock ?? {}) }, notify: { ...state.settings.notify, ...(patch.notify ?? {}) }, corner: { ...state.settings.corner, ...(patch.corner ?? {}) } };
  saveSettings(state.settings);
  render();
  for (const fn of hooks.afterSettings) fn();
};
const togglePanel = (open) => {
  const panel = $("#panel");
  const gear = $("#gear");
  const next = open ?? panel.hidden;
  if (next) renderPanel();
  panel.hidden = !next;
  gear.setAttribute("aria-expanded", String(next));
};

// ── Eventos globales ─────────────────────────────────────────────────────────
const wire = () => {
  $("#gear").addEventListener("click", () => togglePanel());
  $("#panel").addEventListener("click", (e) => {
    const thumb = e.target.closest("[data-layout]");
    if (thumb) { updateSettings({ layout: thumb.dataset.layout }); renderPanel(); }
    const bg = e.target.closest("[data-bg]");
    if (bg) { updateSettings({ background: bg.dataset.bg }); renderPanel(); $(`#panel [data-bg="${bg.dataset.bg}"]`)?.focus(); }
    const glyph = e.target.closest("[data-glyph-preset]");
    if (glyph) { updateSettings({ glyphPreset: glyph.dataset.glyphPreset }); renderPanel(); $(`#panel [data-glyph-preset="${glyph.dataset.glyphPreset}"]`)?.focus(); }
    const pal = e.target.closest("[data-bg-palette]");
    if (pal) { updateSettings({ bgPalette: pal.dataset.bgPalette }); renderPanel(); $(`#panel [data-bg-palette="${pal.dataset.bgPalette}"]`)?.focus(); }
    const swatch = e.target.closest("[data-clock]");
    if (swatch) { updateSettings({ clock: { preset: swatch.dataset.clock } }); renderPanel(); $(`#panel [data-clock="${swatch.dataset.clock}"]`)?.focus(); }
    const side = e.target.closest("[data-corner-side]");
    if (side) { updateSettings({ corner: { side: side.dataset.cornerSide } }); renderPanel(); $(`#panel [data-corner-side="${side.dataset.cornerSide}"]`)?.focus(); }
  });
  $("#panel").addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.set === "seconds") updateSettings({ seconds: el.checked });
    if (el.dataset.set === "sleepIdle") updateSettings({ sleepIdle: el.checked });
    if (el.dataset.set === "talk") updateSettings({ talk: el.checked });
    if (el.dataset.set === "outfits") updateSettings({ outfits: el.checked });
    if (el.dataset.set === "dance") updateSettings({ dance: el.checked });
    if (el.dataset.set === "sounds") updateSettings({ sounds: el.checked });
    if (el.dataset.set === "tabsDetect") updateSettings({ tabsDetect: el.checked });
    if (el.dataset.set === "glyphStill") updateSettings({ glyphStill: el.checked });
    if (el.dataset.notify) updateSettings({ notify: { [el.dataset.notify]: el.checked } });
    if (el.dataset.corner) { updateSettings({ corner: { [el.dataset.corner]: el.checked } }); if (el.dataset.corner === "enabled") renderPanel(); }
    if (el.dataset.set === "shine") updateSettings({ clock: { shine: el.checked } });
    if (el.dataset.clockColor) updateSettings({ clock: { [el.dataset.clockColor]: el.value } });
    if (el.dataset.section) updateSettings({ sections: { [el.dataset.section]: el.checked } });
  });
  $("#panel").addEventListener("input", (e) => {
    // Mientras arrastras el selector de color, el reloj se pinta en vivo; se guarda al soltar (change).
    const pick = e.target.dataset.clockColor;
    if (pick) {
      const c = { ...state.settings.clock, [pick]: e.target.value };
      const fill = customFill(c.from, c.to);
      $(".clock[role=timer]")?.style.setProperty("--clock-fill", fill);
      $("#panel .swatch.custom")?.style.setProperty("--sw", fill);
      return;
    }
    if (e.target.id === "set-name") { state.settings.name = e.target.value; saveSettings(state.settings); for (const h of document.querySelectorAll("#app h1")) h.textContent = greeting() + (state.settings.layout === "scene" ? "." : ""); }
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-retry]")) refresh();
    // Plays the finish moment on the first workspace on screen, so you can see it without waiting for a real run.
    if (e.target.closest("[data-test-done]")) {
      const ws = sortedWorkspaces()[0];
      if (ws) {
        state.woke.set(ws.id, Date.now() + 6000);
        render();
        for (const fn of hooks.afterRefresh) fn({ type: "finished", ws });
      }
    }
    if (e.target.closest("[data-wake]")) wakeWorkspaces();
    const copy = e.target.closest("[data-copy]");
    if (copy) navigator.clipboard?.writeText(START_CMD).then(() => copy.setAttribute("aria-label", "Copiado"));
    const panel = $("#panel");
    if (!panel.hidden && !e.target.closest("#panel") && !e.target.closest("#gear")) togglePanel(false);
  });
  // Favicon roto: queda la inicial.
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.parentElement?.classList.contains("fav")) img.replaceWith(document.createTextNode(img.closest("a")?.textContent.trim().charAt(0).toUpperCase() || "·"));
  }, true);
  document.addEventListener("keydown", (e) => {
    const input = $("#q");
    if (!input) return;
    const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.focus(); return; }
    if (e.key === "Escape" && !$("#panel").hidden) { togglePanel(false); return; }
    if (typing) return;
    if (e.key === "/") { e.preventDefault(); input.focus(); return; }
    // En la Escena, escribir en cualquier parte va directo a la línea de comandos.
    if (state.settings.layout === "scene" && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input.focus();
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });
  setInterval(() => { if (document.visibilityState === "visible") refresh(); }, REFRESH_MS);
  setInterval(tickClock, 1000);
};

// Arranca cuando ya cargaron los demás scripts (live.js engancha sus hooks antes del primer render).
const start = async () => {
  state.settings = await loadSettings();
  render();
  for (const fn of hooks.afterSettings) fn();
  wire();
  requestAnimationFrame(paint);
  refresh();
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
else start();
