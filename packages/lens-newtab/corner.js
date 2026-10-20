// Mochi asomado del borde de cada web (docs/mockups manual-20261008-mochi-esquina, variante 3). Casi no ocupa lugar:
// asoma la mitad, gris y dormido si no hay nada; se mueve si alguna sesión trabaja. Cuando una sesión pide permiso,
// pregunta o termina, sale con una tarjeta (Permitir / Rechazar, Abrir) y a los 20 s se vuelve a esconder, dejando
// un punto. Un clic lo abre con el resumen. Ajustes de la nueva pestaña → «Mochi asomado en las webs».
"use strict";
(() => {
  if (window.top !== window || window.__lensCorner) return;
  window.__lensCorner = true;
  const HIDDEN_HOSTS = /^(localhost|127\.0\.0\.1)$/;
  if (HIDDEN_HOSTS.test(location.hostname) && /^(4360|5180|4330)$/.test(location.port)) return;
  const POLL_MS = 5000;
  const POP_MS = 20000;
  const FINISHED_FRESH_MS = 60000;
  const SETTINGS_KEY = "lens-newtab";

  let settings = { enabled: true, side: "right", pops: true, never: [] };
  let host = null;
  let shadow = null;
  let data = null;
  let card = null; // { kind: "permission" | "finished" | "summary", item }
  let popTimer = 0;
  let hovering = false;
  let dot = null; // null | "wait" | "done": what the tab's dot says after a card hid itself
  const seen = new Set();
  let primed = false;
  const startedAt = Date.now();

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const send = (message) => new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (value) => resolve(chrome.runtime.lastError ? null : value));
    } catch {
      resolve(null); // la extensión se recargó: este content script ya no tiene con quién hablar
    }
  });

  const CSS = `
    :host { all: initial; }
    .wrap { position: fixed; bottom: 120px; z-index: 2147483646; display: flex; align-items: flex-end; gap: 12px; font: 13px/1.45 Inter, system-ui, -apple-system, sans-serif; color: #ededed; -webkit-font-smoothing: antialiased; pointer-events: none; }
    .wrap.right { right: 0; flex-direction: row; }
    .wrap.left { left: 0; flex-direction: row-reverse; }
    .tab { pointer-events: auto; width: 54px; height: 66px; background: #202020; box-shadow: inset 0 0 0 1px #2e2e2e, 0 12px 30px -14px rgba(0,0,0,.7); display: grid; place-items: center; cursor: pointer; position: relative; overflow: hidden; transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1); border: 0; padding: 0; }
    .right .tab { border-radius: 18px 0 0 18px; transform: translateX(22px); }
    .left .tab { border-radius: 0 18px 18px 0; transform: translateX(-22px); }
    .wrap:hover .tab, .wrap.is-open .tab, .tab:focus-visible { transform: translateX(0); }
    .tab:focus-visible { outline: 2px solid #c6f432; outline-offset: -2px; }
    canvas { width: 50px; height: 50px; display: block; }
    .dot { position: absolute; top: 8px; width: 8px; height: 8px; border-radius: 50%; background: #f5a524; box-shadow: 0 0 0 2px #202020; }
    .right .dot { left: 8px; } .left .dot { right: 8px; }
    .dot.done { background: #34d399; }
    .card { pointer-events: auto; width: 300px; margin-bottom: 0; border-radius: 20px; background: #202020; box-shadow: inset 0 0 0 1px #2e2e2e, 0 24px 48px -24px rgba(0,0,0,.75); padding: 14px; display: grid; gap: 10px; animation: in 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }
    .right .card { transform-origin: right bottom; } .left .card { transform-origin: left bottom; }
    @keyframes in { from { opacity: 0; transform: translateY(8px) scale(.97); } }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; } .tab { transition: none; } }
    .h { display: flex; align-items: center; gap: 8px; }
    .h b { font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .h .m { color: #6b6b6b; font-size: 11.5px; white-space: nowrap; }
    .s { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: #6b6b6b; }
    .s.wait { background: #f5a524; } .s.work { background: #c6f432; } .s.done { background: #34d399; }
    pre { margin: 0; padding: 10px 12px; border-radius: 12px; background: #1a1a1a; box-shadow: inset 0 0 0 1px #262626; font: 500 11.5px/1.5 "JetBrains Mono", ui-monospace, monospace; color: #d6d6d6; white-space: pre-wrap; word-break: break-word; max-height: 120px; overflow: auto; }
    .row { display: flex; gap: 6px; }
    .row button { flex: 1; }
    button.b { height: 32px; padding: 0 12px; border: 0; border-radius: 10px; font: 500 12.5px Inter, system-ui, sans-serif; cursor: pointer; white-space: nowrap; background: #262626; color: #ededed; box-shadow: inset 0 0 0 1px #2e2e2e; }
    button.b.p { background: #c6f432; color: #111; box-shadow: none; }
    button.b:hover { filter: brightness(1.08); }
    button.b:disabled { opacity: .5; cursor: default; }
    .list { display: grid; gap: 2px; }
    .it { display: flex; align-items: center; gap: 10px; padding: 7px 6px; border-radius: 10px; cursor: pointer; }
    .it:hover { background: #262626; }
    .it .g { flex: 1; min-width: 0; }
    .it .g b { display: block; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .it .g span { display: block; color: #a3a3a3; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .quiet { color: #a3a3a3; font-size: 12.5px; }
    .x { margin-left: auto; width: 22px; height: 22px; border: 0; border-radius: 6px; background: transparent; color: #6b6b6b; cursor: pointer; font: 16px/1 system-ui; }
    .x:hover { color: #ededed; background: #262626; }
    .card.pframe { width: 340px; height: 560px; padding: 0; border: 0; border-radius: 22px; background: transparent; color-scheme: normal; transition: height 200ms cubic-bezier(0.22, 1, 0.36, 1); }
  `;

  // ── Mochi ──────────────────────────────────────────────────────────────────
  let engine = null;
  let engineState = null;
  let canvas = null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mochiState = () => {
    if (!data?.ok) return "sleeping";
    if (data.permissions.length) return data.permissions.some((p) => p.toolName !== "AskUserQuestion") ? "approval" : "question";
    if (card?.kind === "finished") return "finished";
    if (data.live.some((run) => run.state !== "approval")) return "working";
    return "sleeping";
  };
  let last = performance.now();
  const paint = (time) => {
    if (!canvas || !engine) return;
    const wanted = mochiState();
    if (engineState !== wanted) { engine.setState(wanted, engineState === null); engineState = wanted; }
    engine.update(Math.min(0.1, (time - last) / 1000));
    last = time;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    engine.draw(ctx, canvas.width, canvas.height);
    if (!reduced && document.visibilityState === "visible") requestAnimationFrame(paint);
  };

  // ── UI ─────────────────────────────────────────────────────────────────────
  const mount = () => {
    if (host) return;
    host = document.createElement("lens-mochi-corner");
    shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `<style>${CSS}</style><div class="wrap"></div>`;
    document.documentElement.append(host);
    shadow.addEventListener("click", onClick);
    const wrap = shadow.querySelector(".wrap");
    wrap.addEventListener("pointerenter", () => { hovering = true; });
    wrap.addEventListener("pointerleave", () => { hovering = false; if (card && !["summary", "panel"].includes(card.kind)) schedulePop(); });
    if (window.MochiEngine) engine = new window.MochiEngine.BotEngine();
  };
  const unmount = () => {
    host?.remove();
    host = shadow = canvas = null;
    engineState = null;
  };

  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    return s < 60 ? "recién" : s < 3600 ? `hace ${Math.floor(s / 60)} min` : `hace ${Math.floor(s / 3600)} h`;
  };

  // The panel (panel.html, an extension page): Workspaces' run, permissions and chat, right here. A project page opened
  // with Workspaces' eye carries ?lens-sesion=<id>: kept for this tab (and taken out of the address) so the panel
  // talks to that session; the workspace comes from the page's address.
  const SESSION_PARAM = "lens-sesion";
  const SESSION_STORE_KEY = "lens-panel-session";
  const adoptSession = () => {
    const url = new URL(location.href);
    const fromUrl = url.searchParams.get(SESSION_PARAM);
    if (!fromUrl) return;
    try {
      sessionStorage.setItem(SESSION_STORE_KEY, fromUrl);
    } catch {}
    url.searchParams.delete(SESSION_PARAM);
    history.replaceState(history.state, "", url.toString());
  };
  adoptSession();
  const panelUrl = () => {
    let session = "";
    try {
      session = sessionStorage.getItem(SESSION_STORE_KEY) ?? "";
    } catch {}
    return `${chrome.runtime.getURL("panel.html")}?origin=${encodeURIComponent(location.origin)}${session ? `&session=${encodeURIComponent(session)}` : ""}`;
  };
  const cardHtml = () => {
    if (!card) return "";
    if (card.kind === "panel") return `<iframe class="card pframe" src="${esc(panelUrl())}" allow="microphone" title="Workspaces"></iframe>`;
    if (card.kind === "permission") {
      const p = card.item;
      const isQuestion = p.toolName === "AskUserQuestion";
      const isPlan = p.toolName === "ExitPlanMode";
      const title = isQuestion ? `${p.name} te pregunta` : isPlan ? `${p.name} propone un plan` : `${p.name} quiere usar ${p.toolName}`;
      return `<div class="card" role="dialog" aria-label="${esc(title)}">
        <div class="h"><span class="s wait"></span><b>${esc(title)}</b><span class="m">ahora</span><button class="x" data-act="close" aria-label="Esconder">×</button></div>
        ${p.detail ? `<pre>${esc(p.detail)}</pre>` : ""}
        ${isQuestion
          ? `<div class="row"><button class="b p" data-act="open" data-url="${esc(p.link)}">Responder en Workspaces</button></div>`
          : `<div class="row"><button class="b" data-act="deny" data-id="${esc(p.id)}">${isPlan ? "Seguir planeando" : "Rechazar"}</button><button class="b p" data-act="allow" data-id="${esc(p.id)}">${isPlan ? "Implementar" : "Permitir"}</button></div>
             <div class="row">${p.canAlwaysAllow && !isPlan ? `<button class="b" data-act="always" data-id="${esc(p.id)}">Permitir siempre</button>` : ""}<button class="b" data-act="open" data-url="${esc(p.link)}">Abrir la sesión</button></div>`}
      </div>`;
    }
    if (card.kind === "finished") {
      const run = card.item;
      return `<div class="card" role="dialog" aria-label="${esc(run.name)} terminó">
        <div class="h"><span class="s done"></span><b>${esc(run.name)} terminó</b><span class="m">${ago(run.endedAt)}</span><button class="x" data-act="close" aria-label="Esconder">×</button></div>
        ${run.title ? `<pre>${esc(run.title)}</pre>` : ""}
        <div class="row"><button class="b p" data-act="open" data-url="${esc(run.link)}">Abrir</button></div>
      </div>`;
    }
    // Summary: what is waiting, working and just finished.
    if (!data?.ok) return `<div class="card"><div class="h"><span class="s"></span><b>Workspaces está apagado</b><button class="x" data-act="close" aria-label="Cerrar">×</button></div><p class="quiet" style="margin:0">Levántalo desde la nueva pestaña.</p></div>`;
    const rows = [
      ...data.permissions.map((p) => ({ cls: "wait", name: p.name, sub: p.toolName === "AskUserQuestion" ? `Pregunta: ${p.detail}` : `Espera permiso: ${p.detail || p.toolName}`, url: p.link, perm: p })),
      ...data.live.filter((run) => run.state !== "approval").map((run) => ({ cls: "work", name: run.name, sub: run.activity || run.title || "Trabajando", url: run.link })),
      ...data.finished.filter((run) => Date.now() - run.endedAt < 3600000).slice(0, 3).map((run) => ({ cls: "done", name: run.name, sub: `Terminó ${ago(run.endedAt)}${run.title ? ` · ${run.title}` : ""}`, url: run.link })),
    ];
    return `<div class="card" role="dialog" aria-label="Workspaces">
      <div class="h"><b>Workspaces</b><span class="m">${data.live.length ? `${data.live.length} en marcha` : "todo tranquilo"}</span><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
      ${rows.length ? `<div class="list">${rows.map((r) => `<div class="it" data-act="${r.perm ? "perm" : "open"}" data-url="${esc(r.url)}"${r.perm ? ` data-id="${esc(r.perm.id)}"` : ""}><span class="s ${r.cls}"></span><span class="g"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></span></div>`).join("")}</div>` : `<p class="quiet" style="margin:0">Nada corriendo. Mochi duerme.</p>`}
    </div>`;
  };

  // Donde la página ya trae el Mochi de Lens (la barra de react-scan-lens, arriba), este no se suma: con uno basta.
  const pageHasLens = () => Boolean(document.getElementById("react-scan-root"));
  const render = () => {
    if (!settings.enabled || pageHasLens()) return unmount();
    mount();
    const wrap = shadow.querySelector(".wrap");
    wrap.className = `wrap ${settings.side === "left" ? "left" : "right"}${card ? " is-open" : ""}`;
    const state = mochiState();
    const dotCls = dot === "wait" ? "dot" : dot === "done" ? "dot done" : "";
    const label = card ? "Esconder a Mochi" : `Mochi: ${data?.permissions.length ? "espera tu respuesta" : state === "working" ? "trabajando" : "todo tranquilo"}`;
    const tabHtml = `<button class="tab" data-act="tab" aria-label="${esc(label)}" aria-expanded="${Boolean(card)}"><canvas width="100" height="100"></canvas>${dotCls ? `<i class="${dotCls}"></i>` : ""}</button>`;
    const cardMarkup = cardHtml();
    // Keep the canvas between renders so Mochi doesn't restart its animation.
    const oldTab = wrap.querySelector(".tab");
    if (oldTab) {
      oldTab.setAttribute("aria-label", label);
      oldTab.setAttribute("aria-expanded", String(Boolean(card)));
      oldTab.querySelector("i")?.remove();
      if (dotCls) oldTab.insertAdjacentHTML("beforeend", `<i class="${dotCls}"></i>`);
      // The same card (same permission, same summary) is refreshed in place, without replaying its entrance.
      const key = card ? `${card.kind}:${card.item?.id ?? card.item?.runId ?? ""}` : "";
      const oldCard = wrap.querySelector(".card");
      if (oldCard && (oldCard.dataset.key !== key || !cardMarkup)) oldCard.remove();
      if (cardMarkup) {
        const current = wrap.querySelector(".card");
        if (!current) {
          oldTab.insertAdjacentHTML("beforebegin", cardMarkup);
          wrap.querySelector(".card").dataset.key = key;
        } else if (card.kind !== "panel" && !current.contains(shadow.activeElement)) {
          const holder = document.createElement("div");
          holder.innerHTML = cardMarkup;
          current.innerHTML = holder.firstElementChild.innerHTML;
        }
      }
    } else {
      wrap.innerHTML = cardMarkup + tabHtml;
      const first = wrap.querySelector(".card");
      if (first) first.dataset.key = card ? `${card.kind}:${card.item?.id ?? card.item?.runId ?? ""}` : "";
      canvas = wrap.querySelector("canvas");
      last = performance.now();
      requestAnimationFrame(paint);
    }
  };

  // The panel says how tall it is (it grows with what waits on you) and when to close.
  window.addEventListener("message", (event) => {
    const frame = shadow?.querySelector(".pframe");
    if (!frame || event.source !== frame.contentWindow || event.data?.type !== "lens-panel") return;
    if (event.data.close) {
      card = null;
      return render();
    }
    // A capture of the page: Mochi and its panel step out of the picture for a moment.
    if ("hide" in event.data) shadow.querySelector(".wrap").style.visibility = event.data.hide ? "hidden" : "";
    if (event.data.height) frame.style.height = `${Math.min(innerHeight - 140, Math.max(120, event.data.height))}px`;
  });

  const schedulePop = () => {
    clearTimeout(popTimer);
    popTimer = setTimeout(() => {
      if (hovering) return schedulePop();
      card = null;
      render();
    }, POP_MS);
  };
  const pop = (next) => {
    card = next;
    dot = next.kind === "permission" ? "wait" : "done";
    render();
    schedulePop();
  };

  async function onClick(event) {
    const el = event.composedPath().find((node) => node instanceof Element && node.dataset?.act);
    if (!el) return;
    const act = el.dataset.act;
    if (act === "tab") {
      clearTimeout(popTimer);
      dot = null;
      card = card ? null : { kind: "panel" };
      return render();
    }
    if (act === "close") { card = null; clearTimeout(popTimer); return render(); }
    if (act === "open") { send({ type: "corner-open", url: el.dataset.url }); card = null; return render(); }
    if (act === "perm") {
      const p = data?.permissions.find((candidate) => candidate.id === el.dataset.id);
      if (p) { card = { kind: "permission", item: p }; render(); }
      return;
    }
    if (act === "allow" || act === "always" || act === "deny") {
      for (const button of shadow.querySelectorAll(".card button.b")) button.disabled = true;
      const result = await send({ type: "corner-answer", id: el.dataset.id, choice: act });
      seen.add(`perm:${el.dataset.id}`);
      card = null;
      dot = null;
      if (data) data.permissions = data.permissions.filter((p) => p.id !== el.dataset.id);
      render();
      if (!result?.ok) refresh();
    }
  }

  // ── Datos ──────────────────────────────────────────────────────────────────
  const refresh = async () => {
    if (!settings.enabled || document.visibilityState !== "visible") return;
    const next = await send({ type: "corner-state" });
    if (!next) return;
    data = next;
    const fresh = [];
    for (const p of data.permissions) if (!seen.has(`perm:${p.id}`)) { seen.add(`perm:${p.id}`); fresh.push({ kind: "permission", item: p }); }
    for (const run of data.finished) if (!seen.has(`done:${run.runId}`)) { seen.add(`done:${run.runId}`); if (run.endedAt > startedAt - 5000 && Date.now() - run.endedAt < FINISHED_FRESH_MS) fresh.push({ kind: "finished", item: run }); }
    if (card?.kind === "permission" && !data.permissions.some((p) => p.id === card.item.id)) card = null;
    // On the first look, what was already pending only lights the dot: the card pops for what arrives after.
    if (!primed) {
      primed = true;
      if (data.permissions.length) dot = "wait";
    } else if (fresh.length) {
      const first = fresh.find((entry) => entry.kind === "permission") ?? fresh[0];
      if (settings.pops && (!card || card.kind === "summary")) return pop(first);
      dot = first.kind === "permission" ? "wait" : dot ?? "done";
    }
    if (dot === "wait" && !data.permissions.length) dot = null;
    render();
  };

  const loadSettings = async () => {
    try {
      const saved = (await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY];
      settings = { enabled: saved?.corner?.enabled !== false, side: saved?.corner?.side === "left" ? "left" : "right", pops: saved?.corner?.pops !== false, never: Array.isArray(saved?.corner?.never) ? saved.corner.never : [] };
      if (settings.never.some((site) => location.hostname === site || location.hostname.endsWith(`.${site}`))) settings.enabled = false;
    } catch {
      settings.enabled = false;
    }
  };

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "local" || !changes[SETTINGS_KEY]) return;
    await loadSettings();
    render();
    refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { refresh(); last = performance.now(); if (canvas) requestAnimationFrame(paint); }
  });

  loadSettings().then(() => {
    if (!settings.enabled) return;
    render();
    refresh();
    setInterval(refresh, POLL_MS);
  });
})();
