// Modo foco en la nueva pestaña: el botón de reloj junto a Ajustes abre «Empezar foco» (15, 25 o 50 min, en qué
// trabajas, qué sitios se bloquean). Con el foco corriendo el botón se vuelve una píldora con el tiempo que queda.
// La lógica vive en focus-bg.js (segundo plano); aquí solo se muestra y se le mandan mensajes. Atajo: Alt+Shift+F.
"use strict";
(() => {
  if (new URLSearchParams(location.search).has("add")) return;
  const send = (message) => new Promise((resolve) => { try { chrome.runtime.sendMessage(message, (value) => resolve(chrome.runtime.lastError ? null : value)); } catch { resolve(null); } });
  const pad = (n) => String(n).padStart(2, "0");
  const LENGTHS = [15, 25, 50];

  const button = document.createElement("button");
  button.type = "button";
  button.className = "focus-btn";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  const card = document.createElement("section");
  card.className = "focus-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Modo foco");
  card.hidden = true;
  document.body.append(button, card);

  let focus = null;
  const draft = { minutes: 25, label: "", sites: null };

  const left = () => Math.max(0, (focus?.endsAt ?? 0) - Date.now());
  const clock = () => { const ms = left(); return `${pad(Math.floor(ms / 60000))}:${pad(Math.floor((ms % 60000) / 1000))}`; };

  const renderButton = () => {
    const status = focus?.status ?? "off";
    button.dataset.status = status;
    if (status === "off") {
      button.innerHTML = icon("clock", 20);
      button.setAttribute("aria-label", "Empezar foco");
      button.title = "Modo foco · Alt+Shift+F";
    } else {
      button.innerHTML = `<i class="focus-dot"></i><b class="tnum">${clock()}</b><span>${status === "break" ? "Descanso" : esc(focus.label || "Foco")}</span>`;
      button.setAttribute("aria-label", `${status === "break" ? "Descanso" : "Foco"}: quedan ${clock()}`);
      button.title = "";
    }
  };

  const renderCard = () => {
    const status = focus?.status ?? "off";
    const sites = draft.sites ?? focus?.sites ?? [];
    const workspaces = (typeof state !== "undefined" ? state.workspaces ?? [] : []).map((ws) => ws.name).filter(Boolean);
    if (status === "off") {
      card.innerHTML = `
        <h3>${icon("clock", 18)}<span class="grow">Empezar foco</span><kbd>Alt ⇧ F</kbd></h3>
        <div class="focus-seg" role="radiogroup" aria-label="Duración">${LENGTHS.map((m) => `<button type="button" role="radio" aria-checked="${draft.minutes === m}" data-focus-min="${m}">${m}<small>min</small></button>`).join("")}</div>
        <label class="focus-field"><span>En qué trabajas</span><input type="text" data-focus="label" list="focus-ws" placeholder="ERP · Rediseño del sidebar" value="${esc(draft.label || focus?.label || "")}" maxlength="80"><datalist id="focus-ws">${workspaces.map((n) => `<option value="${esc(n)}">`).join("")}</datalist></label>
        <div class="focus-field"><span>Bloquear mientras dura</span>
          <div class="focus-sites">${sites.map((site, i) => `<span class="focus-site">${esc(site)}<button type="button" data-focus-unsite="${i}" aria-label="Quitar ${esc(site)}">×</button></span>`).join("")}<input type="text" data-focus="site" placeholder="+ sitio" aria-label="Agregar sitio" size="9"></div>
        </div>
        <label class="toggle-row">Silenciar avisos de «terminó» durante el foco<input class="switch" type="checkbox" data-focus="quiet" ${focus?.quietDone !== false ? "checked" : ""}></label>
        <p class="m">4 pomodoros con 5 min de descanso entre cada uno y 15 al final. En el descanso todo se desbloquea.</p>
        <button type="button" class="btn primary" data-focus-act="start">Empezar ${draft.minutes} min</button>`;
      return;
    }
    const isBreak = status === "break";
    card.innerHTML = `
      <h3>${icon("clock", 18)}<span class="grow">${isBreak ? "Descanso" : "Foco"}</span><span class="m tnum">${focus.round} de 4</span></h3>
      <div class="focus-now tnum">${clock()}</div>
      <p class="m">${isBreak ? "Todo desbloqueado. Cuando termine vuelve el foco." : `${focus.label ? `${esc(focus.label)} · ` : ""}${focus.sites.join(", ")} en pausa.`}</p>
      <div class="focus-actions">
        <button type="button" class="btn ghost" data-focus-act="stop">Terminar</button>
        <button type="button" class="btn primary" data-focus-act="skip">${isBreak ? "Seguir ahora" : "Tomar el descanso"}</button>
      </div>`;
  };

  const render = () => {
    renderButton();
    if (!card.hidden && !card.contains(document.activeElement)) renderCard();
  };
  const toggle = (open) => {
    card.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) {
      draft.sites = null;
      renderCard();
      card.querySelector("button, input")?.focus();
    }
  };

  const addSite = (input) => {
    const value = input.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (value && value.includes(".")) {
      const sites = [...(draft.sites ?? focus?.sites ?? [])];
      if (!sites.includes(value)) sites.push(value);
      draft.sites = sites;
    }
    renderCard();
    card.querySelector('[data-focus="site"]')?.focus();
  };

  button.addEventListener("click", () => toggle(card.hidden));
  card.addEventListener("click", async (event) => {
    const el = event.target.closest("[data-focus-min], [data-focus-unsite], [data-focus-act]");
    if (!el) return;
    if (el.dataset.focusMin) { draft.minutes = Number(el.dataset.focusMin); renderCard(); card.querySelector(`[data-focus-min="${draft.minutes}"]`)?.focus(); return; }
    if (el.dataset.focusUnsite) { const sites = [...(draft.sites ?? focus?.sites ?? [])]; sites.splice(Number(el.dataset.focusUnsite), 1); draft.sites = sites; renderCard(); return; }
    const act = el.dataset.focusAct;
    if (act === "start") {
      const label = card.querySelector('[data-focus="label"]')?.value ?? "";
      focus = await send({ type: "focus-start", minutes: draft.minutes, label, sites: draft.sites ?? focus?.sites });
      toggle(false);
    }
    if (act === "stop") { focus = await send({ type: "focus-stop" }); toggle(false); }
    if (act === "skip") { focus = await send({ type: "focus-skip" }); renderCard(); }
    render();
  });
  card.addEventListener("change", async (event) => {
    if (event.target.dataset.focus === "quiet") {
      const saved = (await chrome.storage.local.get("lens-focus"))["lens-focus"] ?? {};
      chrome.storage.local.set({ "lens-focus": { ...saved, quietDone: event.target.checked } });
    }
  });
  card.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") { toggle(false); button.focus(); return; }
    if (event.target.dataset.focus === "site" && (event.key === "Enter" || event.key === ",")) { event.preventDefault(); addSite(event.target); return; }
    if (event.target.dataset.focus === "label" && event.key === "Enter") card.querySelector('[data-focus-act="start"]')?.click();
  });
  document.addEventListener("mousedown", (event) => {
    if (!card.hidden && !card.contains(event.target) && !button.contains(event.target)) toggle(false);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes["lens-focus"]) { focus = changes["lens-focus"].newValue; render(); }
  });
  send({ type: "focus-get" }).then((value) => { focus = value; render(); });
  setInterval(() => { if (focus && focus.status !== "off") render(); }, 1000);
})();
