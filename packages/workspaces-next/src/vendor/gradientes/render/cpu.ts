// @ts-nocheck
// Tipos que se pintan pixel a pixel en CPU o con los gradientes nativos de canvas.
import { luminance, paletteLut, stopPositions } from '../lib/color';
import type { GradientState } from '../lib/types';
import { SILHOUETTES, fadeAngle, silhouettePath } from '../lib/shapes';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

const buffer = document.createElement('canvas');

/** Recorre cada pixel a resolución reducida y escala el resultado al lienzo. */
function pixelPass(ctx: CanvasRenderingContext2D, w: number, h: number, maxRes: number, shade: (u: number, v: number, out: Uint8ClampedArray, o: number) => void) {
  const k = Math.min(1, maxRes / Math.max(w, h));
  const bw = Math.max(2, Math.round(w * k)), bh = Math.max(2, Math.round(h * k));
  if (buffer.width !== bw || buffer.height !== bh) { buffer.width = bw; buffer.height = bh; }
  const bctx = buffer.getContext('2d')!;
  const img = bctx.createImageData(bw, bh);
  const d = img.data;
  for (let y = 0; y < bh; y++) {
    const v = (y + 0.5) / bh;
    for (let x = 0; x < bw; x++) {
      const o = (y * bw + x) * 4;
      shade((x + 0.5) / bw, v, d, o);
      d[o + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(buffer, 0, 0, w, h);
}

const LUT_SIZE = 1024;

/** Copia la tabla de color en `out` para t en 0..1. */
function sample(lut: Uint8Array, t: number, out: Uint8ClampedArray, o: number) {
  const i = Math.min(LUT_SIZE - 1, Math.max(0, Math.round(t * (LUT_SIZE - 1)))) * 3;
  out[o] = lut[i]; out[o + 1] = lut[i + 1]; out[o + 2] = lut[i + 2];
}

/** Desenfoque de caja sobre la tabla, para suavizar las transiciones (Sunrise). */
function blurLut(lut: Uint8Array, radius: number) {
  if (radius < 1) return lut;
  const out = new Uint8Array(lut.length);
  for (let i = 0; i < LUT_SIZE; i++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let k = -radius; k <= radius; k++) {
      const j = Math.min(LUT_SIZE - 1, Math.max(0, i + k)) * 3;
      r += lut[j]; g += lut[j + 1]; b += lut[j + 2]; n++;
    }
    out[i * 3] = r / n; out[i * 3 + 1] = g / n; out[i * 3 + 2] = b / n;
  }
  return out;
}

/** Tabla con bandas duras: cada color ocupa su tramo entre cortes, y `blend` las funde. */
function bandLut(state: GradientState, blend: number) {
  const n = state.colors.length;
  const edges = [0, ...state.stops, 1];
  const hard = new Uint8Array(LUT_SIZE * 3);
  const rgbs = state.colors.map((c) => paletteLut([c, c], 2));
  for (let i = 0; i < LUT_SIZE; i++) {
    const t = i / (LUT_SIZE - 1);
    let k = 0;
    while (k < n - 1 && t > edges[k + 1]) k++;
    hard.set(rgbs[k].subarray(0, 3), i * 3);
  }
  // Base suave interpolada en OKLab, mezclada con las bandas según `blend`.
  const soft = paletteLut(state.colors, LUT_SIZE, state.stops);
  const out = new Uint8Array(LUT_SIZE * 3);
  for (let i = 0; i < out.length; i++) out[i] = hard[i] + (soft[i] - hard[i]) * blend;
  return blurLut(out, Math.round(blend * 40));
}

export function drawSunrise(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, maxRes: number) {
  const p = state.params;
  const lut = bandLut(state, p.blend / 100);
  const tilt = Math.tan((p.tilt * Math.PI) / 180) * (w / h);
  const curve = p.curve / 100;
  const brush = p.brush / 100;
  pixelPass(ctx, w, h, Math.min(maxRes, 900), (u, v, out, o) => {
    const x = u - 0.5;
    let t = v + tilt * x + curve * 0.6 * (x * x - 0.08);
    if (brush > 0) t += brush * 0.05 * (vnoise(u * 3, v * 60) - 0.5) + brush * 0.02 * (vnoise(u * 40, v * 160) - 0.5);
    sample(lut, t, out, o);
  });
}

export function drawStripes(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const n = state.colors.length;
  const rgbs = state.colors.map((c) => paletteLut([c, c], 2));
  const a = (p.angle * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const aspect = w / h;
  const count = p.count;
  const soft = Math.max(0.002, p.softness / 100) * 0.5;
  const wave = p.wave / 100;
  const shift = (t - 20.75) * 0.08;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const x = (u - 0.5) * aspect, y = v - 0.5;
    let d = x * ca + y * sa;
    const q = -x * sa + y * ca;
    d += wave * 0.06 * Math.sin(q * 9 + t * 0.7) + wave * 0.02 * Math.sin(q * 23 - t);
    const s = (d + 1) * count + shift * count;
    const band = Math.floor(s);
    const f = s - band;
    const i0 = ((band % n) + n) % n, i1 = (i0 + 1) % n;
    // Mezcla entre la banda actual y la siguiente sólo en el borde.
    const k = smooth(1 - soft, 1, f);
    const a0 = rgbs[i0], a1 = rgbs[i1];
    out[o] = a0[0] + (a1[0] - a0[0]) * k;
    out[o + 1] = a0[1] + (a1[1] - a0[1]) * k;
    out[o + 2] = a0[2] + (a1[2] - a0[2]) * k;
  });
}

export function drawBars(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const darkest = [...state.colors].sort((x, y) => luminance(x) - luminance(y))[0];
  const base = paletteLut([darkest, darkest], 2);
  const count = p.count;
  const gap = p.gap / 100;
  const ramp = p.ramp / 100;
  const time = t - 20.75;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const s = u * count;
    const i = Math.min(count - 1, Math.floor(s));
    const f = s - i;
    const edge = Math.min(f, 1 - f) * 2; // 0 en el borde, 1 al centro
    const body = smooth(0, Math.max(0.02, gap), edge);
    const c = i / Math.max(1, count - 1);
    const height = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(c * 5.1 + time * 0.9 + i * 0.7)) * (0.6 + 0.4 * Math.sin(time * 0.37 + i));
    const y = 1 - v;
    const fade = 1 - smooth(height * (1 - ramp), height, y);
    const k = body * fade;
    const li = Math.min(LUT_SIZE - 1, Math.max(0, Math.round((c * 0.85 + y * 0.15) * (LUT_SIZE - 1)))) * 3;
    out[o] = base[0] + (lut[li] - base[0]) * k;
    out[o + 1] = base[1] + (lut[li + 1] - base[1]) * k;
    out[o + 2] = base[2] + (lut[li + 2] - base[2]) * k;
  });
}

export function drawPrism(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const count = p.count;
  const spread = p.spread / 100;
  const ramp = p.ramp / 100;
  const time = t - 20.75;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const s = u * count;
    const i = Math.min(count - 1, Math.floor(s));
    const f = s - i;
    // Cada columna desplaza y estira el gradiente como si lo refractara.
    const off = spread * 0.35 * Math.sin(i * 1.7 + time * 0.6) + spread * 0.12 * Math.sin(i * 0.53 - time * 0.4);
    const tt = (v - 0.5) * (1 - spread * 0.4 * Math.cos(i * 0.9 + time * 0.3)) + 0.5 + off + (f - 0.5) * 0.18 * spread;
    const m = ((tt % 2) + 2) % 2; // repetición en espejo, sin saltos de color
    const li = Math.round((m > 1 ? 2 - m : m) * (LUT_SIZE - 1)) * 3;
    const shade = 1 - ramp * 0.28 * (1 - f) + ramp * 0.22 * smooth(0.0, 0.06, f) * (1 - smooth(0.06, 0.2, f));
    out[o] = lut[li] * shade; out[o + 1] = lut[li + 1] * shade; out[o + 2] = lut[li + 2] * shade;
  });
}

/** Paradas OKLab con posiciones explícitas, para gradientes nativos de canvas. */
function nativeStops(state: GradientState, g: CanvasGradient, closeLoop = false) {
  const colors = closeLoop ? [...state.colors, state.colors[0]] : state.colors;
  const stops = closeLoop ? undefined : state.stops;
  const lut = paletteLut(colors, 48, stops);
  for (let i = 0; i < 48; i++) g.addColorStop(i / 47, `rgb(${lut[i * 3]},${lut[i * 3 + 1]},${lut[i * 3 + 2]})`);
}

export function drawRadial(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const p = state.params;
  // Elipse con radios en % del ancho y del alto, para que coincida con el CSS exportado.
  const k = (p.radius / 100) * 0.7071;
  const cx = (p.x / 100) * w, cy = (p.y / 100) * h;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k * w, k * h);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  nativeStops(state, g);
  ctx.fillStyle = g;
  ctx.fillRect(-cx / (k * w), -cy / (k * h), w / (k * w), h / (k * h));
  ctx.restore();
}

export function drawConic(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const p = state.params;
  const g = ctx.createConicGradient(((p.angle - 90) * Math.PI) / 180, (p.x / 100) * w, (p.y / 100) * h);
  nativeStops(state, g, true);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export const cssStops = (state: GradientState) => {
  const pos = stopPositions(state.colors.length, state.stops);
  return state.colors.map((c, i) => `${c} ${(pos[i] * 100).toFixed(1)}%`).join(', ');
};

// ---------------------------------------------------------------------------
// Formas y escenas

const T0 = 20.75;

function rgbOf(hex: string) {
  const l = paletteLut([hex, hex], 2);
  return [l[0], l[1], l[2]];
}

function darkestLightest(state: GradientState) {
  const sorted = [...state.colors].sort((a, b) => luminance(a) - luminance(b));
  return { dark: rgbOf(sorted[0]), light: rgbOf(sorted[sorted.length - 1]), sorted };
}

/** Campo suave y animado (0..1) que sirve de fondo a Pixel y Glass. */
function softField(u: number, v: number, t: number) {
  const a = Math.sin(u * 3.1 + t * 0.35 + Math.sin(v * 2.3 - t * 0.21) * 1.6);
  const b = Math.sin(v * 2.7 - t * 0.27 + Math.sin(u * 1.9 + t * 0.17) * 1.3);
  return 0.5 + 0.25 * a + 0.25 * b;
}

export function drawRings(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const aspect = w / h;
  const ox = p.x / 100, oy = p.y / 100;
  const melt = p.melt / 100, glow = p.glow / 100;
  const time = t - T0;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const dx = (u - ox) * aspect, dy = v - oy;
    let r = Math.hypot(dx, dy);
    r += melt * 0.12 * (vnoise(u * 4 + time * 0.2, v * 4) - 0.5);
    const s = r * p.count - time * 0.15;
    const m = ((s % 2) + 2) % 2;
    let k = m > 1 ? 2 - m : m;
    k = k + glow * 0.35 * Math.exp(-r * 4) ;
    sample(lut, Math.min(1, k), out, o);
  });
}


export function drawWaves(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const layers = state.colors.map(rgbOf);
  const n = layers.length;
  const amp = (p.amplitude / 100) * 0.12;
  const freq = 1 + (p.frequency / 100) * 6;
  const soft = 0.002 + (p.softness / 100) * 0.06;
  const time = t - T0;
  const aspect = w / h;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    let r = layers[0][0], g = layers[0][1], b = layers[0][2];
    for (let i = 1; i < n; i++) {
      const base = i / n;
      const line = base + amp * Math.sin(u * aspect * freq + time * (0.5 + i * 0.13) + i * 1.7) + amp * 0.4 * Math.sin(u * aspect * freq * 2.3 - time * 0.4 + i);
      const k = smooth(line - soft, line + soft, v);
      // Sombra suave bajo cada cresta.
      const shade = 1 - 0.18 * Math.exp(-(((v - line) / (soft * 6 + 0.02)) ** 2)) * (v > line ? 1 : 0);
      r += (layers[i][0] * shade - r) * k;
      g += (layers[i][1] * shade - g) * k;
      b += (layers[i][2] * shade - b) * k;
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  });
}

export function drawMist(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const { sorted } = darkestLightest(state);
  const skyLut = paletteLut([...sorted].reverse().slice(0, 2).reverse(), 256);
  const rangeLut = paletteLut([...sorted].reverse(), 256);
  const ranges = Math.round(p.ranges);
  const horizon = p.horizon / 100;
  const peaks = p.peaks / 100;
  const haze = p.haze / 100;
  const sun = p.sun / 100;
  const drift = (t - T0) * 0.01;
  const aspect = w / h;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    // Cielo: del tono más claro arriba al segundo más claro cerca del horizonte.
    const si = Math.round(Math.min(1, v / Math.max(0.05, 1 - horizon)) * 255) * 3;
    let r = skyLut[si], g = skyLut[si + 1], b = skyLut[si + 2];
    if (sun > 0) {
      const d = Math.hypot((u - 0.68) * aspect, v - (1 - horizon) * 0.62);
      const s = Math.exp(-(d * d) / 0.004) * sun + Math.exp(-(d * d) / 0.05) * sun * 0.35;
      r += (255 - r) * s; g += (250 - g) * s; b += (235 - b) * s;
    }
    for (let i = 0; i < ranges; i++) {
      const depth = i / Math.max(1, ranges - 1); // 0 lejos, 1 cerca
      const x = u * (1.5 + depth * 2) + i * 13.7 + drift * (1 + depth * 3);
      const ridge = vnoise(x, i * 3.1) * 0.6 + vnoise(x * 2.7, i * 5.3) * 0.28 * (0.5 + peaks) + vnoise(x * 7.1, i) * 0.12 * peaks;
      const top = 1 - horizon + depth * horizon * 0.85 - ridge * (0.08 + peaks * 0.22) * (1 - depth * 0.4);
      if (v < top) continue;
      const ci = Math.round((0.15 + depth * 0.85) * 255) * 3;
      // La niebla aclara las cordilleras lejanas y la base de cada una.
      const fog = haze * (1 - depth) * 0.7 + haze * 0.45 * smooth(top, top + 0.25, v) * (1 - depth * 0.5);
      const cr = rangeLut[ci], cg = rangeLut[ci + 1], cb = rangeLut[ci + 2];
      r = cr + (skyLut[765] - cr) * fog;
      g = cg + (skyLut[766] - cg) * fog;
      b = cb + (skyLut[767] - cb) * fog;
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  });
}

export function drawPixel(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const { dark } = darkestLightest(state);
  const cols = Math.round(p.blocks);
  const rows = Math.max(1, Math.round(cols * (h / w)));
  const gap = (p.gap / 100) * 0.3;
  const round = p.round / 100;
  const steps = Math.round(p.steps);
  const time = t - T0;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const cx = Math.floor(u * cols), cy = Math.floor(v * rows);
    const fx = u * cols - cx - 0.5, fy = v * rows - cy - 0.5;
    // Rectángulo redondeado: distancia con signo a una caja con esquinas de radio `rr`.
    const half = 0.5 - gap / 2;
    const rr = round * half;
    const qx = Math.abs(fx) - (half - rr), qy = Math.abs(fy) - (half - rr);
    const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr;
    const inside = 1 - smooth(-0.02, 0.02, sd);
    let f = softField((cx + 0.5) / cols * 2, (cy + 0.5) / rows * 2, time);
    if (steps > 1) f = Math.round(f * (steps - 1)) / (steps - 1);
    const li = Math.min(LUT_SIZE - 1, Math.max(0, Math.round(f * (LUT_SIZE - 1)))) * 3;
    const hl = 1 + 0.08 * (-fy) * inside; // luz suave desde arriba
    out[o] = dark[0] + (lut[li] * hl - dark[0]) * inside;
    out[o + 1] = dark[1] + (lut[li + 1] * hl - dark[1]) * inside;
    out[o + 2] = dark[2] + (lut[li + 2] * hl - dark[2]) * inside;
  });
}

export function drawBlocks(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const steps = Math.round(p.steps);
  const fx = p.x / 100, fy = p.y / 100;
  const edge = p.edge / 100;
  const aspect = w / h;
  const inward = p.direction === 1;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    // Distancia de Chebyshev al foco: cuadrados concéntricos, como un túnel.
    const dx = Math.abs(u - fx) * aspect, dy = Math.abs(v - fy);
    const d = Math.max(dx, dy) / Math.max(fx * aspect, (1 - fx) * aspect, fy, 1 - fy);
    const s = Math.min(steps - 1, Math.floor(d * steps));
    const f = d * steps - s;
    let k = s / Math.max(1, steps - 1);
    if (inward) k = 1 - k;
    const li = Math.round(k * (LUT_SIZE - 1)) * 3;
    const bevel = 1 - edge * 0.25 * (1 - smooth(0, 0.18, f)) + edge * 0.12 * smooth(0.82, 1, f) * (dx > dy ? 1 : -1);
    out[o] = lut[li] * bevel; out[o + 1] = lut[li + 1] * bevel; out[o + 2] = lut[li + 2] * bevel;
  });
}

export function drawGlass(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const cols = Math.round(p.tiles);
  const rows = Math.max(1, Math.round(cols * (h / w)));
  const refract = (p.refract / 100) * 0.6;
  const frost = p.frost / 100;
  const circle = p.shape === 1;
  const time = t - T0;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const cx = Math.floor(u * cols), cy = Math.floor(v * rows);
    const lx = u * cols - cx - 0.5, ly = v * rows - cy - 0.5; // -0.5..0.5 dentro de la celda
    const d = circle ? Math.hypot(lx, ly) * 2 : Math.max(Math.abs(lx), Math.abs(ly)) * 2;
    const inside = circle ? d < 1 : true;
    // Lente: el fondo se desplaza hacia el borde de cada pieza.
    const bend = inside ? refract * d * d : 0;
    const su = u + lx * bend / cols * 4, sv = v + ly * bend / rows * 4;
    let f = softField(su * 2, sv * 2, time);
    if (frost > 0) f += frost * 0.08 * (hash(u * 913, v * 577) - 0.5);
    const li = Math.min(LUT_SIZE - 1, Math.max(0, Math.round(f * (LUT_SIZE - 1)))) * 3;
    const rim = inside ? smooth(0.82, 1, d) : 0;
    const hl = inside ? 0.18 * Math.max(0, -lx - ly) * (1 - d * 0.5) : 0;
    const k = 1 + hl - rim * 0.12;
    out[o] = Math.min(255, lut[li] * k + rim * 30);
    out[o + 1] = Math.min(255, lut[li + 1] * k + rim * 30);
    out[o + 2] = Math.min(255, lut[li + 2] * k + rim * 30);
  });
}

export function drawBeehive(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const { dark } = darkestLightest(state);
  const size = 0.02 + (p.cell / 100) * 0.12; // radio de la celda, relativo al alto
  const gap = (p.gap / 100) * 0.25;
  const aspect = w / h;
  const time = t - T0;
  const sq3 = Math.sqrt(3);
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    // Coordenadas axiales de la grilla hexagonal (vértice arriba) y redondeo al hexágono más cercano.
    const x = (u - 0.5) * aspect / size, y = (v - 0.5) / size;
    const q = (sq3 / 3) * x - y / 3, r = (2 / 3) * y;
    let rx = Math.round(q), rz = Math.round(r);
    const ry = Math.round(-q - r);
    const dx = Math.abs(rx - q), dy = Math.abs(ry - (-q - r)), dz = Math.abs(rz - r);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
    const cx = sq3 * (rx + rz / 2), cy = 1.5 * rz;
    const lx = x - cx, ly = y - cy;
    // Distancia hexagonal al centro (1 en el borde).
    const ax = Math.abs(lx), ay = Math.abs(ly);
    const hd = Math.max(ax, ax * 0.5 + ay * (sq3 / 2)) / (sq3 / 2); // 1 en el borde
    const inside = 1 - smooth(1 - gap - 0.06, 1 - gap, hd);
    const f = softField((cx * size) / aspect * 1.6 + 0.5, cy * size * 1.6 + 0.5, time);
    const li = Math.min(LUT_SIZE - 1, Math.max(0, Math.round(f * (LUT_SIZE - 1)))) * 3;
    const bevel = 1 + 0.1 * (-ly / 1.2) * inside;
    out[o] = dark[0] + (lut[li] * bevel - dark[0]) * inside;
    out[o + 1] = dark[1] + (lut[li + 1] * bevel - dark[1]) * inside;
    out[o + 2] = dark[2] + (lut[li + 2] * bevel - dark[2]) * inside;
  });
}

export function drawBalls(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const { sorted } = darkestLightest(state);
  const back = paletteLut([sorted[sorted.length - 1], sorted[Math.max(0, sorted.length - 2)]], 256);
  const balls = state.colors.map((c, i) => ({ rgb: rgbOf(c), i }));
  const aspect = w / h;
  const radius = 0.08 + (p.size / 100) * 0.22;
  const time = t - T0;
  const pos = balls.map(({ i }) => {
    const px = (state.points[i]?.[0] ?? 0.5) + 0.03 * Math.sin(time * 0.6 + i * 1.9);
    const py = (state.points[i]?.[1] ?? 0.5) + 0.03 * Math.cos(time * 0.5 + i * 1.3);
    return [px * aspect, py];
  });
  const L = [-0.45, -0.6, 0.66];
  pixelPass(ctx, w, h, Math.min(maxRes, 720), (u, v, out, o) => {
    const x = u * aspect;
    const bi = Math.round(v * 255) * 3;
    let r = back[bi], g = back[bi + 1], b = back[bi + 2];
    // Sombras de contacto suaves, debajo de todas las esferas.
    for (const [cx, cy] of pos) {
      const d = Math.hypot((x - cx - radius * 0.25) / 1.3, (v - cy - radius * 0.9) / 0.5);
      const s = Math.exp(-((d / radius) ** 2) * 2.2) * 0.35;
      r *= 1 - s; g *= 1 - s; b *= 1 - s;
    }
    for (let j = 0; j < balls.length; j++) {
      const dx = (x - pos[j][0]) / radius, dy = (v - pos[j][1]) / radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const nz = Math.sqrt(1 - d2);
      const diff = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
      const spec = Math.pow(Math.max(0, nz * 0.9 + diff * 0.45 - 0.55) * 2.2, 8) * (p.shine / 100);
      const shade = 0.35 + 0.75 * diff;
      const aa = smooth(1, 0.96, d2);
      const c = balls[j].rgb;
      r += (Math.min(255, c[0] * shade + 255 * spec) - r) * aa;
      g += (Math.min(255, c[1] * shade + 255 * spec) - g) * aa;
      b += (Math.min(255, c[2] * shade + 255 * spec) - b) * aa;
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  });
}

export function drawGlint(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const density = p.sparkles / 100;
  const size = 0.3 + (p.size / 100) * 1.2;
  const time = t - T0;
  const aspect = w / h;
  const cells = 26;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const f = softField(u * 1.4, v * 1.4, time * 0.6) * 0.6 + v * 0.4;
    const li = Math.min(LUT_SIZE - 1, Math.max(0, Math.round(f * (LUT_SIZE - 1)))) * 3;
    let r = lut[li], g = lut[li + 1], b = lut[li + 2];
    // Destellos en forma de estrella de cuatro puntas, uno posible por celda.
    const gx = u * cells * aspect, gy = v * cells;
    const cx = Math.floor(gx), cy = Math.floor(gy);
    let s = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const ix = cx + ox, iy = cy + oy;
      const hsh = hash(ix * 1.31, iy * 2.17);
      if (hsh > density * 0.45) continue;
      const px = ix + 0.2 + 0.6 * hash(ix + 7.1, iy), py = iy + 0.2 + 0.6 * hash(ix, iy + 3.3);
      const tw = 0.5 + 0.5 * Math.sin(time * 2.2 + hsh * 60);
      const dx = Math.abs(gx - px), dy = Math.abs(gy - py);
      const k = size * (0.4 + hsh * 2) * tw;
      const star = Math.max(0, 1 - dx * dy * 40 / k) * Math.exp(-(dx + dy) * 2.4 / k) + Math.exp(-(dx * dx + dy * dy) * 30 / k);
      s = Math.max(s, star);
    }
    s = Math.min(1, s);
    r += (255 - r) * s; g += (255 - g) * s; b += (255 - b) * s;
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  });
}

export function drawSkyline(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const { sorted } = darkestLightest(state);
  const sky = paletteLut([sorted[Math.max(0, sorted.length - 2)], sorted[sorted.length - 1]], 256);
  const depthLut = paletteLut([...sorted].reverse(), 256);
  const layers = Math.round(p.layers);
  const ground = p.ground / 100;
  const height = 0.15 + (p.height / 100) * 0.5;
  const windows = p.windows / 100;
  const time = t - T0;
  const aspect = w / h;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const si = Math.round(v * 255) * 3;
    let r = sky[si], g = sky[si + 1], b = sky[si + 2];
    for (let i = 0; i < layers; i++) {
      const depth = i / Math.max(1, layers - 1);
      const bw = (0.025 + 0.035 * (1 - depth)) / aspect * 2.2; // ancho de los edificios
      const x = u / bw + i * 37.1 + time * 0.02 * (1 - depth);
      const bi = Math.floor(x);
      const hh = hash(bi, i * 7.7);
      const bh = height * (0.35 + 0.65 * hh) * (0.55 + depth * 0.45);
      const base = 1 - ground * (1 - depth) * 0.6;
      let top = base - bh;
      // Algunas torres tienen remate o antena.
      const fx = x - bi;
      if (hh > 0.8 && Math.abs(fx - 0.5) < 0.12) top -= bh * 0.18;
      if (v < top || v > base + 0.002 + (i === layers - 1 ? 1 : 0)) continue;
      const ci = Math.round((0.2 + depth * 0.8) * 255) * 3;
      r = depthLut[ci]; g = depthLut[ci + 1]; b = depthLut[ci + 2];
      // Ventanas encendidas en los edificios cercanos.
      if (windows > 0 && depth > 0.4) {
        const wx = Math.floor(fx * 6), wy = Math.floor((v - top) / (0.012 + 0.006 * depth));
        const lit = hash(bi * 13 + wx, wy + i * 31) < windows * 0.45 && (fx * 6 - wx) > 0.3 && ((v - top) / (0.012 + 0.006 * depth) - wy) > 0.35 && fx > 0.08 && fx < 0.92;
        if (lit) { r += (255 - r) * 0.65 * depth; g += (230 - g) * 0.6 * depth; b += (170 - b) * 0.5 * depth; }
      }
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  });
}

const formBuffer = document.createElement('canvas');

/** Forms: una silueta rellena con un degradado diagonal (colores 2..n) sobre el primer color como fondo. */
export function drawForms(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const p = state.params;
  const shape = SILHOUETTES[Math.round(p.shape)] ?? SILHOUETTES[0];
  const path = silhouettePath(shape);
  const cols = state.colors.length > 1 ? state.colors.slice(1) : state.colors;
  const S = (Math.min(w, h) * p.size) / 100;
  const cx = (w * p.x) / 100, cy = (h * p.y) / 100;
  const md = Math.max(shape.w, shape.h);
  const sx = (S / md) * (p.stretchX / 100), sy = (S / md) * (p.stretchY / 100);
  if (formBuffer.width !== w || formBuffer.height !== h) { formBuffer.width = w; formBuffer.height = h; }
  const x = formBuffer.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, w, h);
  const place = () => {
    x.translate(cx, cy);
    x.rotate((p.rotate * Math.PI) / 180);
    x.transform(1, 0, Math.tan((p.skew * Math.PI) / 180), 1, 0, 0);
    x.scale(sx, sy);
    x.translate(-shape.w / 2, -shape.h / 2);
  };
  // 1) Relleno: degradado lineal de esquina a esquina, recortado por la silueta.
  x.save();
  place();
  x.clip(path, 'evenodd');
  x.setTransform(1, 0, 0, 1, 0, 0);
  const g = x.createLinearGradient(cx - S / 2, cy - S / 2, cx + S / 2, cy + S / 2);
  cols.forEach((c, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), c));
  x.fillStyle = g;
  x.fillRect(cx - S, cy - S, 2 * S, 2 * S);
  x.restore();
  // 2) Desvanecido del borde: máscara alfa lineal en un ángulo propio de cada forma.
  const ang = fadeAngle(shape);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const f = Math.min(1, Math.max(0, p.fade / 100));
  const a = 0.72 - f * 0.24, b = a + (1 - a) * 0.62;
  const m = x.createLinearGradient(cx - dx * S * 0.55, cy - dy * S * 0.55, cx + dx * S * 0.55, cy + dy * S * 0.55);
  m.addColorStop(0, 'rgba(255,255,255,1)');
  m.addColorStop(a, 'rgba(255,255,255,1)');
  m.addColorStop(b, `rgba(255,255,255,${1 - f * 0.32})`);
  m.addColorStop(1, `rgba(255,255,255,${0.5 * (1 - f) + 0.025})`);
  x.save();
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = m;
  place();
  x.fill(path, 'evenodd');
  x.restore();
  // 3) Fondo.
  ctx.fillStyle = state.colors[0];
  ctx.fillRect(0, 0, w, h);
  // 4) Resplandor: copia desenfocada en modo pantalla.
  const B = Math.min(1, Math.max(0, p.bloom / 100));
  if (B > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.12 + B * 0.24;
    ctx.filter = `blur(${Math.max(4, S * (0.014 + B * 0.024))}px)`;
    ctx.drawImage(formBuffer, 0, 0);
    ctx.restore();
  }
  // 5) La forma, con un desenfoque leve (más en las formas "soft").
  const soft = shape.formId.startsWith('soft-');
  const bl = Math.max(soft ? 1.2 : 0, S * (soft ? 0.006 : 0.0015)) + (S * (p.blur ?? 0)) / 100 * 0.06;
  ctx.save();
  ctx.filter = bl > 0 ? `blur(${bl}px)` : 'none';
  ctx.drawImage(formBuffer, 0, 0);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tipos que completan los del original

/** Still: mesh quieto con ondas y rotación; los puntos salen de una semilla ("posiciones"). */
export function drawStill(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, maxRes: number) {
  const p = state.params;
  const labs = state.colors.map((c) => {
    const l = paletteLut([c, c], 2);
    return [l[0], l[1], l[2]];
  });
  const n = labs.length;
  const seed = p.positions;
  const pts = labs.map((_, i) => [0.15 + 0.7 * hash(i * 3.1 + seed, seed * 0.7), 0.15 + 0.7 * hash(seed * 1.3, i * 5.7 + seed)]);
  const power = 1 + (p.mixing / 100) * 3.5;
  const rot = (p.rotation * Math.PI) / 180;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const wx = (p.waveX / 100) * 0.12, wy = (p.waveY / 100) * 0.12;
  const sx = (p.shiftX / 100) * Math.PI * 2, sy = (p.shiftY / 100) * Math.PI * 2;
  const aspect = w / h;
  pixelPass(ctx, w, h, Math.min(maxRes, 420), (u, v, out, o) => {
    let x = (u - 0.5) * aspect, y = v - 0.5;
    [x, y] = [x * cr - y * sr, x * sr + y * cr];
    x = x / aspect + 0.5; y += 0.5;
    x += wx * Math.sin(y * 7 + sx);
    y += wy * Math.sin(x * 6 + sy);
    let r = 0, g = 0, b = 0, W = 0;
    for (let j = 0; j < n; j++) {
      const dx = (x - pts[j][0]) * aspect, dy = y - pts[j][1];
      const wgt = 1 / ((dx * dx + dy * dy) ** power + 1e-5);
      r += labs[j][0] * wgt; g += labs[j][1] * wgt; b += labs[j][2] * wgt; W += wgt;
    }
    out[o] = r / W; out[o + 1] = g / W; out[o + 2] = b / W;
  });
}

/** iOS: fondo vertical suave con dos brillos grandes, como un fondo de pantalla de teléfono. */
export function drawIos(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  const lut = paletteLut(state.colors, 48, state.stops);
  for (let i = 0; i < 48; i++) g.addColorStop(i / 47, `rgb(${lut[i * 3]},${lut[i * 3 + 1]},${lut[i * 3 + 2]})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const glow = state.params.glow / 100;
  const spots: [number, number, number, string][] = [
    [0.2, 0.18, 0.75, state.colors[0]],
    [0.85, 0.75, 0.8, state.colors[state.colors.length - 1]],
    [0.65, 0.35, 0.55, state.colors[Math.floor(state.colors.length / 2)]],
  ];
  for (const [x, y, r, c] of spots) {
    const R = r * Math.max(w, h);
    const rg = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, R);
    const [cr, cg, cb] = rgbOf(c);
    rg.addColorStop(0, `rgba(${cr},${cg},${cb},${0.75 * glow})`);
    rg.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Arch: arcos concéntricos desde abajo, una banda por color. */
export function drawArch(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, maxRes: number) {
  const p = state.params;
  const n = state.colors.length;
  const rgbs = state.colors.map(rgbOf);
  const edges = [0, ...state.stops, 1];
  const aspect = w / h;
  const soft = 0.004 + (p.softness / 100) * 0.08;
  const reach = 0.6 + (p.size / 100) * 0.9;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const d = Math.hypot((u - 0.5) * aspect, (v - 1.02)) / reach;
    // Banda desde afuera hacia adentro: el primer color es el arco exterior.
    const t = 1 - Math.min(1, d);
    let k = 0;
    while (k < n - 1 && t > edges[k + 1]) k++;
    const c0 = rgbs[k];
    const next = rgbs[Math.min(n - 1, k + 1)];
    const f = k < n - 1 ? smooth(edges[k + 1] - soft, edges[k + 1] + soft, t) : 0;
    out[o] = c0[0] + (next[0] - c0[0]) * f;
    out[o + 1] = c0[1] + (next[1] - c0[1]) * f;
    out[o + 2] = c0[2] + (next[2] - c0[2]) * f;
  });
}

/** Noise: ruido estirado en una dirección y llevado a la paleta. */
export function drawNoise(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, maxRes: number) {
  const p = state.params;
  const lut = paletteLut(state.colors, LUT_SIZE, state.stops);
  const a = (p.angle * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const stretch = 1 + (p.stretch / 100) * 7;
  const spread = 0.5 + (p.spread / 100) * 1.5;
  const aspect = w / h;
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    const x = (u - 0.5) * aspect, y = v - 0.5;
    const q = x * ca + y * sa, r = -x * sa + y * ca;
    const nx = q * 2.2, ny = r * 2.2 * stretch;
    const f = vnoise(nx + 3.1, ny) * 0.55 + vnoise(nx * 2.1, ny * 2.1 + 7) * 0.3 + vnoise(nx * 4.3, ny * 4.3) * 0.15;
    const t = 0.5 + (f - 0.5) * spread * 1.8 + q * 0.35;
    sample(lut, Math.min(1, Math.max(0, t)), out, o);
  });
}

/** Retro: cielo en bandas, sol rayado y una grilla en perspectiva que avanza. */
export function drawRetro(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const p = state.params;
  const { sorted } = darkestLightest(state);
  const sky = paletteLut([...state.colors].reverse(), 256, state.stops ? [...state.stops].reverse().map((s) => 1 - s) : undefined);
  const floor = rgbOf(sorted[0]);
  const line = rgbOf(sorted[sorted.length - 1]);
  const horizon = 0.62;
  const time = t - T0;
  const aspect = w / h;
  const sunR = 0.16 + (p.sun / 100) * 0.16;
  const sun = paletteLut([sorted[sorted.length - 1], state.colors[Math.floor(state.colors.length / 2)]], 2);
  pixelPass(ctx, w, h, maxRes, (u, v, out, o) => {
    if (v < horizon) {
      const si = Math.round((v / horizon) * 255) * 3;
      let r = sky[si], g = sky[si + 1], b = sky[si + 2];
      const dx = (u - 0.5) * aspect, dy = v - (horizon - sunR * 0.55);
      const d = Math.hypot(dx, dy);
      if (d < sunR) {
        // Franjas horizontales que se ensanchan hacia abajo.
        const yy = (v - (horizon - sunR * 1.55)) / (sunR * 1.1);
        const cut = yy > 0.45 && ((yy * 9) % 1) < 0.25 + (yy - 0.45) * 0.9;
        if (!cut) {
          const k = 1 - smooth(sunR - 0.004, sunR, d);
          const mix = Math.min(1, Math.max(0, (v - (horizon - sunR * 1.55)) / (sunR * 1.1)));
          r += (sun[0] + (sun[3] - sun[0]) * mix - r) * k;
          g += (sun[1] + (sun[4] - sun[1]) * mix - g) * k;
          b += (sun[2] + (sun[5] - sun[2]) * mix - b) * k;
        }
      }
      out[o] = r; out[o + 1] = g; out[o + 2] = b;
      return;
    }
    // Suelo: proyección en perspectiva de una grilla.
    const z = 1 / (v - horizon + 0.001);
    const gx = (u - 0.5) * aspect * z * 0.9;
    const gz = z * 0.35 + time * 0.6 * (p.speedGrid / 100 + 0.2);
    const fx = Math.abs(gx - Math.round(gx)), fz = Math.abs(gz - Math.round(gz));
    const width = 0.02 * z * 0.4 + 0.01;
    const lineK = Math.max(1 - smooth(0, width, fx), 1 - smooth(0, width * 1.6, fz)) * Math.min(1, (v - horizon) * 12);
    const fog = Math.exp(-(v - horizon) * 9);
    out[o] = floor[0] + (line[0] - floor[0]) * Math.max(lineK, fog * 0.6);
    out[o + 1] = floor[1] + (line[1] - floor[1]) * Math.max(lineK, fog * 0.6);
    out[o + 2] = floor[2] + (line[2] - floor[2]) * Math.max(lineK, fog * 0.6);
  });
}

