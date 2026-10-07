/*
 * Mochi showcase (mochi.html). Local only: see the licence note at the top of mochi.html.
 * Every Mochi here is drawn live by vendor/mochi-engine.js plus mochi-extras.js; no media
 * from the original repo is copied. One requestAnimationFrame loop drives every canvas,
 * and a canvas only updates while it is on screen (IntersectionObserver).
 */
(() => {
  const { BotEngine, BOT_STATES } = window.MochiEngine;
  const X = window.MochiExtras;
  const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => reduceQuery.matches;
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const $ = (id) => document.getElementById(id);
  const nowS = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toHex = (c) => "#" + c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const stateHex = (name) => toHex(BOT_STATES[name].color);

  // ---------------------------------------------------------------- sound
  // Off by default. Files come from /sounds/<name>.wav, which server.mjs serves from the
  // user's local companion-sounds folder; if a file is missing it just stays silent.
  const Sound = {
    on: false, ctx: null, gain: null, cache: new Map(),
    enable() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0.5;
        this.gain.connect(this.ctx.destination);
      }
      this.ctx.resume();
    },
    load(name) {
      if (!this.cache.has(name)) {
        this.cache.set(name, fetch(`/sounds/${name}.wav`)
          .then((response) => (response.ok ? response.arrayBuffer() : null))
          .then((data) => (data ? this.ctx.decodeAudioData(data) : null))
          .catch(() => null));
      }
      return this.cache.get(name);
    },
    async play(name) {
      if (!this.on || !this.ctx || !name) return;
      let buffer = await this.load(name);
      if (!buffer && name === "greeting") buffer = await this.load("greet");
      if (!buffer || !this.on) return;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gain);
      source.start();
    },
  };
  const soundButton = $("sound");
  const setSound = (on) => {
    Sound.on = on;
    if (on) Sound.enable();
    soundButton.setAttribute("aria-pressed", String(on));
    soundButton.setAttribute("aria-label", on ? "Silenciar" : "Activar sonido");
    soundButton.title = on ? "Silenciar" : "Activar sonido";
  };
  soundButton.addEventListener("click", () => { setSound(!Sound.on); if (Sound.on) Sound.play("blip"); });
  soundButton.setAttribute("aria-pressed", "false");

  // ---------------------------------------------------------------- stages + loop
  const stages = [];
  const byCanvas = new Map();
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const stage = byCanvas.get(entry.target);
      if (!stage) continue;
      stage.visible = entry.isIntersecting;
      if (stage.visible) stage.dirty = true;
    }
  }, { rootMargin: "120px" });

  /**
   * A canvas with one Mochi. opts: size (css px), mini, box (fraction of the canvas the
   * engine is drawn in), cy (vertical centre), tick(stage, dt, t), draw(stage, ctx, w, h).
   */
  function makeStage(canvas, opts = {}) {
    const size = opts.size ?? Number(canvas.dataset.size || 120);
    canvas.width = Math.round(size * DPR);
    canvas.height = Math.round(size * DPR);
    const engine = new BotEngine();
    if (opts.mini) engine.isMini = true;
    const stage = {
      canvas, ctx: canvas.getContext("2d"), engine, visible: false, dirty: true, activeUntil: 0, userUntil: 0,
      box: opts.box ?? 0.78, cy: opts.cy ?? 0.56, tick: opts.tick, draw: opts.draw, hover: false, phase: Math.random() * 10,
    };
    X.on(engine, (name) => { if (nowS() < stage.userUntil) Sound.play(name); });
    stages.push(stage);
    byCanvas.set(canvas, stage);
    io.observe(canvas);
    return stage;
  }
  const activate = (stage, seconds = 4) => { stage.activeUntil = Math.max(stage.activeUntil, nowS() + seconds); stage.dirty = true; };
  const byUser = (stage, seconds = 5) => { stage.userUntil = nowS() + seconds; activate(stage, seconds); };

  function drawMochi(stage, ctx, w, h) {
    const b = w * stage.box;
    ctx.save();
    ctx.translate((w - b) / 2, h * stage.cy - b / 2);
    X.draw(ctx, stage.engine, b, b);
    ctx.restore();
  }

  function followPointer(stage, element = stage.canvas) {
    element.addEventListener("pointermove", (event) => {
      const rect = stage.canvas.getBoundingClientRect();
      stage.engine.lookX = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width / 2), -1, 1);
      stage.engine.lookY = clamp((event.clientY - rect.top - rect.height / 2) / (rect.height / 2), -1, 1);
      stage.hover = true;
      activate(stage, 1.5);
    });
    element.addEventListener("pointerleave", () => { stage.engine.lookX = 0; stage.engine.lookY = 0; stage.hover = false; activate(stage, 1.5); });
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    for (const stage of stages) {
      if (!stage.visible) continue;
      if (reduced() && !stage.dirty && t > stage.activeUntil) continue;
      stage.tick?.(stage, dt, t);
      X.update(stage.engine, dt);
      const { ctx, canvas } = stage;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (stage.draw) stage.draw(stage, ctx, canvas.width, canvas.height);
      else drawMochi(stage, ctx, canvas.width, canvas.height);
      stage.dirty = false;
    }
    requestAnimationFrame(loop);
  }

  // Loops a gesture every `every` seconds while the card is on screen (never with reduced motion).
  const every = (seconds, fn) => (stage, dt, t) => {
    if (reduced()) return;
    stage.next ??= t + Math.random() * 1.2 + 0.3;
    if (t >= stage.next) { stage.next = t + seconds; fn(stage.engine, stage); }
  };

  // ---------------------------------------------------------------- copy
  const STATES = {
    idle: ["En reposo", "Sin nada que hacer. Parpadea y te sigue con la mirada."],
    working: ["Trabajando", "Usa herramientas: edita archivos y corre comandos."],
    thinking: ["Pensando", "Razona antes de actuar y mira hacia un lado."],
    searching: ["Buscando", "Escanea de lado a lado mientras lee el código."],
    approval: ["Pide permiso", "Salta con un “!” y espera tu respuesta."],
    question: ["Pregunta", "Inclina la cabeza con un “?”."],
    error: ["Error", "Se sacude y pone los ojos planos."],
    finished: ["Listo", "Da una vuelta y suelta chispas."],
    ratelimit: ["Límite de uso", "Cansado y sudando hasta que vuelva el cupo."],
    sleeping: ["Durmiendo", "Respira lento y suelta “z”."],
    dizzy: ["Mareado", "Ojos en espiral. Le diste tres toques seguidos."],
  };
  const STATE_SOUND = { working: "work", thinking: "think", searching: "search", approval: "approval", question: "question", error: "error", finished: "finish", ratelimit: "rate", sleeping: "sleep", dizzy: "dizzy", idle: "blip" };
  const BADGE_GLYPH = { dots: "…", bang: "!", question: "?", dot: "•" };
  const ONE_SHOT = new Set(["finished", "error", "approval", "dizzy", "question", "ratelimit"]);
  const EMOTES = [
    ["love", "Amor", "#FF4D6D", "♥", "love"],
    ["surprised", "Sorpresa", "#22D3EE", "!", "pop"],
    ["proud", "Orgullo", "#F7B32B", "★", "proud"],
    ["wink", "Guiño", "#A78BFA", ";)", "wink"],
    ["yawn", "Bostezo", "#94A2B8", "z", "yawn"],
    ["annoyed", "Molesto", "#F87171", "–", "annoyed"],
  ];

  // ---------------------------------------------------------------- hero
  const hero = makeStage($("hero-mochi"), { box: 0.72, cy: 0.56 });
  hero.engine.onDizzy = () => {
    hero.engine.setState("dizzy");
    Sound.play("dizzy");
    setTimeout(() => hero.engine.setState("idle"), 2600);
  };
  let heroIdleSince = nowS();
  window.addEventListener("pointermove", (event) => {
    const rect = hero.canvas.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    hero.engine.lookX = clamp((event.clientX - rect.left - rect.width / 2) / (innerWidth / 2), -1, 1);
    hero.engine.lookY = clamp((event.clientY - rect.top - rect.height / 2) / (innerHeight / 2), -1, 1);
    heroIdleSince = nowS();
    if (hero.engine.state === "sleeping") { hero.engine.setState("idle"); hero.engine.triggerEmote("surprised", 1.2); }
    activate(hero, 1.5);
  }, { passive: true });
  hero.canvas.addEventListener("click", () => { byUser(hero, 3); heroIdleSince = nowS(); hero.engine.slap(); Sound.play("slap"); setTimeout(() => Sound.play("annoyed"), 60); });
  hero.tick = (stage, dt, t) => {
    if (!reduced() && stage.engine.state === "idle" && t - heroIdleSince > 25) stage.engine.setState("sleeping");
  };
  const heroStates = $("hero-states");
  for (const name of Object.keys(STATES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--c", stateHex(name));
    button.setAttribute("aria-pressed", String(name === "idle"));
    button.innerHTML = `<i></i>${esc(STATES[name][0])}`;
    button.addEventListener("click", () => {
      heroStates.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      hero.engine.setState(name, true);
      heroIdleSince = nowS();
      byUser(hero, 4);
      Sound.play(STATE_SOUND[name]);
    });
    heroStates.append(button);
  }
  setTimeout(() => { if (!reduced()) X.playGreeting(hero.engine); activate(hero, 5); }, 350);

  // ---------------------------------------------------------------- 01 expressions
  const cards = [];
  for (const [name, [title]] of Object.entries(STATES)) {
    const badge = BOT_STATES[name].badge;
    cards.push({
      group: "estado", title, code: `setState("${name}")`, color: stateHex(name),
      badge: badge ? BADGE_GLYPH[badge.kind] : name === "sleeping" ? "z" : name === "dizzy" ? "@" : null, soft: !badge,
      setup: (e) => e.setState(name, true),
      replay: (e) => e.setState(name, true),
      loop: ONE_SHOT.has(name) ? 3.6 : null, sound: STATE_SOUND[name],
    });
  }
  cards.push({ group: "acción", title: "Saludo", code: "playGreeting()", color: "#8AB4FF", badge: "hola", soft: true, replay: (e) => X.playGreeting(e), loop: 4.4 });
  for (const [name, title, color, glyph, sound] of EMOTES) {
    cards.push({ group: "emoción", title, code: `triggerEmote("${name}")`, color, badge: glyph, soft: true, replay: (e) => e.triggerEmote(name, 2.2), loop: 3.8, sound });
  }
  cards.push({ group: "nuevo", title: "Subir archivo", code: "playUpload()", color: "#34D399", badge: "↑", soft: true, replay: (e) => X.playUpload(e), loop: 5 });
  cards.push({ group: "nuevo", title: "Bailando", code: "setDancing(true)", color: "#A78BFA", badge: "♪", soft: true, setup: (e) => X.setDancing(e, true), replay: (e) => e.squash(), sound: "pop" });
  for (const outfit of X.OUTFITS) {
    cards.push({
      group: "accesorio", title: outfit.name, code: `"${outfit.id}"`, color: outfit.color, outfit: outfit.id,
      setup: (e) => X.setOutfit(e, outfit.id, { animated: false }),
      replay: (e) => { X.setOutfit(e, null, { animated: false }); X.setOutfit(e, outfit.id); },
      sound: "pop",
    });
  }

  const grid = $("expressions");
  for (const card of cards) {
    const element = document.createElement("div");
    element.className = "card";
    element.tabIndex = 0;
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", `${card.title}. Reproducir`);
    element.style.setProperty("--c", card.color);
    element.innerHTML = `<span class="group">${esc(card.group)}</span>${card.badge ? `<span class="badge${card.soft ? " soft" : ""}">${esc(card.badge)}</span>` : ""}
      <canvas></canvas><div class="name">${esc(card.title)}</div><code>${esc(card.code)}</code>`;
    grid.append(element);
    const stage = makeStage(element.querySelector("canvas"), { size: 132, box: card.outfit ? 0.6 : 0.74, cy: card.outfit ? 0.6 : 0.56 });
    card.setup?.(stage.engine);
    if (reduced() && !card.setup && card.group === "emoción") stage.engine.setPermanentEmote(card.code.match(/"(\w+)"/)[1]);
    const loopTick = card.loop ? every(card.loop, (engine) => card.replay(engine)) : null;
    stage.tick = (s, dt, t) => {
      loopTick?.(s, dt, t);
      if (card.outfit && !s.hover && !reduced()) { s.engine.lookX = Math.sin(t * 0.9 + s.phase) * 0.75; s.engine.lookY = Math.sin(t * 0.6 + s.phase) * 0.2; }
    };
    followPointer(stage, element);
    const play = () => { byUser(stage, 5); card.replay(stage.engine); Sound.play(card.sound); };
    element.addEventListener("pointerenter", () => { activate(stage, 4); if (!card.outfit) card.replay(stage.engine); });
    element.addEventListener("click", play);
    element.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); play(); } });
  }

  // ---------------------------------------------------------------- 02 design
  const islandMochi = makeStage($("island-mochi"), { box: 0.8, cy: 0.55 });
  islandMochi.engine.setState("working", true);
  const RUNS = [
    ["Claude Code", "Editando app.js", "working", 0.64],
    ["Codex", "Pensando el plan", "thinking", 0.3],
    ["Gemini CLI", "Pide permiso: npm test", "approval", 0.82],
  ];
  const runs = $("runs");
  for (const [agent, what, state, progress] of RUNS) {
    const element = document.createElement("div");
    element.className = "run";
    element.style.setProperty("--c", stateHex(state));
    element.style.setProperty("--p", `${Math.round(progress * 100)}%`);
    element.innerHTML = `<canvas></canvas><div><strong>${esc(agent)}</strong><span>${esc(what)}</span><span class="bar"><i></i></span></div>`;
    runs.append(element);
    const stage = makeStage(element.querySelector("canvas"), { size: 34, mini: true, box: 1, cy: 0.5 });
    stage.engine.setState(state, true);
  }

  const BRANDS = [
    ["Cursor", "#D4D7DE"], ["Codex", "#8E9BFF"], ["Gemini CLI", "#5B9BFF"], ["Antigravity", "#A38BFF"],
    ["Anthropic", "#D97757"], ["OpenAI", "#3FBF9A"], ["Ollama", "#F2F2F2"], ["LM Studio", "#7C6CFF"],
    ["GitHub", "#B392F0"], ["Stripe", "#7A73FF"], ["n8n", "#EA4B71"], ["Apple Music", "#FA4D63"],
  ];
  const MINI_MOODS = [null, "happy", "wink", "love", null, "happy"];
  const brands = $("brands");
  BRANDS.forEach(([name, color], index) => {
    const element = document.createElement("span");
    element.className = "brand";
    element.innerHTML = `<canvas></canvas>${esc(name)}`;
    brands.append(element);
    const stage = makeStage(element.querySelector("canvas"), { size: 30, mini: true, box: 1, cy: 0.5 });
    stage.engine.bodyColor = toRgb(color);
    stage.engine.setPermanentEmote(MINI_MOODS[index % MINI_MOODS.length]);
  });

  const wardrobe = makeStage($("wardrobe-mochi"), { box: 0.6, cy: 0.6 });
  followPointer(wardrobe);
  let outfitIndex = 0;
  let wardrobeAuto = true;
  const thumbs = $("outfit-thumbs");
  const thumbButtons = X.OUTFITS.map((outfit, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-label", outfit.name);
    button.style.setProperty("--c", outfit.color);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.round(48 * DPR);
    button.append(canvas);
    thumbs.append(button);
    // Thumbnails are drawn once: a still Mochi wearing the outfit.
    const engine = new BotEngine();
    X.setOutfit(engine, outfit.id, { animated: false });
    engine.lookX = 0.35;
    X.update(engine, 0.3);
    const ctx = canvas.getContext("2d"), b = canvas.width * 0.6;
    ctx.translate((canvas.width - b) / 2, canvas.height * 0.6 - b / 2);
    X.draw(ctx, engine, b, b);
    button.addEventListener("click", () => { wardrobeAuto = false; selectOutfit(index, true); });
    return button;
  });
  function selectOutfit(index, user = false) {
    outfitIndex = (index + X.OUTFITS.length) % X.OUTFITS.length;
    const outfit = X.OUTFITS[outfitIndex];
    X.setOutfit(wardrobe.engine, outfit.id);
    $("outfit-name").textContent = outfit.name;
    $("outfit-code").textContent = `setOutfit(engine, "${outfit.id}")`;
    $("wardrobe").style.setProperty("--c", outfit.color);
    thumbButtons.forEach((button, i) => button.setAttribute("aria-selected", String(i === outfitIndex)));
    if (user) {
      thumbButtons[outfitIndex].scrollIntoView({ block: "nearest", inline: "center", behavior: reduced() ? "auto" : "smooth" });
      byUser(wardrobe, 2);
      Sound.play("pop");
    }
    activate(wardrobe, 2);
  }
  $("outfit-prev").addEventListener("click", () => { wardrobeAuto = false; selectOutfit(outfitIndex - 1, true); });
  $("outfit-next").addEventListener("click", () => { wardrobeAuto = false; selectOutfit(outfitIndex + 1, true); });
  thumbs.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    wardrobeAuto = false;
    selectOutfit(outfitIndex + (event.key === "ArrowRight" ? 1 : -1), true);
    thumbButtons[outfitIndex].focus();
  });
  wardrobe.tick = (stage, dt, t) => {
    if (!stage.hover && !reduced()) { stage.engine.lookX = Math.sin(t * 0.8) * 0.7; stage.engine.lookY = Math.sin(t * 0.5) * 0.15; }
    if (wardrobeAuto && !reduced()) {
      stage.nextOutfit ??= t + 3.2;
      if (t > stage.nextOutfit) { stage.nextOutfit = t + 3.2; selectOutfit(outfitIndex + 1); }
    }
  };
  selectOutfit(0);

  // ---------------------------------------------------------------- 03 state machine
  const smNames = Object.keys(BOT_STATES);
  const sm = makeStage($("sm-mochi"), { box: 0.72, cy: 0.56 });
  followPointer(sm);
  sm.engine.onDizzy = () => setMachineState("dizzy", true);

  const CASES = {
    finished: 'this.doRoll(950, 1); setTimeout(() => this.emit("spark", 5), 500); break;',
    error: 'this.anim("ox", [[0.08, 50], [-0.08, 70], [0.05, 70], [0, 90]]); break;',
    approval: 'this.anim("oy", [[-0.2, 150], [0, 300]]); break;',
    dizzy: "this.doRoll(1300, 2); break;",
    question: "this.blink(); break;",
    ratelimit: 'this.emit("sweat", 1); break;',
  };
  const span = (cls, text) => `<span class="${cls}">${esc(text)}</span>`;
  const codeLines = [];
  const pushLine = (html, key = null) => codeLines.push({ html, key });
  pushLine(span("c", "// vendor/mochi-engine.js · desminificado, generado desde BOT_STATES"));
  pushLine(`${span("k", "const")} BOT_STATES = {`);
  const longest = Math.max(...smNames.map((n) => n.length));
  for (const name of smNames) {
    const cfg = BOT_STATES[name];
    const flags = ["bounces", "scans", "breathes", "zz", "sweat"].filter((f) => cfg[f]).map((f) => `, ${f}: ${span("n", "true")}`).join("");
    const look = cfg.look ? `, look: [${cfg.look.map((v) => span("n", v)).join(", ")}]` : "";
    const tilt = cfg.tilt ? `, tilt: ${span("n", cfg.tilt)}` : "";
    const badge = cfg.badge ? `{ kind: ${span("s", `"${cfg.badge.kind}"`)} }` : span("k", "null");
    pushLine(`  ${span("p", name)}:${" ".repeat(longest - name.length + 1)}{ color: ${span("s", `"${toHex(cfg.color)}"`)}, tint: ${span("n", cfg.tint)}, eye: ${span("s", `"${cfg.eye}"`)}, badge: ${badge}${flags}${look}${tilt} },`, `cfg:${name}`);
  }
  pushLine("};");
  pushLine("");
  pushLine(`${span("p", "setState")}(name, force = ${span("k", "false")}) {`);
  pushLine(`  ${span("k", "if")} (${span("k", "this")}.state === name && !force) ${span("k", "return")};`);
  pushLine(`  ${span("k", "this")}.cfg = BOT_STATES[name];`);
  pushLine(`  ${span("k", "this")}.colT = ${span("k", "this")}.cfg.color;`);
  pushLine(`  ${span("k", "this")}.setBadge(${span("k", "this")}.cfg.badge);`);
  pushLine(`  ${span("k", "switch")} (name) {`);
  for (const [name, body] of Object.entries(CASES)) pushLine(`    ${span("k", "case")} ${span("s", `"${name}"`)}: ${esc(body)}`, `case:${name}`);
  pushLine(`    ${span("k", "default")}: ${span("k", "this")}.blink();`, "case:default");
  pushLine("  }");
  pushLine("}");
  const codeEl = $("sm-code");
  codeEl.innerHTML = codeLines.map((line) => `<span class="ln"${line.key ? ` data-key="${line.key}"` : ""}>${line.html || " "}</span>`).join("");

  const list = $("sm-list");
  for (const name of smNames) {
    const item = document.createElement("li");
    item.innerHTML = `<label style="--c:${stateHex(name)}"><input type="radio" name="sm-state" value="${name}"><span class="sw"></span><span>${esc(STATES[name][0])}</span></label>`;
    list.append(item);
  }
  list.addEventListener("change", (event) => setMachineState(event.target.value, true));

  // graph
  const G = { cx: 160, cy: 150, rx: 122, ry: 118 };
  const ring = smNames.filter((n) => n !== "idle");
  const pos = { idle: [G.cx, G.cy] };
  ring.forEach((name, i) => { const a = -Math.PI / 2 + (i / ring.length) * Math.PI * 2; pos[name] = [G.cx + Math.cos(a) * G.rx, G.cy + Math.sin(a) * G.ry]; });
  const EDGES = [
    ["idle", "working"], ["working", "thinking"], ["thinking", "working"], ["working", "searching"], ["searching", "working"],
    ["working", "approval"], ["approval", "working"], ["working", "question"], ["question", "working"], ["working", "error"],
    ["working", "finished"], ["finished", "idle"], ["error", "idle"], ["working", "ratelimit"], ["ratelimit", "working"],
    ["idle", "sleeping"], ["sleeping", "idle"], ["idle", "dizzy"], ["dizzy", "idle"],
  ];
  const svgNS = "http://www.w3.org/2000/svg";
  const graph = $("sm-graph");
  const edgeEls = EDGES.map(([a, b]) => {
    const [x1, y1] = pos[a], [x2, y2] = pos[b];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
    const bend = 0.14; // two-way edges bend apart
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", `M${x1},${y1} Q${mx - dy * bend},${my + dx * bend} ${x2},${y2}`);
    path.setAttribute("class", "edge");
    graph.append(path);
    return { a, b, path };
  });
  const nodeEls = {};
  for (const name of smNames) {
    const g = document.createElementNS(svgNS, "g");
    g.setAttribute("class", "node");
    g.style.setProperty("--c", stateHex(name));
    const [x, y] = pos[name];
    const r = name === "idle" ? 20 : 15;
    g.innerHTML = `<circle cx="${x}" cy="${y}" r="${r}"></circle><text x="${x}" y="${y + r + 11}">${esc(STATES[name][0])}</text>`;
    g.addEventListener("click", () => setMachineState(name, true));
    graph.append(g);
    nodeEls[name] = g;
  }

  function setMachineState(name, user = false) {
    const color = stateHex(name);
    sm.engine.setState(name, true);
    document.querySelector(".ide").style.setProperty("--c", color);
    list.querySelectorAll("input").forEach((input) => { input.checked = input.value === name; });
    const caseKey = CASES[name] ? `case:${name}` : "case:default";
    let first = null;
    codeEl.querySelectorAll(".ln").forEach((line) => {
      const on = line.dataset.key === `cfg:${name}` || line.dataset.key === caseKey;
      line.classList.toggle("on", on);
      if (on && !first) first = line;
    });
    if (first && user) {
      const top = first.offsetTop - codeEl.clientHeight / 3;
      codeEl.scrollTo({ top, behavior: reduced() ? "auto" : "smooth" });
    }
    for (const [n, g] of Object.entries(nodeEls)) {
      g.classList.toggle("on", n === name);
      g.classList.toggle("next", EDGES.some(([a, b]) => a === name && b === n));
    }
    for (const edge of edgeEls) edge.path.classList.toggle("on", edge.a === name || edge.b === name);
    $("sm-caption").innerHTML = `<strong>${esc(STATES[name][0])}</strong> · ${esc(STATES[name][1])}`;
    if (user) { byUser(sm, 4); Sound.play(STATE_SOUND[name]); }
    activate(sm, 3);
  }
  setMachineState("working");

  // ---------------------------------------------------------------- 04 animation
  const ANIMS = [
    { id: "greeting", title: "Saludo", color: "#8AB4FF", desc: "Crece desde el notch, baja la mirada, vuelve y saluda con la mano.", code: "MochiExtras.playGreeting(engine)", run: (e) => { reset(e); X.playGreeting(e); }, orbit: 0.6 },
    { id: "working", title: "Trabajando", color: stateHex("working"), desc: "Tinte azul y tres puntos que laten en el badge.", code: 'engine.setState("working")', run: (e) => { reset(e); e.setState("working", true); }, sound: "work", orbit: 1.6 },
    { id: "thinking", title: "Pensando", color: stateHex("thinking"), desc: "Mira arriba a la derecha mientras razona.", code: 'engine.setState("thinking")', run: (e) => { reset(e); e.setState("thinking", true); }, sound: "think", orbit: 0.5 },
    { id: "upload", title: "Subir archivo", color: "#34D399", desc: "Se vuelve caja, abre la boca, se traga el archivo, mastica y confirma.", code: "MochiExtras.playUpload(engine)", run: (e) => { reset(e); X.playUpload(e); }, orbit: 0.9 },
    { id: "slap", title: "Toque", color: "#F87171", desc: "Se aplasta y entrecierra los ojos. Tres seguidos y se marea.", code: "engine.slap()", run: (e) => { reset(e); e.slap(); }, sound: "slap", orbit: 2.4 },
    { id: "dizzy", title: "Mareado", color: stateHex("dizzy"), desc: "Dos vueltas y ojos en espiral.", code: 'engine.setState("dizzy")', run: (e) => { reset(e); e.setState("dizzy", true); }, sound: "dizzy", orbit: 3 },
    { id: "question", title: "Pregunta", color: stateHex("question"), desc: "Inclina la cabeza y muestra un “?”.", code: 'engine.setState("question")', run: (e) => { reset(e); e.setState("question", true); }, sound: "question", orbit: 0.7 },
    { id: "error", title: "Error", color: stateHex("error"), desc: "Sacudida corta, ojos planos y tinte rojo.", code: 'engine.setState("error")', run: (e) => { reset(e); e.setState("error", true); }, sound: "error", orbit: 2 },
    { id: "finished", title: "Listo", color: stateHex("finished"), desc: "Una vuelta completa, ojos felices y chispas.", code: 'engine.setState("finished")', run: (e) => { reset(e); e.setState("finished", true); }, sound: "finish", orbit: 1.2 },
    { id: "dance", title: "Baile", color: "#A78BFA", desc: "Rebote y vaivén a 112 BPM con notas musicales.", code: "MochiExtras.setDancing(engine, true)", run: (e) => { reset(e); X.setDancing(e, true); }, orbit: 112 / 60 },
  ];
  function reset(engine) {
    X.setDancing(engine, false);
    engine.resetMorph();
    engine.slotHTarget = 0;
    engine.setState("idle", true);
  }
  const anim = makeStage($("anim-mochi"), { box: 0.62, cy: 0.56 });
  followPointer(anim);
  anim.engine.onDizzy = () => { anim.engine.setState("dizzy"); Sound.play("dizzy"); };
  let current = ANIMS[0];
  let animAuto = true;
  const chips = $("anim-chips");
  const chipEls = ANIMS.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.style.setProperty("--c", item.color);
    button.innerHTML = `<i></i>${esc(item.title)}`;
    button.addEventListener("click", () => { animAuto = false; playAnim(item, true); });
    chips.append(button);
    return button;
  });
  function playAnim(item, user = false) {
    current = item;
    chipEls.forEach((button, i) => button.setAttribute("aria-selected", String(ANIMS[i] === item)));
    document.querySelector(".anim-stage").style.setProperty("--c", item.color);
    $("anim-title").textContent = item.title;
    $("anim-desc").textContent = item.desc;
    $("anim-code").textContent = item.code;
    if (user) byUser(anim, 5);
    item.run(anim.engine);
    if (user && item.sound) Sound.play(item.sound);
    anim.burst = nowS();
    activate(anim, 5);
  }
  anim.tick = (stage, dt, t) => {
    if (animAuto && !reduced()) {
      stage.nextAnim ??= t + 4.6;
      if (t > stage.nextAnim) { stage.nextAnim = t + 4.6; playAnim(ANIMS[(ANIMS.indexOf(current) + 1) % ANIMS.length]); }
    }
  };
  anim.draw = (stage, ctx, w, h) => {
    // orbit of particles around Mochi, in the colour of the current animation
    const t = reduced() ? 0 : nowS();
    const cx = w / 2, cy = h * 0.56, n = 18;
    const since = t - (stage.burst || 0);
    const pulse = current.id === "dance" ? Math.abs(Math.sin(Math.PI * t * 112 / 60)) : 0;
    ctx.save();
    ctx.fillStyle = current.color;
    for (let i = 0; i < n; i++) {
      const base = (i / n) * Math.PI * 2;
      const a = base + t * current.orbit * (i % 2 ? 0.6 : 1);
      let r = w * (0.36 + 0.025 * Math.sin(t * 2 + i));
      if (current.id === "dizzy") r *= 0.8 + 0.2 * Math.sin(t * 4 + i);
      if (current.id === "finished" || current.id === "upload") r *= 1 + 0.12 * Math.max(0, 1 - since / 1.2);
      if (current.id === "error") r += Math.sin(t * 40 + i) * w * 0.006;
      r *= 1 + pulse * 0.05;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.42;
      const front = Math.sin(a) > 0;
      const size = w * (front ? 0.009 : 0.006) * (1 + pulse * 0.6);
      ctx.globalAlpha = front ? 0.85 : 0.35;
      ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    drawMochi(stage, ctx, w, h);
  };
  playAnim(ANIMS[0]);

  // ---------------------------------------------------------------- 05 implementation
  const notch = makeStage($("notch-mochi"), { size: 60, box: 0.8, cy: 0.55 });
  const bar = makeStage($("bar-mochi"), { size: 60, box: 0.8, cy: 0.55 });
  bar.engine.setState("approval", true);
  const notchHost = $("notch-host"), barHost = $("bar-host");
  const open = (stage, host, state, sound) => () => {
    host.classList.add("open");
    stage.engine.setState(state, true);
    if (state === "finished") stage.engine.greet();
    byUser(stage, 3);
    Sound.play(sound);
  };
  const close = (stage, host, state) => () => { host.classList.remove("open"); stage.engine.setState(state, true); activate(stage, 2); };
  for (const [stage, host, onState, offState, sound] of [[notch, notchHost, "finished", "idle", "finish"], [bar, barHost, "approval", "approval", "approval"]]) {
    host.addEventListener("pointerenter", open(stage, host, onState, sound));
    host.addEventListener("focus", open(stage, host, onState, sound));
    host.addEventListener("pointerleave", close(stage, host, offState));
    host.addEventListener("blur", close(stage, host, offState));
  }
  $("impl-code").innerHTML = [
    span("c", "<!-- Motor + accesorios + extras (subir, bailar, saludo v2) -->"),
    `${span("k", "<script")} src=${span("s", '"/vendor/mochi-engine.js"')}${span("k", "></script>")}`,
    `${span("k", "<script")} src=${span("s", '"/vendor/mochi-outfits.js"')}${span("k", "></script>")}`,
    `${span("k", "<script")} src=${span("s", '"/mochi-extras.js"')}${span("k", "></script>")}`,
    "",
    `${span("k", "const")} engine = ${span("k", "new")} MochiEngine.${span("p", "BotEngine")}();`,
    `MochiExtras.${span("p", "setOutfit")}(engine, ${span("s", '"beanie"')});   ${span("c", "// o null para quitarlo")}`,
    `engine.${span("p", "setState")}(${span("s", '"working"')});`,
    "",
    `${span("c", "// en cada frame")}`,
    `MochiExtras.${span("p", "update")}(engine, dt);            ${span("c", "// en vez de engine.update(dt)")}`,
    `MochiExtras.${span("p", "draw")}(ctx, engine, w, h);       ${span("c", "// en vez de engine.draw(ctx, w, h)")}`,
    "",
    `${span("c", "// si ya dibujas el motor tú mismo, solo el accesorio:")}`,
    `MochiExtras.${span("p", "drawOutfit")}(ctx, engine, ${span("s", '"crown"')}, w, h, ${span("s", '"back"')});  ${span("c", "// antes de engine.draw")}`,
    `MochiExtras.${span("p", "drawOutfit")}(ctx, engine, ${span("s", '"crown"')}, w, h, ${span("s", '"front"')}); ${span("c", "// después")}`,
  ].join("\n");

  // ---------------------------------------------------------------- halftone section numbers
  const PALETTE = ["working", "thinking", "dizzy", "approval", "finished", "question"].map((n) => BOT_STATES[n].color);
  function drawHalftone(canvas) {
    const w = Math.round(canvas.clientWidth * DPR), h = Math.round(canvas.clientHeight * DPR);
    if (!w || !h) return;
    canvas.width = w; canvas.height = h;
    const off = document.createElement("canvas");
    off.width = w; off.height = h;
    const o = off.getContext("2d", { willReadFrequently: true });
    o.fillStyle = "#fff";
    o.font = `800 ${Math.round(h * 1.02)}px Inter, system-ui, sans-serif`;
    o.textBaseline = "alphabetic";
    o.fillText(canvas.dataset.n, 0, h * 0.86);
    const data = o.getImageData(0, 0, w, h).data;
    const ctx = canvas.getContext("2d");
    const step = Math.max(4, Math.round(5.5 * DPR));
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        const alpha = data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] / 255;
        if (alpha < 0.05) continue;
        const k = clamp(x / w * 0.85 + y / h * 0.25, 0, 0.999) * (PALETTE.length - 1);
        const i = Math.floor(k), f = k - i, a = PALETTE[i], b = PALETTE[i + 1];
        const c = a.map((v, j) => Math.round((v + (b[j] - v) * f) * 255));
        ctx.fillStyle = `rgb(${c.join(",")})`;
        ctx.beginPath(); ctx.arc(x, y, step * 0.46 * Math.pow(alpha, 0.7), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const drawAllHalftones = () => document.querySelectorAll(".halftone").forEach(drawHalftone);
  (document.fonts?.ready ?? Promise.resolve()).then(drawAllHalftones);

  // ---------------------------------------------------------------- pager
  const slides = [...document.querySelectorAll(".slide")];
  const dots = $("nav-dots");
  let currentSlide = 0;
  const dotEls = slides.map((slide, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", slide.dataset.title);
    button.title = slide.dataset.title;
    button.addEventListener("click", () => goTo(index));
    dots.append(button);
    return button;
  });
  const goTo = (index) => {
    const target = slides[clamp(index, 0, slides.length - 1)];
    target.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  };
  const markSlide = (index) => { currentSlide = index; dotEls.forEach((dot, i) => dot.setAttribute("aria-current", String(i === index))); };
  const slideObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) markSlide(slides.indexOf(entry.target));
  }, { threshold: 0.45 });
  slides.forEach((slide) => slideObserver.observe(slide));
  markSlide(0);
  $("nav-prev").addEventListener("click", () => goTo(currentSlide - 1));
  $("nav-next").addEventListener("click", () => goTo(currentSlide + 1));
  document.addEventListener("keydown", (event) => {
    if (event.target.closest?.("input, textarea, .thumbs, .chips")) return;
    if (event.key === "ArrowRight" || event.key === "PageDown") { event.preventDefault(); goTo(currentSlide + 1); }
    if (event.key === "ArrowLeft" || event.key === "PageUp") { event.preventDefault(); goTo(currentSlide - 1); }
  });

  reduceQuery.addEventListener?.("change", () => stages.forEach((stage) => { stage.dirty = true; }));
  requestAnimationFrame(loop);
})();
