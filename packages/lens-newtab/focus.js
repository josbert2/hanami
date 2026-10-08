// La pantalla de un sitio en pausa durante el foco (docs/mockups manual-20261008-foco, variante 3): cuenta regresiva
// gigante, el trabajo en curso, los pomodoros de la ronda y, para entrar igual, mantener apretado 3 segundos.
// Cuando el foco termina (o pasa al descanso) la página vuelve sola al sitio que querías abrir.
"use strict";
(() => {
  const HOLD_MS = 3000;
  const ROUNDS = 4;
  const SITE_NAMES = { "x.com": "Twitter", "twitter.com": "Twitter", "instagram.com": "Instagram", "web.whatsapp.com": "WhatsApp", "youtube.com": "YouTube", "facebook.com": "Facebook", "tiktok.com": "TikTok", "reddit.com": "Reddit" };
  // ?site=x.com&to=<url tal cual>: the redirect rule pastes the URL without encoding it, so it is everything after &to=.
  const query = location.search.slice(1);
  const site = new URLSearchParams(query.split("&to=")[0]).get("site") ?? "";
  const rawTo = query.includes("&to=") ? query.slice(query.indexOf("&to=") + 4) : "";
  const to = (() => {
    const value = /^https?%3A/i.test(rawTo) ? decodeURIComponent(rawTo) : rawTo;
    return /^https?:\/\//i.test(value) ? value : `https://${site}`;
  })();
  const name = SITE_NAMES[site] ?? site;
  const root = document.getElementById("focus");
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pad = (n) => String(n).padStart(2, "0");
  const hhmm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const send = (message) => new Promise((resolve) => { try { chrome.runtime.sendMessage(message, (value) => resolve(chrome.runtime.lastError ? null : value)); } catch { resolve(null); } });

  let focus = null;
  let holdStart = 0;
  let holdFrame = 0;

  const leave = () => location.replace(to);
  const back = () => {
    if (history.length > 1) history.back();
    else chrome.tabs.getCurrent((tab) => (tab?.id ? chrome.tabs.update(tab.id, { url: "chrome://newtab" }) : window.close()));
  };

  const render = () => {
    if (!focus || focus.status !== "focus" || !focus.sites.includes(site) || focus.bypass?.[site] > Date.now()) return leave();
    const left = Math.max(0, focus.endsAt - Date.now());
    const minutes = Math.floor(left / 60000);
    const seconds = Math.floor((left % 60000) / 1000);
    const share = 1 - left / (focus.minutes * 60000);
    document.title = `${pad(minutes)}:${pad(seconds)} · ${name} en pausa`;
    const dots = Array.from({ length: ROUNDS }, (_, i) => {
      const round = i + 1;
      if (round < focus.round) return '<i class="done"></i>';
      if (round === focus.round) return `<i class="now" style="--p:${Math.round(share * 100)}%"></i>`;
      return "<i></i>";
    }).join("");
    const html = `
      <div class="fx-main">
        <div class="fx-kicker"><span class="fx-pill"><svg class="ic s14" aria-hidden="true"><use href="#i-lock"/></svg>Foco</span>${esc(name)} vuelve en</div>
        <div class="fx-count tnum" aria-label="Quedan ${minutes} minutos y ${seconds} segundos">${pad(minutes)}<span>:</span>${pad(seconds)}</div>
        <p>${focus.label ? `Estás en <b>${esc(focus.label)}</b>. ` : ""}${focus.tries > 1 ? `Es la vez ${focus.tries} que lo intentas en este pomodoro. ` : ""}En el descanso se abre solo.</p>
        <div class="fx-dots">${dots}<span>pomodoro ${focus.round} de ${ROUNDS}</span></div>
      </div>
      <div class="fx-foot">
        <div class="fx-chips">${focus.sites.map((candidate) => `<span class="fx-chip${candidate === site ? " is-here" : ""}">${esc(candidate)}</span>`).join("")}</div>
        <span class="grow fx-until">bloqueados hasta las ${hhmm(focus.endsAt)}</span>
        <button type="button" class="btn ghost fx-hold" id="hold"><i></i><span>Mantén para entrar igual · 3 s</span></button>
        <button type="button" class="btn primary" id="back">Volver</button>
      </div>`;
    // Only the countdown changes every second; the rest stays (and the hold button keeps its progress).
    if (!root.firstElementChild) {
      root.innerHTML = html;
      wire();
    } else {
      const fresh = document.createElement("div");
      fresh.innerHTML = html;
      root.querySelector(".fx-count").replaceWith(fresh.querySelector(".fx-count"));
      root.querySelector(".fx-dots").replaceWith(fresh.querySelector(".fx-dots"));
      root.querySelector(".fx-main p").replaceWith(fresh.querySelector(".fx-main p"));
      root.querySelector(".fx-until").textContent = fresh.querySelector(".fx-until").textContent;
    }
  };

  const setHold = (share) => root.querySelector("#hold")?.style.setProperty("--hold", `${Math.round(share * 100)}%`);
  const stopHold = () => {
    cancelAnimationFrame(holdFrame);
    holdStart = 0;
    setHold(0);
  };
  const stepHold = () => {
    if (!holdStart) return;
    const share = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
    setHold(share);
    if (share < 1) holdFrame = requestAnimationFrame(stepHold);
    else {
      holdStart = 0;
      send({ type: "focus-bypass", site }).then(leave);
    }
  };
  const startHold = (event) => {
    if (event.type === "keydown" && (event.repeat || (event.key !== " " && event.key !== "Enter"))) return;
    event.preventDefault();
    holdStart = performance.now();
    stepHold();
  };

  const wire = () => {
    const hold = root.querySelector("#hold");
    hold.addEventListener("pointerdown", startHold);
    hold.addEventListener("keydown", startHold);
    for (const end of ["pointerup", "pointerleave", "pointercancel", "keyup", "blur"]) hold.addEventListener(end, stopHold);
    root.querySelector("#back").addEventListener("click", back);
    root.querySelector("#back").focus();
  };

  // Mochi asleep in the corner while you focus.
  const canvas = document.createElement("canvas");
  canvas.className = "fx-mochi";
  canvas.width = 220;
  canvas.height = 220;
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  if (window.MochiEngine) {
    const engine = new window.MochiEngine.BotEngine();
    engine.setState("sleeping", true);
    const ctx = canvas.getContext("2d");
    let last = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paint = (time) => {
      engine.update(Math.min(0.1, (time - last) / 1000));
      last = time;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      engine.draw(ctx, canvas.width, canvas.height);
      if (!reduced) requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes["lens-focus"]) {
      focus = changes["lens-focus"].newValue;
      render();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") back();
  });
  send({ type: "focus-try" }).then((value) => {
    focus = value;
    render();
    setInterval(render, 1000);
  });
})();
