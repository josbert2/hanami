/*
 * MochiExtras: what Coucou's Swift engine has and the minified web bundle
 * (vendor/mochi-engine.js) does not. It wraps a BotEngine instead of rewriting it.
 *
 *   - Outfits on top of BotEngine.draw(), with the same geometry (vendor/mochi-outfits.js),
 *     enter/exit animation, spring lag for floppy parts and a rigid roll while wearing one
 *     (CoucouKit/BotEngine.swift: setOutfit, physDx/physDy, drawOutfitBehind/Front).
 *   - Dancing: the 112 BPM bounce and sway of BotEngine.applyDance(), happy eyes in calm states.
 *   - Upload: the box morph, open mouth, file swallow, chew and progress of
 *     design/animations/upload-sequence.html and UploadCanvasView.swift, played on the engine.
 *   - Greeting v2: grows from tiny, dips its eyes down and pops back, then waves
 *     (design/animations/greeting-v2.html, GreetingCanvasView.swift).
 *
 * Source: https://github.com/Louis-CFM/coucou (commit 20e1f8b). Code under MIT. The Mochi
 * character, its expressions and animations belong to Louis Raillé (LICENSE-ASSETS.md):
 * local, personal use only. Do not publish or redistribute.
 *
 * Use:
 *   const engine = new MochiEngine.BotEngine();
 *   MochiExtras.setOutfit(engine, "beanie");
 *   // every frame
 *   MochiExtras.update(engine, dt);           // instead of engine.update(dt)
 *   MochiExtras.draw(ctx, engine, w, h);      // instead of engine.draw(ctx, w, h)
 *   // or, if you draw the engine yourself:
 *   MochiExtras.drawOutfit(ctx, engine, "crown", w, h, "back");  // before engine.draw
 *   MochiExtras.drawOutfit(ctx, engine, "crown", w, h, "front"); // after engine.draw
 */
var MochiExtras = (() => {
  const { BotEngine } = window.MochiEngine;
  const proto = BotEngine.prototype;
  const Outfits = window.MochiOutfits;
  const now = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  const OUTFITS = [
    { id: "beanie", name: "Gorro de lana", color: "#4F8EF7" },
    { id: "santaHat", name: "Gorro navideño", color: "#E53935" },
    { id: "partyHat", name: "Gorro de fiesta", color: "#F15BAE" },
    { id: "crown", name: "Corona", color: "#FBBF24" },
    { id: "witchHat", name: "Sombrero de bruja", color: "#7C3AED" },
    { id: "sunglasses", name: "Lentes de sol", color: "#9CA3AF" },
    { id: "roundGlasses", name: "Lentes redondos", color: "#B7712A" },
    { id: "scarf", name: "Bufanda", color: "#EF4444" },
    { id: "pumpkin", name: "Calabaza", color: "#F97316" },
    { id: "bow", name: "Lazo", color: "#EC4899" },
  ];
  // Accessories that sit on the face follow the roll; hats drop in from above.
  const HATS = new Set(["beanie", "santaHat", "partyHat", "crown", "witchHat"]);

  const states = new WeakMap();
  function extra(engine) {
    let st = states.get(engine);
    if (!st) {
      st = {
        outfit: null, target: null, presence: 0, presenceTween: null,
        dancing: false, danceLevel: 0, notes: [], nextNote: 0,
        physDx: 0, physDy: 0, physVx: 0, physVy: 0, prevYaw: engine.yaw, prevOy: engine.oy, prevRoll: engine.roll,
        timeline: null, upload: null, onEvent: null,
      };
      states.set(engine, st);
    }
    return st;
  }
  const emitEvent = (engine, name) => extra(engine).onEvent?.(name);

  // ---------- outfit ----------
  function tweenPresence(st, to, ms, done) { st.presenceTween = { from: st.presence, to, t0: now(), dur: ms / 1000, done }; }
  function setOutfit(engine, id, { animated = true } = {}) {
    const st = extra(engine);
    const next = id && Outfits.OUTFITS[id] ? id : null;
    if (next === st.target) return;
    st.target = next;
    if (!animated) { st.outfit = next; st.presence = next ? 1 : 0; st.presenceTween = null; return; }
    const enter = () => { st.outfit = next; st.presence = 0; tweenPresence(st, 1, 350, () => engine.squash()); };
    if (!next) tweenPresence(st, 0, 180, () => { st.outfit = null; });
    else if (!st.outfit) enter();
    else tweenPresence(st, 0, 180, enter);
  }
  const outfitOf = (engine) => extra(engine).target;

  // ---------- dancing ----------
  function setDancing(engine, on) { extra(engine).dancing = Boolean(on); }

  // ---------- timelines (advance with update(), so they pause when the page stops drawing) ----------
  function runTimeline(engine, steps, length) {
    const st = extra(engine);
    st.timeline = { t: 0, steps: steps.slice().sort((a, b) => a[0] - b[0]), index: 0, length };
  }

  function playUpload(engine) {
    const st = extra(engine);
    st.upload = { t: 0, length: 4.4 };
    engine.resetMorph();
    runTimeline(engine, [
      [0.0, () => { engine.animateMorph(1, 380); engine.slotHTarget = 0.2; emitEvent(engine, "attach"); }],
      [0.62, () => { engine.slotHTarget = 0.42; engine.anim("oy", [[-0.12, 90, ease.out], [0, 160, ease.back]]); emitEvent(engine, "blip"); }],
      [1.0, () => { engine.gulp(); }],
      [1.46, () => emitEvent(engine, "gulp")],
      [2.3, () => engine.animateMorph(0, 420)],
      [2.7, () => emitEvent(engine, "tick")],
      [3.6, () => { engine.emit("spark", 4); engine.triggerEmote("happy", 1.2); emitEvent(engine, "approve"); }],
    ], 4.4);
  }

  function playGreeting(engine) {
    const st = extra(engine);
    st.upload = null;
    engine.sx = 0.18; engine.sy = 0.18;
    engine.anim("sx", [[1, 450, ease.back]]);
    engine.anim("sy", [[1, 450, ease.back]]);
    runTimeline(engine, [
      [0.0, () => emitEvent(engine, "greeting")],
      [0.6, () => { engine.eyeOverride = "happy"; engine.eyeOverrideUntil = now() + 0.22; }],
      // dip: the eyes roll down out of the body and pop back
      [1.25, () => {
        engine.anim("pitch", [[-1.75, 150, ease.out], [0, 170, ease.back]]);
        engine.anim("sy", [[0.9, 150, ease.out], [1, 200, ease.back]]);
        engine.anim("sx", [[1.08, 150, ease.out], [1, 200, ease.back]]);
      }],
      [1.5, () => { engine.lookX = 0.55; engine.lookY = -0.45; engine.greet(); }],
      [3.4, () => { engine.lookX = 0; engine.lookY = 0; }],
    ], 3.6);
  }

  // ---------- update ----------
  function update(engine, dt) {
    const st = extra(engine);
    engine.update(dt);
    const t = now();

    if (st.presenceTween) {
      const tw = st.presenceTween;
      const k = clamp((t - tw.t0) / tw.dur, 0, 1);
      st.presence = lerp(tw.from, tw.to, ease.inOut(k));
      if (k >= 1) { st.presenceTween = null; tw.done?.(); }
    }

    const target = st.dancing ? 1 : 0;
    st.danceLevel = st.danceLevel < target ? Math.min(target, st.danceLevel + dt / 0.3) : Math.max(target, st.danceLevel - dt / 0.5);
    if (st.dancing && st.danceLevel > 0.15 && !engine.isMini && (engine.state === "idle" || engine.state === "finished")) {
      engine.eyeOverride = "happy";
      engine.eyeOverrideUntil = t + 0.12;
    }
    if (st.danceLevel > 0.5 && t > st.nextNote) {
      st.notes.push({ x: (Math.random() - 0.5) * 1.4, age: 0, life: 1.6, vx: (Math.random() - 0.5) * 0.3, kind: Math.random() < 0.5 ? 1 : 2 });
      st.nextNote = t + 60 / 112 * 2;
    }
    for (const note of st.notes) note.age += dt;
    st.notes = st.notes.filter((note) => note.age < note.life);

    // spring lag for pompoms, hat tips and the scarf end
    if (dt > 0) {
      const yawVel = (engine.yaw - st.prevYaw) / dt, oyVel = (engine.oy - st.prevOy) / dt, rollVel = (engine.roll - st.prevRoll) / dt;
      st.prevYaw = engine.yaw; st.prevOy = engine.oy; st.prevRoll = engine.roll;
      const centrifugal = st.outfit && st.presence > 0.05 ? rollVel * 0.18 : 0;
      const tDx = clamp(-yawVel * 0.35 - engine.tilt * 2 + centrifugal, -1, 1);
      const tDy = clamp(oyVel * 0.5, -1, 1);
      const step = Math.min(dt, 1 / 30);
      st.physVx += (60 * (tDx - st.physDx) - 9 * st.physVx) * step;
      st.physVy += (60 * (tDy - st.physDy) - 9 * st.physVy) * step;
      st.physDx = clamp(st.physDx + st.physVx * step, -1.5, 1.5);
      st.physDy = clamp(st.physDy + st.physVy * step, -1.5, 1.5);
    }

    if (st.timeline) {
      const tl = st.timeline;
      tl.t += dt;
      while (tl.index < tl.steps.length && tl.steps[tl.index][0] <= tl.t) tl.steps[tl.index++][1]();
      if (tl.t >= tl.length) st.timeline = null;
    }
    if (st.upload) {
      st.upload.t += dt;
      if (st.upload.t >= st.upload.length) st.upload = null;
    }
  }

  // ---------- draw ----------
  function frame(engine, w, h) {
    const s = w * 0.3;
    return { s, rx: s * 1.14, ry: s * 0.88, d: w / 2 + engine.ox * s, l: h / 2 + engine.particleOverhang / 2 + engine.oy * s + s * 0.06 };
  }

  function pumpkinBody(t, path, R, rx, ry) {
    const st = extra(this);
    proto.drawBody.call(this, t, path, R, rx, ry);
    const alpha = clamp(st.presence * 2.5, 0, 1) * (1 - this.morph);
    if (alpha < 0.01) return;
    const [top, bottom] = Outfits.OUTFITS.pumpkin.bodyColors;
    t.save();
    t.globalAlpha = alpha;
    const g = t.createLinearGradient(rx * 0.7, -ry * 0.85, -rx * 0.8, ry * 0.9);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    t.fillStyle = g; t.fill(path);
    const shade = t.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.25);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(0.6, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,0.2)");
    t.fillStyle = shade; t.fill(path);
    const shine = t.createRadialGradient(rx * 0.34, -ry * 0.46, 0, rx * 0.34, -ry * 0.46, R * 0.42);
    shine.addColorStop(0, "rgba(255,255,255,0.45)"); shine.addColorStop(1, "rgba(255,255,255,0)");
    t.fillStyle = shine; t.fill(path);
    t.restore();
  }

  // Draws one outfit layer in the engine's body frame. `layer` is "back" (call before
  // engine.draw) or "front" (after). Works on any BotEngine, extras or not.
  function drawOutfit(ctx, engine, outfit, w, h, layer = "front", presence = 1) {
    if (!outfit || !Outfits.OUTFITS[outfit] || engine.isMini) return;
    const morphFade = 1 - clamp((engine.morph - 0.3) / 0.2, 0, 1);
    const alpha = morphFade * clamp(presence * 2.5, 0, 1);
    if (alpha < 0.005) return;
    const st = states.get(engine);
    const { s, rx, ry, d, l } = frame(engine, w, h);
    const H = Outfits.head(w, { yaw: engine.yaw, pitch: engine.pitch, phys: st ? { dx: st.physDx, dy: st.physDy } : { dx: 0, dy: 0 } });
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(d, l);
    if (engine.tilt) ctx.rotate(engine.tilt);
    ctx.scale(engine.sx, engine.sy);
    if (HATS.has(outfit)) {
      const p = ease.back(clamp(presence, 0, 1));
      ctx.translate(0, -(1 - p) * ry);
      const k = 0.85 + 0.15 * p;
      ctx.scale(k, k);
    }
    if (layer === "back") Outfits.drawBack(ctx, H, outfit);
    else Outfits.drawFront(ctx, H, engine.bodyPath(rx, ry, s), outfit);
    ctx.restore();
  }

  function drawNotes(ctx, st, s, d, l) {
    for (const note of st.notes) {
      const k = note.age / note.life;
      const a = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      const x = d + (note.x + note.vx * note.age + Math.sin(note.age * 5) * 0.08) * s * 1.2;
      const y = l - s * 0.9 - note.age * s * 0.7;
      const r = s * 0.09;
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.fillStyle = "#C6B8FF"; ctx.strokeStyle = "#C6B8FF"; ctx.lineWidth = Math.max(1, r * 0.35); ctx.lineCap = "round";
      ctx.translate(x, y); ctx.rotate(Math.sin(note.age * 4) * 0.2);
      const heads = note.kind === 2 ? [[-r * 1.4, 0], [r * 1.4, -r * 0.5]] : [[0, 0]];
      for (const [hx, hy] of heads) {
        ctx.beginPath(); ctx.ellipse(hx, hy, r, r * 0.75, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(hx + r * 0.85, hy); ctx.lineTo(hx + r * 0.85, hy - r * 3); ctx.stroke();
      }
      if (note.kind === 2) { ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 3); ctx.lineTo(r * 2.25, -r * 3.5); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawDoc(ctx, x, y, w, h) {
    const fold = Math.min(w, h) * 0.24;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = w * 0.25; ctx.shadowOffsetY = w * 0.08;
    ctx.fillStyle = "#F4F4F6";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w - fold, y); ctx.lineTo(x + w, y + fold); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#D5D6DB"; ctx.beginPath(); ctx.moveTo(x + w - fold, y); ctx.lineTo(x + w - fold, y + fold); ctx.lineTo(x + w, y + fold); ctx.fill();
    ctx.fillStyle = "#3B82F6"; ctx.fillRect(x + w * 0.18, y + h * 0.58, w * 0.64, h * 0.16);
    ctx.restore();
  }

  // The file falling into the open mouth, then a progress pill and a check under Mochi.
  function drawUpload(ctx, engine, st, w, h) {
    const up = st.upload; if (!up) return;
    const t = up.t;
    const { s, d, l, ry } = frame(engine, w, h);
    const m = clamp(engine.morph, 0, 1);
    if (t < 1.46) {
      const fall = ease.inOut(seg(t, 0.05, 1.0));
      const suck = seg(t, 1.0, 1.46);
      const boxTop = -s * (0.88 + 0.06 * m), mouthTop = boxTop + s * 0.08 * m;
      const fw = s * 0.5 * lerp(1, 0.55, ease.in(suck)), fh = s * 0.62 * lerp(1, 0.55, ease.in(suck));
      const fy = lerp(-s * 2.1, mouthTop - fh * 0.15, fall) + suck * fh * 1.1;
      ctx.save();
      ctx.translate(d, l);
      if (engine.tilt) ctx.rotate(engine.tilt);
      ctx.beginPath(); ctx.rect(-w, -h * 2, w * 2, h * 2 + (mouthTop + engine.slotH * s * m * 0.5) * engine.sy); ctx.clip();
      ctx.globalAlpha = 0.95;
      drawDoc(ctx, -fw / 2 + Math.sin(t * 7) * s * 0.03 * (1 - fall), fy - fh / 2, fw, fh);
      ctx.restore();
    }
    const barIn = seg(t, 2.35, 2.55) * (1 - seg(t, 4.1, 4.4));
    if (barIn > 0) {
      const p = t < 2.6 ? 0 : t < 3.6 ? (seg(t, 2.6, 3.6) < 0.4 ? 0.6 * ease.out(seg(t, 2.6, 3.6) / 0.4) : 0.6 + 0.4 * ease.inOut((seg(t, 2.6, 3.6) - 0.4) / 0.6)) : 1;
      const bw = s * 1.9, bh = Math.max(3, s * 0.08), bx = d - bw / 2, by = l + ry * engine.sy + s * 0.32;
      ctx.save();
      ctx.globalAlpha = barIn;
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, bh / 2); ctx.fill();
      ctx.fillStyle = "#34D399";
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * p), bh, bh / 2); ctx.fill();
      if (t > 3.6) {
        const k = ease.back(seg(t, 3.6, 3.85)), r = s * 0.13;
        ctx.translate(bx + bw + r * 1.6, by + bh / 2); ctx.scale(k, k);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#07130E"; ctx.lineWidth = r * 0.28; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(-r * 0.45, 0); ctx.lineTo(-r * 0.12, r * 0.33); ctx.lineTo(r * 0.48, -r * 0.33); ctx.stroke();
      }
      ctx.restore();
    }
  }

  const noop = () => {};

  // Full composite: dance transform, outfit back, engine body, outfit front, badge and particles on top.
  function draw(ctx, engine, w, h) {
    const st = extra(engine);
    const { s, d, l } = frame(engine, w, h);
    ctx.save();
    if (st.danceLevel > 0.001) {
      const lv = st.danceLevel;
      const px = d, py = l + s * 0.88;
      const beat = now() * 112 / 60;
      const hop = Math.abs(Math.sin(Math.PI * beat)), land = Math.pow(1 - hop, 6);
      ctx.translate(px + 0.08 * s * Math.sin(Math.PI * beat) * lv, py - 0.2 * s * hop * lv);
      ctx.rotate(0.1 * Math.sin(Math.PI * beat) * lv);
      ctx.scale(1 + 0.045 * land * lv, 1 - 0.06 * land * lv);
      ctx.translate(-px, -py);
    }
    const outfit = st.outfit;
    const wearing = outfit && st.presence > 0.005 && !engine.isMini;
    if (!wearing) {
      if (engine.drawBody !== proto.drawBody) delete engine.drawBody;
      engine.draw(ctx, w, h);
    } else {
      if (outfit === "pumpkin") engine.drawBody = pumpkinBody; else delete engine.drawBody;
      const roll = engine.roll;
      const rigid = st.presence > 0.05 && Math.abs(roll) > 0.001;
      ctx.save();
      if (rigid) { ctx.translate(d, l); ctx.rotate(roll); ctx.translate(-d, -l); engine.roll = 0; }
      drawOutfit(ctx, engine, outfit, w, h, "back", st.presence);
      engine.drawBadge = noop; engine.drawParticles = noop;
      try { engine.draw(ctx, w, h); } finally { delete engine.drawBadge; delete engine.drawParticles; }
      drawOutfit(ctx, engine, outfit, w, h, "front", st.presence);
      ctx.restore();
      engine.roll = roll;
      if (engine.badge && engine.badgeS > 0.01 && engine.morph < 0.25) proto.drawBadge.call(engine, ctx, engine.badge, s, d, l);
      proto.drawParticles.call(engine, ctx, s, d, l);
    }
    drawUpload(ctx, engine, st, w, h);
    ctx.restore();
    if (st.notes.length) drawNotes(ctx, st, s, d, l);
  }

  const isBusy = (engine) => {
    const st = states.get(engine);
    return Boolean(st && (st.timeline || st.upload || st.presenceTween || st.danceLevel > 0 || st.notes.length));
  };
  const on = (engine, fn) => { extra(engine).onEvent = fn; };

  return { OUTFITS, setOutfit, outfitOf, setDancing, playUpload, playGreeting, update, draw, drawOutfit, isBusy, on };
})();
