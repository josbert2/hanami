// Lens · nueva pestaña, lo que pasa en vivo: permisos para responder ahí mismo, sonidos, el punto de sincronización
// y el fondo animado. Usa lo que define newtab.js (state, hooks, esc, mochi, API…), que carga antes.
"use strict";

// ── Sonidos: los mismos avisos sintetizados de la app (SOUND_CUES de packages/workspaces/ui/app.js), timbre "suave". ──
const SOUND_CUES = { finished: [[660, 0], [880, 0.09]], attention: [[740, 0], [740, 0.16]] };
const SOUND_LOOK = { wave: "sine", attack: 0.015, length: 0.22 };
const SOUND_VOLUME = 0.6 * 0.12;
let soundContext = null;
const playCue = (kind) => {
  if (!state.settings.sounds || document.visibilityState !== "visible" || !SOUND_CUES[kind]) return;
  try {
    soundContext ??= new AudioContext();
    const now = soundContext.currentTime;
    for (const [frequency, offset] of SOUND_CUES[kind]) {
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = SOUND_LOOK.wave;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(SOUND_VOLUME, now + offset + SOUND_LOOK.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + SOUND_LOOK.length);
      oscillator.connect(gain).connect(soundContext.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + SOUND_LOOK.length + 0.03);
    }
  } catch {}
};
hooks.afterRefresh.push((event) => { if (event.type === "finished") playCue("finished"); });

// Al terminar, con el lenguaje de la isla de la app: el borde de gradiente da una vuelta alrededor del Mochi, una
// cortina de luz de su color sube desde la repisa y las chispas de Mochi (las de «celebrate») salen hacia arriba.
// Todo va en el body, en la posición del Mochi, para sobrevivir a los repintados.
const SPARK_COLORS = ["#F7B32B", "#FFFFFF", "#FFD27A", "#A7F3D0"];
const sparkSvg = (size, color) => {
  const points = [];
  for (let index = 0; index < 10; index++) {
    const radius = index % 2 === 0 ? 11 : 11 * 0.3;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    points.push(`${(12 + Math.cos(angle) * radius).toFixed(2)},${(12 + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="${points.join(" ")}" fill="${color}"/></svg>`;
};
const celebrateAt = (ws) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) return;
  const anchor = [...document.querySelectorAll(`a[href*="${ws.id}"]`)].find((el) => el.querySelector("canvas.mochi"));
  const canvas = anchor?.querySelector("canvas.mochi");
  if (!canvas) return;
  const box = canvas.getBoundingClientRect();
  const color = ws.color || "#34d399";
  const place = (el, left, top, width, height) => Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  const done = (el, ms) => setTimeout(() => el.remove(), ms);
  // Cortina de luz: sube desde la base del Mochi.
  const curtain = document.createElement("span");
  curtain.className = "done-curtain";
  curtain.style.setProperty("--ws", color);
  place(curtain, box.left + box.width * 0.08, box.top - box.height * 1.45, box.width * 0.84, box.height * 2);
  // Borde que orbita una vez alrededor del Mochi.
  const ring = document.createElement("span");
  ring.className = "done-ring";
  ring.style.setProperty("--ws", color);
  place(ring, box.left + box.width * 0.12, box.top + box.height * 0.24, box.width * 0.76, box.height * 0.64);
  document.body.append(curtain, ring);
  done(curtain, 2000);
  done(ring, 1500);
  // Chispas hacia arriba.
  for (let index = 0; index < 14; index++) {
    const particle = document.createElement("span");
    particle.className = "done-spark";
    particle.innerHTML = sparkSvg(10 + Math.random() * 10, SPARK_COLORS[index % SPARK_COLORS.length]);
    particle.style.left = `${box.left + box.width * (0.2 + Math.random() * 0.6)}px`;
    particle.style.top = `${box.top + box.height * 0.25}px`;
    particle.style.setProperty("--dx", `${(Math.random() - 0.5) * 160}px`);
    particle.style.setProperty("--dy", `${-(70 + Math.random() * 110)}px`);
    particle.style.setProperty("--rot", `${(Math.random() - 0.5) * 260}deg`);
    particle.style.animationDelay = `${180 + index * 60}ms`;
    document.body.append(particle);
    done(particle, 2400 + index * 60);
  }
};
hooks.afterRefresh.push((event) => { if (event.type === "finished") celebrateAt(event.ws); });

// ── Permisos: el stream de eventos de Workspaces (/api/events) trae los pendientes en "hello" y luego cada cambio. ──
state.permissions = new Map();
const seenAt = new Map(); // permissionId -> cuándo llegó
let permissionsReady = false;
let stream = null;
let runRefreshTimer = 0;
const onEvent = (event) => {
  if (event.type === "hello") {
    state.permissions = new Map((event.permissions ?? []).map((p) => [p.id, p]));
    for (const id of state.permissions.keys()) if (!seenAt.has(id)) seenAt.set(id, Date.now());
    permissionsReady = true;
    renderDock();
  } else if (event.type === "permission" && event.permission) {
    const isNew = !state.permissions.has(event.permission.id);
    state.permissions.set(event.permission.id, event.permission);
    if (isNew) seenAt.set(event.permission.id, Date.now());
    if (isNew && permissionsReady) playCue("attention");
    renderDock();
  } else if (event.type === "permission-resolved") {
    state.permissions.delete(event.permissionId);
    renderDock();
  } else if (event.type === "run") {
    // Un cambio de corrida (empieza, espera, termina): refresca enseguida en vez de esperar los 15 s.
    clearTimeout(runRefreshTimer);
    runRefreshTimer = setTimeout(refresh, 600);
  }
};
let retryTimer = 0;
const connectStream = async () => {
  clearTimeout(retryTimer);
  if (stream || document.hidden) return;
  const ctrl = new AbortController();
  stream = ctrl;
  try {
    const res = await fetch(`${API}/events`, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf("\n\n")) >= 0) {
        const chunk = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const data = chunk.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
        if (!data) continue;
        try { onEvent(JSON.parse(data)); } catch {}
      }
    }
  } catch {}
  if (stream === ctrl) stream = null;
  // Se cortó (servidor apagado o reiniciado): reintenta si la pestaña sigue a la vista.
  if (!ctrl.signal.aborted) retryTimer = setTimeout(connectStream, 5000);
};
const disconnectStream = () => { clearTimeout(retryTimer); stream?.abort(); stream = null; };
document.addEventListener("visibilitychange", () => (document.hidden ? disconnectStream() : connectStream()));

const dock = Object.assign(document.createElement("section"), { className: "perm-dock", id: "perm-dock", hidden: true });
dock.setAttribute("aria-label", "Permisos pendientes");
document.body.append(dock);
const toolDetail = (p) => {
  if (p.toolName === "Bash" && p.input?.command) return String(p.input.command);
  if (p.toolName === "ExitPlanMode") return String(p.input?.plan ?? "");
  return p.summary || JSON.stringify(p.input ?? {}, null, 2);
};
const questionCard = (p, ws, isFirst) => {
  const questions = p.input?.questions ?? [];
  const single = questions.length === 1 && !questions[0].multiSelect;
  return `<article class="perm-card" data-perm="${esc(p.id)}">
    <header class="perm-head">${mochi(`perm-${p.id}`, 40, "question", ws)}
      <div class="grow"><b>Mochi te hace una pregunta</b><span class="m trunc">${esc(ws?.name ?? "Workspace")}${ws?.git?.branch ? ` · ${esc(ws.git.branch)}` : ""}</span></div>
      <span class="perm-chip">Pregunta</span></header>
    ${questions.map((q, qi) => `<div class="perm-q">
      ${q.header ? `<span class="perm-q-chip">${esc(q.header)}</span>` : ""}<p class="perm-q-text">${esc(q.question)}</p>
      <div class="perm-options" role="${q.multiSelect ? "group" : "radiogroup"}">${(q.options ?? []).map((o, oi) => `<button type="button" class="perm-opt" data-q="${qi}" data-opt="${oi}" aria-pressed="false">${isFirst && single && oi < 9 ? `<kbd>${oi + 1}</kbd>` : ""}<span class="grow"><b>${esc(o.label)}</b>${o.description ? `<span class="m">${esc(o.description)}</span>` : ""}</span></button>`).join("")}</div>
    </div>`).join("")}
    <footer class="perm-foot">
      <button type="button" class="btn ghost" data-perm-act="deny">Descartar</button>
      <a class="btn ghost" href="${wsUrl(p.workspaceId, p.sessionId)}">Abrir</a>
      ${single ? "" : `<button type="button" class="btn light" data-perm-act="answer">Responder</button>`}
    </footer>
  </article>`;
};
const permissionCard = (p, isFirst) => {
  const ws = wsById(p.workspaceId);
  if (p.toolName === "AskUserQuestion") return questionCard(p, ws, isFirst);
  const isPlan = p.toolName === "ExitPlanMode";
  const keys = (k) => (isFirst ? ` <kbd>${k}</kbd>` : "");
  return `<article class="perm-card" data-perm="${esc(p.id)}">
    <header class="perm-head">${mochi(`perm-${p.id}`, 40, "approval", ws)}
      <div class="grow"><b>${isPlan ? "Mochi propone un plan" : `Mochi quiere usar ${esc(p.toolName)}`}</b><span class="m trunc">${esc(ws?.name ?? "Workspace")} · necesita tu permiso para seguir</span></div>
      <span class="perm-chip">${esc(isPlan ? "Plan" : p.toolName)}</span></header>
    <pre class="perm-detail">${esc(toolDetail(p))}</pre>
    <footer class="perm-foot">
      <button type="button" class="btn ghost" data-perm-act="deny">${isPlan ? "Seguir planeando" : "Rechazar"}${keys(2)}</button>
      <a class="btn ghost" href="${wsUrl(p.workspaceId, p.sessionId)}">Abrir${keys(3)}</a>
      ${p.canAlwaysAllow && !isPlan ? `<button type="button" class="btn ghost" data-perm-act="always">Permitir siempre</button>` : ""}
      <button type="button" class="btn light" data-perm-act="allow">${isPlan ? "Implementar" : "Permitir"}${keys(1)}</button>
    </footer>
  </article>`;
};
const MAX_CARDS = 2;
let dockHtml = "";
const renderDock = () => {
  const list = [...state.permissions.values()];
  const shown = list.slice(0, MAX_CARDS);
  const html = shown.map((p, i) => permissionCard(p, i === 0)).join("") + (list.length > MAX_CARDS ? `<p class="perm-more">${list.length - MAX_CARDS} más esperando · <a href="${APP}">ver en Workspaces</a></p>` : "");
  dock.hidden = !list.length;
  if (html !== dockHtml) { dockHtml = html; dock.innerHTML = html; }
};
// Lo que eliges en una pregunta de varias opciones se guarda en el botón (aria-pressed); al responder se juntan.
const answerPermission = async (id, body) => {
  const card = dock.querySelector(`[data-perm="${CSS.escape(id)}"]`);
  card?.classList.add("is-sent");
  try {
    await postJson(`/permissions/${encodeURIComponent(id)}`, body);
    state.permissions.delete(id);
    renderDock();
  } catch (error) {
    card?.classList.remove("is-sent");
    toast(`No se pudo responder: ${error.message}`, "is-error");
  }
};
const collectAnswers = (p, card) => {
  const answers = {};
  (p.input?.questions ?? []).forEach((q, qi) => {
    const picked = [...card.querySelectorAll(`.perm-opt[data-q="${qi}"][aria-pressed="true"]`)].map((b) => q.options[Number(b.dataset.opt)]?.label).filter(Boolean);
    answers[q.question] = picked.length ? (q.multiSelect ? picked.join(", ") : picked[0]) : "(sin respuesta)";
  });
  return answers;
};
dock.addEventListener("click", (e) => {
  const card = e.target.closest("[data-perm]");
  if (!card) return;
  const p = state.permissions.get(card.dataset.perm);
  if (!p) return;
  const opt = e.target.closest(".perm-opt");
  if (opt) {
    const q = p.input?.questions?.[Number(opt.dataset.q)];
    if (!q?.multiSelect) for (const b of card.querySelectorAll(`.perm-opt[data-q="${opt.dataset.q}"]`)) b.setAttribute("aria-pressed", "false");
    opt.setAttribute("aria-pressed", String(opt.getAttribute("aria-pressed") !== "true"));
    // Una sola pregunta de una sola opción: elegir es responder.
    if ((p.input?.questions ?? []).length === 1 && !q?.multiSelect) answerPermission(p.id, { choice: "answer", answers: collectAnswers(p, card) });
    return;
  }
  const act = e.target.closest("[data-perm-act]")?.dataset.permAct;
  if (act === "answer") answerPermission(p.id, { choice: "answer", answers: collectAnswers(p, card) });
  else if (act) answerPermission(p.id, { choice: act });
});
// Atajos como en la app, sobre la primera tarjeta: 1 Permitir, 2 Rechazar, 3 Abrir. En una pregunta, el número elige la opción.
document.addEventListener("keydown", (e) => {
  if (dock.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName) || !$("#panel").hidden) return;
  const first = [...state.permissions.values()][0];
  if (!first || !/^[1-9]$/.test(e.key)) return;
  const card = dock.querySelector(`[data-perm="${CSS.escape(first.id)}"]`);
  if (!card) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (first.toolName === "AskUserQuestion") return card.querySelectorAll(".perm-opt")[Number(e.key) - 1]?.click();
  if (e.key === "1") answerPermission(first.id, { choice: "allow" });
  if (e.key === "2") answerPermission(first.id, { choice: "deny" });
  if (e.key === "3") location.href = wsUrl(first.workspaceId, first.sessionId);
}, true);
// Si la corrida ya no espera (se resolvió en la app y se perdió el evento), la tarjeta se va.
hooks.afterRefresh.push((event) => {
  if (event.type !== "refresh") return;
  if (state.status === "offline") { state.permissions.clear(); permissionsReady = false; renderDock(); return; }
  const waitingRuns = new Set(state.live.filter((r) => r.state === "approval").map((r) => r.runId));
  // Con margen: un refresco que salió antes que el evento del permiso no debe borrarlo.
  for (const [id, p] of state.permissions) if (!waitingRuns.has(p.runId) && Date.now() - (seenAt.get(id) ?? 0) > 20000) state.permissions.delete(id);
  // Siempre: el stream puede traer el permiso antes que la lista de workspaces (nombre y rama salen de ahí).
  renderDock();
  if (!stream) connectStream();
});

// ── Punto de sincronización (como el del rail de la app): verde al día, ámbar si algo espera, gris sin repos. ──
const remotes = new Map(); // workspaceId -> { ahead, behind, upstream } de /api/workspaces/:id/remote
let remotesAt = 0;
const syncDot = Object.assign(document.createElement("button"), { type: "button", className: "sync-dot", id: "sync-dot" });
syncDot.innerHTML = "<i></i>";
const syncPanel = Object.assign(document.createElement("div"), { className: "sync-panel", hidden: true });
syncPanel.setAttribute("role", "dialog");
syncPanel.setAttribute("aria-label", "Sincronización de los repositorios");
document.body.append(syncDot, syncPanel);
const repos = () => state.workspaces.filter((ws) => ws.git);
const pendingOf = (ws) => { const r = remotes.get(ws.id); return { dirty: ws.git?.dirtyFiles ?? 0, ahead: r?.ahead ?? 0, behind: r?.behind ?? 0, checked: Boolean(r) }; };
const isWaiting = (ws) => { const p = pendingOf(ws); return p.dirty || p.ahead || p.behind; };
const loadRemotes = async () => {
  remotesAt = Date.now();
  await Promise.all(repos().map(async (ws) => {
    const r = await getJson(`/workspaces/${ws.id}/remote`, 15000).catch(() => null);
    if (r) remotes.set(ws.id, r);
  }));
  paintSync();
};
const SYNC_ICON_GIT = '<svg class="ic s14" aria-hidden="true"><use href="#i-git"/></svg>';
const cell = (n, tone) => (n ? `<span class="sync-cell is-${tone}">${n}</span>` : '<span class="sync-cell is-zero">—</span>');
const paintSync = () => {
  const all = repos();
  const waiting = all.filter(isWaiting);
  const offline = state.status !== "ready";
  syncDot.dataset.sync = offline || !all.length ? "none" : waiting.length ? "pending" : "synced";
  syncDot.hidden = state.status === "loading";
  syncDot.setAttribute("aria-label", offline ? "Workspaces está apagado" : !all.length ? "Ningún workspace es un repositorio git" : waiting.length ? `${waiting.length} ${waiting.length === 1 ? "workspace tiene" : "workspaces tienen"} cambios por sincronizar` : "Todos los repositorios están al día");
  if (syncPanel.hidden) return;
  const checking = all.filter((ws) => !remotes.has(ws.id));
  const allSynced = all.length && !waiting.length && !checking.length;
  const listed = allSynced ? all : [...waiting, ...checking.filter((ws) => !waiting.includes(ws))];
  const synced = all.filter((ws) => remotes.has(ws.id) && !isWaiting(ws));
  const skel = (w) => `<span class="sync-cell"><span class="sk" style="display:inline-block;width:${w}px;height:8px;border-radius:99px"></span></span>`;
  const row = (ws) => { const p = pendingOf(ws); return `<a class="sync-row${isWaiting(ws) ? "" : " is-calm"}" href="${wsUrl(ws.id)}" title="Abrir ${esc(ws.name)}">
      <span class="sync-repo"><span class="sync-badge" style="--ws:${esc(ws.color)}">${esc(ws.name[0]?.toUpperCase() ?? "?")}</span>
        <span class="sync-repo-text"><b>${esc(ws.name)}</b><small>${SYNC_ICON_GIT}<span>${esc(ws.git.branch ?? "")}</span></small></span></span>
      ${cell(p.dirty, "local")}${p.checked ? cell(p.behind, "remote") + cell(p.ahead, "push") : skel(26) + skel(18)}</a>`; };
  syncPanel.innerHTML = offline
    ? `<header><strong>Sincronización</strong></header><p class="sync-empty">Workspaces está apagado: no hay cómo revisar los repositorios.</p>`
    : !all.length
      ? `<header><strong>Sincronización</strong></header><p class="sync-empty">Ningún workspace es un repositorio git.</p>`
      : `<header><strong>${allSynced ? "Todo al día" : "Por sincronizar"}</strong><span class="sync-meta">${checking.length ? "Revisando el remoto…" : allSynced ? `${all.length} ${all.length === 1 ? "repositorio" : "repositorios"}` : `${waiting.length} de ${all.length} ${all.length === 1 ? "repositorio" : "repositorios"}`}</span></header>
      <div class="sync-grid sync-colhead"><span>Repositorio</span><span>Sin commit</span><span>Por bajar</span><span>Por subir</span></div>
      <div class="sync-list">${listed.map(row).join("")}</div>
      ${!allSynced && synced.length && !checking.length ? `<footer><span class="sync-ok"><i class="dot dot-ok"></i>${synced.length} al día · ${synced.map((ws) => esc(ws.name)).join(" · ")}</span></footer>` : allSynced ? "<footer><span>Todo commiteado y en línea con el remoto</span></footer>" : ""}`;
};
let syncHide = 0;
const openSync = () => {
  clearTimeout(syncHide);
  syncPanel.hidden = false;
  paintSync();
  // El remoto se revisa como mucho una vez por minuto mientras miras (el servidor hace fetch cada 2 min como mucho).
  if (state.status === "ready" && Date.now() - remotesAt > 60000) loadRemotes();
};
const closeSyncSoon = () => { clearTimeout(syncHide); syncHide = setTimeout(() => (syncPanel.hidden = true), 180); };
syncDot.addEventListener("mouseenter", openSync);
syncDot.addEventListener("focus", openSync);
syncDot.addEventListener("click", openSync);
syncDot.addEventListener("mouseleave", closeSyncSoon);
syncDot.addEventListener("blur", closeSyncSoon);
syncPanel.addEventListener("mouseenter", () => clearTimeout(syncHide));
syncPanel.addEventListener("mouseleave", closeSyncSoon);
hooks.afterRefresh.push((event) => {
  if (event.type !== "refresh") return;
  // Los commits por bajar o subir se miran al abrir y luego cada 5 minutos; lo sin commit llega en cada refresco.
  if (state.status === "ready" && Date.now() - remotesAt > 300000) loadRemotes();
  paintSync();
});

// ── Fondo animado ──
hooks.afterSettings.push(() => window.LensBackground?.set(state.settings.background, state.settings.bgPalette, { preset: state.settings.glyphPreset, still: state.settings.glyphStill }));

connectStream();
