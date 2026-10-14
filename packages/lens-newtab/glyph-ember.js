// Glyph Ember: fuego ASCII (y aurora, sonar, matrix, plasma y olas) en un canvas 2D, sin dependencias.
// GlyphEmber.crear(canvas, opciones) devuelve { set, stoke, reiniciar, destroy }. Con `still: true` (o movimiento
// reducido) dibuja un solo cuadro quieto.
"use strict";
(() => {
  // ═════════════════ opciones (mismas props que el componente) ═════════════════
  const CHARSETS = {
    dense: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    classic: " .:-=+*#%@",
    blocks: " ░▒▓█",
    digits: " 1723450689",
    letters: " ilcjrtfxzvunsoeaqpdbkhgymwMWBQ",
    minimal: " .·:+*",
  };
  const FUENTES = {
    system: 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
    courier: '"Courier New", Courier, monospace',
    dejavu: '"DejaVu Sans Mono", monospace',
  };
  const BASE = {
    mode: "auto", charset: "dense", fontFamily: "system", body: "#7B3DFF", core: "#FF7AD9", background: "#0A0A0A",
    glyphSize: 11, spacing: 1, height: 0.45, fuel: 1, turbulence: 0.6, wind: 0.15, flicker: 0.5, sparks: 0.5, smoke: 0.35,
    pulse: 0, speed: 1, glow: 0.35, intensity: 1, quality: 1, fps: 60, motion: "smooth", effect: "fire", still: false,
    snuffRadius: 70, snuffStrength: 0.8, stokeStrength: 1, snuff: true, clickStoke: true, interactive: true, paused: false,
  };
  // Spirit y Plasma salen del original; el resto son aproximaciones.
  const PRESETS = {
    spirit: {},
    ember: { body: "#FF4A1C", core: "#FFC56B" },
    plasma: { body: "#2E5BFF", core: "#7FF6FF" },
    pixel: { body: "#FF3D3D", core: "#FFE45C", charset: "blocks", glyphSize: 14, flicker: 0.3, glow: 0.15 },
    hearth: { body: "#C2410C", core: "#FDBA74", charset: "classic", height: 0.35, turbulence: 0.35, wind: 0, smoke: 0.55, sparks: 0.3 },
    inferno: { body: "#FF2200", core: "#FFE7A0", height: 0.75, fuel: 1.4, turbulence: 1.1, wind: 0.2, sparks: 0.9, glow: 0.9, intensity: 1.2, flicker: 0.7 },
    mono: { body: "#7A7A7A", core: "#FFFFFF", glow: 0.25, sparks: 0.3, smoke: 0.45 },
    aurora: { effect: "aurora", body: "#00C389", core: "#C4FFE6", height: 0.6, turbulence: 0.9, wind: 0.35, glow: 0.6, sparks: 0.25, smoke: 0.5 },
    solar: { body: "#FF7A00", core: "#FFF4B8", height: 0.7, fuel: 1.5, turbulence: 1, glow: 1.2, sparks: 0.85, intensity: 1.15 },
    frost: { body: "#3FA9F5", core: "#FFFFFF", height: 0.4, turbulence: 0.35, wind: -0.1, flicker: 0.3, smoke: 0.65, sparks: 0.2, glow: 0.5 },
    toxic: { body: "#39E01A", core: "#EFFF8A", charset: "digits", flicker: 0.8, turbulence: 0.9, sparks: 0.6, glow: 0.45 },
    matrix: { effect: "matrix", body: "#00A83E", core: "#A6FFC0", charset: "digits", motion: "pixel", wind: 0, turbulence: 0.3, height: 0.55, sparks: 0.2, smoke: 0.2, glow: 0.3 },
    sakura: { body: "#FF4F9A", core: "#FFE3F1", charset: "letters", turbulence: 0.5, wind: 0.25, sparks: 0.75, glow: 0.4 },
    void: { body: "#4B1D8F", core: "#E0607E", background: "#050308", height: 0.35, smoke: 0.7, sparks: 0.35, glow: 0.7, pulse: 0.3 },
    arcade: { body: "#FF00D4", core: "#00F0FF", charset: "classic", motion: "pixel", glyphSize: 13, flicker: 0.6, sparks: 0.6, glow: 0.5 },
    sonar: { effect: "sonar", body: "#0B8F3A", core: "#8DFFB8", charset: "classic", height: 0.5, turbulence: 0.15, sparks: 0.5, glow: 0.7 },
    ocean: { effect: "waves", body: "#0B4F9C", core: "#C6F4FF", height: 0.5, turbulence: 0.5, wind: 0.2, glow: 0.45 },
    psicodelia: { effect: "plasma", body: "#8A2BE2", core: "#FFD166", height: 0.55, turbulence: 0.45, glow: 0.5 },
    paper: { body: "#C2410C", core: "#2A1A12", background: "#F4EFE6", mode: "ink", charset: "classic", glow: 0.15, sparks: 0.3, smoke: 0.4 },
  };
  // ═════════════════ color en OKLab ═════════════════
  const aLineal = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const aSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const aOklab = ([r, g, b]) => {
    [r, g, b] = [r, g, b].map(aLineal);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const deOklab = ([L, A, B]) => {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((c) => Math.round(Math.min(1, Math.max(0, aSrgb(Math.max(0, c)))) * 255));
  };
  const mezclar = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);


  const crear = (canvas, iniciales = {}) => {
    let op = { ...BASE, ...iniciales };
    const NIVELES = 64;
    let paleta = [], tinte = "", humoColor = "", chispaColor = "", glow = true, luzCama = [0, 0, 0], bgRgb = [10, 10, 10];
    const armarPaleta = () => {
      const bgL = hexRgb(op.background), body = aOklab(hexRgb(op.body)), core = aOklab(hexRgb(op.core)), bg = aOklab(bgL);
      const lum = 0.2126 * bgL[0] + 0.7152 * bgL[1] + 0.0722 * bgL[2];
      glow = op.mode === "glow" || (op.mode === "auto" && lum < 0.5);
      const hondo = [body[0] * 0.38, body[1] * 0.8, body[2] * 0.8];   // las puntas: un tono hondo del cuerpo
      const blanco = [1, 0, 0];
      const k = op.intensity;
      paleta = Array.from({ length: NIVELES }, (_, n) => {
        const t = n / (NIVELES - 1); let c;
        if (glow) {
          if (t < 0.4) c = mezclar(hondo, body, t / 0.4);
          else if (t < 0.78) c = mezclar(body, core, (t - 0.4) / 0.38);
          else c = mezclar(core, blanco, ((t - 0.78) / 0.22) * 0.9);   // la cama arde al blanco
        } else {
          // Ink: glifos de color impresos sobre fondo claro
          if (t < 0.4) c = mezclar(mezclar(bg, body, 0.3), body, t / 0.4);
          else c = mezclar(body, [core[0] * 0.75, core[1], core[2]], (t - 0.4) / 0.6);
        }
        c = [Math.min(1, c[0] * (0.7 + 0.3 * k)), c[1], c[2]];
        const [r, g, b] = deOklab(c);
        return `rgba(${r},${g},${b},${Math.min(1, (0.3 + t * 0.9) * Math.min(1.2, k))})`;
      });
      const [hr, hg, hb] = deOklab(mezclar(hondo, body, 0.4)); tinte = `${hr},${hg},${hb}`;
      humoColor = `${hr},${hg},${hb}`;
      const [cr, cg, cb] = deOklab(mezclar(core, blanco, glow ? 0.45 : 0)); chispaColor = `rgb(${cr},${cg},${cb})`;
      luzCama = deOklab(core); bgRgb = bgL.map((v) => Math.round(v * 255));
    };

    // Ordena los caracteres por cuánta tinta usa cada uno, así cualquier texto sirve de rampa
    let rampa = CHARSETS.dense;
    const ordenarRampa = () => {
      const lienzo = Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
      const c = lienzo.getContext("2d", { willReadFrequently: true });
      c.font = `600 24px ${FUENTES[op.fontFamily]}`; c.textAlign = "center"; c.textBaseline = "middle";
      const tinta = (ch) => { c.clearRect(0, 0, 32, 32); c.fillText(ch, 16, 16); const d = c.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };
      const chars = [...new Set([...CHARSETS[op.charset]].filter((ch) => ch.trim()))];
      rampa = " " + chars.map((ch) => [ch, tinta(ch)]).sort((a, b) => a[1] - b[1]).map(([ch]) => ch).join("");
    };

    // ═════════════════ fuego ═════════════════
    const ctx = canvas.getContext("2d");
    const capa = document.createElement("canvas"); const cctx = capa.getContext("2d");
    let W = 0, H = 0, escala = 1, colW = 7, filaH = 11, cols = 0, filas = 0;
    let calor, humo, gris, glifo, chispas = [], llamaradas = [];

    let gotas = null, pings = [], blancos = [];
    const reiniciar = () => { if (calor) { calor.fill(0); humo.fill(0); gris.fill(0); } chispas = []; llamaradas = []; gotas = null; pings = []; blancos = []; };
    const medir = () => {
      const r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
      escala = Math.min(2, devicePixelRatio || 1) * op.quality;
      for (const c of [canvas, capa]) { c.width = Math.max(1, Math.round(W * escala)); c.height = Math.max(1, Math.round(H * escala)); }
      filaH = op.glyphSize; colW = op.glyphSize * 0.62 * op.spacing;
      const nc = Math.ceil(W / colW), nf = Math.ceil(H / filaH) + 1;
      if (nc !== cols || nf !== filas) {
        cols = nc; filas = nf; const n = cols * filas;
        calor = new Float32Array(n); humo = new Float32Array(n); gris = new Float32Array(n); glifo = new Float32Array(n).map(Math.random);
      }
    };
    const observador = new ResizeObserver(() => { medir(); if (quietoAhora()) cuadroQuieto(); });
    observador.observe(canvas);

    // Ruido de valor 2D, suave, para huecos y lenguas
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const ruido2 = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };

    const raton = { x: 0, y: 0, dentro: false };
    const pos = (e) => { const r = canvas.getBoundingClientRect(); raton.x = e.clientX - r.left; raton.y = e.clientY - r.top; };
    canvas.addEventListener("pointermove", (e) => { pos(e); raton.dentro = true; });
    canvas.addEventListener("pointerleave", () => { raton.dentro = false; });
    canvas.addEventListener("pointerdown", (e) => { pos(e); if (op.interactive && op.clickStoke) avivarEn(raton.x, raton.y); });

    const chispa = (x, y, fuerza = 1) => chispas.push({ x, y, vx: (Math.random() - 0.5) * 0.8 * fuerza, vy: -(0.9 + Math.random() * 2.4) * fuerza, vida: 1, dur: 0.01 + Math.random() * 0.018 });

    // Avivar como un fuelle: la llama salta ahí y sale una ráfaga de chispas
    const avivarEn = (x, y) => {
      const k = op.stokeStrength; if (!k) return;
      if (op.effect !== "fire") { pings.push({ x, y, t0: t, k }); return; }
      const rad = (op.snuffRadius * 1.2) / colW, cx = x / colW, cy = y / filaH;
      for (let f = 0; f < filas; f++) for (let c = Math.max(0, Math.floor(cx - rad)); c < Math.min(cols, Math.ceil(cx + rad)); c++) {
        const dx = (c - cx) / rad; if (Math.abs(dx) > 1) continue;
        const bajo = f >= cy - rad * 0.5;   // de ahí hacia abajo
        if (!bajo) continue;
        calor[f * cols + c] = Math.min(400, calor[f * cols + c] + (1 - dx * dx) * 160 * k);
      }
      llamaradas.push({ c: cx, ancho: rad * 0.7, vida: 0, dur: 0.9 + 0.4 * k, fuerza: 0.6 + 0.3 * k });
      for (let n = 0; n < 14 * k; n++) chispa(x + (Math.random() - 0.5) * op.snuffRadius, Math.min(H - 4, y + Math.random() * 20), 1.3 + Math.random() * 0.6 * k);
    };
    // Igual que ref.stoke(x) del componente: x entre 0 y 1
    const stoke = (x) => avivarEn(Math.min(1, Math.max(0, x)) * W, H * (1 - op.height * 0.5));

    let t = 0;
    const TAU = Math.PI * 2;
    // ═════════════════ otros efectos ═════════════════
    // Cada uno escribe la intensidad de cada celda (0..255) en el mismo campo que el fuego, así comparten paleta,
    // caracteres, resplandor y modos.
    const pasoEfecto = (dt, pixel) => {
      const e = op.effect, turb = op.turbulence, n = cols * filas, R = Math.hypot(W, H) / 2;
      const viento = op.wind + Math.sin(t * 0.37) * 0.15 * (0.3 + Math.abs(op.wind));
      const pulso = 1 - op.pulse * 0.4 * (1 + Math.sin(t * 1.6));
      const brillo = 255 * op.fuel * pulso;
      if (e === "matrix") {
        // Lluvia digital: cada columna tiene una gota; la cabeza va al blanco y deja una cola que se apaga
        if (!gotas || gotas.length !== cols) gotas = Array.from({ length: cols }, () => ({ y: -Math.random() * filas, v: 0.4 + Math.random() * 0.8 }));
        const decae = Math.pow(0.04, 1 / Math.max(3, op.height * filas));
        for (let i = 0; i < n; i++) calor[i] *= decae;
        for (let c = 0; c < cols; c++) {
          const g = gotas[c], antes = Math.floor(g.y);
          g.y += g.v * dt * 22 * (1 + turb * 0.5 * Math.sin(t * 3 + c));
          for (let f = Math.max(0, antes + 1); f <= Math.min(filas - 1, Math.floor(g.y)); f++) { const i = f * cols + c; calor[i] = Math.min(400, brillo * 1.3); glifo[i] = Math.random(); }
          if (g.y > filas * (1 + op.height * 0.3) && Math.random() < 0.04 + 0.12 * op.sparks) { g.y = -Math.random() * filas * 0.4; g.v = 0.4 + Math.random() * 0.8; }
        }
        for (let i = 0; i < n; i++) if (Math.random() < op.flicker * 0.03) glifo[i] = Math.random();
      } else {
        if (e === "sonar" && blancos.length !== Math.round(op.sparks * 12)) blancos = Array.from({ length: Math.round(op.sparks * 12) }, () => { const a = Math.random() * TAU, d = (0.15 + Math.random() * 0.75) * Math.min(W, H) / 2; return { x: W / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d, a }; });
        const barrido = (t * (0.9 + turb * 0.5)) % TAU;
        for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
          const x = c * colW + colW / 2, y = f * filaH + filaH / 2, xn = c / cols, yn = f / filas, i = f * cols + c;
          let v = 0;
          if (e === "aurora") {
            // Cortinas: borde de abajo nítido y rayos que se apagan hacia arriba
            for (let capa = 0; capa < 2; capa++) {
              const fase = capa * 2.1, larga = 0.12 + op.height * 0.55;
              const centro = 0.38 + capa * 0.13 + 0.12 * Math.sin(xn * (4 + turb * 5) + t * 0.35 + fase + viento * t * 0.6) + 0.1 * (ruido2(c * 0.025 + fase * 10, t * 0.12) - 0.5);
              const d = yn - centro;
              const perfil = d < 0 ? Math.exp(d / (larga * 0.45)) : Math.exp(-((d / 0.025) ** 2));
              const rayos = 0.45 + 0.55 * ruido2(c * 0.32 + t * 0.5 * (1 + turb) + fase * 7, t * 0.25 + capa * 5);
              const fuerza = ruido2(c * 0.02 - t * 0.08 + fase * 3, 3.3 + capa) ** 1.4 * 1.9;
              v = Math.max(v, perfil * rayos * fuerza * (capa ? 0.7 : 1));
            }
          } else if (e === "sonar") {
            const dx = x - W / 2, dy = y - H / 2, d = Math.hypot(dx, dy);
            if (d < Math.min(W, H) * 0.48) {
              // Pulsos que salen del centro y el haz que gira dejando estela
              const u = ((t * 0.35 - d / R) % 1 + 1) % 1;
              const anillo = Math.exp(-u * (14 - op.height * 8)) * 0.75;
              const dif = ((barrido - Math.atan2(dy, dx)) % TAU + TAU) % TAU;
              const haz = Math.exp(-dif * (3.2 - op.height * 2.2)) * 0.9;
              const paso = Math.min(W, H) * 0.12, rejilla = Math.abs((d % paso) - paso / 2) > paso / 2 - colW * 0.6 || Math.abs(dx) < colW / 2 || Math.abs(dy) < filaH / 2 ? 0.16 : 0;
              v = Math.max(anillo, haz, rejilla);
              for (const b of blancos) {
                const db = Math.hypot(x - b.x, y - b.y); if (db > colW * 2.2) continue;
                const pasado = ((barrido - b.a) % TAU + TAU) % TAU;
                v = Math.max(v, Math.exp(-pasado * 0.8) * (1 - db / (colW * 2.2)) * 1.3);
              }
            }
          } else if (e === "plasma") {
            const k = (0.5 + turb) / 70, xs = x * k, ys = y * k;
            let p = Math.sin(xs + t) + Math.sin(ys * 0.8 - t * 0.7) + Math.sin((xs + ys) * 0.6 + t * 1.3 + viento * t);
            p += Math.sin(Math.hypot(xs - 4 - 4 * Math.sin(t * 0.3), ys - 3 - 3 * Math.cos(t * 0.4)) * 1.2 - t);
            v = ((p + 4) / 8) ** (0.6 + (1 - op.height) * 2.4);
          } else if (e === "waves") {
            // Capas de olas: las de atrás más altas y tenues, cresta con espuma
            const nivel = 1 - op.height * 0.9;
            for (let k = 0; k < 4; k++) {
              const sup = nivel + k * 0.08 + (0.5 * Math.sin(xn * (5 + k * 3) * (0.6 + turb * 0.6) + t * (0.8 + k * 0.3) + viento * t * 2 + k) + 0.5 * Math.sin(xn * (13 + k * 5) - t * (1.1 + k * 0.2))) * 0.035 * (1 + turb);
              const d = yn - sup; if (d < -0.02) continue;
              const cresta = Math.exp(-((d / 0.012) ** 2)), cuerpo = d > 0 ? 0.22 + 0.3 * Math.exp(-d * 7) : 0;
              v = Math.max(v, (cresta + cuerpo) * (0.45 + k * 0.18));
            }
          }
          // Ondas del clic
          for (const pg of pings) {
            const r = (t - pg.t0) * 320, d = Math.hypot(x - pg.x, y - pg.y);
            v += Math.exp(-(((d - r) / 16) ** 2)) * Math.max(0, 1 - (t - pg.t0) / 2.2) * pg.k * 0.8;
          }
          if (turb > 0 && e !== "plasma") v *= 1 - Math.random() * 0.25 * Math.min(1, turb);
          calor[i] = Math.min(400, v * brillo);
          if (Math.random() < op.flicker * (pixel ? 0.95 : 0.45)) glifo[i] = Math.random();
        }
      }
      pings = pings.filter((pg) => t - pg.t0 < 2.2);
      // Cursor: apaga lo que toca
      if (op.interactive && op.snuff && raton.dentro) {
        const rad = op.snuffRadius;
        for (let f = Math.max(0, Math.floor((raton.y - rad) / filaH)); f < Math.min(filas, Math.ceil((raton.y + rad) / filaH)); f++)
          for (let c = Math.max(0, Math.floor((raton.x - rad) / colW)); c < Math.min(cols, Math.ceil((raton.x + rad) / colW)); c++) {
            const d = Math.hypot(c * colW - raton.x, f * filaH - raton.y) / rad; if (d > 1) continue;
            calor[f * cols + c] *= 1 - (1 - d) * op.snuffStrength * 0.85;
          }
      }
    };
    const paso = (dt) => {
      t += dt;
      const pixel = op.motion === "pixel";
      if (op.effect !== "fire") return pasoEfecto(dt, pixel);
      const cama = Math.max(2, Math.round(filas * 0.035));
      const pulso = 1 - op.pulse * 0.4 * (1 + Math.sin(t * 1.6));
      const turb = op.turbulence;
      // Viento con ráfagas lentas y naturales
      const viento = op.wind + (Math.sin(t * 0.37) * 0.6 + Math.sin(t * 1.13 + 1.7) * 0.4) * (0.12 + Math.abs(op.wind) * 0.35);

      // Llamaradas: de vez en cuando una lengua se dispara mucho más alto
      if (Math.random() < 0.012 * (0.4 + turb) * op.fuel) llamaradas.push({ c: Math.random() * cols, ancho: 2 + Math.random() * 6, vida: 0, dur: 0.7 + Math.random() * 1.1, fuerza: 0.45 + Math.random() * 0.4 });
      for (const l of llamaradas) l.vida += dt;
      llamaradas = llamaradas.filter((l) => l.vida < l.dur);
      const empuje = new Float32Array(cols);
      for (const l of llamaradas) {
        const env = Math.sin((l.vida / l.dur) * Math.PI);
        for (let c = Math.max(0, Math.floor(l.c - l.ancho * 2)); c < Math.min(cols, Math.ceil(l.c + l.ancho * 2)); c++) {
          const d = (c - l.c) / l.ancho; empuje[c] = Math.max(empuje[c], env * l.fuerza * Math.exp(-d * d));
        }
        if (Math.random() < env * 0.25 * op.sparks) chispa(l.c * colW, H * (1 - op.height * (1 + l.fuerza) * 0.9), 1.2);
      }

      // Cama al rojo blanco, con lenguas que van y vienen
      for (let f = filas - cama; f < filas; f++) for (let c = 0; c < cols; c++) {
        const lengua = 0.72 + 0.28 * ruido2(c * 0.09, t * 0.6) + empuje[c] * 0.3;
        calor[f * cols + c] = 255 * op.fuel * pulso * lengua * (1 - op.flicker * 0.3 * Math.random());
      }

      // El calor sube, se arremolina y se enfría; llega en promedio a "height" del alto
      const enfr = 255 / Math.max(2, op.height * filas * 1.1);
      const sube = t * 2.2;
      for (let f = 0; f < filas - cama; f++) {
        const fy = f * 0.11 + sube;
        for (let c = 0; c < cols; c++) {
          const giro = (ruido2(c * 0.07, fy * 0.6) - 0.5) * 2;
          const desvio = (Math.random() - 0.5) * 1.6 * turb + giro * 1.4 * turb + viento * 1.4;
          const fuente = Math.min(cols - 1, Math.max(0, c - Math.round(desvio)));
          const i = f * cols + c, abajo = (f + 1) * cols + fuente;
          // Columnas de llama separadas por valles
          const lenguas = 0.55 + 0.9 * ruido2(c * 0.075 + 40, t * 0.25);
          // Huecos: bolsones que suben con la llama y se la comen por dentro
          const bolsa = ruido2(c * 0.16 + 9, fy);
          const hueco = bolsa > 0.6 ? 1 + (bolsa - 0.6) * 7 * Math.min(1.5, turb + 0.2) : 1;
          const perdida = enfr * lenguas * hueco * (1 - empuje[c] * 0.75) * (0.35 + Math.random() * 1.3);
          const nuevo = Math.max(0, calor[abajo] - perdida);
          calor[i] = nuevo;
          // Humo de las puntas al enfriarse
          humo[i] = humo[abajo] * (0.86 + 0.11 * op.smoke) + (nuevo < 45 && calor[abajo] > 25 ? calor[abajo] * 0.8 : 0);
          // Humo gris de lo sofocado: sube y se enrosca
          const enrosca = Math.round(Math.sin(f * 0.35 + t * 2 + c * 0.05) * 1.2);
          gris[i] = gris[(f + 1) * cols + Math.min(cols - 1, Math.max(0, c - enrosca))] * 0.93;
          if (Math.random() < op.flicker * (pixel ? 0.95 : 0.45)) glifo[i] = Math.random();
        }
      }
      for (let c = 0; c < cols; c++) { humo[(filas - 1) * cols + c] = 0; gris[(filas - 1) * cols + c] = 0; }

      // Cursor: sofoca lo que toca y lo vuelve humo gris; la llama vuelve sola cuando se va
      if (op.interactive && op.snuff && raton.dentro) {
        const rad = op.snuffRadius, cx = raton.x, cy = raton.y;
        for (let f = Math.max(0, Math.floor((cy - rad) / filaH)); f < Math.min(filas, Math.ceil((cy + rad) / filaH)); f++)
          for (let c = Math.max(0, Math.floor((cx - rad) / colW)); c < Math.min(cols, Math.ceil((cx + rad) / colW)); c++) {
            const d = Math.hypot(c * colW - cx, f * filaH - cy) / rad; if (d > 1) continue;
            const i = f * cols + c, quita = calor[i] * (1 - d) * op.snuffStrength * 0.85;
            calor[i] -= quita; gris[i] = Math.min(255, gris[i] + quita * 0.9);
          }
      }

      // Chispas que suben desde la cama
      if (Math.random() < op.sparks * 1.4) for (let n = 0; n < 1 + op.sparks * 2; n++) if (Math.random() < op.sparks) chispa(Math.random() * W, H - Math.random() * H * 0.12);
      for (const s of chispas) {
        if (pixel) {
          // Pixel: suben de a una fila y se corren de a una columna, sin nada intermedio
          s.y -= filaH * (Math.random() < Math.min(1, -s.vy / 2) ? 1 : 0);
          if (Math.random() < 0.15 + 0.2 * turb) s.x += colW * Math.sign(Math.random() - 0.5 + viento * 0.4);
          s.vida -= s.dur * 0.8; continue;
        }
        s.vx += (Math.random() - 0.5) * 0.3 * turb + viento * 0.05; s.vx *= 0.97;
        s.x += s.vx * colW * 0.4; s.y += s.vy * filaH * 0.3; s.vy *= 0.995; s.vida -= s.dur;
      }
      chispas = chispas.filter((s) => s.vida > 0 && s.y > -20 && s.x > -20 && s.x < W + 20);
    };

    const dibujar = () => {
      const n = rampa.length - 1;
      cctx.setTransform(escala, 0, 0, escala, 0, 0);
      // Rastro: lo anterior no se borra de golpe, se va apagando
      cctx.globalCompositeOperation = "destination-out";
      cctx.fillStyle = op.motion === "pixel" ? "#000" : `rgba(0,0,0,${Math.min(0.95, (0.5 + 0.3 * Math.min(1, op.speed - 0.5)) * Math.sqrt(60 / op.fps))})`; cctx.fillRect(0, 0, W, H);
      cctx.globalCompositeOperation = "source-over";
      cctx.font = `600 ${op.glyphSize}px ${FUENTES[op.fontFamily]}`;
      cctx.textAlign = "center"; cctx.textBaseline = "middle";
      const x = (i) => (i % cols) * colW + colW / 2, y = (i) => Math.floor(i / cols) * filaH + filaH / 2;

      // Humo de color y humo gris
      if (op.smoke > 0) {
        cctx.fillStyle = `rgba(${humoColor},${0.45 * op.smoke})`;
        for (let i = 0; i < calor.length; i++) { const h = humo[i]; if (h < 10 || calor[i] > 35 || glifo[i] > (h / 255) * 1.3) continue; cctx.fillText(rampa[1 + ((glifo[i] * Math.min(n, 8)) | 0)], x(i), y(i)); }
      }
      cctx.fillStyle = "rgba(160,160,165,0.5)";
      for (let i = 0; i < calor.length; i++) { const g = gris[i]; if (g < 12 || glifo[i] > (g / 255) * 2) continue; cctx.fillText(rampa[1 + ((glifo[i] * Math.min(n, 10)) | 0)], x(i), y(i)); }

      // Llama agrupada por color
      const grupos = Array.from({ length: NIVELES }, () => []);
      for (let i = 0; i < calor.length; i++) { const h = calor[i]; if (h < 14) continue; grupos[Math.min(NIVELES - 1, ((h / 255) * NIVELES) | 0)].push(i); }
      const salto = Math.max(1, Math.round(n * 0.06));
      grupos.forEach((g, nv) => {
        if (!g.length) return; cctx.fillStyle = paleta[nv];
        for (const i of g) {
          const h = Math.min(1, calor[i] / 255);
          const base = Math.round(h ** 0.85 * n);
          const k = op.effect === "matrix" ? 1 + Math.floor(glifo[i] * n * 0.999) : Math.min(n, Math.max(1, base + Math.round((glifo[i] - 0.5) * 2 * salto)));
          cctx.fillText(rampa[k], x(i), y(i));
        }
      });

      // Chispas: un "+" con su estela
      cctx.fillStyle = chispaColor; cctx.shadowColor = op.core; cctx.shadowBlur = glow ? 8 : 0;
      const pixel = op.motion === "pixel";
      for (const s of chispas) {
        if (pixel) {
          // En la grilla: cabeza "*" y estela "+" dos filas abajo
          const gx = Math.floor(s.x / colW) * colW + colW / 2, gy = Math.floor(s.y / filaH) * filaH + filaH / 2;
          cctx.globalAlpha = Math.min(1, s.vida * 1.4); cctx.fillText("*", gx, gy);
          cctx.globalAlpha *= 0.5; cctx.fillText("+", gx, gy + filaH * 2);
          continue;
        }
        cctx.globalAlpha = Math.min(1, s.vida * 1.4); cctx.fillText("+", s.x, s.y);
        cctx.globalAlpha *= 0.5; cctx.fillText("·", s.x - s.vx * colW * 0.8, s.y - s.vy * filaH * 0.6);
      }
      cctx.globalAlpha = 1; cctx.shadowBlur = 0;

      // Composición final
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = "none"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = op.background; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const modo = glow ? "lighter" : "source-over";
      if (op.glow > 0) {
        ctx.globalCompositeOperation = modo;
        for (let pasada = 0; pasada < Math.ceil(op.glow); pasada++) {
          const parte = Math.min(1, op.glow - pasada);
          ctx.filter = `blur(${(5 + pasada * 10 + op.glow * 5) * escala}px)`; ctx.globalAlpha = parte * (glow ? 0.9 : 0.35);
          ctx.drawImage(capa, 0, 0);
        }
        ctx.filter = "none"; ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = modo;
      ctx.drawImage(capa, 0, 0);
      // Luz que sube desde la cama
      const alto = canvas.height, [lr, lg, lb] = luzCama;
      const luz = ctx.createLinearGradient(0, alto, 0, alto * (1 - Math.min(0.9, op.height * 0.9)));
      luz.addColorStop(0, `rgba(${lr},${lg},${lb},${(glow ? 0.22 : 0.1) * Math.min(1.5, op.fuel) * Math.min(1.5, op.intensity)})`);
      luz.addColorStop(1, `rgba(${lr},${lg},${lb},0)`);
      ctx.fillStyle = luz; ctx.fillRect(0, 0, canvas.width, alto);
      // Arriba se funde con el fondo
      ctx.globalCompositeOperation = "source-over";
      const [fr, fg, fb] = bgRgb, tope = ctx.createLinearGradient(0, 0, 0, alto * 0.28);
      tope.addColorStop(0, `rgba(${fr},${fg},${fb},0.8)`); tope.addColorStop(1, `rgba(${fr},${fg},${fb},0)`);
      ctx.fillStyle = tope; ctx.fillRect(0, 0, canvas.width, alto * 0.28);
    };


    const reducido = matchMedia("(prefers-reduced-motion: reduce)");
    const quietoAhora = () => op.still || reducido.matches;
    // Un cuadro quieto: se deja correr el fuego un rato sin dibujar y se dibuja una vez, sin rastro
    const cuadroQuieto = () => {
      reiniciar(); const motion = op.motion; op.motion = "pixel";
      for (let i = 0; i < 160; i++) paso(1 / 40);
      dibujar(); op.motion = motion;
    };
    let ultimo = performance.now(), acumulado = 0, raf = 0, vivo = true;
    const cuadro = (ms) => {
      if (!vivo) return;
      raf = requestAnimationFrame(cuadro);
      if (ms - ultimo < 1000 / op.fps - 2) return;
      const dt = Math.min(0.12, (ms - ultimo) / 1000); ultimo = ms;
      if (op.paused || quietoAhora() || document.hidden) return;
      acumulado += dt * op.speed; const p = op.motion === "pixel" ? 1 / 30 : 1 / 40;
      let pasos = 0; while (acumulado >= p && pasos++ < 8) { paso(p); acumulado -= p; }
      dibujar();
    };
    const set = (cambios) => {
      const antes = op; op = { ...op, ...cambios };
      const cambio = (...ks) => ks.some((k) => antes[k] !== op[k]);
      if (cambio("glyphSize", "spacing", "quality", "fontFamily")) medir();
      if (cambio("body", "core", "background", "intensity", "mode")) armarPaleta();
      if (cambio("charset", "fontFamily")) ordenarRampa();
      if (cambio("effect")) reiniciar();
      if (quietoAhora()) cuadroQuieto();
    };
    const destroy = () => { vivo = false; cancelAnimationFrame(raf); observador.disconnect(); };
    medir(); armarPaleta(); ordenarRampa();
    if (quietoAhora()) cuadroQuieto();
    reducido.addEventListener?.("change", () => { if (quietoAhora()) cuadroQuieto(); });
    raf = requestAnimationFrame(cuadro);
    return { set, stoke, reiniciar, destroy, get opciones() { return { ...op }; } };
  };

  window.GlyphEmber = { crear, BASE, PRESETS, CHARSETS };
})();
