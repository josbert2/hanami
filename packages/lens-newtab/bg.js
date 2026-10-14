// Fondos animados del modo ausente (AFK) de Workspaces, portados de packages/workspaces/ui/afk-3d.js: el mismo
// shader (líquido, blur, malla, aurora boreal, ondas, bokeh) y las mismas paletas, pero en WebGL a pelo, sin three.js.
// Se dibuja a media resolución y ~30 fps, se pausa con la pestaña oculta y con movimiento reducido queda quieto.
"use strict";
(() => {
  const PALETTES = {
    aurora: { label: "Aurora", c: ["#0b0d1a", "#3b5bdb", "#9b6bff", "#ff7ab6", "#5ee6d0"], stars: 0 },
    oceano: { label: "Océano", c: ["#06121c", "#0e4d92", "#1fa2c9", "#7fe3f0", "#2b6cb0"], stars: 0 },
    brasa: { label: "Brasa", c: ["#140807", "#a3434f", "#e0784f", "#f4c27a", "#6b2140"], stars: 0 },
    lima: { label: "Lima", c: ["#0b0e08", "#2e4a12", "#6f9a1a", "#c6f432", "#1f3d2b"], stars: 0 },
    noche: { label: "Noche", c: ["#03040a", "#0d1433", "#1d2a5c", "#0b2a3f", "#6f86d6"], stars: 1 },
    sakura: { label: "Sakura", c: ["#140810", "#6b2d5c", "#d9658f", "#ffc2d4", "#8e3b5b"], stars: 0 },
    bosque: { label: "Bosque", c: ["#050d08", "#14532d", "#2f855a", "#9ae6b4", "#1c4532"], stars: 0 },
    duna: { label: "Duna", c: ["#160d07", "#7a4a2a", "#c97f4a", "#f6dcb8", "#e3a46f"], stars: 0 },
    grafito: { label: "Grafito", c: ["#0e0e0f", "#262628", "#3a3a3e", "#8a8d93", "#55575c"], stars: 0 },
    neon: { label: "Neón", c: ["#05030c", "#0077ff", "#ff2bd6", "#00e5ff", "#c6f432"], stars: 0 },
  };
  const MODES = { liquid: 0, blur: 1, mesh: 2, aurora: 3, waves: 4, bokeh: 5 };
  const FRAGMENT = `precision highp float;

      varying vec2 vUv;
      uniform float uTime, uAspect, uSpeed, uStars, uMode, uPrev, uFade, uGrain;
      uniform vec2 uRes, uMouse;
      uniform vec3 uC0, uC1, uC2, uC3, uC4;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      // Six kinds of background over the same palette: uC0 is the dark base, uC1..uC4 the colors.
      vec3 liquid(vec2 p, float t) {
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3.5 * q + vec2(1.7, 9.2) + 1.2 * t), fbm(p + 3.5 * q + vec2(8.3, 2.8) - 0.9 * t));
        float f = fbm(p + 3.0 * r);
        vec3 col = uC0;
        col = mix(col, uC1, smoothstep(0.25, 0.85, f));
        col = mix(col, uC2, smoothstep(0.35, 1.05, length(q)) * 0.85);
        col = mix(col, uC3, smoothstep(0.55, 0.95, r.x) * 0.7);
        col = mix(col, uC4, pow(smoothstep(0.45, 0.9, f * r.y * 1.6), 2.0) * 0.55);
        float fold = smoothstep(0.0, 0.04, abs(fract(f * 3.0 + t * 2.0) - 0.5) - 0.44);
        return col + (1.0 - fold) * 0.035;
      }
      // Big soft orbs drifting on slow loops, one of them follows the mouse: the classic blurred gradient.
      vec3 orb(vec3 col, vec3 tint, vec2 p, vec2 center, float radius, float amount) {
        vec2 d = p - center;
        return mix(col, tint, exp(-dot(d, d) / (radius * radius)) * amount);
      }
      vec3 blurry(vec2 p, vec2 m, float t) {
        float a = uAspect;
        vec3 col = mix(uC0, uC1, 0.25);
        col = orb(col, uC1, p, vec2(sin(t * 3.1) * a * 0.7, cos(t * 2.3) * 0.6), 1.05, 0.9);
        col = orb(col, uC2, p, vec2(cos(t * 2.6 + 1.0) * a * 0.75, sin(t * 3.4 + 2.0) * 0.7), 0.95, 0.85);
        col = orb(col, uC3, p, vec2(sin(t * 2.0 + 4.0) * a * 0.6, cos(t * 2.8 + 1.5) * 0.65), 0.8, 0.75);
        col = orb(col, uC4, p, vec2(cos(t * 3.7 + 3.0) * a * 0.8, sin(t * 1.9 + 5.0) * 0.55), 0.7, 0.7);
        return orb(col, uC3, p, m, 0.55, 0.45);
      }
      // Mesh gradient: five color points drifting slowly, blended by distance, like a design tool's mesh.
      vec3 meshPoint(vec3 sum, inout float total, vec2 uv, vec2 point, vec3 tint) {
        vec2 d = uv - point;
        float w = 1.0 / pow(dot(d, d) + 0.02, 1.6);
        total += w;
        return sum + tint * w;
      }
      vec3 mesh(vec2 uv, vec2 m, float t) {
        vec2 q = uv + 0.03 * vec2(sin(uv.y * 5.0 + t * 5.0), cos(uv.x * 4.0 - t * 4.0));
        float total = 0.0;
        vec3 sum = vec3(0.0);
        sum = meshPoint(sum, total, q, vec2(0.08 + 0.06 * sin(t * 3.0), 0.92), mix(uC3, vec3(1.0), 0.12));
        sum = meshPoint(sum, total, q, vec2(0.92, 0.88 + 0.05 * cos(t * 2.4)), uC2);
        sum = meshPoint(sum, total, q, vec2(0.12, 0.1 + 0.05 * cos(t * 2.0)), mix(uC4, uC3, 0.35));
        sum = meshPoint(sum, total, q, vec2(0.9 + 0.05 * sin(t * 2.7), 0.12), mix(uC1, uC2, 0.35));
        sum = meshPoint(sum, total, q, vec2(0.5 + 0.2 * sin(t * 1.6), 0.5 + 0.15 * cos(t * 1.9)), mix(uC2, uC3, 0.5));
        sum = meshPoint(sum, total, q, m, mix(uC3, vec3(1.0), 0.2));
        return mix(sum / total, uC0, 0.12);
      }
      // Northern lights: three curtains of rays over a night sky.
      vec3 aurora(vec2 uv, vec2 p, float t) {
        vec3 col = mix(mix(uC0, uC1, 0.45), uC0, smoothstep(0.0, 0.8, uv.y));
        for (int i = 0; i < 3; i++) {
          float layer = float(i);
          float x = p.x * 0.7 + layer * 1.3;
          float n = fbm(vec2(x * 2.6, t * 1.6 + layer * 3.0));
          float base = 0.3 + n * 0.36 + layer * 0.06;
          float h = uv.y - base;
          float band = smoothstep(-0.02, 0.06, h) * exp(-max(h, 0.0) * (5.0 - layer));
          float rays = 0.4 + 0.6 * pow(noise(vec2(x * 14.0 + t * 3.0, layer)), 2.0);
          vec3 tint = layer < 0.5 ? mix(uC3, vec3(0.3, 1.0, 0.65), 0.6) : layer < 1.5 ? mix(uC2, vec3(0.25, 0.9, 1.0), 0.55) : uC4;
          col += tint * band * rays * 1.25;
        }
        return col + mix(uC2, vec3(0.3, 0.9, 0.8), 0.3) * 0.4 * exp(-uv.y * 4.0);
      }
      // Stacked waves with a glossy edge, pushed by the mouse.
      vec3 waves(vec2 uv, vec2 p, vec2 m, float t) {
        vec3 col = mix(uC0, uC1, 0.2 + uv.y * 0.3);
        for (int i = 0; i < 6; i++) {
          float k = float(i);
          float y = 0.7 - k * 0.1 + 0.05 * sin(p.x * 1.3 + t * 6.0 + k * 1.7) + 0.025 * sin(p.x * 2.9 - t * 4.0 + k);
          y += 0.05 * exp(-dot(p - m, p - m) * 2.0);
          float d = uv.y - y;
          vec3 tint = mod(k, 4.0) < 0.5 ? uC2 : mod(k, 4.0) < 1.5 ? uC3 : mod(k, 4.0) < 2.5 ? uC4 : uC1;
          col = mix(col, mix(tint, uC0, 0.35 + k * 0.07), smoothstep(0.006, -0.006, d) * 0.9);
          col += exp(-d * d * 22000.0) * 0.22;
        }
        return col;
      }
      // Out-of-focus lights floating up over a soft blur.
      vec3 bokeh(vec2 p, vec2 m, float t) {
        vec3 col = mix(uC0, blurry(p, m, t), 0.62);
        for (int i = 0; i < 40; i++) {
          float k = float(i);
          float speed = 0.5 + hash(vec2(k, 2.0));
          vec2 center = vec2((hash(vec2(k, 1.0)) * 2.0 - 1.0) * uAspect * 1.15, mod(hash(vec2(k, 3.0)) * 2.8 + t * 1.2 * speed, 2.8) - 1.4);
          float size = hash(vec2(k, 4.0));
          float radius = 0.04 + 0.22 * size * size;
          float d = length(p - center);
          float disc = smoothstep(radius, radius * 0.25, d);
          float ring = smoothstep(radius * 0.18, 0.0, abs(d - radius * 0.82)) * 0.5;
          vec3 tint = hash(vec2(k, 5.0)) < 0.33 ? uC2 : hash(vec2(k, 5.0)) < 0.66 ? uC3 : uC4;
          float clockZone = smoothstep(0.75, 0.95, center.y) * smoothstep(0.6, 0.35, abs(center.x));
          col += mix(tint, vec3(1.0), 0.35) * (disc * 0.6 + ring * 0.25) * (0.7 + 0.3 * sin(t * 8.0 + k)) * (1.0 - clockZone * 0.8);
        }
        return col;
      }
      vec3 backgroundFor(float mode, vec2 uv, vec2 p, vec2 m, vec2 muv, float t) {
        if (mode < 0.5) return liquid(p, t);
        if (mode < 1.5) return blurry(p, m, t);
        if (mode < 2.5) return mesh(uv, muv, t);
        if (mode < 3.5) return aurora(uv, p, t);
        if (mode < 4.5) return waves(uv, p, m, t);
        return bokeh(p, m, t);
      }
      void main() {
        vec2 uv = vUv;
        vec2 p = (uv - 0.5) * vec2(uAspect, 1.0) * 2.2;
        vec2 m = (uMouse - 0.5) * vec2(uAspect, 1.0) * 2.2;
        float md = length(p - m);
        if (uMode < 0.5) p += (p - m) * 0.22 * exp(-md * md * 1.4);
        float t = uTime * 0.05 * uSpeed;
        vec3 col = backgroundFor(uMode, uv, p, m, uMouse, t);
        if (uFade < 1.0) col = mix(backgroundFor(uPrev, uv, p, m, uMouse, t), col, smoothstep(0.0, 1.0, uFade));
        float vig = smoothstep(1.4, 0.2, length((uv - vec2(0.5, 0.45)) * vec2(uAspect * 0.75, 1.0)));
        float vigFloor = uMode > 1.5 && uMode < 2.5 ? 0.96 : 0.55;
        col *= mix(vigFloor, 1.05, vig);
        if (uStars > 0.0) {
          vec2 g = uv * vec2(uAspect, 1.0) * 55.0; vec2 id = floor(g); float h = hash(id);
          vec2 offset = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
          float d = length(fract(g) - 0.5 - offset * 0.6);
          float clockZone = smoothstep(0.62, 0.72, uv.y) * smoothstep(0.24, 0.14, abs(uv.x - 0.5));
          float s = step(0.972, h) * (smoothstep(0.06, 0.0, d) + smoothstep(0.2, 0.0, d) * 0.12) * (0.55 + 0.45 * sin(uTime * 1.6 + h * 40.0)) * (1.0 - clockZone);
          col += s * uStars * 1.1;
        }
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col += (hash(uv * uRes + fract(uTime) * 100.0) - 0.5) * (0.01 + uGrain * 0.1) * (0.35 + luma);
        gl_FragColor = vec4(col, 1.0);
      }`;
  const VERTEX = "attribute vec2 aPos; varying vec2 vUv; void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const SCALE = 0.5;
  const FRAME_MS = 33;
  let canvas = null, gl = null, program = null, uniforms = {}, raf = 0, mode = "none", palette = "aurora";
  let elapsed = 0, last = 0, mouse = [0.5, 0.5], smooth = [0.5, 0.5];

  const hex = (h) => [0, 2, 4].map((o) => parseInt(h.slice(1 + o, 3 + o), 16) / 255);
  const compile = (type, text) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const setup = () => {
    canvas = document.createElement("canvas");
    canvas.className = "bg-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) throw new Error("Sin WebGL");
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const name of ["uTime", "uAspect", "uSpeed", "uStars", "uMode", "uPrev", "uFade", "uGrain", "uRes", "uMouse", "uC0", "uC1", "uC2", "uC3", "uC4"]) uniforms[name] = gl.getUniformLocation(program, name);
    addEventListener("resize", resize);
    addEventListener("pointermove", (e) => { mouse = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; });
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    reduced.addEventListener?.("change", () => { stop(); start(); });
  };
  const resize = () => {
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
    canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  };
  const applyPalette = () => {
    const p = PALETTES[palette] ?? PALETTES.aurora;
    p.c.forEach((c, i) => gl.uniform3fv(uniforms[`uC${i}`], hex(c)));
    gl.uniform1f(uniforms.uStars, p.stars);
  };
  const draw = () => {
    if (!gl || mode === "none") return;
    smooth = [smooth[0] + (mouse[0] - smooth[0]) * 0.05, smooth[1] + (mouse[1] - smooth[1]) * 0.05];
    gl.uniform1f(uniforms.uTime, elapsed);
    gl.uniform1f(uniforms.uAspect, canvas.width / canvas.height);
    gl.uniform1f(uniforms.uSpeed, 1);
    gl.uniform1f(uniforms.uMode, MODES[mode]);
    gl.uniform1f(uniforms.uPrev, MODES[mode]);
    gl.uniform1f(uniforms.uFade, 1);
    gl.uniform1f(uniforms.uGrain, 0.2);
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uMouse, smooth[0], smooth[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const loop = (time) => {
    raf = requestAnimationFrame(loop);
    if (time - last < FRAME_MS) return;
    elapsed += Math.min(0.1, (time - (last || time)) / 1000);
    last = time;
    draw();
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
  const start = () => {
    if (mode === "none" || document.hidden || raf) return;
    if (reduced.matches) { draw(); return; } // quieto: un solo cuadro
    raf = requestAnimationFrame(loop);
  };
  // Glyph Ember (glyph-ember.js) va en su propio canvas 2D: a media calidad, 30 fps y sin responder al mouse.
  let glyphCanvas = null, glyph = null;
  const setGlyph = (options) => {
    stop(); if (canvas) canvas.hidden = true;
    const engine = window.GlyphEmber;
    if (!engine) return false;
    const look = { ...(engine.PRESETS[options?.preset] ?? engine.PRESETS.spirit), interactive: false, quality: 0.6, fps: 30, still: Boolean(options?.still) };
    if (!glyphCanvas) {
      glyphCanvas = document.createElement("canvas");
      glyphCanvas.className = "bg-canvas";
      glyphCanvas.setAttribute("aria-hidden", "true");
      document.body.prepend(glyphCanvas);
    }
    glyphCanvas.hidden = false;
    if (glyph) glyph.set({ ...engine.BASE, ...look });
    else glyph = engine.crear(glyphCanvas, look);
    return true;
  };
  const hideGlyph = () => { glyph?.destroy(); glyph = null; glyphCanvas?.remove(); glyphCanvas = null; };
  const set = (nextMode, nextPalette, glyphOptions) => {
    if (nextMode === "glyph") {
      const shown = setGlyph(glyphOptions);
      mode = "none";
      document.documentElement.dataset.bg = shown ? "glyph" : "none";
      return;
    }
    hideGlyph();
    mode = MODES[nextMode] === undefined ? "none" : nextMode;
    palette = PALETTES[nextPalette] ? nextPalette : "aurora";
    document.documentElement.dataset.bg = mode;
    if (mode === "none") { stop(); if (canvas) canvas.hidden = true; return; }
    try {
      if (!canvas) setup();
      canvas.hidden = false;
      applyPalette();
      resize();
      stop();
      start();
    } catch {
      mode = "none";
      document.documentElement.dataset.bg = "none";
      if (canvas) canvas.hidden = true;
    }
  };
  window.LensBackground = { set, palettes: PALETTES };
})();
