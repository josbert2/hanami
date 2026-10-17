// Mochi's panel on a project page (corner.js frames this page): it talks only to the session that page was
// opened for with Lens (Workspaces' eye), never to another one. The run live, the permissions waiting and a composer
// with model, effort, access, a capture of the page and the mic. It's an extension page, so it reads Workspaces
// (localhost:4360) directly.
"use strict";

const API = "http://localhost:4360/api";
const UI = "http://localhost:5180/";
const SETTINGS_KEY = "lens-panel-settings";
const SPEAK_KEY = "lens-panel-speak";
const HISTORY_LIMIT = 40;
const LIVE_STATES = new Set(["working", "approval"]);
const CHAT_HEIGHT_PX = 560;
const RECONNECT_MS = 3000;
const TICK_MS = 1000;

const $ = (id) => document.getElementById(id);
const panel = $("panel");
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The page the panel was opened on (corner.js passes it): a project page belongs to its workspace, and one opened with
// Workspaces' eye also names the session.
const params = new URLSearchParams(location.search);
const PAGE_ORIGIN = params.get("origin") ?? "";
const PAGE_SESSION = params.get("session") ?? "";

const state = {
  workspaces: [],
  live: [],
  recent: [],
  permissions: [],
  target: { workspaceId: null, sessionId: null, runId: null },
  isPageBound: false,
  items: [],
  streaming: "",
  queue: [],
  shots: [],
  config: { models: [], efforts: [], access: [] },
  // The chat opens first: the session's conversation with the composer ready; "Achicar" leaves just the status.
  mode: "chat",
  isSpeaking: false,
  isOffline: false,
};

// ── Data ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const api = async (path, { method = "GET", body } = {}) => {
  const response = await fetch(`${API}${path}`, { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? `HTTP ${response.status}`), { status: response.status });
  return data;
};

const workspaceOf = (id) => state.workspaces.find((workspace) => workspace.id === id);
const liveRunOf = (workspaceId) => state.live.find((run) => run.workspaceId === workspaceId);
const targetRun = () => state.live.find((run) => run.runId === state.target.runId) ?? (state.target.sessionId ? state.live.find((run) => run.sessionId === state.target.sessionId) : null) ?? null;
const ago = (time) => {
  const seconds = Math.max(0, (Date.now() - time) / 1000);
  return seconds < 60 ? "recién" : seconds < 3600 ? `hace ${Math.floor(seconds / 60)} min` : `hace ${Math.floor(seconds / 3600)} h`;
};
const elapsed = (time) => {
  const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`;
};

// The workspace to show: the page's own (with its session), else the one you picked last, else whatever is running,
// else what ran last.
const pageWorkspace = async () => {
  if (!PAGE_ORIGIN) return null;
  const page = await api(`/page-workspace?origin=${encodeURIComponent(PAGE_ORIGIN)}`).catch(() => null);
  return page?.workspaceId ? workspaceOf(page.workspaceId) : null;
};
// Only the page's own session: a project page opened with the eye carries it; any other page gets no target.
const chooseTarget = async () => {
  const fromPage = await pageWorkspace();
  state.isPageBound = Boolean(fromPage);
  if (!fromPage) return { workspaceId: null, sessionId: null, runId: null };
  const running = liveRunOf(fromPage.id);
  return { workspaceId: fromPage.id, sessionId: PAGE_SESSION || running?.sessionId || fromPage.lastSessionId || null, runId: running?.runId ?? null };
};

const loadSession = async () => {
  const { workspaceId, sessionId } = state.target;
  state.items = [];
  state.streaming = "";
  if (workspaceId && sessionId) state.items = await api(`/workspaces/${workspaceId}/sessions/${sessionId}?limit=${HISTORY_LIMIT}`).catch(() => []);
  render();
  scrollToEnd();
};

const setTarget = async (target) => {
  state.target = target;
  await loadSession();
};

// ── Live stream ─────────────────────────────────────────────────────────────────────────────────────────────────────
const appendItems = (items) => {
  const known = new Set(state.items.map((item) => item.id));
  for (const item of items) {
    if (known.has(item.id)) state.items = state.items.map((existing) => (existing.id === item.id ? item : existing));
    else state.items.push(item);
  }
};

const isTargetEvent = (event) => (event.sessionId && event.sessionId === state.target.sessionId) || (event.runId && event.runId === state.target.runId);

const onEvent = (event) => {
  switch (event.type) {
    case "hello":
      state.live = event.runs ?? [];
      state.permissions = event.permissions ?? [];
      break;
    case "run": {
      const run = event.run;
      state.live = state.live.filter((candidate) => candidate.runId !== run.runId);
      if (LIVE_STATES.has(run.state)) state.live.push(run);
      else state.recent.unshift({ ...run, endedAt: Date.now() });
      const isOurs = run.runId === state.target.runId || (run.workspaceId === state.target.workspaceId && (!state.target.sessionId || run.sessionId === state.target.sessionId));
      if (isOurs && run.sessionId && !state.target.sessionId) void setTarget({ ...state.target, sessionId: run.sessionId });
      if (isOurs && LIVE_STATES.has(run.state)) state.target.runId = run.runId;
      if (isOurs && !LIVE_STATES.has(run.state)) {
        state.streaming = "";
        if (state.isSpeaking && run.state === "finished") speakLastAnswer();
        void sendNextQueued();
      }
      break;
    }
    case "items":
      if (isTargetEvent(event)) {
        appendItems(event.items ?? []);
        if ((event.items ?? []).some((item) => item.kind === "text" && item.role === "assistant")) state.streaming = "";
      }
      break;
    case "delta":
      if (event.runId === state.target.runId) state.streaming += event.text ?? "";
      break;
    case "result":
      if (isTargetEvent(event)) state.items.push({ kind: "note", id: `result-${event.runId}`, text: event.isError ? "Se detuvo" : `Listo en ${((event.durationMs ?? 0) / 1000).toFixed(1)} s` });
      break;
    case "permission":
      if (event.permission) state.permissions = [...state.permissions.filter((candidate) => candidate.id !== event.permission.id), event.permission];
      break;
    case "permission-resolved":
      state.permissions = state.permissions.filter((candidate) => candidate.id !== event.permissionId);
      break;
    default:
      return;
  }
  render();
  if (["items", "delta", "result"].includes(event.type)) scrollToEnd();
};

const connect = () => {
  const source = new EventSource(`${API}/events`);
  source.onopen = () => {
    state.isOffline = false;
    render();
  };
  source.onmessage = (message) => {
    try {
      onEvent(JSON.parse(message.data));
    } catch {}
  };
  source.onerror = () => {
    source.close();
    state.isOffline = true;
    render();
    setTimeout(connect, RECONNECT_MS);
  };
};

// ── Sending ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// What goes with each message: the model, effort and access picked in the composer (per workspace) and the captures.
const composerSettings = () => ({ model: $("model").value || undefined, effort: $("effort").value || undefined, access: $("access").value || undefined });
const saveSettings = async () => {
  const saved = (await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] ?? {};
  saved[state.target.workspaceId] = { ...composerSettings(), busySend: $("busy-send").value };
  await chrome.storage.local.set({ [SETTINGS_KEY]: saved });
};
const fillSettings = async () => {
  const workspace = workspaceOf(state.target.workspaceId);
  const saved = ((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] ?? {})[state.target.workspaceId] ?? {};
  const options = (select, items, chosen) => {
    select.innerHTML = items.map((item) => `<option value="${esc(item.id)}"${item.id === chosen ? " selected" : ""}>${esc(item.label)}</option>`).join("");
  };
  const effortLabels = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };
  options($("model"), state.config.models.map((model) => ({ id: model.id, label: model.label })), saved.model ?? workspace?.model);
  options($("effort"), state.config.efforts.map((effort) => ({ id: effort, label: effortLabels[effort] ?? effort })), saved.effort ?? workspace?.effort ?? "medium");
  options($("access"), state.config.access.map((access) => ({ id: access.id, label: access.label })), saved.access ?? workspace?.access ?? "ask");
  $("busy-send").value = saved.busySend === "now" ? "now" : "queue";
};

const send = async (text, { images = [] } = {}) => {
  const { workspaceId, sessionId } = state.target;
  if (!workspaceId || (!text.trim() && !images.length)) return;
  const running = liveRunOf(workspaceId);
  if (running && (!sessionId || running.sessionId === sessionId)) {
    // While it works: queued for when the run ends, or "Enviar ya" stops the run so it goes out now.
    const queued = { text, images };
    if ($("busy-send").value === "now") {
      state.queue.unshift(queued);
      await api(`/runs/${encodeURIComponent(running.runId)}/stop`, { method: "POST" }).catch(() => {});
    } else state.queue.push(queued);
    return render();
  }
  try {
    const run = await api(`/workspaces/${workspaceId}/messages`, { method: "POST", body: { text: text.trim() || "(captura)", sessionId, images, ...composerSettings() } });
    state.target.runId = run.runId;
    if (run.sessionId && run.sessionId !== sessionId) await setTarget({ workspaceId, sessionId: run.sessionId, runId: run.runId });
  } catch (error) {
    if (error.status === 409) state.queue.push({ text, images });
    else state.items.push({ kind: "note", id: `error-${Date.now()}`, text: `No se envió: ${error.message}` });
  }
  render();
  scrollToEnd();
};

const sendNextQueued = async () => {
  const next = state.queue.shift();
  if (next) await send(next.text, { images: next.images });
};

// A capture of the page under the panel: the panel steps aside for the shot, then the image waits in the composer.
const capturePage = async () => {
  window.parent.postMessage({ type: "lens-panel", hide: true }, "*");
  await new Promise((resolve) => setTimeout(resolve, 160));
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab({ format: "png" });
    state.shots.push(dataUrl);
  } catch {}
  window.parent.postMessage({ type: "lens-panel", hide: false }, "*");
  renderShots();
  $("prompt").focus();
};
const renderShots = () => {
  $("shots").innerHTML = state.shots.map((shot, index) => `<span class="shot"><img src="${shot}" alt="Captura ${index + 1}"><button type="button" data-act="unshot" data-index="${index}" aria-label="Quitar la captura">×</button></span>`).join("");
  reportSize();
};

// ── Voice ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
let recognition = null;
const stopListening = () => recognition?.stop();
const listen = () => {
  if (recognition) return stopListening();
  if (!Recognition) return void ($("prompt").placeholder = "Este navegador no dicta");
  recognition = new Recognition();
  recognition.lang = navigator.language || "es-ES";
  recognition.interimResults = true;
  recognition.continuous = false;
  let transcript = "";
  panel.classList.add("is-listening");
  const placeholder = $("prompt").placeholder;
  $("prompt").placeholder = "Escuchando…";
  recognition.onresult = (event) => {
    transcript = [...event.results].map((result) => result[0].transcript).join(" ");
    $("prompt").value = transcript;
    autosize();
  };
  recognition.onerror = (event) => {
    $("prompt").placeholder = event.error === "not-allowed" ? "Permite el micrófono para la extensión" : "No te escuché, prueba otra vez";
  };
  recognition.onend = () => {
    recognition = null;
    panel.classList.remove("is-listening");
    if ($("prompt").placeholder === "Escuchando…") $("prompt").placeholder = placeholder;
    // The transcript stays in the composer to review it before sending.
    $("prompt").focus();
    autosize();
  };
  recognition.start();
};

const speakLastAnswer = () => {
  const answer = [...state.items].reverse().find((item) => item.kind === "text" && item.role === "assistant");
  if (!answer || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(answer.text.replace(/```[\s\S]*?```/g, "").replace(/[`*_#>]/g, "").slice(0, 1200));
  utterance.lang = navigator.language || "es-ES";
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
};

// ── Rendering ───────────────────────────────────────────────────────────────────────────────────────────────────────
const markdown = (text) =>
  esc(text)
    .split(/```/)
    .map((part, index) => (index % 2 ? `<pre>${part.replace(/^\w*\n/, "")}</pre>` : part.split(/\n{2,}/).map((block) => `<p>${block.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`).join("")))
    .join("");

// Tools between two messages fold into one line, like the app's trace.
const messagesHtml = () => {
  const html = [];
  let tools = [];
  const flushTools = () => {
    if (!tools.length) return;
    const last = tools.at(-1);
    html.push(`<div class="act"><i></i>${tools.length} herramienta${tools.length === 1 ? "" : "s"}${last.summary ? ` · ${esc(String(last.summary).slice(0, 60))}` : last.name ? ` · ${esc(last.name)}` : ""}</div>`);
    tools = [];
  };
  for (const item of state.items) {
    if (item.kind === "tool") {
      tools.push(item);
      continue;
    }
    flushTools();
    if (item.kind === "text" && item.role === "user" && item.text) html.push(`<div class="me">${esc(item.text)}</div>`);
    else if (item.kind === "text" && item.role === "assistant") html.push(`<div class="bot">${markdown(item.text)}</div>`);
    else if (item.kind === "note") html.push(`<div class="act">${esc(item.text)}</div>`);
  }
  flushTools();
  if (state.streaming) html.push(`<div class="bot">${markdown(state.streaming)}</div>`);
  for (const queued of state.queue) html.push(`<div class="me is-queued">${esc(queued.text || "(captura)")}</div>`);
  return html.length ? html.join("") : `<p class="empty">Escríbele para empezar una conversación</p>`;
};

// Only what this page's session asks.
const ownPermissions = () => state.permissions.filter((permission) => permission.workspaceId === state.target.workspaceId);
const asksHtml = () =>
  ownPermissions()
    .map((permission, index) => {
      const name = workspaceOf(permission.workspaceId)?.name ?? "Workspace";
      const isQuestion = permission.toolName === "AskUserQuestion";
      const detail = permission.toolName === "Bash" ? permission.command ?? permission.input?.command ?? "" : permission.summary ?? permission.toolName;
      const keys = index === 0;
      return `<div class="ask"><b>${esc(name)} ${isQuestion ? "te pregunta" : "necesita permiso"}</b>${detail ? `<code>${esc(String(detail).slice(0, 400))}</code>` : ""}<div class="row">${
        isQuestion
          ? `<button type="button" class="btn ghost" data-act="open-permission" data-id="${esc(permission.id)}">Responder en Workspaces</button>`
          : `<button type="button" class="btn warn" data-act="allow" data-id="${esc(permission.id)}">Permitir${keys ? " <kbd>1</kbd>" : ""}</button><button type="button" class="btn ghost" data-act="deny" data-id="${esc(permission.id)}">Rechazar${keys ? " <kbd>2</kbd>" : ""}</button>`
      }</div></div>`;
    })
    .join("");

const statusLine = () => {
  const workspace = workspaceOf(state.target.workspaceId);
  if (state.isOffline) return { title: "Workspaces no responde", sub: "Reintentando…" };
  if (!workspace) return { title: "Mochi", sub: "Sin sesión en esta página" };
  const run = liveRunOf(workspace.id);
  if (run) return { title: `${workspace.name} · ${run.state === "approval" ? "espera tu permiso" : "trabajando"}`, sub: `${run.activity || run.title || "Trabajando"} · ${elapsed(run.startedAt ?? Date.now())}` };
  const last = state.recent.find((candidate) => candidate.workspaceId === workspace.id);
  const where = state.isPageBound ? "Sesión de esta página · " : "";
  return { title: `${workspace.name} · ${last?.state === "error" ? "se detuvo" : "listo"}`, sub: `${where}${last ? `${last.title || "Terminó"} · ${ago(last.endedAt ?? Date.now())}` : "Sin corridas recientes"}` };
};

const render = () => {
  const workspace = workspaceOf(state.target.workspaceId);
  const isWorking = Boolean(workspace && liveRunOf(workspace.id));
  panel.classList.toggle("is-working", isWorking);
  for (const mochi of [$("status-mochi"), $("head-mochi")]) mochi.style.setProperty("--mochi", workspace?.mochiColor || "#e8e8e8");
  const { title, sub } = statusLine();
  $("status-title").textContent = title;
  $("status-sub").textContent = sub;
  $("head-title").textContent = workspace?.name ?? "Workspaces";
  $("head-title").title = "La sesión de esta página";
  panel.classList.toggle("is-unbound", !state.isPageBound);
  $("unbound").hidden = state.isPageBound;
  $("busy-send").hidden = !isWorking;
  $("prompt").placeholder = state.queue.length ? `${state.queue.length} en cola · escribe otro` : isWorking ? "Claude está trabajando · escribe igual" : "Escríbele a Mochi…";
  $("asks").innerHTML = asksHtml();
  renderLive();
  // The conversation is only redrawn when it changed, so a selection or the scroll isn't lost every second.
  if (state.mode === "chat") {
    const html = messagesHtml();
    if (html !== lastMessagesHtml) {
      lastMessagesHtml = html;
      $("msgs").innerHTML = html;
    }
  }
  reportSize();
};
let lastMessagesHtml = "";

// What it's doing right now, with the light passing over it, above the composer while this session's run is live.
const renderLive = () => {
  const live = liveRunOf(state.target.workspaceId);
  const isOurs = Boolean(live) && (!state.target.sessionId || live.sessionId === state.target.sessionId);
  $("live").hidden = !isOurs || state.mode !== "chat";
  if (!isOurs) return;
  $("live-text").textContent = `${live.state === "approval" ? "Espera tu permiso" : live.activity || "Pensando"}…`;
  $("live-time").textContent = elapsed(live.startedAt ?? Date.now());
};

const scrollToEnd = () => requestAnimationFrame(() => ($("msgs").scrollTop = $("msgs").scrollHeight));

// The frame grows with the compact panel and takes a fixed height for the chat.
const reportSize = () => {
  const height = state.mode === "chat" ? CHAT_HEIGHT_PX : Math.ceil(panel.getBoundingClientRect().height);
  window.parent.postMessage({ type: "lens-panel", height }, "*");
};

const setMode = (mode) => {
  state.mode = mode;
  panel.dataset.mode = mode;
  render();
  if (mode === "chat") scrollToEnd();
};

const autosize = () => {
  const prompt = $("prompt");
  prompt.style.height = "auto";
  prompt.style.height = `${Math.min(140, prompt.scrollHeight)}px`;
};

// ── Actions ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const openUrl = (url) => chrome.tabs.create({ url });
const sessionUrl = () => {
  const { workspaceId, sessionId } = state.target;
  return workspaceId ? `${UI}w/${workspaceId}${sessionId ? `/s/${sessionId}` : ""}` : UI;
};

// Mandar a Mockups: opens Lens Mockups' «Nuevo mockup» on this workspace with what you wrote (or, if the box is empty,
// your last message), this chat and the page you're on; Mockups' Mochi fills in every step it can and leaves it ready to
// review and create.
const MOCKUPS_URL = "http://localhost:4371/";
const IDEA_MAX = 2000;
const sendToMockups = () => {
  const lastMine = [...state.items].reverse().find((item) => item.kind === "text" && item.role === "user" && item.text)?.text ?? "";
  const idea = $("prompt").value.trim() || lastMine;
  const url = new URL(MOCKUPS_URL);
  url.searchParams.set("nuevo", "1");
  if (state.target.workspaceId) url.searchParams.set("ws", state.target.workspaceId);
  // The chat here goes too: Mockups' Mochi reads it to fill in what a short idea leaves out.
  if (state.target.sessionId) url.searchParams.set("sesion", state.target.sessionId);
  if (idea) url.searchParams.set("idea", idea.slice(0, IDEA_MAX));
  if (PAGE_ORIGIN) url.searchParams.set("desde", PAGE_ORIGIN);
  openUrl(url.href);
};

const answer = async (id, choice, button) => {
  for (const other of button.closest(".ask").querySelectorAll("button")) other.disabled = true;
  await api(`/permissions/${encodeURIComponent(id)}`, { method: "POST", body: { choice } }).catch(() => {});
};

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  const act = button.dataset.act;
  if (act === "close") window.parent.postMessage({ type: "lens-panel", close: true }, "*");
  else if (act === "compact") setMode("compact");
  else if (act === "open") openUrl(sessionUrl());
  else if (act === "mic") listen();
  else if (act === "shot") void capturePage();
  else if (act === "mockup") sendToMockups();
  else if (act === "unshot") {
    state.shots.splice(Number(button.dataset.index), 1);
    renderShots();
  }
  else if (act === "allow" || act === "deny") void answer(button.dataset.id, act, button);
  else if (act === "open-permission") {
    const permission = state.permissions.find((candidate) => candidate.id === button.dataset.id);
    if (permission) openUrl(`${UI}w/${permission.workspaceId}${permission.sessionId ? `/s/${permission.sessionId}` : ""}`);
  } else if (act === "speak") {
    state.isSpeaking = !state.isSpeaking;
    button.setAttribute("aria-pressed", String(state.isSpeaking));
    void chrome.storage.local.set({ [SPEAK_KEY]: state.isSpeaking });
    if (!state.isSpeaking) window.speechSynthesis?.cancel();
  }
});

$("composer").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("prompt").value;
  const images = state.shots.map((shot) => ({ mediaType: "image/png", data: shot.split(",")[1] }));
  if (!text.trim() && !images.length) return;
  $("prompt").value = "";
  state.shots = [];
  renderShots();
  autosize();
  // After sending, the chat opens to show the answer coming in.
  if (state.mode === "compact") setMode("chat");
  void send(text, { images });
});
$("prompt").addEventListener("input", autosize);
$("prompt").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $("composer").requestSubmit();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.target.closest?.("textarea")) return;
  const first = ownPermissions().find((permission) => permission.toolName !== "AskUserQuestion");
  const button = first && document.querySelector(`[data-id="${CSS.escape(first.id)}"][data-act="${event.key === "1" ? "allow" : event.key === "2" ? "deny" : ""}"]`);
  if (button) button.click();
  if (event.key === "Escape") window.parent.postMessage({ type: "lens-panel", close: true }, "*");
});

// ── Start ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const start = async () => {
  state.isSpeaking = Boolean((await chrome.storage.local.get(SPEAK_KEY))[SPEAK_KEY]);
  document.querySelector('[data-act="speak"]').setAttribute("aria-pressed", String(state.isSpeaking));
  try {
    const [workspaces, runs, waiting, config] = await Promise.all([api("/workspaces"), api("/runs"), api("/permissions").catch(() => ({ permissions: [] })), api("/config").catch(() => ({}))]);
    state.config = { models: config.models ?? [], efforts: config.efforts ?? [], access: config.access ?? [] };
    state.workspaces = Array.isArray(workspaces) ? workspaces : (workspaces.workspaces ?? []);
    state.live = runs.live ?? [];
    state.recent = runs.recent ?? [];
    state.permissions = waiting.permissions ?? [];
  } catch {
    state.isOffline = true;
  }
  state.target = await chooseTarget();
  await fillSettings();
  for (const id of ["model", "effort", "access", "busy-send"]) $(id).addEventListener("change", () => void saveSettings());
  await loadSession();
  connect();
  // Writing is the first thing: the composer has the focus as soon as the panel opens, under the conversation.
  setMode(state.mode);
  $("prompt").focus();
  setInterval(() => (state.mode === "compact" ? render() : renderLive()), TICK_MS);
};
void start();
