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
    .card { pointer-events: auto; width: 340px; margin-bottom: 0; border-radius: 24px; background: #121212; box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), 0 24px 48px -24px rgba(0,0,0,.75); padding: 14px; display: grid; gap: 10px; animation: in 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }
    .right .card { transform-origin: right bottom; } .left .card { transform-origin: left bottom; }
    @keyframes in { from { opacity: 0; transform: translateY(8px) scale(.97); } }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; } .tab { transition: none; } }
    .h { display: flex; align-items: center; gap: 8px; }
    .h b { font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .h .m { color: #6b6b6b; font-size: 11.5px; white-space: nowrap; }
    .s { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: #6b6b6b; }
    .s.wait { background: #f5a524; } .s.work { background: #c6f432; } .s.done { background: #34d399; }
    pre { margin: 0; padding: 10px 12px; border-radius: 16px; background: #1c1c1c; font: 500 11.5px/1.5 "JetBrains Mono", ui-monospace, monospace; color: #d6d6d6; white-space: pre-wrap; word-break: break-word; max-height: 120px; overflow: auto; }
    .row { display: flex; gap: 6px; }
    .row button { flex: 1; }
    button.b { height: 36px; padding: 0 14px; border: 0; border-radius: 999px; font: 500 13px Inter, system-ui, sans-serif; cursor: pointer; white-space: nowrap; background: #1c1c1c; color: #f5f5f4; }
    button.b.p { background: #d4f36b; color: #1a1f05; font-weight: 600; }
    button.b.p:hover { background: #ddf683; filter: none; }
    .what { display: grid; gap: 2px; padding: 0 2px; }
    .what span { color: rgba(245,245,244,.55); font-size: 11.5px; }
    .what b { font-weight: 600; font-size: 14px; line-height: 1.35; color: #f5f5f4; }
    .term { padding: 10px 12px; border-radius: 16px; background: #1c1c1c; font: 12px/1.55 "JetBrains Mono", ui-monospace, monospace; color: rgba(245,245,244,.55); max-height: 150px; overflow: auto; }
    .step { display: flex; gap: 10px; min-width: 0; }
    .step .n { width: 10px; flex-shrink: 0; color: rgba(245,245,244,.35); }
    .step code { font: inherit; color: #f5f5f4; white-space: pre-wrap; word-break: break-word; min-width: 0; }
    .step code.cont { color: rgba(245,245,244,.55); }
    .step .cmd { color: #d4f36b; }
    .term .more { display: block; margin-top: 6px; font: 11.5px Inter, system-ui, sans-serif; color: rgba(245,245,244,.35); }
    .meta { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-radius: 999px; background: #1c1c1c; color: rgba(245,245,244,.55); font-size: 11.5px; max-width: 100%; }
    .chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chip.warn { color: #f5b94a; background: rgba(245,185,74,.1); }
    .chip svg { width: 13px; height: 13px; flex-shrink: 0; }
    .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: -2px; }
    .lk { display: inline-flex; align-items: center; gap: 5px; border: 0; padding: 2px 0; background: none; color: rgba(245,245,244,.55); font: 12px Inter, system-ui, sans-serif; cursor: pointer; }
    .lk:only-child { margin-left: auto; }
    .lk:hover { color: #f5f5f4; }
    .lk svg { width: 13px; height: 13px; }
    .files { list-style: none; margin: 0; padding: 8px 10px; border-radius: 16px; background: #1c1c1c; display: grid; gap: 2px; }
    .files li { display: flex; align-items: center; gap: 8px; height: 22px; font: 12px "JetBrains Mono", ui-monospace, monospace; color: #f5f5f4; min-width: 0; }
    .files li > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .files .d { color: rgba(245,245,244,.35); }
    .files .ln { margin-left: auto; display: flex; gap: 6px; font-size: 11px; flex-shrink: 0; }
    .files .add { color: #86efac; } .files .del { color: #fca5a5; }
    .files .more { font: 11.5px Inter, system-ui, sans-serif; color: rgba(245,245,244,.35); }
    button.b:hover { filter: brightness(1.08); }
    button.b:disabled { opacity: .5; cursor: default; }
    .list { display: grid; gap: 2px; }
    .it { display: flex; align-items: center; gap: 10px; padding: 7px 6px; border-radius: 10px; cursor: pointer; }
    .it:hover { background: #262626; }
    .it .g { flex: 1; min-width: 0; }
    .it .g b { display: block; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .it .g span { display: block; color: #a3a3a3; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .quiet { color: #a3a3a3; font-size: 12.5px; }
    .x { margin-left: auto; width: 24px; height: 24px; border: 0; border-radius: 999px; background: transparent; color: rgba(245,245,244,.55); cursor: pointer; font: 16px/1 system-ui; display: grid; place-items: center; padding: 0; }
    .x svg { width: 14px; height: 14px; }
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
  // Iconsax outline-rounded (close-circle, folder-2, diagonal-up-right), copied as is.
  const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${paths.map((d) => `<path d="${d}" fill="currentColor"/>`).join("")}</svg>`;
  const ICON_CLOSE = icon(["M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z", "M9.17011 15.5794C8.98011 15.5794 8.79011 15.5094 8.64011 15.3594C8.35011 15.0694 8.35011 14.5894 8.64011 14.2994L14.3001 8.63938C14.5901 8.34938 15.0701 8.34938 15.3601 8.63938C15.6501 8.92937 15.6501 9.40937 15.3601 9.69937L9.70011 15.3594C9.56011 15.5094 9.36011 15.5794 9.17011 15.5794Z", "M14.8301 15.5794C14.6401 15.5794 14.4501 15.5094 14.3001 15.3594L8.64011 9.69937C8.35011 9.40937 8.35011 8.92937 8.64011 8.63938C8.93011 8.34938 9.41011 8.34938 9.70011 8.63938L15.3601 14.2994C15.6501 14.5894 15.6501 15.0694 15.3601 15.3594C15.2101 15.5094 15.0201 15.5794 14.8301 15.5794Z"]);
  const ICON_FOLDER = icon(["M17 22.75H7C2.59 22.75 1.25 21.41 1.25 17V7C1.25 2.59 2.59 1.25 7 1.25H8.5C10.25 1.25 10.8 1.82 11.5 2.75L13 4.75C13.33 5.19 13.38 5.25 14 5.25H17C21.41 5.25 22.75 6.59 22.75 11V17C22.75 21.41 21.41 22.75 17 22.75ZM7 2.75C3.43 2.75 2.75 3.43 2.75 7V17C2.75 20.57 3.43 21.25 7 21.25H17C20.57 21.25 21.25 20.57 21.25 17V11C21.25 7.43 20.57 6.75 17 6.75H14C12.72 6.75 12.3 6.31 11.8 5.65L10.3 3.65C9.78 2.96 9.63 2.75 8.5 2.75H7Z"]);
  const ICON_OPEN = icon(["M2.42977 22.4298C2.20977 22.4298 1.98977 22.3498 1.81977 22.1798C1.48977 21.8498 1.48977 21.2998 1.81977 20.9698L20.9698 1.81977C21.2998 1.48977 21.8498 1.48977 22.1798 1.81977C22.5098 2.14977 22.5098 2.69977 22.1798 3.02977L3.02977 22.1798C2.85977 22.3498 2.63977 22.4298 2.41977 22.4298H2.42977Z", "M21.5696 10.6503C21.0996 10.6503 20.7096 10.2703 20.7096 9.79031V3.29031H14.2096C13.7396 3.29031 13.3496 2.91031 13.3496 2.43031C13.3496 1.95031 13.7296 1.57031 14.2096 1.57031H21.5696C22.0396 1.57031 22.4296 1.95031 22.4296 2.43031V9.79031C22.4296 10.2603 22.0496 10.6503 21.5696 10.6503Z"]);
  const closeButton = (label) => `<button class="x" data-act="close" aria-label="${label}">${ICON_CLOSE}</button>`;
  const homeShort = (path) => String(path ?? "").replace(/^\/home\/[^/]+/, "~");

  // Bash, read like a terminal (docs/mockups manual-20261120-permiso, variante 1): a leading `cd` becomes the folder
  // chip, `&&` / `;` / new lines become numbered steps, and a heredoc stays with its step, showing its first lines.
  const STEP_PREVIEW_LINES = 2;
  const MAX_STEPS = 5;
  const splitSteps = (command) => {
    const lines = String(command).split("\n");
    const steps = [];
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const heredoc = line.match(/<<-?\s*['"]?(\w+)['"]?/);
      if (heredoc) {
        const body = [];
        while (index + 1 < lines.length && lines[index + 1].trim() !== heredoc[1]) body.push(lines[++index]);
        index++;
        const parts = line.split(/\s+&&\s+|;\s+/).filter((part) => part.trim());
        for (const part of parts.slice(0, -1)) steps.push({ text: part.trim(), body: [] });
        steps.push({ text: (parts.at(-1) ?? line).trim(), body });
        continue;
      }
      for (const part of line.split(/\s+&&\s+|;\s+/)) if (part.trim()) steps.push({ text: part.trim(), body: [] });
    }
    return steps;
  };
  const CHANGES_FILES = /(^|\s)(>|>>|rm|mv|cp|mkdir|touch|tee|chmod|ln)\s|sed\s+-i|git\s+(commit|push|checkout|reset|rebase|merge|add)|(npm|pnpm|yarn)\s+(i|install|add|remove|publish)|\bsystemctl\b|<</;
  const stepHtml = (step, number) => {
    const [, first = "", rest = ""] = step.text.match(/^(\S+)(.*)$/) ?? [];
    const body = step.body.slice(0, STEP_PREVIEW_LINES).map((line) => `<div class="step"><span class="n"></span><code class="cont">${esc(line)}</code></div>`).join("");
    return `<div class="step"><span class="n">${number}</span><code><span class="cmd">${esc(first)}</span>${esc(rest)}</code></div>${body}`;
  };
  const bashHtml = (p) => {
    let steps = splitSteps(p.command);
    let cwd = homeShort(p.cwd);
    const leadingCd = steps[0]?.text.match(/^cd\s+(\S+)$/);
    if (leadingCd && steps.length > 1) {
      cwd = homeShort(leadingCd[1].replace(/^["']|["']$/g, ""));
      steps = steps.slice(1);
    }
    const hidden = steps.slice(MAX_STEPS);
    const hiddenLines = hidden.length + steps.reduce((total, step) => total + Math.max(0, step.body.length - STEP_PREVIEW_LINES), 0);
    const changes = steps.some((step) => CHANGES_FILES.test(` ${step.text.replace(/\d?>\s*\/dev\/null|\d>&\d/g, "")}`));
    const intro = steps.length > 1 ? `Quiere ejecutar ${steps.length} pasos` : "Quiere ejecutar";
    return `<div class="what"><span>${intro}</span><b>${esc(p.description || (steps.length > 1 ? `${steps.length} comandos` : "Un comando"))}</b></div>
      <div class="term">${steps.slice(0, MAX_STEPS).map((step, index) => stepHtml(step, steps.length > 1 ? index + 1 : "$")).join("")}${hiddenLines ? `<span class="more">+${hiddenLines} líneas más</span>` : ""}</div>
      <div class="meta">${cwd ? `<span class="chip" title="${esc(cwd)}">${ICON_FOLDER}<span>${esc(cwd.split("/").length > 3 ? `…/${cwd.split("/").slice(-2).join("/")}` : cwd)}</span></span>` : ""}${changes ? `<span class="chip warn">Puede cambiar archivos</span>` : `<span class="chip">Solo lectura</span>`}</div>`;
  };

  const minutesBetween = (from, to) => (from && to ? Math.max(1, Math.round((to - from) / 60000)) : 0);
  const fileHtml = (change) => {
    const slash = change.path.lastIndexOf("/");
    return `<li><span><span class="d">${esc(change.path.slice(0, slash + 1))}</span>${esc(change.path.slice(slash + 1))}</span><span class="ln">${change.add ? `<span class="add">+${change.add}</span>` : ""}${change.del ? `<span class="del">−${change.del}</span>` : ""}</span></li>`;
  };

  const cardHtml = () => {
    if (!card) return "";
    if (card.kind === "panel") return `<iframe class="card pframe" src="${esc(panelUrl())}" allow="microphone" title="Workspaces"></iframe>`;
    if (card.kind === "permission") {
      const p = card.item;
      const isQuestion = p.toolName === "AskUserQuestion";
      const isPlan = p.toolName === "ExitPlanMode";
      const title = isQuestion ? `${p.name} te pregunta` : isPlan ? `${p.name} propone un plan` : `${p.name} quiere usar ${p.toolName}`;
      const body = p.command ? bashHtml(p) : p.detail ? `<pre>${esc(p.detail)}</pre>` : "";
      return `<div class="card" role="dialog" aria-label="${esc(title)}">
        <div class="h"><span class="s wait"></span><b>${esc(title)}</b><span class="m">ahora</span>${closeButton("Esconder")}</div>
        ${body}
        ${isQuestion
          ? `<div class="row"><button class="b p" data-act="open" data-url="${esc(p.link)}">Responder en Workspaces</button></div>`
          : `<div class="row"><button class="b" data-act="deny" data-id="${esc(p.id)}">${isPlan ? "Seguir planeando" : "Rechazar"}</button><button class="b p" data-act="allow" data-id="${esc(p.id)}">${isPlan ? "Implementar" : "Permitir"}</button></div>
             <div class="foot">${p.canAlwaysAllow && !isPlan ? `<button class="lk" data-act="always" data-id="${esc(p.id)}">Permitir siempre ${esc(p.alwaysLabel || p.toolName)}</button>` : ""}<button class="lk" data-act="open" data-url="${esc(p.link)}">Abrir la sesión ${ICON_OPEN}</button></div>`}
      </div>`;
    }
    if (card.kind === "finished") {
      const run = card.item;
      // What it did (docs/mockups manual-20261120-termino, variante 1): its last answer and the files it touched.
      const minutes = minutesBetween(run.startedAt, run.endedAt);
      const facts = [minutes ? `${minutes} min` : "", run.files ? `${run.files} ${run.files === 1 ? "archivo" : "archivos"} · +${run.add} −${run.del}` : "Sin cambios en archivos"].filter(Boolean).join(" · ");
      const changed = run.changed ?? [];
      const moreFiles = run.files - changed.length;
      return `<div class="card" role="dialog" aria-label="${esc(run.name)} terminó">
        <div class="h"><span class="s done"></span><b>${esc(run.name)} terminó</b><span class="m">${ago(run.endedAt)}</span>${closeButton("Esconder")}</div>
        <div class="what"><span>${esc(facts)}</span><b>${esc(run.summary || run.title || "Terminó su trabajo")}</b></div>
        ${changed.length ? `<ul class="files">${changed.map(fileHtml).join("")}${moreFiles > 0 ? `<li class="more">y ${moreFiles} más</li>` : ""}</ul>` : ""}
        <div class="row"><button class="b" data-act="reload">Ver en la página</button><button class="b p" data-act="open" data-url="${esc(run.link)}">Abrir la sesión</button></div>
      </div>`;
    }
    // Summary: what is waiting, working and just finished.
    if (!data?.ok) return `<div class="card"><div class="h"><span class="s"></span><b>Workspaces está apagado</b>${closeButton("Cerrar")}</div><p class="quiet" style="margin:0">Levántalo desde la nueva pestaña.</p></div>`;
    const rows = [
      ...data.permissions.map((p) => ({ cls: "wait", name: p.name, sub: p.toolName === "AskUserQuestion" ? `Pregunta: ${p.detail}` : `Espera permiso: ${p.detail || p.toolName}`, url: p.link, perm: p })),
      ...data.live.filter((run) => run.state !== "approval").map((run) => ({ cls: "work", name: run.name, sub: run.activity || run.title || "Trabajando", url: run.link })),
      ...data.finished.filter((run) => Date.now() - run.endedAt < 3600000).slice(0, 3).map((run) => ({ cls: "done", name: run.name, sub: `Terminó ${ago(run.endedAt)}${run.title ? ` · ${run.title}` : ""}`, url: run.link })),
    ];
    return `<div class="card" role="dialog" aria-label="Workspaces">
      <div class="h"><b>Workspaces</b><span class="m">${data.live.length ? `${data.live.length} en marcha` : "todo tranquilo"}</span>${closeButton("Cerrar")}</div>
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
    if (act === "reload") { location.reload(); return; }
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
