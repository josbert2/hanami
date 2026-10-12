// @ts-nocheck
// Lines y Glow: tubos que siguen una forma, y formas cerradas con brillo de borde.
import { hexToOklab, hexToRgb, oklabToRgb, paletteLut, rgbToHex } from '../lib/color';
import { CLOSED_FORMS, type LineSpec } from '../lib/lines';

type P = [number, number];
const TAU = Math.PI * 2;
const T0 = 20.75;

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i / (n - 1));

/** Puntos de cada forma en un espacio unitario de unos ±0.5. */
const FORMS: Record<string, (l: LineSpec, rnd: () => number) => P[]> = {
  circle: () => range(65).slice(0, -1).map((p) => [Math.cos(p * TAU) * 0.5, Math.sin(p * TAU) * 0.5]),
  ellipse: () => range(65).slice(0, -1).map((p) => [Math.cos(p * TAU) * 0.5, Math.sin(p * TAU) * 0.32]),
  blob: (l, rnd) => {
    const a = rnd() * TAU, b = rnd() * TAU, k = 0.1 + (l.curl / 100) * 0.16;
    return range(73).slice(0, -1).map((p) => {
      const t = p * TAU, r = 0.5 * (1 + k * (Math.sin(3 * t + a) + 0.6 * Math.sin(5 * t + b))) / (1 + k);
      return [Math.cos(t) * r, Math.sin(t) * r];
    });
  },
  squircle: (l) => {
    const n = 2 / (2.4 + (2.2 * l.curl) / 100);
    return range(73).slice(0, -1).map((p) => {
      const t = p * TAU, c = Math.cos(t), s = Math.sin(t);
      return [Math.sign(c) * Math.abs(c) ** n * 0.5, Math.sign(s) * Math.abs(s) ** n * 0.5];
    });
  },
  egg: (l) => range(65).slice(0, -1).map((p) => {
    const t = p * TAU, k = 0.12 + (l.curl / 100) * 0.14;
    return [Math.cos(t) * 0.4 * (1 - k * Math.sin(t)), Math.sin(t) * 0.5];
  }),
  crescent: (l) => {
    const off = 0.14 + (l.curl / 100) * 0.16;
    const outer = range(40).map((p) => { const t = -Math.PI * 0.82 + p * Math.PI * 1.64; return [Math.cos(t) * 0.5, Math.sin(t) * 0.5] as P; });
    const inner = range(40).map((p) => { const t = Math.PI * 0.72 - p * Math.PI * 1.44; return [off + Math.cos(t) * 0.42, Math.sin(t) * 0.42] as P; });
    return [...outer, ...inner];
  },
  flower: (l) => {
    const k = Math.min(8, Math.max(3, Math.round(l.turns))), n = 0.08 + (0.17 * l.curl) / 100;
    return range(121).slice(0, -1).map((p) => { const t = p * TAU, r = (0.5 * (1 + n * Math.cos(k * t))) / (1 + n); return [Math.cos(t) * r, Math.sin(t) * r]; });
  },
  spark: (l) => {
    const n = 0.35 + (0.4 * l.curl) / 100;
    return range(121).slice(0, -1).map((p) => { const t = p * TAU, r = (0.5 * (1 + n * Math.cos(4 * t))) / (1 + n); return [Math.cos(t) * r, Math.sin(t) * r]; });
  },
  curve: (l) => range(40).map((p) => [p - 0.5, 0.22 * Math.sin(p * Math.PI * (0.6 + l.curl / 100)) - 0.1]),
  wave: (l, rnd) => {
    const A = (0.06 + (0.22 * l.curl) / 100) * (3 / Math.max(3, l.turns));
    const c = rnd() * TAU, o = rnd() * TAU, r = 0.15 * rnd(), w = 0.5 + rnd(), d = (rnd() - 0.5) * 0.2;
    return range(120).map((p) => [p - 0.5, A * (1 + r * Math.sin(c + p * TAU * w)) * Math.sin(o + p * TAU * l.turns) + d * (p - 0.5)]);
  },
  zigzag: (l) => {
    const n = Math.max(2, Math.round(l.turns * 2)), A = 0.08 + (0.2 * l.curl) / 100;
    return range(n + 1).map((p, i) => [p - 0.5, i % 2 ? A : -A]);
  },
  loop: (l) => range(200).map((p) => {
    const t = p * TAU * l.turns, k = 0.05 + (0.1 * l.curl) / 100;
    return [p - 0.5 - k * Math.sin(t), -k * Math.cos(t) * 1.4];
  }),
  spiral: (l) => {
    const r0 = 0.05 + 0.13 * (1 - l.curl / 100);
    return range(240).map((m) => { const t = m * TAU * l.turns, r = r0 + (0.48 - r0) * m; return [Math.cos(t) * r, Math.sin(t) * r]; });
  },
  bouncy: (l) => range(160).map((p) => [p - 0.5, -Math.abs(Math.sin(Math.PI * l.turns * p)) * (1 - p * 0.65) * (0.25 + (0.2 * l.curl) / 100) + 0.15]),
  scribble: (l, rnd) => {
    const n = Math.max(6, Math.round(l.turns * 6));
    const pts: P[] = [];
    let x = 0, y = 0, a = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      a += (rnd() - 0.5) * (1.2 + (2.4 * l.curl) / 100);
      x += Math.cos(a) * 0.2; y += Math.sin(a) * 0.2;
      pts.push([x, y]);
    }
    return normalize(pts);
  },
  snake: (l) => {
    const rows = Math.max(1, Math.round(l.turns)), half = 0.5 / rows, pts: P[] = [];
    for (let r = 0; r < rows; r++) {
      const y = -0.5 + half + r * 2 * half, dir = r % 2 ? -1 : 1;
      for (let i = 0; i <= 10; i++) pts.push([dir * (-0.4 + i * 0.08), y]);
      if (r < rows - 1) for (let i = 1; i < 10; i++) {
        const t = -Math.PI / 2 + (i / 10) * Math.PI;
        pts.push([dir * (0.4 + Math.cos(t) * half * (l.curl / 100)), y + half + Math.sin(t) * half]);
      }
    }
    return pts;
  },
  worm: (l) => range(120).map((p) => [p - 0.5, (0.12 + (0.12 * l.curl) / 100) * Math.sin(TAU * l.turns * p) * (0.6 + 0.4 * Math.sin(Math.PI * p))]),
  pill: (l) => { const L = 0.004 + (0.2 * l.curl) / 100; return [[-L / 2, 0], [L / 2, 0]]; },
  ring: () => range(80).map((p) => [Math.cos(p * TAU - Math.PI / 2) * 0.5, Math.sin(p * TAU - Math.PI / 2) * 0.5]),
  sq: () => {
    const c: P[] = [[0, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0, -0.5]];
    return c;
  },
  arc: (l) => range(60).map((p) => { const t = Math.PI + p * Math.PI * (0.6 + (0.4 * l.curl) / 100); return [Math.cos(t) * 0.5, Math.sin(t) * 0.5 + 0.25]; }),
};

function normalize(pts: P[]): P[] {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = Math.max(maxX - minX, maxY - minY) || 1;
  return pts.map(([x, y]) => [(x - (minX + maxX) / 2) / s, (y - (minY + maxY) / 2) / s]);
}

/** Puntos base de una línea: centrados y con la amplitud aplicada en Y. */
function basePoints(l: LineSpec): P[] {
  let pts: P[];
  if (l.pts && l.pts.length >= 2) pts = l.pts;
  else {
    const make = FORMS[l.form] ?? FORMS.curve;
    pts = make(l, mulberry(l.seed * 7919 + l.turns * 131 + 17));
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const k = 0.4 + (1.2 * l.amp) / 100;
  return pts.map(([x, y]) => [x - cx, (y - cy) * k]);
}

/** Catmull-Rom y remuestreo por longitud de arco a `n` puntos. */
function smoothCurve(pts: P[], closed: boolean, n: number): P[] {
  if (pts.length < 3) {
    return range(n).map((t) => [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t]);
  }
  const get = (i: number) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))]);
  const dense: P[] = [];
  const segs = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    for (let s = 0; s < 12; s++) {
      const t = s / 12, t2 = t * t, t3 = t2 * t;
      dense.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  dense.push(closed ? dense[0] : pts[pts.length - 1]);
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const total = acc[acc.length - 1] || 1;
  const out: P[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / (n - 1)) * total;
    while (j < acc.length - 2 && acc[j + 1] < target) j++;
    const f = (target - acc[j]) / ((acc[j + 1] - acc[j]) || 1);
    out.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f]);
  }
  return out;
}

/** Posición en la paleta a lo largo del recorrido: onda triangular con desfase y rango. */
function blendAt(l: LineSpec, t: number) {
  const tt = l.reverse ? 1 - t : t;
  const o = ((((tt * (l.span ?? 100)) / 100 + (l.shift ?? 0) / 100) / 2) % 1 + 1) % 1;
  return 1 - Math.abs(1 - 2 * o);
}

interface Built { pts: P[]; normals: P[]; widths: number[]; S: number }

function build(l: LineSpec, W: number, H: number, time: number): Built {
  const closed = CLOSED_FORMS.has(l.form);
  const n = closed ? 200 : 240;
  const curve = smoothCurve(basePoints(l), closed, n);
  const min = Math.min(W, H);
  const S = (min * l.scale) / 100;
  const a = (l.rotate * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const cx = (l.x / 100) * W, cy = (l.y / 100) * H;
  const pts: P[] = curve.map(([x, y]) => [cx + (x * ca - y * sa) * S, cy + (x * sa + y * ca) * S]);
  const normals: P[] = pts.map((_, i) => {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  });
  const b = (l.width / 100) * 0.18 * min * (l.scale / 100) * 0.5;
  const taper = l.taper / 100;
  const widths = pts.map((_, i) => {
    const t = i / (pts.length - 1), j = Math.min(1, Math.min(t, 1 - t) / 0.25);
    return Math.max(0.6, b * (1 - taper * (1 - j) ** 2));
  });
  if (l.sway > 0) {
    const ph1 = l.seed * 0.37, ph2 = l.seed * 0.71;
    const P = (tm: number, t: number) => Math.sin(1.1 * tm + ph1 + 3 * t) + 0.35 * Math.sin(2.3 * tm + ph2 + 5 * t);
    pts.forEach((p, i) => {
      const t = i / (pts.length - 1), env = Math.min(1, 4 * t * (1 - t) + 0.3);
      const d = (l.sway / 100) * 0.022 * min * (l.scale / 100) * env * (P(time, t) - P(T0, t));
      p[0] += normals[i][0] * d; p[1] += normals[i][1] * d;
    });
  }
  return { pts, normals, widths, S };
}

const rgbCss = (lut: Uint8Array, v: number) => {
  const i = Math.min(255, Math.max(0, Math.round(v * 255))) * 3;
  return `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`;
};

const off = document.createElement('canvas');
const off2 = document.createElement('canvas');
const sized = (c: HTMLCanvasElement, w: number, h: number) => {
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.filter = 'none';
  x.globalAlpha = 1;
  x.clearRect(0, 0, w, h);
  return x;
};

function strokeTube(x: CanvasRenderingContext2D, b: Built, lut: Uint8Array, l: LineSpec, widthK = 1, extra = 0) {
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const n = b.pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = b.pts[i], p1 = b.pts[i + 1];
    const g = x.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, rgbCss(lut, blendAt(l, i / (n - 1))));
    g.addColorStop(1, rgbCss(lut, blendAt(l, (i + 1) / (n - 1))));
    x.strokeStyle = g;
    x.lineWidth = (b.widths[i] + b.widths[i + 1]) * widthK + extra;
    x.beginPath();
    x.moveTo(p0[0], p0[1]);
    x.lineTo(p1[0], p1[1]);
    x.stroke();
  }
}

/** Mezcla de cada entrada de la tabla hacia el fondo (OKLab). */
function mixLut(lut: Uint8Array, bg: string, k: number) {
  const b = hexToRgb(bg).map((v) => v * 255);
  const out = new Uint8Array(lut.length);
  for (let i = 0; i < lut.length; i += 3) for (let c = 0; c < 3; c++) out[i + c] = lut[i + c] + (b[c] - lut[i + c]) * k;
  return out;
}

function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const R = Math.max(1, Math.round(r));
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -R; x <= R; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / (2 * R + 1);
      acc += src[y * w + Math.min(w - 1, x + R + 1)] - src[y * w + Math.max(0, x - R)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -R; y <= R; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / (2 * R + 1);
      acc += tmp[Math.min(h - 1, y + R + 1) * w + x] - tmp[Math.max(0, y - R) * w + x];
    }
  }
  return out;
}
const gaussLike = (a: Float32Array, w: number, h: number, r: number) => boxBlur(boxBlur(a, w, h, r * 0.58), w, h, r * 0.58);

/** Brillo de borde: la silueta se ilumina desde un ángulo y se apaga hacia el centro. */
function edgeGlow(ctx: CanvasRenderingContext2D, b: Built, l: LineSpec, bg: string, color: string, W: number, H: number) {
  const k = Math.min(1, 420 / Math.max(W, H));
  const w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
  const mx = sized(off2, w, h);
  mx.fillStyle = '#fff';
  mx.strokeStyle = '#fff';
  mx.beginPath();
  b.pts.forEach(([x, y], i) => (i ? mx.lineTo(x * k, y * k) : mx.moveTo(x * k, y * k)));
  if (CLOSED_FORMS.has(l.form)) {
    mx.closePath();
    mx.fill();
  } else {
    mx.lineCap = 'round';
    mx.lineJoin = 'round';
    mx.lineWidth = Math.max(1, b.widths.reduce((a, v) => a + v, 0) / b.widths.length * 2 * k);
    mx.stroke();
  }
  const data = mx.getImageData(0, 0, w, h).data;
  const A = new Float32Array(w * h);
  for (let i = 0; i < A.length; i++) A[i] = data[i * 4 + 3] / 255;
  const m = Math.min(W, H) * (0.012 + (l.edgeWidth ?? 36) * 0.0018) * k;
  const L = gaussLike(A, w, h, m * 1.05);
  const Sm = gaussLike(A, w, h, m * 0.24);
  const ang = ((l.edgeAngle ?? 90) * Math.PI) / 180, dx = Math.cos(ang), dy = Math.sin(ang);
  const strength = (l.edgeStrength ?? 100) / 100;
  const tanh1 = Math.tanh(1);
  const bgLab = hexToOklab(bg), fgLab = hexToOklab(color);
  const img = mx.createImageData(w, h);
  const o = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const a = A[i];
    if (a <= 0.001) continue;
    const gx = (L[y * w + Math.min(w - 1, x + 1)] - L[y * w + Math.max(0, x - 1)]) * 0.5;
    const gy = (L[Math.min(h - 1, y + 1) * w + x] - L[Math.max(0, y - 1) * w + x]) * 0.5;
    const light = -(gx * dx + gy * dy) * m * 2.2;
    let R = Math.min(1, Math.max(0, (light + 0.45) / 1.45));
    R = R * R * (3 - 2 * R);
    const field = (0.13 + 0.87 * R) * ((0.88 * Math.tanh(2 * (1 - L[i]))) / tanh1 + (0.2 * Math.tanh(2 * (1 - Sm[i]))) / tanh1);
    const T = Math.min(1.25, strength * field);
    const t = Math.min(1, T);
    let rgb = oklabToRgb([bgLab[0] + (fgLab[0] - bgLab[0]) * t, bgLab[1] + (fgLab[1] - bgLab[1]) * t, bgLab[2] + (fgLab[2] - bgLab[2]) * t]);
    if (T > 1) { const u = (T - 1) / 0.25; rgb = rgb.map((c) => c + (1 - c) * u * 0.8) as typeof rgb; }
    const dither = (Math.random() - 0.5) / 255;
    o[i * 4] = (rgb[0] + dither) * 255; o[i * 4 + 1] = (rgb[1] + dither) * 255; o[i * 4 + 2] = (rgb[2] + dither) * 255;
    o[i * 4 + 3] = a * 255;
  }
  mx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off2, 0, 0, W, H);
  ctx.restore();
}

/** Dibuja todas las líneas sobre el fondo (primer color). */
export function drawLineSet(ctx: CanvasRenderingContext2D, colors: string[], lines: LineSpec[], W: number, H: number, t: number) {
  const bg = colors[0];
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const cols = colors.length > 1 ? colors.slice(1) : colors;
  const lut = paletteLut(cols, 256);
  const min = Math.min(W, H);
  for (const l of lines) {
    const b = build(l, W, H, t);
    const closed = CLOSED_FORMS.has(l.form);
    if (l.edgeGlow) {
      const i = Math.round(blendAt(l, 0.5) * 255) * 3;
      edgeGlow(ctx, b, l, bg, rgbToHex([lut[i] / 255, lut[i + 1] / 255, lut[i + 2] / 255]), W, H);
      continue;
    }
    const x = sized(off, W, H);
    if (closed) {
      // Relleno con el degradado a lo ancho de la forma.
      const xs = b.pts.map((p) => p[0]);
      const g = x.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, rgbCss(lut, blendAt(l, i / 8)));
      x.fillStyle = g;
      x.beginPath();
      b.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
      x.closePath();
      x.fill();
    } else {
      const body = (l.body ?? 0) / 100;
      if (body > 0) {
        // Volumen: borde más oscuro y un núcleo brillante difuminado dentro.
        strokeTube(x, b, mixLut(lut, bg, 0.34 * body), l);
        const maxW = Math.max(...b.widths) * 2;
        x.save();
        x.globalCompositeOperation = 'source-atop';
        x.filter = `blur(${maxW * (0.28 + 0.22 * body)}px)`;
        strokeTube(x, b, lut, l, 1 - 0.45 * body, 2);
        x.restore();
      } else {
        strokeTube(x, b, lut, l);
      }
    }
    const s = (l.shadow ?? 0) / 100, bl = (l.blur ?? 0) / 100;
    ctx.save();
    if (s > 0) {
      ctx.shadowColor = `rgba(24,12,28,${0.16 + 0.26 * s})`;
      ctx.shadowBlur = min * 0.028 * s;
      ctx.shadowOffsetX = min * 0.006 * s;
      ctx.shadowOffsetY = min * 0.012 * s;
    }
    if (bl > 0) ctx.filter = `blur(${bl * 0.05 * min}px)`;
    ctx.drawImage(off, 0, 0);
    ctx.restore();
  }
}
