// @ts-nocheck
// Port fiel de los renderers canvas del Gradient Builder original (lote A):
// BOKASHI→SUNRISE, SMESH→STILL, STRIPE→STRIPES, BARS/COLS→BARS, PRISM2/PRISM→PRISM,
// RING→RINGS, WAVE→WAVES, RETRO→RETRO. Mismas constantes y fórmulas que el bundle.
import type { GradientState } from '../lib/types';

type V3 = [number, number, number];

const GE = 20.75; // reloj inicial del original

// ───────────────────────── utilidades del original ─────────────────────────

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const fract = (x: number) => x - Math.floor(x);
const sstep = (e: number) => {
  const t = Math.min(1, Math.max(0, e));
  return t * t * (3 - 2 * t);
};
/** smoothstep(e, t, n) con el caso degenerado del original. */
function sstep3(e: number, t: number, n: number) {
  if (t <= e) return n >= t ? 1 : 0;
  const o = Math.min(1, Math.max(0, (n - e) / (t - e)));
  return o * o * (3 - 2 * o);
}

function hexBytes(hex: string): V3 {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const t = parseInt(h.slice(0, 6), 16);
  return [(t >> 16) & 255, (t >> 8) & 255, t & 255];
}

const labCache = new Map<string, V3>();
function toLab(hex: string): V3 {
  const hit = labCache.get(hex);
  if (hit) return hit;
  const [n, o, r] = hexBytes(hex).map((a) => {
    const u = a / 255;
    return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
  });
  const l = Math.cbrt(0.4122214708 * n + 0.5363325363 * o + 0.0514459929 * r);
  const c = Math.cbrt(0.2119034982 * n + 0.6806995451 * o + 0.1073969566 * r);
  const d = Math.cbrt(0.0883024619 * n + 0.2817188376 * o + 0.6299787005 * r);
  const v: V3 = [
    0.2104542553 * l + 0.793617785 * c - 0.0040720468 * d,
    1.9779984951 * l - 2.428592205 * c + 0.4505937099 * d,
    0.0259040371 * l + 0.7827717662 * c - 0.808675766 * d,
  ];
  labCache.set(hex, v);
  return v;
}

/** OKLab → bytes sRGB redondeados (n2 del original). */
function labToBytes(e: number, t: number, n: number): V3 {
  const o = Math.pow(e + 0.3963377774 * t + 0.2158037573 * n, 3);
  const r = Math.pow(e - 0.1055613458 * t - 0.0638541728 * n, 3);
  const l = Math.pow(e - 0.0894841775 * t - 1.291485548 * n, 3);
  const f = (d: number) => {
    const a = d <= 0.0031308 ? d * 12.92 : 1.055 * Math.pow(Math.max(0, d), 0.4166666666666667) - 0.055;
    return Math.min(255, Math.max(0, Math.round(a * 255)));
  };
  return [
    f(4.0767416621 * o - 3.3077115913 * r + 0.2309699292 * l),
    f(-1.2684380046 * o + 2.6097574011 * r - 0.3413193965 * l),
    f(-0.0041960863 * o - 0.7034186147 * r + 1.707614701 * l),
  ];
}

function mixLab(a: string, b: string, t: number): V3 {
  const o = toLab(a), r = toLab(b);
  return labToBytes(o[0] + (r[0] - o[0]) * t, o[1] + (r[1] - o[1]) * t, o[2] + (r[2] - o[2]) * t);
}
/** me(): mezcla en OKLab y devuelve hex. */
function mixHex(a: string, b: string, t: number) {
  const [o, r, l] = mixLab(a, b, t);
  return `#${((1 << 24) | (o << 16) | (r << 8) | l).toString(16).slice(1)}`;
}

const evenDivs = (n: number) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n);
/** Z1: bordes de banda [0, ...divs, 1]. */
const edges = (n: number, divs?: number[]) => [0, ...(divs && divs.length === n - 1 ? divs : evenDivs(n)), 1];
/** In: peso relativo de la banda i. */
const bandWeight = (n: number, divs: number[] | undefined, i: number) => {
  const o = edges(n, divs);
  return (o[i + 1] - o[i]) * n;
};
/** $e: color (bytes) en la posición x según centros de banda, mezcla OKLab. */
function paletteAt(colors: string[], divs: number[] | undefined, x: number): V3 {
  const n = colors.length;
  const o = n <= 1 ? [0.5] : (() => { const e = edges(n, divs); return Array.from({ length: n }, (_, l) => (e[l] + e[l + 1]) / 2); })();
  if (x <= o[0]) return hexBytes(colors[0]);
  if (x >= o[o.length - 1]) return hexBytes(colors[n - 1]);
  for (let r = 0; r < o.length - 1; r++)
    if (x >= o[r] && x <= o[r + 1]) return mixLab(colors[r], colors[r + 1], (x - o[r]) / Math.max(1e-6, o[r + 1] - o[r]));
  return hexBytes(colors[n - 1]);
}

function lum(hex: string) {
  const f = (r: number) => {
    const l = r / 255;
    return l <= 0.03928 ? l / 12.92 : Math.pow((l + 0.055) / 1.055, 2.4);
  };
  const [e, t, n] = hexBytes(hex);
  return 0.2126 * f(e) + 0.7152 * f(t) + 0.0722 * f(n);
}

// ruido hash (so / ur) usado por BOKASHI y SMESH
function hash2(e: number, t: number) {
  let n = fract(e * 0.3183099) + 0.1, o = fract(t * 0.3678794) + 0.1;
  const r = n * (n + 19.19) + o * (o + 19.19);
  n += r; o += r;
  return fract(n * o);
}
function vnoise(e: number, t: number) {
  const n = Math.floor(e), o = Math.floor(t), r = e - n, l = t - o;
  const c = hash2(n, o), d = hash2(n + 1, o), a = hash2(n, o + 1), u = hash2(n + 1, o + 1);
  const h = r * r * (3 - 2 * r), p = l * l * (3 - 2 * l), f = c + (d - c) * h, m = a + (u - a) * h;
  return f + (m - f) * p;
}
// ruido de RETRO (N2 / Lu / po)
function h3(e: number, t: number, n: number) {
  const o = Math.sin(e * 127.1 + t * 311.7 + n * 74.7) * 43758.5453;
  return o - Math.floor(o);
}
function vnoise3(e: number, t: number, n: number) {
  const o = Math.floor(e), r = Math.floor(t), l = e - o, c = t - r, d = l * l * (3 - 2 * l), a = c * c * (3 - 2 * c);
  const u = h3(o, r, n), h = h3(o + 1, r, n), p = h3(o, r + 1, n), f = h3(o + 1, r + 1, n);
  return u + (h - u) * d + (p - u) * a + (u - h - p + f) * d * a;
}
function fbm(e: number, t: number, n: number, o: number) {
  let r = 0, l = 0.5, c = 1, d = 0;
  for (let a = 0; a < o; a++) { r += l * vnoise3(e * c, t * c, n + a * 31); d += l; l *= 0.5; c *= 2; }
  return r / d;
}

const rgb = ([e, t, n]: V3 | number[]) => `rgb(${e | 0},${t | 0},${n | 0})`;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// ───────────────────────── BOKASHI (SUNRISE) ─────────────────────────

const OS = 1024;
const BOKASHI_DEF = { blend: 85, hand: 20, tooth: 24, tilt: 0, curve: 0 };
const qn = (e: unknown, t: number, n = 0, o = 100) => (typeof e === 'number' && Number.isFinite(e) ? Math.min(o, Math.max(n, e)) : t);

function bokashiRamp(colors: string[], divs: number[] | undefined, blend: number): V3[] {
  const o = Math.max(1, colors.length), r = colors.map(toLab), l = edges(o, divs);
  const c = r.map((_, x) => (l[x] + l[x + 1]) / 2);
  const d = clamp01(blend / 100), a = 9 * Math.pow(1 - d, 1.6);
  const u = (b: number) => (a < 0.05 ? b : 0.5 + (0.5 * Math.tanh(a * (b - 0.5))) / Math.tanh(a / 2));
  const h: V3[] = [];
  for (let b = 0; b < OS; b++) {
    const x = (b + 0.5) / OS;
    if (o === 1 || x <= c[0]) { h.push(r[0]); continue; }
    if (x >= c[o - 1]) { h.push(r[o - 1]); continue; }
    let F = 0;
    for (; F < o - 2 && x >= c[F + 1];) F++;
    const S = u((x - c[F]) / Math.max(1e-4, c[F + 1] - c[F]));
    const A = r[F], B = r[F + 1];
    h.push([A[0] + (B[0] - A[0]) * S, A[1] + (B[1] - A[1]) * S, A[2] + (B[2] - A[2]) * S]);
  }
  const p = OS * 0.03 * d;
  if (p < 0.5) return h;
  const f = Math.ceil(p * 3), m: number[] = [];
  let C = 0;
  for (let b = -f; b <= f; b++) { const x = Math.exp(-(b * b) / (2 * p * p)); m.push(x); C += x; }
  return h.map((_, x) => {
    const F: V3 = [0, 0, 0];
    for (let S = -f; S <= f; S++) {
      const $ = h[Math.min(OS - 1, Math.max(0, x + S))], D = m[S + f] / C;
      F[0] += $[0] * D; F[1] += $[1] * D; F[2] += $[2] * D;
    }
    return F;
  });
}

function drawBokashi(img: ImageData, t: number, n: number, colors: string[], divs: number[] | undefined, P: Record<string, number>) {
  const o = {
    blend: qn(P.blend, BOKASHI_DEF.blend),
    hand: qn(P.brush, BOKASHI_DEF.hand),
    tooth: qn(P.tooth, BOKASHI_DEF.tooth),
    tilt: qn(P.tilt, BOKASHI_DEF.tilt, -45, 45),
    curve: qn(P.curve, BOKASHI_DEF.curve, -100, 100),
  };
  const ramp = bokashiRamp(colors, divs, o.blend);
  const lut = new Uint8ClampedArray(OS * 3), dark = new Float32Array(OS);
  for (let d = 0; d < OS; d++) {
    const a = ramp[d], [u, hh, p] = labToBytes(a[0], a[1], a[2]);
    lut[d * 3] = u; lut[d * 3 + 1] = hh; lut[d * 3 + 2] = p;
    dark[d] = 1 - clamp01(a[0]);
  }
  const h = o.hand / 100, m = o.tooth / 100, p = (o.tilt * Math.PI) / 180, f = o.curve / 100;
  const hr = (e: number) => Math.min(OS - 1, Math.max(0, Math.round(e * OS - 0.5)));
  const C = Math.sin(p), b = Math.cos(p), F = img.data;
  const S = h > 0 ? new Float32Array(t) : null;
  if (S) for (let $ = 0; $ < t; $++) S[$] = (vnoise((($ + 0.5) / t) * 2.5 + 7, 0.3) - 0.5) * 2 * h * 0.05;
  for (let $ = 0; $ < n; $++) {
    const D = ($ + 0.5) / n, Pp = hr(D), y = S || p !== 0 || f !== 0;
    for (let j = 0; j < t; j++) {
      let v = Pp;
      if (y) {
        const E = (j + 0.5) / t;
        let k = p === 0 ? D : 0.5 + (($ + 0.5 - n / 2) * b + (j + 0.5 - t / 2) * C) / n;
        if (f !== 0) k += f * 0.3 * (4 * (E - 0.5) * (E - 0.5) - 0.5);
        if (S) k += S[j] + (vnoise(E * 4 + 3, D * 5 + 11) - 0.5) * 2 * h * 0.02;
        v = hr(k);
      }
      const A = v * 3;
      let I = lut[A], R = lut[A + 1], M = lut[A + 2];
      if (m > 0) {
        const E = m * (0.05 + 0.145 * dark[v]) * 255, k = (hash2(j + 0.5, $ + 0.5) - 0.5) * 2 * E;
        I += k; R += k; M += k;
      }
      const w = ($ * t + j) * 4;
      F[w] = I; F[w + 1] = R; F[w + 2] = M; F[w + 3] = 255;
    }
  }
}

// ───────────────────────── SMESH (STILL) ─────────────────────────

const SMESH_DEF = { positions: 2, waveX: 100, waveXShift: 60, waveY: 100, waveYShift: 21, mixing: 93, grain: 0, rotation: 270 };

function spotPos(e: number, t: number): [number, number] {
  const n = e * 0.37, o = 0.6 + fract(e / 3) * 0.9, r = 0.8 + fract((e + 1) / 4);
  return [0.5 + 0.5 * Math.sin(t * o + n), 0.5 + 0.5 * Math.cos(t * r + n * 1.5)];
}

function drawSmesh(img: ImageData, t: number, n: number, colors: string[], divs: number[] | undefined, P: Record<string, number>) {
  const u = {
    positions: P.positions ?? SMESH_DEF.positions,
    waveX: P.waveX ?? SMESH_DEF.waveX,
    waveXShift: P.shiftX ?? SMESH_DEF.waveXShift,
    waveY: P.waveY ?? SMESH_DEF.waveY,
    waveYShift: P.shiftY ?? SMESH_DEF.waveYShift,
    mixing: P.mixing ?? SMESH_DEF.mixing,
    grain: P.meltGrain ?? SMESH_DEF.grain,
    rotation: P.rotation ?? SMESH_DEF.rotation,
  };
  const c = colors.length, d = colors.map(hexBytes), a = colors.map((_, w) => bandWeight(c, divs, w));
  const h = u.waveX / 100, p = u.waveXShift / 100, f = u.waveY / 100, m = u.waveYShift / 100;
  const C = Math.pow(Math.max(0, Math.min(1, u.mixing / 100)), 0.7), b = u.grain / 100;
  const x = ((u.rotation % 360) * Math.PI) / 180, F = Math.cos(x), S = Math.sin(x), TAU = Math.PI * 2;
  const D = 25 + 0.33 * u.positions, Pp = colors.map((_, w) => spotPos(w, D)), y = (2 - C) / 2;
  const j = Math.min(t, n), v = t / j, A = n / j, R = img.data;
  for (let M = 0; M < n; M++) {
    const w = 0.5 - (M + 0.5) / n;
    for (let E = 0; E < t; E++) {
      const B = ((E + 0.5) / t - 0.5) * v, L = w * A;
      let T = F * B - S * L + 0.5, G = S * B + F * L + 0.5, H = 0;
      if (b > 0) H = 0.4 * b * (vnoise(T * 1e3, G * 1e3) - 0.5);
      const U = 1 - sstep(Math.hypot(T - 0.5, G - 0.5));
      for (let z = 1; z <= 2; z++) {
        T += ((h * U) / z) * Math.cos(TAU * p + z * 2 * sstep(G));
        G += ((f * U) / z) * Math.cos(TAU * m + z * 2 * sstep(T));
      }
      let V = 0, K = 0, Y = 0, ie = 0;
      for (let z = 0; z < c; z++) {
        const ne = T - (Pp[z][0] + H), ae = G - (Pp[z][1] + H);
        let Z = 1 / (Math.pow(ne * ne + ae * ae, y) + 0.001);
        const ee = 8 * Math.min(1, Z);
        Z = Math.pow(Z, ee + (1 - ee) * C) * a[z];
        V += d[z][0] * Z; K += d[z][1] * Z; Y += d[z][2] * Z; ie += Z;
      }
      const te = 1 / Math.max(1e-4, ie), re = (M * t + E) * 4;
      R[re] = V * te; R[re + 1] = K * te; R[re + 2] = Y * te; R[re + 3] = 255;
    }
  }
}

// ───────────────────────── STRIPE (STRIPES) ─────────────────────────

const STRIPE_DEF = { angle: 0, softness: 14, wave: 12 };
const X4 = 2.4;

function drawStripe(img: ImageData, t: number, n: number, colors: string[], divs: number[] | undefined, P: Record<string, number>, c: number, srgb: boolean) {
  const l = { angle: P.angle ?? STRIPE_DEF.angle, softness: P.softness ?? STRIPE_DEF.softness, wave: P.wave ?? STRIPE_DEF.wave };
  const a = colors.length, u = srgb ? colors.map(hexBytes) : colors.map(toLab), h = edges(a, divs);
  const p = (l.angle / 180) * Math.PI, f = Math.sin(p), m = Math.cos(p), C = Math.abs(f) + Math.abs(m) || 1;
  const b = (l.softness / 100) * 0.5, x = (l.wave / 100) * 0.35, S = img.data;
  for (let $ = 0; $ < n; $++) {
    const D = ($ + 0.5) / n - 0.5;
    for (let Pp = 0; Pp < t; Pp++) {
      const y = (Pp + 0.5) / t - 0.5, j = -y * m + D * f;
      const v = 0.5 + (y * f + D * m) / C + x * Math.sin(j * X4 * Math.PI * 2 + c);
      let A = u[0][0], I = u[0][1], R = u[0][2];
      for (let E = 1; E < a; E++) {
        const k = sstep3(h[E] - b, h[E] + b, v);
        A += (u[E][0] - A) * k; I += (u[E][1] - I) * k; R += (u[E][2] - R) * k;
      }
      const M = srgb ? [A, I, R] : labToBytes(A, I, R), w = ($ * t + Pp) * 4;
      S[w] = M[0]; S[w + 1] = M[1]; S[w + 2] = M[2]; S[w + 3] = 255;
    }
  }
}

// ───────────────────────── BARS / COLS ─────────────────────────

const PL = 1.6, JN = 0.12, GO = Math.PI * 2, QU = 0.11;
const ENVELOPES = ['ramp', 'curve', 'flat'] as const;

function envelope(e: number, t: string, n: number) {
  const r = 0.3 * Math.sin(n * 0.27 + 0.8);
  return Array.from({ length: e }, (_, c) => {
    const d = e <= 1 ? 0.5 : c / (e - 1);
    let a: number;
    if (t === 'flat') a = 0.82;
    else if (t === 'ramp') a = 0.14 + (0.9 - 0.14) * d;
    else { const h = d * d * d * (d * (d * 6 - 15) + 10); a = 0.14 + (0.9 - 0.14) * h; }
    const u = 0.5 * Math.sin(d * GO * 0.5 + n * 0.55) + 0.32 * Math.sin(d * GO * 0.95 - n * 0.38 + 1.7) + 0.12 * Math.sin(d * GO * 1.7 + n * 0.8 + 0.5) + r;
    return Math.max(0.05, Math.min(1, a + QU * u));
  });
}

/** tp(): versión de pantalla del original (degradados de canvas por barra). */
function drawBarsCanvas(e: CanvasRenderingContext2D, t: number, n: number, o: string[], r: number[] | undefined, P: Record<string, number>, time: number) {
  const variant = P.variant ?? 0;
  const l = {
    count: P.count ?? (variant === 1 ? 18 : 7),
    gap: P.gap ?? -20,
    envelope: ENVELOPES[Math.round(P.envelope ?? 0)] ?? 'ramp',
  };
  const c = time * PL;
  const d = Math.max(1, Math.round(l.count)), a = Math.max(-0.5, Math.min(0.9, l.gap / 100)), u = envelope(d, l.envelope, c), h = 256;
  const p: V3[] = new Array(h);
  for (let D = 0; D < h; D++) p[D] = paletteAt(o, r, JN + (1 - JN) * (D / (h - 1)));
  const f = paletteAt(o, r, 0), m = `rgb(${f[0] | 0},${f[1] | 0},${f[2] | 0})`, C = `rgba(${f[0] | 0},${f[1] | 0},${f[2] | 0},0)`;
  e.fillStyle = m;
  e.fillRect(0, 0, t, n);
  const b = t / d, x = a / 2, F = Math.max(0.5, b * 0.006), S = a > 0 ? 0.035 : 0.06, N = 32;
  for (let D = 0; D < d; D++) {
    const Pp = S * (D % 2 === 0 ? -1 : 1) * (0.7 + 0.3 * Math.sin(c * 0.5 + D * 1.7)), y = 0.04 * Math.sin(c * 0.45 + D * 0.9);
    const j = (1 - u[D]) * n, v = (D + x) * b, A = (D + 1 - x) * b, I = e.createLinearGradient(0, j, 0, n);
    for (let R = 0; R < N; R++) {
      let M = R / (N - 1) + y;
      M = M < 0 ? 0 : M > 1 ? 1 : M;
      const w = p[(M * (h - 1)) | 0];
      let E = w[0], k = w[1], B = w[2];
      if (Pp > 0) { E += (255 - E) * Pp; k += (255 - k) * Pp; B += (255 - B) * Pp; } else { E *= 1 + Pp; k *= 1 + Pp; B *= 1 + Pp; }
      I.addColorStop(R / (N - 1), `rgb(${E | 0},${k | 0},${B | 0})`);
    }
    e.fillStyle = I;
    e.fillRect(v - F, j, A - v + F * 2, n - j);
    if (a >= 0) {
      const R = e.createLinearGradient(v - F, 0, v + F, 0);
      R.addColorStop(0, m); R.addColorStop(1, C);
      e.fillStyle = R; e.fillRect(v - F, j, F * 2, n - j);
      const M = e.createLinearGradient(A - F, 0, A + F, 0);
      M.addColorStop(0, C); M.addColorStop(1, m);
      e.fillStyle = M; e.fillRect(A - F, j, F * 2, n - j);
    }
  }
}

// ───────────────────────── PRISM (w4) / PRISM2 (k4) ─────────────────────────

const M0 = 0.18, S2 = 96, BS = 0.6;
const SHAPES = ['crest', 'valley', 'tide', 'slant', 'lens'] as const;
const MOTIONS = ['expand', 'gather', 'breathe'] as const;

function prismCount(e: number | undefined) {
  return typeof e === 'number' && Number.isFinite(e) ? Math.max(3, Math.min(16, Math.round(e))) : 11;
}

function fusion(P: Record<string, number>) {
  const n = (o: number | undefined, r: number, l: number, c: number) => (typeof o === 'number' && Number.isFinite(o) ? Math.min(c, Math.max(l, o)) : r);
  return {
    shape: SHAPES[Math.round(P.shape ?? 0)] ?? 'crest',
    direction: Math.round(n(P.direction, 0, 0, 3)),
    size: n(P.size, 100, 40, 180),
    height: n(P.height, 60, 0, 100),
    focus: n(P.focus, 50, 0, 100),
    position: n(P.position, 50, 0, 100),
    blend: n(P.blend, 65, 0, 100),
    facets: n(P.facets, 35, 0, 100),
    motion: MOTIONS[Math.round(P.motion ?? 0)] ?? 'expand',
    reverse: (P.reverse ?? 0) > 0,
  };
}

function lerpLut(e: V3[], t: number): V3 {
  const n = clamp01(t) * (e.length - 1), o = Math.floor(n), r = e[o], l = e[Math.min(o + 1, e.length - 1)], c = n - o;
  return [r[0] + (l[0] - r[0]) * c, r[1] + (l[1] - r[1]) * c, r[2] + (l[2] - r[2]) * c];
}

function prism2Strips(e: string[], t: number[] | undefined, P: Record<string, number>, o: number) {
  const r = prismCount(P.count), l = fusion(P);
  const c = l.motion === 'breathe' ? GE * 0.48 : o * 0.48 * (l.motion === 'gather' ? -1 : 1);
  const d = sstep((o - GE + BS) / BS), a = 1 - Math.pow(1 - d, 3);
  const u = paletteAt(e, t, l.reverse ? 1 : 0), h = Array.from({ length: 256 }, (_, b) => paletteAt(e, t, b / 255));
  const p: { start: number; end: number; colors: string[] }[] = [], f = Math.floor(-c), m = Math.ceil(r - c);
  for (const C of [-1, 1])
    for (let b = f; b < m; b++) {
      const x = Math.max(0, (b + c) / r), F = Math.min(1, (b + 1 + c) / r);
      if (F <= x) continue;
      const S = C < 0 ? (1 - F) / 2 : (1 + x) / 2, $ = C < 0 ? (1 - x) / 2 : (1 + F) / 2, D = (S + $) / 2;
      const Pp = ((D - l.focus / 100) * 2) / (l.size / 100), y = 0.5 - 0.5 * Math.cos(Math.min(1, Math.abs(Pp)) * Math.PI);
      const j = l.shape === 'valley' ? 1 - y : l.shape === 'tide' ? 0.5 + 0.34 * Math.sin(Pp * Math.PI * 1.3 + 0.6) + 0.14 * Math.sin(Pp * Math.PI * 2.1 - 0.8) : l.shape === 'slant' ? sstep(0.5 + Pp * 0.5) : y;
      const v = (l.motion === 'breathe' ? 0.045 : 0.015) * Math.sin(o * 0.32), A = (l.position - 50) * 0.009;
      const I = 0.28 + j * (l.height * 0.006) + (l.shape === 'lens' ? 0 : A) + v;
      const R = (0.025 * Math.sin(b * 1.8) + 0.012 * Math.sin(b * 0.73 + o * 0.24)) * (l.facets / 35);
      const M = Math.abs(D - 0.5) * 2, w = d >= 1 ? 1 : d * (1 - sstep((M - a) / 0.16)), E: string[] = [];
      for (let k = 0; k < S2; k++) {
        const B = k / (S2 - 1), L = l.shape === 'lens' ? Math.abs(B - 0.5 - A) * 2 : B, T = 0.22 + l.blend * 0.008;
        const G = sstep((L - I + 0.22) / T), H = l.shape === 'lens' ? 0.16 : 0.02;
        const W = Math.min(1, Math.max(0, H + (0.98 - H) * G + R)), U = lerpLut(h, l.reverse ? 1 - W : W);
        E.push(`rgb(${[u[0] + (U[0] - u[0]) * w, u[1] + (U[1] - u[1]) * w, u[2] + (U[2] - u[2]) * w].map((V) => Number(V.toFixed(3))).join(',')})`);
      }
      p.push({ start: S, end: $, colors: E });
    }
  return p.sort((C, b) => C.start - b.start);
}

function prismTransform(e: number, t: number, n: number): [number, number, number, number, number, number] {
  return n === 1 ? [0, t, -e, 0, e, 0] : n === 2 ? [-e, 0, 0, -t, e, t] : n === 3 ? [0, -t, e, 0, 0, t] : [e, 0, 0, t, 0, 0];
}

function drawPrism2(e: CanvasRenderingContext2D, t: number, n: number, o: string[], r: number[] | undefined, P: Record<string, number>, c: number) {
  const d = fusion(P);
  e.fillStyle = rgb(paletteAt(o, r, d.reverse ? 1 : 0));
  e.fillRect(0, 0, t, n);
  const a = 1 / (d.direction % 2 ? n : t);
  e.save();
  e.transform(...prismTransform(t, n, d.direction));
  for (const u of prism2Strips(o, r, P, c)) {
    const h = e.createLinearGradient(0, 0, 0, 1);
    u.colors.forEach((p, f) => h.addColorStop(f / (S2 - 1), p));
    e.fillStyle = h;
    e.fillRect(u.start, 0, u.end - u.start + a, 1);
  }
  e.restore();
}

function drawPrism1(e: CanvasRenderingContext2D, t: number, n: number, o: string[], r: number[] | undefined, P: Record<string, number>, c: number) {
  const d = Math.max(3, Math.round(P.count ?? 11)), a = paletteAt(o, r, 0), u = paletteAt(o, r, 1);
  const h: V3 = [u[0] + (255 - u[0]) * 0.55, u[1] + (255 - u[1]) * 0.55, u[2] + (255 - u[2]) * 0.55];
  const p = 0.26 + 0.035 * Math.sin(c * 0.5), f = Math.min(1, Math.max(0, (c - GE + BS) / BS)), m = 1 - (1 - f) * (1 - f) * (1 - f), C = 1.4;
  const b = (D: number) => d * 0.055 * (0.8 * Math.sin(D * 7.3) + 0.45 * Math.sin(D * 17 + 1.7));
  const x = (D: number) => D * 2 * d + b(D) - c * C;
  const F = (D: number) => {
    let Pp = 0, y = 0.5;
    for (let j = 0; j < 26; j++) { const v = (Pp + y) / 2; if (x(v) < D) Pp = v; else y = v; }
    return (Pp + y) / 2;
  };
  const S = Math.floor(x(0)), $ = Math.floor(x(0.5));
  for (let D = S; D <= $; D++) {
    const Pp = D <= x(0) ? 0 : F(D), y = D + 1 >= x(0.5) ? 0.5 : F(D + 1);
    if (y - Pp <= 0) continue;
    const j = D, v = Math.min(1, Pp + y), A = 0.5 + 0.5 * Math.sin(j * 1.05 + 0.6), I = fract(j * 0.618 + 0.23);
    const R = Math.max(0, Math.min(1, v * 0.62 + (0.62 * A + 0.38 * I) * 0.34 + 0.05 * Math.sin(c * 0.22 + j * 0.9)));
    const M = paletteAt(o, r, M0 + (1 - M0) * R), w = fract(j * 0.7548 + 0.11), E = fract(w + c * 0.3), k = fract(w + 0.47 + c * 0.3);
    const B = E * 0.56, L = k * 0.56, T = sstep(E / 0.14) * (1 - sstep((E - 0.8) / 0.2)), G = sstep(k / 0.14) * (1 - sstep((k - 0.8) / 0.2));
    const H: V3 = [M[0] + (255 - M[0]) * 0.32, M[1] + (255 - M[1]) * 0.32, M[2] + (255 - M[2]) * 0.32];
    const W = Math.pow(1 - v, 7) * (0.92 + 0.08 * Math.sin(c * 1.3)) * (1 + 1.5 * (1 - f) * (1 - f)), U = j * 2.1;
    const V = 1 - 0.15 * sstep((v - 0.8) / 0.2), K = f >= 1 ? 1 : 1 - sstep((v - m) / 0.12);
    const Y = f >= 1 ? 0 : 0.9 * (1 - f) * Math.exp(-((v - m) * (v - m)) / 0.01);
    const ie: V3 = [a[0] + (M[0] - a[0]) * 0.34 * K, a[1] + (M[1] - a[1]) * 0.34 * K, a[2] + (M[2] - a[2]) * 0.34 * K];
    const te = e.createLinearGradient(0, 0, 0, n);
    for (let re = 0; re < S2; re++) {
      const z = re / (S2 - 1), ne = Math.abs(z - 0.5), ae = 0.1 + 0.9 * sstep((ne - p * 0.1) / (p * (0.6 + 0.28 * v)));
      const X = 1 + 0.07 * Math.sin(z * GO * 1.7 + U), Z = (ae * X + Y) * V * K;
      let ee = ie[0] + (M[0] - ie[0]) * Math.min(1, Z), oe = ie[1] + (M[1] - ie[1]) * Math.min(1, Z), q = ie[2] + (M[2] - ie[2]) * Math.min(1, Z);
      if (Z > 1) { const ye = Math.min(1, (Z - 1) * 0.8); ee += (255 - ee) * ye; oe += (255 - oe) * ye; q += (255 - q) * ye; }
      const le = 0.26 * sstep((ne - 0.3) / 0.18) * Math.min(1, Z);
      ee += (255 - ee) * le; oe += (255 - oe) * le; q += (255 - q) * le;
      const ue = T * Math.exp(-((ne - B) * (ne - B)) / 0.011), se = G * Math.exp(-((ne - L) * (ne - L)) / 0.011);
      const he = Math.min(1, 0.6 * (ue + 0.5 * se) * (0.5 + 0.5 * ae)) * K;
      ee += (H[0] - ee) * he; oe += (H[1] - oe) * he; q += (H[2] - q) * he;
      const Fe = W * (Math.exp(-(ne * ne) / 0.006) + 0.7 * Math.exp(-((ne - 0.05) * (ne - 0.05)) / 6e-4));
      if (Fe > 0.004) { const ye = Math.min(1, Fe * 1.35); ee += (h[0] - ee) * ye; oe += (h[1] - oe) * ye; q += (h[2] - q) * ye; }
      te.addColorStop(z, `rgb(${ee | 0},${oe | 0},${q | 0})`);
    }
    e.fillStyle = te;
    e.fillRect(t / 2 + Pp * t, 0, (y - Pp) * t, n);
    e.fillRect(t / 2 - y * t, 0, (y - Pp) * t, n);
  }
}

// ───────────────────────── RING (RINGS) ─────────────────────────

const C0 = 12, CL = 5, XL = 24, N4 = 0.96393, D4 = 0.523675;
const FR = ['#FF9FCB', '#DCEFFF', '#2170D5', '#105CB4', '#00101F', '#3A94EE'];
const FP = ['#00101F', '#00172F', '#002A55', '#06407E', '#0B54A5', '#105CB4', '#135FBA', '#1764BF', '#185FB6', '#175AAF'];
const GP = ['#001A31', '#002D58', '#074A8C', '#0D5EAC', '#1672CD', '#1B7BD8', '#2485E0', '#2B8BE5', '#2881D9', '#2478D0'];
const MP = ['#001A3A', '#0A478C', '#1767C3', '#40A0FF', '#2175DE', '#2876DB', '#3A94EE', '#4097F0', '#388AE4', '#3181DC'];
const CP = ['#00152F', '#0F4F9D', '#2275D2', '#4BA6FF', '#2175DE', '#2876DB', '#3A94EE', '#4097F0', '#388AE4', '#3181DC'];

type RingPal = { glow: string; veil: string; body: string; depth: string; shadow: string; rim: string };

function ringPalette(t: string[]): RingPal {
  if (t.length >= 6) return { glow: t[0], veil: t[1], body: t[2], depth: t[3], shadow: t[4], rim: t[5] };
  const n = t[0] || FR[0], o = t[1] || t[0] || FR[2], r = t[2] || mixHex(o, '#000000', 0.42), l = t[3] || t[t.length - 1] || mixHex(r, '#000000', 0.72);
  return { glow: n, veil: mixHex(n, '#FFFFFF', 0.68), body: o, depth: r, shadow: l, rim: mixHex(o, '#FFFFFF', 0.24) };
}
const isDefaultPal = (e: RingPal) => [e.glow, e.veil, e.body, e.depth, e.shadow, e.rim].every((t, n) => String(t).toUpperCase() === FR[n]);
function ba(e: string[], t: number) {
  const n = clamp01(t) * (e.length - 1), o = Math.min(e.length - 2, Math.floor(n));
  return mixHex(e[o], e[o + 1], n - o);
}
function ringTone(e: RingPal, t: number, n: number) {
  const o = n <= 1 ? 0 : t / (n - 1);
  if (isDefaultPal(e)) return { dark: ba(FP, o), mid: ba(GP, o), edge: ba(MP, o), stroke: ba(CP, o) };
  const r = o < 0.58 ? mixHex(e.shadow, e.depth, o / 0.58) : mixHex(e.depth, e.body, Math.min(1, (o - 0.58) / 0.25));
  const l = o > 0.83 ? mixHex(r, e.depth, (o - 0.83) * 0.7) : r;
  const c = mixHex(l, e.rim, 0.32 + Math.sin(o * Math.PI) * 0.34), d = mixHex(c, e.veil, 0.1 + Math.sin(o * Math.PI) * 0.12);
  return { dark: l, mid: c, edge: d, stroke: mixHex(d, e.veil, 0.12) };
}

let glowCv: HTMLCanvasElement | null = null, sweepCv: HTMLCanvasElement | null = null;
function scratch(kind: 'glow' | 'sweep', t: number, n: number) {
  let o = kind === 'glow' ? glowCv : sweepCv;
  if (!o) { o = document.createElement('canvas'); if (kind === 'glow') glowCv = o; else sweepCv = o; }
  if (o.width !== t || o.height !== n) { o.width = t; o.height = n; }
  const r = o.getContext('2d')!;
  r.setTransform(1, 0, 0, 1, 0, 0);
  r.filter = 'none';
  r.globalCompositeOperation = 'source-over';
  r.globalAlpha = 1;
  r.clearRect(0, 0, t, n);
  return r;
}

function drawRing(e: CanvasRenderingContext2D, t: number, n: number, o: string[], r: number, l: number, c: number, d: number, a: number, u: number) {
  const h = ringPalette(o), p = Math.max(CL, Math.min(XL, Math.round(Number(r) || C0))), f = t / 900;
  const m = (0.5 + (2 * c - 1) * N4) * t, C = (0.5 + (2 * d - 1) * D4) * n;
  const b = Math.hypot(Math.max(0, -m, m - t), Math.max(0, -C, C - n));
  const x = Math.max(Math.hypot(m, C), Math.hypot(t - m, C), Math.hypot(m, n - C), Math.hypot(t - m, n - C));
  const F = b + (x - b) * 0.135, S = clamp01((Number(l) || 0) / 100), $ = clamp01((Number(a) || 0) / 100), D = clamp01((Number(u) || 0) / 100);
  const Pd = isDefaultPal(h), y = h.shadow;
  const j = (K: string, Y: number) => { const ie = hexBytes(K); return `rgba(${ie[0]},${ie[1]},${ie[2]},${Y})`; };
  const v = Pd ? '#2E7FDD' : h.body, A = Pd ? '#4E9BEE' : h.rim, I = Pd ? '#7FB9F8' : mixHex(h.rim, '#FFFFFF', 0.4);
  const R = Pd ? '#CBDDF9' : mixHex(h.veil, '#FFFFFF', 0.3), M = Pd ? '#F3DBE9' : mixHex(h.glow, '#FFFFFF', 0.45);
  const w = Pd ? '#FFCFE2' : mixHex(h.glow, '#FFFFFF', 0.22), E = Pd ? '#FFD9E8' : mixHex(h.glow, '#FFFFFF', 0.3);
  const k = Pd ? '#1968CD' : mixHex(h.body, h.depth, 0.5);
  const B = (x * 1.04 - F) / Math.max(1, p - 1), L = Array.from({ length: p }, (_, Y) => F + B * Y), T = S * B * 0.55;
  e.save(); e.fillStyle = y; e.fillRect(0, 0, t, n); e.restore();
  for (let K = p - 1; K >= 0; K--) {
    const Y = L[K], ie = ringTone(h, K, p), te = K > 0 ? L[K - 1] / Y : 0.55;
    const re = mixHex(ie.dark, ie.mid, 0.22), z = mixHex(ie.mid, ie.edge, 0.3), ne = mixHex(ie.edge, '#FFFFFF', 0.24);
    e.save();
    if (T > 0.05) e.filter = `blur(${T.toFixed(2)}px)`;
    const ae = e.createRadialGradient(m, C, 0, m, C, Y);
    let X = 0;
    const Z = (ee: number, oe: string) => { let q = clamp01(ee); if (q < X) q = X; X = q; ae.addColorStop(q, oe); };
    Z(0, re); Z(te - 0.005, re); Z(te + 0.55 * (1 - te), mixHex(re, z, 0.55)); Z(0.988, z); Z(1, ne);
    e.fillStyle = ae;
    e.beginPath(); e.arc(m, C, Y, 0, Math.PI * 2); e.fill();
    e.restore();
  }
  const G = typeof (e as CanvasRenderingContext2D & { createConicGradient?: unknown }).createConicGradient === 'function';
  const H = (K: CanvasRenderingContext2D, Y: string, ie: boolean) => {
    const te = mixHex(Y, '#FFFFFF', 0.24), re = mixHex(Y, '#FFFFFF', 0.4), z = mixHex(Y, '#FFFFFF', ie ? 0.5 : 0.62);
    const ne = ie ? [0.08, 0.16, 0.3, 0.5, 0.66, 0.66] : [0.12, 0.24, 0.42, 0.66, 0.9, 0.9];
    const ae = K.createConicGradient(0, m, C);
    const X = (Zc: string) => { const ee = hexBytes(Zc); return (oe: number) => `rgba(${ee[0]},${ee[1]},${ee[2]},${oe})`; };
    ae.addColorStop(0, X(te)(ne[0])); ae.addColorStop(16 / 360, X(te)(ne[1])); ae.addColorStop(32 / 360, X(re)(ne[2]));
    ae.addColorStop(50 / 360, X(z)(ne[3])); ae.addColorStop(66 / 360, X(z)(ne[4])); ae.addColorStop(84 / 360, X(z)(ne[5]));
    ae.addColorStop(150 / 360, X(z)(ne[1])); ae.addColorStop(320 / 360, X(te)(0.04)); ae.addColorStop(359.9 / 360, X(te)(ne[0]));
    return ae;
  };
  e.save();
  e.globalCompositeOperation = 'screen';
  e.globalAlpha = $;
  if (T > 0.3) e.filter = `blur(${(T * 0.7).toFixed(2)}px)`;
  for (let K = 0; K < p; K++) {
    const Y = ringTone(h, K, p);
    e.strokeStyle = G ? H(e, Y.edge, false) : mixHex(Y.edge, '#FFFFFF', 0.5);
    e.lineWidth = Math.max(0.5, 1.8 * f);
    e.beginPath(); e.arc(m, C, L[K], 0, Math.PI * 2); e.stroke();
  }
  e.restore();
  const W = scratch('glow', t, n);
  for (let K = 0; K < p; K++) {
    const Y = ringTone(h, K, p);
    W.strokeStyle = G ? H(W, Y.edge, true) : mixHex(Y.edge, '#FFFFFF', 0.34);
    W.lineWidth = Math.max(0.5, 8 * f);
    W.beginPath(); W.arc(m, C, L[K], 0, Math.PI * 2); W.stroke();
  }
  e.save();
  e.globalCompositeOperation = 'screen';
  e.globalAlpha = $;
  e.filter = `blur(${(9 * f + T).toFixed(2)}px)`;
  e.drawImage(W.canvas, 0, 0);
  e.restore();
  if (G) {
    const K = scratch('sweep', t, n), Y = K.createConicGradient(0, m, C);
    Y.addColorStop(0, j(v, 0.02)); Y.addColorStop(10 / 360, j(v, 0.08)); Y.addColorStop(20 / 360, j(A, 0.2));
    Y.addColorStop(32 / 360, j(I, 0.44)); Y.addColorStop(45 / 360, j(R, 0.66)); Y.addColorStop(56 / 360, j(M, 0.82));
    Y.addColorStop(68 / 360, j(w, 0.94)); Y.addColorStop(84 / 360, j(E, 0.94)); Y.addColorStop(359.9 / 360, j(v, 0.02));
    K.fillStyle = Y; K.fillRect(0, 0, t, n);
    const ie = x + 80 * f, te = K.createRadialGradient(m, C, 0, m, C, ie);
    te.addColorStop(0, 'rgba(255,255,255,0)'); te.addColorStop(0.32, 'rgba(255,255,255,0)');
    te.addColorStop(0.54, 'rgba(255,255,255,1)'); te.addColorStop(1, 'rgba(255,255,255,1)');
    K.globalCompositeOperation = 'destination-in';
    K.fillStyle = te; K.fillRect(0, 0, t, n);
    e.save(); e.globalCompositeOperation = 'screen'; e.globalAlpha = D; e.drawImage(K.canvas, 0, 0); e.restore();
  }
  const U = x * 1.083;
  e.save();
  e.globalAlpha = D;
  const V = e.createRadialGradient(m, C, 0, m, C, U);
  V.addColorStop(0, j(k, 0)); V.addColorStop(0.72, j(k, 0)); V.addColorStop(0.86, j(k, 0.26)); V.addColorStop(1, j(k, 0.44));
  e.fillStyle = V; e.fillRect(0, 0, t, n);
  e.restore();
}

// ───────────────────────── WAVE (WAVES) ─────────────────────────

const T3 = 96, G3 = 8, WAVE_BLUR = 0.022;
const lighten = (e: string) => mixHex(e, '#FFFFFF', 0.22);
const deepen = (e: string) => mixHex(e, '#1C1C2E', 0.14);

function wavePath(e: number, t: number) {
  const n = Math.min(1, 4 * e * (1 - e) + 0.5), o = (t % 2 === 0 ? 0.046 : 0.035) * n, r = o * 0.16;
  const l = 0.75 + (t % 3) * 0.3, c = l * 2.15, d = t * 1.9 + 0.6, a = d + Math.PI / 2 + t * 0.8, u: [number, number][] = [];
  for (let h = -G3; h <= T3 + G3; h++) {
    const p = h / T3;
    u.push([p, e + o * Math.sin(p * Math.PI * 2 * l + d) + r * Math.sin(p * Math.PI * 2 * c + a)]);
  }
  return u;
}

function drawWave(e: CanvasRenderingContext2D, t: number, n: number, o: string[], l: number[] | undefined) {
  const R = edges(o.length, l);
  const M = (w: number, E: number, k: number) => {
    const B = e.createLinearGradient(0, E, 0, Math.max(k, E + 1));
    B.addColorStop(0, lighten(o[w])); B.addColorStop(0.55, o[w]); B.addColorStop(1, deepen(o[w]));
    return B;
  };
  e.fillStyle = M(0, 0, R[1] * n);
  e.fillRect(0, 0, t, n);
  o.slice(1).forEach((_, E) => {
    const k = wavePath(R[E + 1], E);
    e.save();
    e.filter = `blur(${(n * WAVE_BLUR).toFixed(1)}px)`;
    e.beginPath();
    e.moveTo(k[0][0] * t, k[0][1] * n);
    for (const [B, L] of k) e.lineTo(B * t, L * n);
    e.lineTo(k[k.length - 1][0] * t, n * 1.2);
    e.lineTo(k[0][0] * t, n * 1.2);
    e.closePath();
    e.fillStyle = M(E + 1, R[E + 1] * n, R[E + 2] * n);
    e.fill();
    e.restore();
  });
}

// ───────────────────────── RETRO (Nu) ─────────────────────────

const O0: [number, number][] = [[16, 82], [78, 26], [88, 84], [24, 16], [50, 55], [62, 100]];
const TC = 0.15, SC = 0.5, CA = 2, XA = 0.85, IU = 4, NC = 0.1, RU = 0.22;

function drawRetro(img: ImageData, t: number, n: number, o: string[], r: number[] | undefined, l: number, c: boolean) {
  const d = o.length, a: V3[] = c ? o.map(hexBytes) : o.map(toLab);
  let u = 0;
  for (let F = 1; F < d; F++) if (lum(o[F]) > lum(o[u])) u = F;
  const h = a[u];
  const p = o.map((_, S) => {
    const $ = O0[S % O0.length], D = S * 1.7;
    return [$[0] / 100 + NC * Math.sin(l * 0.9 + D), $[1] / 100 + NC * Math.cos(l * 0.72 + D * 1.3)];
  });
  const f = o.map((_, S) => bandWeight(d, r, S)), m = 1 / (2 * TC * TC), C = l * RU, x = img.data;
  for (let F = 0; F < n; F++) {
    const S = (F + 0.5) / n;
    for (let $ = 0; $ < t; $++) {
      const D = ($ + 0.5) / t, Pp = fbm(D * CA + C, S * CA, 11, 3), y = fbm(D * CA + 3.7, S * CA + C, 23, 3);
      const j = D + SC * (Pp - 0.5), v = S + SC * (y - 0.5);
      let A = h[0] * XA, I = h[1] * XA, R = h[2] * XA, M = XA;
      for (let B = 0; B < d; B++) {
        if (B === u) continue;
        const L = j - p[B][0], T = v - p[B][1], G = f[B] * IU * Math.exp(-(L * L + T * T) * m);
        A += a[B][0] * G; I += a[B][1] * G; R += a[B][2] * G; M += G;
      }
      const w = 1 / M, E = c ? [A * w, I * w, R * w] : labToBytes(A * w, I * w, R * w), k = (F * t + $) * 4;
      x[k] = E[0]; x[k + 1] = E[1]; x[k + 2] = E[2]; x[k + 3] = 255;
    }
  }
}

// ───────────────────────── despachador ─────────────────────────

let work: HTMLCanvasElement | null = null;
const imgCache = new WeakMap<CanvasRenderingContext2D, ImageData>();
function workCtx(w: number, h: number) {
  if (!work) work = document.createElement('canvas');
  if (work.width !== w) work.width = w;
  if (work.height !== h) work.height = h;
  const c = work.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.filter = 'none';
  return c;
}
function imageFor(c: CanvasRenderingContext2D, w: number, h: number) {
  let o = imgCache.get(c);
  if (!o || o.width !== w || o.height !== h) { o = c.createImageData(w, h); imgCache.set(c, o); }
  return o;
}

/**
 * Pinta el tipo con el renderer del original. Devuelve false si el tipo no es de este lote.
 * `cap` es la resolución que usa el original (tope por ancho); `maxRes` limita el lado mayor.
 */
export function drawOriginalA(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number): boolean {
  const type = state.type;
  if (!['SUNRISE', 'STILL', 'STRIPES', 'BARS', 'PRISM', 'RINGS', 'WAVES', 'RETRO'].includes(type)) return false;
  const colors = state.colors.length ? state.colors : ['#000000'];
  const divs = state.stops;
  const P = state.params ?? {};
  const animating = (state.speed ?? 0) > 0;
  const time = num(t, GE);

  const cap =
    type === 'SUNRISE' ? 1800
    : type === 'STILL' ? 1600
    : type === 'STRIPES' ? (animating ? 240 : 1280)
    : type === 'RETRO' ? (animating ? 240 : 1600)
    : type === 'BARS' || type === 'PRISM' ? 2560
    : Infinity; // RINGS y WAVES: el original exporta a resolución completa
  const s = Math.min(1, cap / Math.max(1, w), maxRes / Math.max(1, w, h));
  const rw = Math.max(1, Math.round(w * s)), rh = Math.max(1, Math.round(h * s));
  const c = workCtx(rw, rh);

  switch (type) {
    case 'SUNRISE': { const img = imageFor(c, rw, rh); drawBokashi(img, rw, rh, colors, divs, P); c.putImageData(img, 0, 0); break; }
    case 'STILL': { const img = imageFor(c, rw, rh); drawSmesh(img, rw, rh, colors, divs, P); c.putImageData(img, 0, 0); break; }
    case 'STRIPES': { const img = imageFor(c, rw, rh); drawStripe(img, rw, rh, colors, divs, P, time, animating); c.putImageData(img, 0, 0); break; }
    case 'RETRO': { const img = imageFor(c, rw, rh); drawRetro(img, rw, rh, colors, divs, time, animating); c.putImageData(img, 0, 0); break; }
    case 'BARS': drawBarsCanvas(c, rw, rh, colors, divs, P, time); break;
    case 'PRISM': {
      // PRISM2 con velocidad 0 fija el reloj en el inicio (sin intro), como el original.
      if ((P.variant ?? 0) === 1) drawPrism1(c, rw, rh, colors, divs, P, time);
      else drawPrism2(c, rw, rh, colors, divs, P, animating ? time : Math.max(time, GE));
      break;
    }
    case 'RINGS': drawRing(c, rw, rh, colors, P.count ?? C0, P.melt ?? 0, (P.x ?? 0) / 100, (P.y ?? 0) / 100, P.glow ?? 100, P.sweep ?? 100); break;
    case 'WAVES': drawWave(c, rw, rh, colors, divs); break;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c.canvas, 0, 0, rw, rh, 0, 0, w, h);
  ctx.restore();
  return true;
}
