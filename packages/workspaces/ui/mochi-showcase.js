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
  const lens = makeStage($("lens-mochi"), { size: 60, box: 0.8, cy: 0.55 });
  lens.engine.setState("working", true);
  const notchHost = $("notch-host"), barHost = $("bar-host"), lensHost = $("lens-host");
  const open = (stage, host, state, sound) => () => {
    host.classList.add("open");
    stage.engine.setState(state, true);
    if (state === "finished") stage.engine.greet();
    byUser(stage, 3);
    Sound.play(sound);
  };
  const close = (stage, host, state) => () => { host.classList.remove("open"); stage.engine.setState(state, true); activate(stage, 2); };
  for (const [stage, host, onState, offState, sound] of [[notch, notchHost, "finished", "idle", "finish"], [bar, barHost, "approval", "approval", "approval"], [lens, lensHost, "finished", "working", "finish"]]) {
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

  // ================================================================ 06-09 helpers
  function removeStage(stage) {
    io.unobserve(stage.canvas);
    byCanvas.delete(stage.canvas);
    const index = stages.indexOf(stage);
    if (index >= 0) stages.splice(index, 1);
  }
  const loadStore = (key, fallback) => { try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") }; } catch { return { ...fallback }; } };
  const saveStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeBack = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  const outfitName = (id) => X.OUTFITS.find((o) => o.id === id)?.name ?? id;
  const SLOT_LABEL = { head: "cabeza", face: "cara", neck: "cuello", body: "cuerpo" };
  // setPermanentEmote("wink") returns early in the engine, so clear the previous eye first.
  const setMood = (engine, emote) => { engine.setPermanentEmote(null); if (emote) engine.setPermanentEmote(emote); };

  // A radio group of pill buttons. items: [{ id, label, color, className }]
  function radioGroup(host, items, getCurrent, onPick, { swatch = false } = {}) {
    host.setAttribute("role", "radiogroup");
    const buttons = items.map((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "radio");
      if (item.color) button.style.setProperty("--c", item.color);
      if (item.className) button.className = item.className;
      if (swatch) { button.setAttribute("aria-label", item.label); button.title = item.label; }
      else button.innerHTML = `${item.color ? "<i></i>" : ""}${esc(item.label)}`;
      button.addEventListener("click", () => { onPick(item.id); sync(); });
      host.insertBefore(button, host.querySelector(".custom"));
      return button;
    });
    const sync = () => buttons.forEach((button, i) => button.setAttribute("aria-checked", String(items[i].id === getCurrent())));
    sync();
    return sync;
  }

  // A still Mochi wearing `ids`, drawn once into `canvas` (css px `size`).
  function drawStill(canvas, ids, size, { box = 0.6, cy = 0.62, lookX = 0.35 } = {}) {
    canvas.width = canvas.height = Math.round(size * DPR);
    const engine = new BotEngine();
    X.setOutfits(engine, ids, { animated: false });
    engine.lookX = lookX;
    X.update(engine, 0.3);
    const ctx = canvas.getContext("2d"), b = canvas.width * box;
    ctx.translate((canvas.width - b) / 2, canvas.height * cy - b / 2);
    X.draw(ctx, engine, b, b);
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  // ================================================================ 05 implementation: wallpaper
  const WALL_KEY = "mochi-showcase-fondo";
  const WALLS = [
    { id: "aurora", label: "Aurora", color: "linear-gradient(160deg, #1b2440, #2a1838 60%, #12131a)" },
    { id: "atardecer", label: "Atardecer", color: "linear-gradient(160deg, #ff9a6b, #c2477d 55%, #3a1a4a)" },
    { id: "oceano", label: "Océano", color: "linear-gradient(160deg, #0f4c75, #1b8a9a 55%, #0b1d33)" },
    { id: "bosque", label: "Bosque", color: "linear-gradient(160deg, #1f4d3a, #2f6b4f 50%, #0e1f17)" },
    { id: "lavanda", label: "Lavanda", color: "linear-gradient(160deg, #d9c8ff, #a78bfa 55%, #4c3a7a)" },
    { id: "claro", label: "Claro", color: "linear-gradient(160deg, #f4f5f8, #dfe3ea)" },
    { id: "grafito", label: "Grafito", color: "#16171b" },
  ];
  const wallState = loadStore(WALL_KEY, { wall: "aurora" });
  const applyWall = () => {
    const wall = WALLS.find((w) => w.id === wallState.wall) ?? WALLS[0];
    document.querySelector(".impl").style.setProperty("--wall", wall.color);
  };
  radioGroup($("impl-wall"), WALLS, () => wallState.wall, (id) => { wallState.wall = id; saveStore(WALL_KEY, wallState); applyWall(); });
  applyWall();

  // ================================================================ 06 probador
  const TRY_KEY = "mochi-showcase-probador";
  const tryState = loadStore(TRY_KEY, { state: "idle", emote: null, outfit: null, color: null });
  const TRY_STATES = [
    ...Object.keys(STATES).map((id) => ({ id, label: STATES[id][0], color: stateHex(id) })),
    { id: "upload", label: "Subir archivo", color: "#34D399" },
    { id: "dance", label: "Baile", color: "#A78BFA" },
  ];
  const TRY_EMOTES = [{ id: null, label: "Ninguna" }, ...EMOTES.map(([id, label, color]) => ({ id, label, color }))];
  const TRY_OUTFITS = [{ id: null, label: "Ninguno" }, ...X.OUTFITS.map((o) => ({ id: o.id, label: o.name, color: o.color }))];
  const SWATCHES = [
    { id: null, label: "Original", className: "original" },
    ...["#FFC9DE", "#BDE3FF", "#C6F4D6", "#FFF1B8", "#D9C8FF", "#FFB38A", "#8FD3FF", "#F87171"].map((hex) => ({ id: hex, label: hex, color: hex })),
  ];
  if (!TRY_STATES.some((s) => s.id === tryState.state)) tryState.state = "idle";
  const tryer = makeStage($("try-mochi"), { box: 0.58, cy: 0.6 });
  followPointer(tryer);
  const baseState = () => (tryState.state === "upload" || tryState.state === "dance" ? "idle" : tryState.state);
  tryer.engine.onDizzy = () => getDizzy();
  let tryDanceUntil = 0;

  function applyTry() {
    const engine = tryer.engine;
    X.setDancing(engine, tryState.state === "dance");
    engine.setState(baseState(), true);
    setMood(engine, tryState.emote);
    X.setOutfit(engine, tryState.outfit);
    engine.bodyColor = tryState.color ? toRgb(tryState.color) : null;
    if (tryState.state === "upload") X.playUpload(engine);
    document.querySelector(".try-stage").style.setProperty("--c", TRY_STATES.find((s) => s.id === tryState.state).color);
    const custom = document.querySelector("#try-color .custom");
    custom.classList.toggle("on", Boolean(tryState.color) && !SWATCHES.some((s) => s.id === tryState.color));
    if (tryState.color) $("try-color-input").value = tryState.color.toLowerCase();
    renderTryCode();
    saveStore(TRY_KEY, tryState);
    activate(tryer, 3);
  }
  function getDizzy() {
    const engine = tryer.engine;
    engine.setState("dizzy", true);
    byUser(tryer, 3);
    Sound.play("dizzy");
    setTimeout(() => { engine.setState(baseState(), true); activate(tryer, 2); }, 2600);
  }

  const tryCodeLines = () => {
    const lines = [
      ["// Carga antes: mochi-engine.js, mochi-outfits.js y mochi-extras.js", "c"],
      ['const engine = new MochiEngine.BotEngine();'],
      [`engine.setState("${baseState()}");`],
    ];
    if (tryState.emote) lines.push([`engine.setPermanentEmote("${tryState.emote}");`]);
    if (tryState.color) lines.push([`engine.bodyColor = [${toRgb(tryState.color).map((v) => Number(v.toFixed(3))).join(", ")}]; // ${tryState.color}`]);
    if (tryState.outfit) lines.push([`MochiExtras.setOutfit(engine, "${tryState.outfit}");`]);
    if (tryState.state === "dance") lines.push(["MochiExtras.setDancing(engine, true);"]);
    if (tryState.state === "upload") lines.push(["MochiExtras.playUpload(engine); // repítelo cada ~5 s"]);
    lines.push([""], ["const ctx = canvas.getContext(\"2d\");"], ["let last = performance.now();"],
      ["requestAnimationFrame(function frame(now) {"],
      ["  MochiExtras.update(engine, Math.min(0.05, (now - last) / 1000));"],
      ["  last = now;"],
      ["  ctx.clearRect(0, 0, canvas.width, canvas.height);"],
      ["  MochiExtras.draw(ctx, engine, canvas.width, canvas.height);"],
      ["  requestAnimationFrame(frame);"],
      ["});"]);
    return lines;
  };
  const highlight = (text) => esc(text)
    .replace(/(&quot;[^&]*&quot;)/g, '<span class="s">$1</span>')
    .replace(/\b(const|new|let|function)\b/g, '<span class="k">$1</span>')
    .replace(/(\/\/.*)$/, '<span class="c">$1</span>');
  function renderTryCode() {
    $("try-code").innerHTML = tryCodeLines().map(([text, kind]) => (kind === "c" ? span("c", text) : highlight(text))).join("\n");
  }

  const syncTryState = radioGroup($("try-state"), TRY_STATES, () => tryState.state, (id) => { tryState.state = id; byUser(tryer, 3); applyTry(); Sound.play(STATE_SOUND[id] ?? (id === "upload" ? null : "pop")); });
  radioGroup($("try-emote"), TRY_EMOTES, () => tryState.emote, (id) => { tryState.emote = id; applyTry(); if (id) { tryer.engine.triggerEmote(id, 2); byUser(tryer, 3); Sound.play(EMOTES.find((e) => e[0] === id)[4]); } });
  radioGroup($("try-outfit"), TRY_OUTFITS, () => tryState.outfit, (id) => { tryState.outfit = id; applyTry(); byUser(tryer, 2); Sound.play("pop"); });
  const syncSwatch = radioGroup($("try-color"), SWATCHES, () => tryState.color, (id) => { tryState.color = id; applyTry(); }, { swatch: true });
  $("try-color-input").addEventListener("input", (event) => { tryState.color = event.target.value.toUpperCase(); applyTry(); syncSwatch(); });

  const TRY_ACTIONS = [
    ["Tocar", () => { tryer.engine.slap(); Sound.play("slap"); setTimeout(() => Sound.play("annoyed"), 60); }],
    ["Saludar", () => X.playGreeting(tryer.engine)],
    ["Bailar", () => { if (tryState.state === "dance") return; tryDanceUntil = nowS() + 4.5; X.setDancing(tryer.engine, true); activate(tryer, 5); }],
    ["Subir archivo", () => X.playUpload(tryer.engine)],
    ["Marearse", () => getDizzy()],
  ];
  for (const [label, run] of TRY_ACTIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pill ghost";
    button.textContent = label;
    button.addEventListener("click", () => { byUser(tryer, 5); run(); });
    $("try-actions").append(button);
  }
  tryer.tick = (stage, dt, t) => {
    if (tryDanceUntil && t > tryDanceUntil) { tryDanceUntil = 0; X.setDancing(stage.engine, tryState.state === "dance"); }
    if (reduced()) return;
    if (tryState.state === "upload") { stage.nextUpload ??= t + 5; if (t > stage.nextUpload) { stage.nextUpload = t + 5; X.playUpload(stage.engine); } }
    if (tryState.emote) { stage.nextEmote ??= t + 4; if (t > stage.nextEmote) { stage.nextEmote = t + 4.5; stage.engine.triggerEmote(tryState.emote, 2); } }
  };

  const toast = (text) => { const el = $("try-toast"); el.textContent = text; clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.textContent = ""; }, 1800); };
  $("try-copy").addEventListener("click", async () => {
    const text = tryCodeLines().map(([line]) => line).join("\n");
    try { await navigator.clipboard.writeText(text); toast("Copiado"); }
    catch {
      const area = Object.assign(document.createElement("textarea"), { value: text });
      area.style.cssText = "position:fixed;opacity:0";
      document.body.append(area); area.select();
      toast(document.execCommand("copy") ? "Copiado" : "No se pudo copiar");
      area.remove();
    }
  });
  applyTry();
  syncTryState();

  // ================================================================ 07 ropero
  const CLOSET_KEY = "mochi-showcase-ropero";
  const closetState = loadStore(CLOSET_KEY, { outfits: ["beanie", "roundGlasses"] });
  const closet = makeStage($("closet-mochi"), { box: 0.54, cy: 0.62 });
  followPointer(closet);
  X.setOutfits(closet.engine, closetState.outfits, { animated: false });
  const wearButtons = new Map();
  function syncCloset() {
    const worn = X.outfitsOf(closet.engine);
    closetState.outfits = worn;
    saveStore(CLOSET_KEY, closetState);
    for (const [id, button] of wearButtons) button.setAttribute("aria-pressed", String(worn.includes(id)));
    $("closet-wearing").innerHTML = worn.length ? `Lleva <strong>${worn.map((id) => esc(outfitName(id))).join(" + ")}</strong>` : "Sin accesorios";
  }
  for (const outfit of X.OUTFITS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wear";
    button.style.setProperty("--c", outfit.color);
    button.innerHTML = `<span class="on-tag">Puesto</span><canvas></canvas><strong>${esc(outfit.name)}</strong><span>${SLOT_LABEL[X.SLOT[outfit.id]]}</span>`;
    // the bow is small and sits on the side of the head: zoom in and turn the head towards it
    drawStill(button.querySelector("canvas"), [outfit.id], 104, outfit.id === "bow" ? { box: 0.86, cy: 0.66, lookX: -0.55 } : undefined);
    button.addEventListener("click", () => {
      X.toggleOutfit(closet.engine, outfit.id);
      // a little hop so the pompom and the hat tips swing on their spring
      closet.engine.anim("oy", [[-0.16, 140, easeOut], [0, 320, easeBack]]);
      byUser(closet, 3);
      Sound.play("pop");
      syncCloset();
    });
    wearButtons.set(outfit.id, button);
    $("closet-grid").append(button);
  }
  $("closet-clear").addEventListener("click", () => { X.setOutfits(closet.engine, []); activate(closet, 2); syncCloset(); });
  closet.tick = (stage, dt, t) => {
    if (reduced() || stage.hover) return;
    stage.engine.lookX = Math.sin(t * 0.9) * 0.6;
    stage.engine.lookY = Math.sin(t * 0.55) * 0.15;
    // every few seconds a quick head turn, so the spring of floppy parts shows
    stage.nextShake ??= t + 3;
    if (t > stage.nextShake) {
      stage.nextShake = t + 5 + Math.random() * 2;
      stage.engine.anim("yaw", [[-0.7, 140, easeOut], [0.6, 220, easeInOut], [0, 260, easeOut]]);
    }
  };
  syncCloset();

  // ================================================================ 08 tus workspaces en vivo
  const liveRow = $("live-row");
  const liveCards = new Map();
  const LIVE_PRIORITY = { approval: 3, question: 2, working: 1 };
  const LIVE_LABEL = { working: "Trabajando", approval: "Pide permiso", question: "Pregunta", sleeping: "Durmiendo" };
  let liveEmpty = null;
  const openWorkspace = (id) => {
    const url = `/?workspace=${encodeURIComponent(id)}`;
    try { window.top.location.href = url; } catch { window.location.href = url; }
  };
  function clearLiveEmpty() {
    if (!liveEmpty) return;
    removeStage(liveEmpty.stage);
    liveEmpty = null;
  }
  function renderLiveEmpty(kind) {
    for (const card of liveCards.values()) removeStage(card.stage);
    liveCards.clear();
    clearLiveEmpty();
    const offline = kind === "offline";
    liveRow.innerHTML = `<div class="live-empty"><canvas width="1" height="1"></canvas><div><strong>${offline ? "No pude hablar con el servidor de Workspaces" : "Aún no tienes workspaces"}</strong>${offline ? "Cuando vuelva a responder, aquí aparecerán tus Mochis." : "Crea uno en Workspaces y su Mochi aparecerá aquí."}</div>${offline ? '<button type="button" class="pill ghost">Reintentar</button>' : ""}</div>`
      + '<div class="ws ghost" aria-hidden="true"></div>'.repeat(3);
    const canvas = liveRow.querySelector("canvas");
    canvas.style.cssText = "width:64px;height:64px";
    const stage = makeStage(canvas, { size: 64, box: 0.8, cy: 0.55 });
    stage.engine.setState(offline ? "sleeping" : "idle", true);
    liveEmpty = { stage };
    liveRow.querySelector("button")?.addEventListener("click", refreshLive);
    $("live-meta").textContent = offline ? "Reintento solo cada 10 s mientras miras esta pestaña." : "";
  }
  function renderLive(workspaces, live) {
    if (!workspaces.length) { renderLiveEmpty("none"); return; }
    if (liveEmpty) { clearLiveEmpty(); liveRow.innerHTML = ""; }
    const seen = new Set();
    for (const workspace of workspaces) {
      seen.add(workspace.id);
      const runsHere = live.filter((run) => run.workspaceId === workspace.id);
      const top = runsHere.sort((a, b) => (LIVE_PRIORITY[b.state] ?? 1) - (LIVE_PRIORITY[a.state] ?? 1))[0];
      const state = top ? (LIVE_PRIORITY[top.state] ? top.state : "working") : "sleeping";
      let card = liveCards.get(workspace.id);
      if (!card) {
        const element = document.createElement("button");
        element.type = "button";
        element.className = "ws";
        element.innerHTML = '<canvas></canvas><strong><i></i><b></b></strong><span class="what"></span>';
        element.addEventListener("click", () => openWorkspace(workspace.id));
        liveRow.append(element);
        const stage = makeStage(element.querySelector("canvas"), { size: 104, box: 0.74, cy: 0.56 });
        followPointer(stage, element);
        card = { element, stage, key: "" };
        liveCards.set(workspace.id, card);
      }
      const { element, stage } = card;
      const key = [state, workspace.mochiColor, workspace.mochiEmote].join("|");
      if (key !== card.key) {
        card.key = key;
        stage.engine.setState(state);
        stage.engine.bodyColor = /^#[0-9a-f]{6}$/i.test(workspace.mochiColor || "") ? toRgb(workspace.mochiColor) : null;
        setMood(stage.engine, workspace.mochiEmote && workspace.mochiEmote !== "none" ? workspace.mochiEmote : null);
        activate(stage, 3);
      }
      element.style.setProperty("--c", workspace.color || "#8ab4ff");
      element.style.setProperty("--s", state === "sleeping" ? "#94a2b8" : stateHex(state));
      element.querySelector("b").textContent = workspace.name;
      element.querySelector(".what").innerHTML = `<em>${LIVE_LABEL[state]}</em>${top ? ` · ${esc(top.activity || top.title || "")}` : ""}`;
      element.setAttribute("aria-label", `${workspace.name}: ${LIVE_LABEL[state]}. Abrir en Workspaces`);
    }
    for (const [id, card] of liveCards) {
      if (seen.has(id)) continue;
      removeStage(card.stage);
      card.element.remove();
      liveCards.delete(id);
    }
    const time = new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const busy = live.length;
    $("live-meta").textContent = `${busy ? `${busy} ${busy === 1 ? "corrida activa" : "corridas activas"}` : "Nada corriendo ahora"} · actualizado a las ${time}. Se refresca cada 10 s mientras miras esta pestaña.`;
  }
  let liveLoading = false;
  async function refreshLive() {
    if (liveLoading) return;
    liveLoading = true;
    try {
      const [workspaces, runs] = await Promise.all([fetchJson("/api/workspaces"), fetchJson("/api/runs")]);
      renderLive(Array.isArray(workspaces) ? workspaces : [], runs?.live ?? []);
    } catch {
      renderLiveEmpty("offline");
    } finally {
      liveLoading = false;
    }
  }

  // ================================================================ 09 mochi mascota
  const PET_KEY = "mochi-showcase-mascota";
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const petStore = loadStore(PET_KEY, { care: 8, careAt: Date.now(), asleep: false, day: todayKey(), cookies: 0, pets: 0 });
  const petStage = makeStage($("pet-mochi"), { box: 0.66, cy: 0.5 });
  const petEngine = petStage.engine;
  let petData = null; // { runs, stopped, errors, live } or null when the server does not answer
  const MAX_COOKIES = 4;
  const MAX_PET_CARE = 15;

  function rollDay() {
    if (petStore.day === todayKey()) return;
    petStore.day = todayKey(); petStore.cookies = 0; petStore.pets = 0;
  }
  // Care fades with a 6 h half-life, so the pet needs a bit of attention every day.
  function decayCare() {
    const hours = (Date.now() - petStore.careAt) / 3.6e6;
    petStore.care *= Math.pow(0.5, hours / 6);
    petStore.careAt = Date.now();
  }
  const addCare = (amount) => { decayCare(); petStore.care = clamp(petStore.care + amount, 0, 40); saveStore(PET_KEY, petStore); renderMood(); };
  function moodValue() {
    decayCare();
    const care = petStore.care;
    if (!petData) return clamp(Math.round(50 + care), 0, 100);
    return clamp(Math.round(40 + Math.min(petData.runs, 20) * 2.2 - petData.stopped * 6 - petData.errors * 5 + care), 0, 100);
  }
  const MOODS = [
    [80, "Feliz", stateHex("finished")],
    [60, "Contento", stateHex("question")],
    [40, "Tranquilo", stateHex("idle")],
    [20, "Desanimado", stateHex("ratelimit")],
    [0, "Triste", stateHex("error")],
  ];
  const moodBand = (mood) => MOODS.find(([min]) => mood >= min);
  const PHRASES = {
    asleep: ["Zzz… haz clic para despertarme.", "Zzz… soñando con galletitas."],
    offline: ["No veo tus corridas, pero aquí sigo.", "El servidor no contesta. ¿Me das una galletita mientras?"],
    Feliz: ["¡Qué buen día! Llevas {runs} corridas.", "Me encanta cuando todo sale bien.", "¿Otra corrida? ¡Vamos!"],
    Contento: ["Vamos bien hoy.", "{runs} corridas y contando.", "Una galletita me vendría perfecto."],
    Tranquilo: ["Todo tranquilo por aquí.", "Cuando quieras, empezamos algo.", "Acaríciame un rato."],
    Desanimado: ["Hoy cuesta un poco…", "Hubo {errors} errores. Ánimo, se arregla.", "Una galletita me levantaría el ánimo."],
    Triste: ["Hoy no fue nuestro día.", "Muchas paradas… ¿lo intentamos de nuevo?", "Necesito mimos."],
  };
  function say(text, hold = 6) {
    $("pet-bubble").textContent = text;
    petStage.sayUntil = nowS() + hold;
  }
  function chatter() {
    const mood = moodValue();
    const list = petStore.asleep ? PHRASES.asleep : !petData ? PHRASES.offline : PHRASES[moodBand(mood)[1]];
    const line = list[Math.floor(Math.random() * list.length)];
    say(line.replace("{runs}", petData?.runs ?? 0).replace("{errors}", petData?.errors ?? 0), 8);
  }
  let petLook = "";
  function renderMood() {
    const mood = moodValue();
    const [, label, color] = moodBand(mood);
    $("pet-mood-label").textContent = `${label} · ${mood}`;
    $("pet-mood-bar").style.width = `${Math.max(4, mood)}%`;
    $("pet-stage").style.setProperty("--m", color);
    document.querySelector(".mood-bar").style.setProperty("--m", color);
    const stats = [
      ["Corridas hoy", petData ? petData.runs : "—"],
      ["Paradas", petData ? petData.stopped : "—"],
      ["Errores", petData ? petData.errors : "—"],
      ["Galletitas", `${petStore.cookies}/${MAX_COOKIES}`],
    ];
    $("pet-stats").innerHTML = stats.map(([dt, dd]) => `<div><dt>${esc(dt)}</dt><dd>${esc(dd)}</dd></div>`).join("");
    $("pet-sleep").textContent = petStore.asleep ? "Despertar" : "Hacerlo dormir";
    // the look follows the mood (only when it changes, so gestures are not cut)
    const look = petStore.asleep ? "asleep" : label;
    if (look !== petLook) {
      petLook = look;
      if (petStore.asleep) { petEngine.setPermanentEmote(null); petEngine.setState("sleeping", true); }
      else {
        petEngine.setState(label === "Triste" ? "ratelimit" : "idle", true);
        setMood(petEngine, label === "Feliz" ? "happy" : label === "Desanimado" ? "annoyed" : null);
      }
      activate(petStage, 3);
    }
  }
  async function refreshPet() {
    try {
      const [summary, runs] = await Promise.all([fetchJson("/api/summary?since=today"), fetchJson("/api/runs")]);
      const since = summary.since ?? new Date().setHours(0, 0, 0, 0);
      const errors = (runs?.recent ?? []).filter((run) => run.state === "error" && (run.endedAt ?? 0) >= since).length;
      petData = { runs: summary.totals?.runs ?? 0, stopped: summary.totals?.stopped ?? 0, errors, live: summary.totals?.live ?? 0 };
    } catch {
      petData = null;
    }
    rollDay();
    renderMood();
  }

  function wake() {
    if (!petStore.asleep) return;
    petStore.asleep = false;
    saveStore(PET_KEY, petStore);
    renderMood();
    petEngine.triggerEmote("surprised", 1.2);
    say("¡Ya desperté!", 3);
  }
  $("pet-sleep").addEventListener("click", () => {
    byUser(petStage, 3);
    if (petStore.asleep) { wake(); return; }
    petStore.asleep = true;
    saveStore(PET_KEY, petStore);
    renderMood();
    Sound.play("sleep");
    say("Buenas noches…", 4);
  });
  petStage.canvas.addEventListener("click", () => { if (petStore.asleep) { byUser(petStage, 3); wake(); } });

  // petting: moving the pointer over Mochi
  let strokeDistance = 0, lastPointer = null, lastStroke = 0;
  petStage.canvas.addEventListener("pointermove", (event) => {
    const rect = petStage.canvas.getBoundingClientRect();
    petEngine.lookX = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width / 2), -1, 1);
    petEngine.lookY = clamp((event.clientY - rect.top - rect.height / 2) / (rect.height / 2), -1, 1);
    activate(petStage, 1.5);
    if (lastPointer) strokeDistance += Math.hypot(event.clientX - lastPointer[0], event.clientY - lastPointer[1]);
    lastPointer = [event.clientX, event.clientY];
    const t = nowS();
    if (strokeDistance > 260 && t - lastStroke > 1.4) {
      strokeDistance = 0;
      lastStroke = t;
      byUser(petStage, 2);
      if (petStore.asleep) { petEngine.anim("blush", [[0.7, 300, easeOut], [0, 900, easeInOut]]); return; }
      petEngine.triggerEmote(moodValue() >= 60 ? "love" : "happy", 1.6);
      if (petStore.pets < MAX_PET_CARE) { petStore.pets += 1; addCare(1.5); }
      if (Math.random() < 0.35) say(["Mmm, qué rico.", "¡Otra vez!", "Ahí, justo ahí."][Math.floor(Math.random() * 3)], 3);
      Sound.play("love");
    }
  });
  petStage.canvas.addEventListener("pointerleave", () => { lastPointer = null; strokeDistance = 0; petEngine.lookX = 0; petEngine.lookY = 0; });

  // feeding: drag the cookie onto Mochi (or press it with the keyboard)
  function feed() {
    rollDay();
    byUser(petStage, 4);
    if (petStore.asleep) wake();
    if (petStore.cookies >= MAX_COOKIES) {
      petEngine.triggerEmote("annoyed", 1);
      say("Ya comí suficiente hoy. ¡Mañana más!", 4);
      return;
    }
    petEngine.animateMorph(1, 300);
    petEngine.gulp();
    Sound.play("gulp");
    setTimeout(() => { petEngine.animateMorph(0); petEngine.triggerEmote("love", 1.8); }, 1400);
    petStore.cookies += 1;
    addCare(10);
    say(["¡Ñam! Gracias.", "¡Qué rica!", "Crujiente, como me gusta."][Math.floor(Math.random() * 3)], 4);
  }
  const cookie = $("pet-cookie");
  const stageEl = $("pet-stage");
  let drag = null;
  cookie.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    cookie.setPointerCapture(event.pointerId);
    const ghost = cookie.cloneNode(true);
    ghost.removeAttribute("id");
    ghost.classList.add("dragging");
    ghost.setAttribute("aria-hidden", "true");
    document.body.append(ghost);
    drag = { ghost, moved: false, over: false, x: event.clientX, y: event.clientY };
    moveGhost(event);
  });
  function moveGhost(event) {
    if (!drag) return;
    drag.ghost.style.left = `${event.clientX - 26}px`;
    drag.ghost.style.top = `${event.clientY - 26}px`;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) drag.moved = true;
    const rect = stageEl.getBoundingClientRect();
    const over = event.clientX > rect.left && event.clientX < rect.right && event.clientY > rect.top && event.clientY < rect.bottom;
    if (over !== drag.over) {
      drag.over = over;
      stageEl.classList.toggle("drop", over);
      // anticipation: Mochi turns into a box and opens its mouth
      if (over) { petEngine.animateMorph(1, 300); petEngine.slotHTarget = 0.2; } else { petEngine.slotHTarget = 0; petEngine.animateMorph(0); }
      activate(petStage, 3);
    }
    if (over) {
      const c = petStage.canvas.getBoundingClientRect();
      petEngine.lookX = clamp((event.clientX - c.left - c.width / 2) / (c.width / 2), -1, 1);
      petEngine.lookY = clamp((event.clientY - c.top - c.height / 2) / (c.height / 2), -1, 1);
    }
  }
  cookie.addEventListener("pointermove", moveGhost);
  const endDrag = (event) => {
    if (!drag) return;
    const { ghost, moved, over } = drag;
    drag = null;
    ghost.remove();
    stageEl.classList.remove("drop");
    if (over) { petEngine.slotHTarget = 0; feed(); }
    else if (!moved && event.type === "pointerup") feed();
  };
  cookie.addEventListener("pointerup", endDrag);
  cookie.addEventListener("pointercancel", endDrag);
  cookie.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); feed(); } });

  petStage.tick = (stage, dt, t) => {
    if (stage.sayUntil && t > stage.sayUntil) { stage.sayUntil = 0; $("pet-bubble").textContent = ""; }
    if (reduced()) return;
    stage.nextChat ??= t + 1.5;
    if (t > stage.nextChat) { stage.nextChat = t + 14 + Math.random() * 6; if (!stage.sayUntil) chatter(); }
    if (!petStore.asleep && moodValue() >= 80) {
      stage.nextProud ??= t + 6;
      if (t > stage.nextProud) { stage.nextProud = t + 8 + Math.random() * 4; stage.engine.triggerEmote("proud", 1.6); }
    }
    if (!petStore.asleep && petLook === "Tranquilo") {
      stage.nextYawn ??= t + 10;
      if (t > stage.nextYawn) { stage.nextYawn = t + 16 + Math.random() * 8; stage.engine.triggerEmote("yawn", 2); }
    }
  };
  rollDay();
  renderMood();
  if (reduced()) chatter();

  // live data: only while the tab is visible
  const pollVisible = () => { if (document.visibilityState === "visible") refreshLive(); };
  refreshLive();
  refreshPet();
  setInterval(pollVisible, 10000);
  setInterval(() => { if (document.visibilityState === "visible") refreshPet(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { refreshLive(); refreshPet(); } });

  // ================================================================ 10 efectos de la isla
  const LENS_URL = "http://localhost:4330/";
  const FX_KEY = "mochi-showcase-efectos";
  const FX_GROUPS = [
    { id: "isla", label: "Simular", param: "lens-isla", items: [["offer", "Anotación nueva"], ["water", "Tomar agua"], ["overview", "Trabajando"], ["question", "Te pregunta"], ["finished", "Terminó"], ["mockup", "Mockup listo"], ["error", "Error"], ["empty", "Nada corriendo"], ["searching", "Pedido enviado"], ["confused", "Mareado"]] },
    { id: "estado", label: "Estados", param: "lens-estado", items: Object.keys(STATES).map((id) => [id, STATES[id][0]]) },
    { id: "emote", label: "Emotes", param: "lens-emote", items: [["love", "Cariño"], ["happy", "Feliz"], ["proud", "Orgullo"], ["wink", "Guiño"], ["surprised", "Sorpresa"], ["yawn", "Bostezo"], ["annoyed", "Molesto"]] },
  ];
  const fxState = loadStore(FX_KEY, { group: "isla" });
  if (!FX_GROUPS.some((g) => g.id === fxState.group)) fxState.group = "isla";
  const renderFx = () => {
    const group = FX_GROUPS.find((g) => g.id === fxState.group);
    $("fx-grid").innerHTML = group.items.map(([key, label]) => {
      const url = `${LENS_URL}?${group.param}=${encodeURIComponent(key)}`;
      return `<figure class="fx"><div class="fx-frame"><iframe src="${url}" loading="lazy" title="${esc(label)}"></iframe></div><figcaption><strong>${esc(label)}</strong><a href="${url}" target="_blank" rel="noopener">abrir</a></figcaption></figure>`;
    }).join("");
  };
  // The lens renders at 1000px wide (the open island is 760px), so each tile scales it to its own width.
  const FX_FRAME_WIDTH = 1000;
  new ResizeObserver(() => {
    const tile = $("fx-grid").querySelector(".fx-frame");
    if (tile) $("fx-grid").style.setProperty("--fx-scale", String(tile.clientWidth / FX_FRAME_WIDTH));
  }).observe($("fx-grid"));
  radioGroup($("fx-tabs"), FX_GROUPS.map((g) => ({ id: g.id, label: `${g.label} · ${g.items.length}` })), () => fxState.group, (id) => { fxState.group = id; saveStore(FX_KEY, fxState); renderFx(); });
  renderFx();

  // ================================================================ 11 mochi premium
  const PREMIUM_KEY = "mochi-showcase-premium";
  const PREMIUM_KINDS = [{ id: "gradiente", label: "Gradiente vivo" }, { id: "iridiscente", label: "Iridiscente" }];
  const PREMIUM_PALETTES = [
    { id: "petopia", label: "Original", colors: ["#00001a", "#2962ff", "#40bcff", "#ff7773", "#43ed00"] },
    { id: "atardecer", label: "Atardecer", colors: ["#1a0610", "#7a1f5c", "#ff5e62", "#ff9966", "#ffd36e"] },
    { id: "menta", label: "Menta", colors: ["#03140f", "#0b6e4f", "#34d399", "#c6f432", "#e8fff4"] },
    { id: "lavanda", label: "Lavanda", colors: ["#0b0820", "#3b2a8c", "#a78bfa", "#f0abfc", "#fde2ff"] },
    { id: "noche", label: "Noche", colors: ["#000000", "#0f172a", "#1e3a8a", "#6366f1", "#e0e7ff"] },
  ];
  const PREMIUM_TUNING = { iridiscente: { u_exposure: 4.5, u_saturation: 6, u_bandSpread: 3, u_fringeFreq: 0.08 } };
  const PREMIUM_SPEEDS = [{ id: 0.4, label: "Calma" }, { id: 1, label: "Normal" }, { id: 1.8, label: "Viva" }];
  const PREMIUM_STYLES = [{ id: "suave", label: "Suave (velo oscuro)" }, { id: "intenso", label: "Intenso" }];
  const premiumState = loadStore(PREMIUM_KEY, { kind: "iridiscente", palette: "petopia", speed: 1, style: "suave" });
  const applyPremiumStyle = () => { document.querySelector(".premium-stage").dataset.style = premiumState.style; };
  const premiumMochi = makeStage($("premium-mochi"), { box: 0.74, cy: 0.56 });
  followPointer(premiumMochi);
  premiumMochi.engine.setState("idle", true);
  const premiumIslandMochi = makeStage($("premium-island-mochi"), { size: 52, box: 0.8, cy: 0.55 });
  premiumIslandMochi.engine.setState("finished", true);
  let premiumBackgrounds = [];
  const mountPremium = () => {
    premiumBackgrounds.forEach((background) => background?.destroy());
    premiumBackgrounds = [];
    if (!window.MochiPremium) { $("premium-note").textContent = "No cargó vendor/mochi-premium.js."; return; }
    for (const id of ["premium-bg", "premium-island-bg"]) {
      const old = $(id); const fresh = old.cloneNode(false); old.replaceWith(fresh);
      const background = window.MochiPremium.mount(fresh, premiumState.kind);
      if (!background) { $("premium-note").textContent = "Tu navegador no tiene WebGL2: el fondo premium no se puede mostrar."; continue; }
      if (premiumState.kind === "gradiente") background.setPalette(PREMIUM_PALETTES.find((p) => p.id === premiumState.palette)?.colors ?? PREMIUM_PALETTES[0].colors);
      // Petopia's values are made to sit under the white veil; on their own (Intenso) they look washed out.
      if (premiumState.style === "intenso") for (const [name, value] of Object.entries(PREMIUM_TUNING[premiumState.kind] ?? {})) background.set(name, value);
      if (premiumState.style === "suave" && premiumState.kind === "iridiscente") background.set("u_saturation", 1.8);
      background.setSpeed(premiumState.speed);
      premiumBackgrounds.push(background);
    }
    $("premium-palette-field").hidden = premiumState.kind !== "gradiente";
    document.querySelector(".premium-stage").dataset.kind = premiumState.kind;
    $("premium-note").textContent = "Shaders copiados con section-grab (consola) de petopia.framer.photos. Revisa su licencia antes de usarlos en producción.";
    saveStore(PREMIUM_KEY, premiumState);
  };
  radioGroup($("premium-kind"), PREMIUM_KINDS, () => premiumState.kind, (id) => { premiumState.kind = id; mountPremium(); activate(premiumMochi, 2); });
  radioGroup($("premium-palette"), PREMIUM_PALETTES.map((p) => ({ id: p.id, label: p.label })), () => premiumState.palette, (id) => {
    premiumState.palette = id;
    const colors = PREMIUM_PALETTES.find((p) => p.id === id).colors;
    premiumBackgrounds.forEach((background) => background.setPalette(colors));
    saveStore(PREMIUM_KEY, premiumState);
    premiumMochi.engine.setState("finished", true); activate(premiumMochi, 2);
    setTimeout(() => premiumMochi.engine.setState("idle", true), 1600);
  });
  document.querySelectorAll("#premium-palette button").forEach((button, i) => {
    const swatches = document.createElement("span"); swatches.className = "sw";
    swatches.innerHTML = PREMIUM_PALETTES[i].colors.slice(1).map((c) => `<b style="background:${c}"></b>`).join("");
    button.prepend(swatches);
  });
  radioGroup($("premium-speed"), PREMIUM_SPEEDS, () => premiumState.speed, (id) => { premiumState.speed = id; premiumBackgrounds.forEach((background) => background.setSpeed(id)); saveStore(PREMIUM_KEY, premiumState); });
  radioGroup($("premium-style"), PREMIUM_STYLES, () => premiumState.style, (id) => { premiumState.style = id; applyPremiumStyle(); mountPremium(); activate(premiumMochi, 2); });
  applyPremiumStyle();
  mountPremium();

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
