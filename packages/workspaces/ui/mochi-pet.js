/*
 * MochiPet: the "Mochi mascota" of the showcase (mochi-showcase.js, section 09) as a widget
 * you can mount anywhere: Workspaces Next (Resumen del día) and the Lens new tab extension.
 * Same rules as the showcase: the mood comes from /api/summary?since=today and /api/runs
 * (runs finished today, stops and errors) plus the care you give it (petting and cookies,
 * fading with a 6 h half-life), and it can sleep. State lives in localStorage.
 *
 * Needs window.MochiEngine (vendor/mochi-engine.js); uses window.MochiExtras when it is there.
 * The Mochi character belongs to Louis Raillé: local, personal use only (see mochi-extras.js).
 *
 *   const pet = MochiPet.mount(host, { api: "/api", size: 200 });
 *   pet.destroy();
 */
var MochiPet = (() => {
  const STYLE_ID = "mochi-pet-style";
  const CSS = `
.mochi-pet { --mp-line: var(--hairline-strong, #24262c); --mp-panel: var(--raised, #131418); --mp-dim: var(--dim, #9aa0aa); --mp-dim-2: var(--dim-2, #6c717b); --mp-ink: var(--ink, var(--text, #eceef2));
  container-type: inline-size; }
.mochi-pet .mp-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; align-items: center; }
.mochi-pet .mp-stage { position: relative; display: flex; flex-direction: column; align-items: center; border-radius: 24px; border: 1px solid var(--mp-line); background: radial-gradient(70% 60% at 50% 50%, color-mix(in srgb, var(--m, #34d399) 13%, transparent), transparent 70%), #0e0f12; padding: 54px 12px 18px; transition: background-color 300ms; }
.mochi-pet .mp-stage.drop { border-color: #d9a066; }
.mochi-pet canvas { max-width: 100%; cursor: grab; position: relative; z-index: 1; }
.mochi-pet .mp-cushion { width: 70%; height: 26px; margin-top: -36px; border-radius: 50%; background: radial-gradient(closest-side, #2a2240, #1a1626 70%, transparent); }
.mochi-pet .mp-bubble { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); margin: 0; max-width: 88%; padding: 7px 12px; border-radius: 14px; background: #eceef2; color: #0b0c0e; font-size: 12.5px; font-weight: 550; text-align: center; z-index: 2; }
.mochi-pet .mp-bubble::after { content: ""; position: absolute; left: 50%; bottom: -5px; width: 10px; height: 10px; background: inherit; transform: translateX(-50%) rotate(45deg); border-radius: 2px; }
.mochi-pet .mp-bubble:empty { display: none; }
.mochi-pet .mp-panel { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.mochi-pet .mp-mood-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; color: var(--mp-dim); font-size: 12.5px; }
.mochi-pet .mp-mood-top strong { color: var(--mp-ink); font-size: 18px; letter-spacing: -0.01em; }
.mochi-pet .mp-mood-bar { height: 10px; border-radius: 999px; background: #1d1f24; overflow: hidden; }
.mochi-pet .mp-mood-bar i { display: block; height: 100%; width: 50%; border-radius: inherit; background: var(--m, #34d399); transition: width 600ms cubic-bezier(.2, .8, .2, 1), background-color 600ms; }
.mochi-pet .mp-stats { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.mochi-pet .mp-stats div { padding: 8px 10px; border-radius: 14px; border: 1px solid var(--mp-line); background: var(--mp-panel); }
.mochi-pet .mp-stats dt { font-size: 11px; color: var(--mp-dim-2); }
.mochi-pet .mp-stats dd { margin: 0; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--mp-ink); }
.mochi-pet .mp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mochi-pet .mp-cookie, .mp-cookie.dragging { width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: grab; touch-action: none; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.5)); }
.mp-cookie svg { width: 100%; height: 100%; display: block; }
.mp-cookie.dragging { position: fixed; z-index: 1000; pointer-events: none; cursor: grabbing; }
.mochi-pet .mp-hint { color: var(--mp-dim-2); font-size: 12px; margin-right: auto; }
.mochi-pet .mp-sleep { height: 32px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--mp-line); background: var(--mp-panel); color: var(--mp-ink); font: inherit; font-size: 12.5px; cursor: pointer; }
.mochi-pet .mp-sleep:hover { border-color: var(--mp-dim-2); }
@container (max-width: 520px) { .mochi-pet .mp-grid { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .mochi-pet .mp-mood-bar i, .mochi-pet .mp-stage { transition: none; } }
`;
  const COOKIE_SVG = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#D9A066"/><circle cx="20" cy="20" r="17" fill="none" stroke="#B9783F" stroke-width="2"/><circle cx="13" cy="14" r="2.6" fill="#5B3A1E"/><circle cx="25" cy="12" r="2.2" fill="#5B3A1E"/><circle cx="27" cy="24" r="2.8" fill="#5B3A1E"/><circle cx="15" cy="26" r="2.2" fill="#5B3A1E"/><circle cx="20" cy="19" r="1.8" fill="#5B3A1E"/></svg>`;

  const MAX_COOKIES = 4;
  const MAX_PET_CARE = 15;
  const PHRASES = {
    asleep: ["Zzz… haz clic para despertarme.", "Zzz… soñando con galletitas."],
    offline: ["No veo tus corridas, pero aquí sigo.", "El servidor no contesta. ¿Me das una galletita mientras?"],
    Feliz: ["¡Qué buen día! Llevas {runs} corridas.", "Me encanta cuando todo sale bien.", "¿Otra corrida? ¡Vamos!"],
    Contento: ["Vamos bien hoy.", "{runs} corridas y contando.", "Una galletita me vendría perfecto."],
    Tranquilo: ["Todo tranquilo por aquí.", "Cuando quieras, empezamos algo.", "Acaríciame un rato."],
    Desanimado: ["Hoy cuesta un poco…", "Hubo {errors} errores. Ánimo, se arregla.", "Una galletita me levantaría el ánimo."],
    Triste: ["Hoy no fue nuestro día.", "Muchas paradas… ¿lo intentamos de nuevo?", "Necesito mimos."],
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nowS = () => performance.now() / 1000;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const toHex = (c) => "#" + c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const todayKey = () => new Date().toISOString().slice(0, 10);

  const injectStyle = () => {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.append(style);
  };

  function mount(host, options = {}) {
    const { BotEngine, BOT_STATES } = window.MochiEngine;
    const X = window.MochiExtras;
    const api = options.api ?? "/api";
    const size = options.size ?? 200;
    const storageKey = options.storageKey ?? "lens-mochi-mascota";
    const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => reduceQuery.matches;
    const stateHex = (name) => toHex(BOT_STATES[name].color);
    const MOODS = [
      [80, "Feliz", stateHex("finished")],
      [60, "Contento", stateHex("question")],
      [40, "Tranquilo", stateHex("idle")],
      [20, "Desanimado", stateHex("ratelimit")],
      [0, "Triste", stateHex("error")],
    ];
    const moodBand = (mood) => MOODS.find(([min]) => mood >= min);

    injectStyle();
    const root = document.createElement("div");
    root.className = "mochi-pet";
    root.innerHTML = `<div class="mp-grid">
      <div class="mp-stage">
        <p class="mp-bubble" aria-live="polite"></p>
        <canvas aria-label="Mochi mascota. Pasa el puntero para acariciarlo."></canvas>
        <div class="mp-cushion"></div>
      </div>
      <div class="mp-panel">
        <div class="mp-mood">
          <div class="mp-mood-top"><span>Ánimo</span><strong></strong></div>
          <div class="mp-mood-bar"><i></i></div>
        </div>
        <dl class="mp-stats"></dl>
        <div class="mp-actions">
          <button type="button" class="mp-cookie" aria-label="Galletita. Arrástrala hasta Mochi o pulsa Enter para dársela">${COOKIE_SVG}</button>
          <span class="mp-hint">Arrastra la galletita hasta Mochi</span>
          <button type="button" class="mp-sleep">Hacerlo dormir</button>
        </div>
      </div></div>`;
    host.append(root);
    const q = (selector) => root.querySelector(selector);
    const stageEl = q(".mp-stage"), canvas = q("canvas"), bubble = q(".mp-bubble"), cookie = q(".mp-cookie"), sleepButton = q(".mp-sleep");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * dpr);
    canvas.style.width = canvas.style.height = `${size}px`;
    const ctx = canvas.getContext("2d");
    const engine = new BotEngine();
    // Accessories (mochi-extras.js), one per slot: options.outfits at mount, setOutfits() later.
    const setOutfits = (ids) => { if (X?.setOutfits) X.setOutfits(engine, Array.isArray(ids) ? ids : [], { animated: !reduced() }); };
    setOutfits(options.outfits);

    const loadStore = () => { try { return { care: 8, careAt: Date.now(), asleep: false, day: todayKey(), cookies: 0, pets: 0, ...JSON.parse(localStorage.getItem(storageKey) || "{}") }; } catch { return { care: 8, careAt: Date.now(), asleep: false, day: todayKey(), cookies: 0, pets: 0 }; } };
    const store = loadStore();
    const save = () => { try { localStorage.setItem(storageKey, JSON.stringify(store)); } catch {} };
    let data = null; // { runs, stopped, errors, live } or null when the server does not answer
    let visible = true, dirty = true, activeUntil = 0, sayUntil = 0;
    let nextChat = 0, nextProud = 0, nextYawn = 0, look = "", frame = 0, lastTime = performance.now();
    const timers = [];
    const activate = (seconds = 4) => { activeUntil = Math.max(activeUntil, nowS() + seconds); dirty = true; };

    function rollDay() {
      if (store.day === todayKey()) return;
      store.day = todayKey(); store.cookies = 0; store.pets = 0;
    }
    // Care fades with a 6 h half-life, so the pet needs a bit of attention every day.
    function decayCare() {
      const hours = (Date.now() - store.careAt) / 3.6e6;
      store.care *= Math.pow(0.5, hours / 6);
      store.careAt = Date.now();
    }
    const addCare = (amount) => { decayCare(); store.care = clamp(store.care + amount, 0, 40); save(); renderMood(); };
    function moodValue() {
      decayCare();
      if (!data) return clamp(Math.round(50 + store.care), 0, 100);
      return clamp(Math.round(40 + Math.min(data.runs, 20) * 2.2 - data.stopped * 6 - data.errors * 5 + store.care), 0, 100);
    }
    const setMood = (emote) => { engine.setPermanentEmote(null); if (emote) engine.setPermanentEmote(emote); };
    function say(text, hold = 6) { bubble.textContent = text; sayUntil = nowS() + hold; }
    function chatter() {
      const list = store.asleep ? PHRASES.asleep : !data ? PHRASES.offline : PHRASES[moodBand(moodValue())[1]];
      say(pick(list).replace("{runs}", data?.runs ?? 0).replace("{errors}", data?.errors ?? 0), 8);
    }
    function renderMood() {
      const mood = moodValue();
      const [, label, color] = moodBand(mood);
      q(".mp-mood-top strong").textContent = `${label} · ${mood}`;
      q(".mp-mood-bar i").style.width = `${Math.max(4, mood)}%`;
      root.style.setProperty("--m", color);
      const stats = [
        ["Corridas hoy", data ? data.runs : "—"],
        ["Paradas", data ? data.stopped : "—"],
        ["Errores", data ? data.errors : "—"],
        ["Galletitas", `${store.cookies}/${MAX_COOKIES}`],
      ];
      q(".mp-stats").innerHTML = stats.map(([dt, dd]) => `<div><dt>${esc(dt)}</dt><dd>${esc(dd)}</dd></div>`).join("");
      sleepButton.textContent = store.asleep ? "Despertar" : "Hacerlo dormir";
      // the look follows the mood (only when it changes, so gestures are not cut)
      const nextLook = store.asleep ? "asleep" : label;
      if (nextLook !== look) {
        look = nextLook;
        if (store.asleep) { engine.setPermanentEmote(null); engine.setState("sleeping", true); }
        else {
          engine.setState(label === "Triste" ? "ratelimit" : "idle", true);
          setMood(label === "Feliz" ? "happy" : label === "Desanimado" ? "annoyed" : null);
        }
        activate(3);
      }
    }
    const fetchJson = async (path) => {
      const response = await fetch(`${api}${path}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    };
    async function refresh() {
      try {
        const [summary, runs] = await Promise.all([fetchJson("/summary?since=today"), fetchJson("/runs")]);
        const since = summary.since ?? new Date().setHours(0, 0, 0, 0);
        const errors = (runs?.recent ?? []).filter((run) => run.state === "error" && (run.endedAt ?? 0) >= since).length;
        data = { runs: summary.totals?.runs ?? 0, stopped: summary.totals?.stopped ?? 0, errors, live: summary.totals?.live ?? 0 };
      } catch {
        data = null;
      }
      rollDay();
      renderMood();
    }

    function wake() {
      if (!store.asleep) return;
      store.asleep = false;
      save();
      renderMood();
      engine.triggerEmote("surprised", 1.2);
      say("¡Ya desperté!", 3);
    }
    sleepButton.addEventListener("click", () => {
      activate(3);
      if (store.asleep) { wake(); return; }
      store.asleep = true;
      save();
      renderMood();
      say("Buenas noches…", 4);
    });
    canvas.addEventListener("click", () => { if (store.asleep) { activate(3); wake(); } });

    // petting: moving the pointer over Mochi
    let strokeDistance = 0, lastPointer = null, lastStroke = 0;
    canvas.addEventListener("pointermove", (event) => {
      const rect = canvas.getBoundingClientRect();
      engine.lookX = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width / 2), -1, 1);
      engine.lookY = clamp((event.clientY - rect.top - rect.height / 2) / (rect.height / 2), -1, 1);
      activate(1.5);
      if (lastPointer) strokeDistance += Math.hypot(event.clientX - lastPointer[0], event.clientY - lastPointer[1]);
      lastPointer = [event.clientX, event.clientY];
      const t = nowS();
      if (strokeDistance > 260 && t - lastStroke > 1.4) {
        strokeDistance = 0;
        lastStroke = t;
        activate(2);
        if (store.asleep) { engine.anim("blush", [[0.7, 300, easeOut], [0, 900, easeInOut]]); return; }
        engine.triggerEmote(moodValue() >= 60 ? "love" : "happy", 1.6);
        if (store.pets < MAX_PET_CARE) { store.pets += 1; addCare(1.5); }
        if (Math.random() < 0.35) say(pick(["Mmm, qué rico.", "¡Otra vez!", "Ahí, justo ahí."]), 3);
      }
    });
    canvas.addEventListener("pointerleave", () => { lastPointer = null; strokeDistance = 0; engine.lookX = 0; engine.lookY = 0; activate(1); });

    // feeding: drag the cookie onto Mochi (or press it with the keyboard)
    function feed() {
      rollDay();
      activate(4);
      if (store.asleep) wake();
      if (store.cookies >= MAX_COOKIES) {
        engine.triggerEmote("annoyed", 1);
        say("Ya comí suficiente hoy. ¡Mañana más!", 4);
        return;
      }
      engine.animateMorph(1, 300);
      engine.gulp();
      timers.push(setTimeout(() => { engine.animateMorph(0); engine.triggerEmote("love", 1.8); activate(2); }, 1400));
      store.cookies += 1;
      addCare(10);
      say(pick(["¡Ñam! Gracias.", "¡Qué rica!", "Crujiente, como me gusta."]), 4);
    }
    let drag = null;
    cookie.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      cookie.setPointerCapture(event.pointerId);
      const ghost = cookie.cloneNode(true);
      ghost.classList.add("dragging");
      ghost.setAttribute("aria-hidden", "true");
      document.body.append(ghost);
      drag = { ghost, moved: false, over: false, x: event.clientX, y: event.clientY };
      moveGhost(event);
    });
    function moveGhost(event) {
      if (!drag) return;
      drag.ghost.style.left = `${event.clientX - 22}px`;
      drag.ghost.style.top = `${event.clientY - 22}px`;
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) drag.moved = true;
      const rect = stageEl.getBoundingClientRect();
      const over = event.clientX > rect.left && event.clientX < rect.right && event.clientY > rect.top && event.clientY < rect.bottom;
      if (over !== drag.over) {
        drag.over = over;
        stageEl.classList.toggle("drop", over);
        // anticipation: Mochi turns into a box and opens its mouth
        if (over) { engine.animateMorph(1, 300); engine.slotHTarget = 0.2; } else { engine.slotHTarget = 0; engine.animateMorph(0); }
        activate(3);
      }
      if (over) {
        const c = canvas.getBoundingClientRect();
        engine.lookX = clamp((event.clientX - c.left - c.width / 2) / (c.width / 2), -1, 1);
        engine.lookY = clamp((event.clientY - c.top - c.height / 2) / (c.height / 2), -1, 1);
      }
    }
    cookie.addEventListener("pointermove", moveGhost);
    const endDrag = (event) => {
      if (!drag) return;
      const { ghost, moved, over } = drag;
      drag = null;
      ghost.remove();
      stageEl.classList.remove("drop");
      if (over) { engine.slotHTarget = 0; feed(); }
      else if (!moved && event.type === "pointerup") feed();
    };
    cookie.addEventListener("pointerup", endDrag);
    cookie.addEventListener("pointercancel", endDrag);
    cookie.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); feed(); } });

    function tick(t) {
      if (sayUntil && t > sayUntil) { sayUntil = 0; bubble.textContent = ""; }
      if (reduced()) return;
      nextChat ||= t + 1.5;
      if (t > nextChat) { nextChat = t + 14 + Math.random() * 6; if (!sayUntil) chatter(); }
      if (!store.asleep && moodValue() >= 80) {
        nextProud ||= t + 6;
        if (t > nextProud) { nextProud = t + 8 + Math.random() * 4; engine.triggerEmote("proud", 1.6); }
      }
      if (!store.asleep && look === "Tranquilo") {
        nextYawn ||= t + 10;
        if (t > nextYawn) { nextYawn = t + 16 + Math.random() * 8; engine.triggerEmote("yawn", 2); }
      }
    }
    function loop(time) {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (time - lastTime) / 1000);
      lastTime = time;
      const t = time / 1000;
      if (!visible || document.hidden) return;
      tick(t);
      if (reduced() && !dirty && t > activeUntil) return;
      if (X) X.update(engine, dt); else engine.update(dt);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const b = canvas.width * 0.66;
      ctx.save();
      ctx.translate((canvas.width - b) / 2, canvas.height * 0.58 - b / 2);
      if (X) X.draw(ctx, engine, b, b); else engine.draw(ctx, b, b);
      ctx.restore();
      dirty = false;
    }
    const observer = new IntersectionObserver((entries) => { for (const entry of entries) { visible = entry.isIntersecting; if (visible) dirty = true; } });
    observer.observe(canvas);

    rollDay();
    renderMood();
    if (reduced()) chatter();
    refresh();
    const poll = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 30000);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    frame = requestAnimationFrame(loop);

    return {
      element: root,
      refresh,
      setOutfits,
      destroy() {
        cancelAnimationFrame(frame);
        clearInterval(poll);
        for (const timer of timers) clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisible);
        observer.disconnect();
        drag?.ghost.remove();
        root.remove();
      },
    };
  }

  return { mount };
})();
