// @ts-nocheck
/**
 * Port literal de los renderers CPU de respaldo del Gradient Builder original
 * (los que usa cuando WebGL no está o falla): SKY → Ou, AURORA → Tu,
 * SILK → f6, WATERCOLOR → y6. Mismas constantes y mismo orden de operaciones.
 *
 * Resolución interna (como el original, acotada por maxRes):
 *  - SKY / AURORA / SILK: el tamaño completo del lienzo (el original pinta
 *    ImageData del tamaño del canvas destino).
 *  - WATERCOLOR: encaja el lienzo en 960 px de lado mayor (nr, modo "export"
 *    que usa el despachador pr()); el original baja a 640 en "preview" y 320 en
 *    "interactive". Cachea el último resultado igual que el original (p3/f3).
 */
import type { GradientState } from '../lib/types';

/** ge: reloj del original. */
const T0 = 20.75;

// ---------------------------------------------------------------- color

/** Qe */
const hexRgb = (hex: string): [number, number, number] => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
/** mt (An): luminancia relativa WCAG. */
const lum = (hex: string) => {
  const ch = (c: number) => {
    const l = c / 255;
    return l <= 0.03928 ? l / 12.92 : Math.pow((l + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = hexRgb(hex);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
/** Kt: hex → OKLab */
function toOklab(hex: string): number[] {
  const [n, o, r] = hexRgb(hex).map((a) => {
    const u = a / 255;
    return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
  });
  const l = Math.cbrt(0.4122214708 * n + 0.5363325363 * o + 0.0514459929 * r);
  const c = Math.cbrt(0.2119034982 * n + 0.6806995451 * o + 0.1073969566 * r);
  const d = Math.cbrt(0.0883024619 * n + 0.2817188376 * o + 0.6299787005 * r);
  return [
    0.2104542553 * l + 0.793617785 * c - 0.0040720468 * d,
    1.9779984951 * l - 2.428592205 * c + 0.4505937099 * d,
    0.0259040371 * l + 0.7827717662 * c - 0.808675766 * d,
  ];
}
/** n2: OKLab → sRGB bytes */
function oklabToBytes(e: number, t: number, n: number): number[] {
  const o = Math.pow(e + 0.3963377774 * t + 0.2158037573 * n, 3);
  const r = Math.pow(e - 0.1055613458 * t - 0.0638541728 * n, 3);
  const l = Math.pow(e - 0.0894841775 * t - 1.291485548 * n, 3);
  return [
    4.0767416621 * o - 3.3077115913 * r + 0.2309699292 * l,
    -1.2684380046 * o + 2.6097574011 * r - 0.3413193965 * l,
    -0.0041960863 * o - 0.7034186147 * r + 1.707614701 * l,
  ].map((d) => {
    const a = d <= 0.0031308 ? d * 12.92 : 1.055 * Math.pow(Math.max(0, d), 0.4166666666666667) - 0.055;
    return Math.min(255, Math.max(0, Math.round(a * 255)));
  });
}
/** i1 */
const evenCuts = (e: number) => Array.from({ length: Math.max(0, e - 1) }, (_, n) => (n + 1) / e);
/** Z1: bordes de banda [0, ...cortes, 1]. */
const bandEdges = (e: number, t?: number[]) => [0, ...(t && t.length === e - 1 ? t : evenCuts(e)), 1];
/** Es */
function bandCenters(e: number, t?: number[]): number[] {
  if (e <= 1) return [50];
  const o = bandEdges(e, t);
  return Array.from({ length: e }, (_, l) => ((o[l] + o[l + 1]) / 2) * 100);
}
/** $t: smoothstep con el caso degenerado del original. */
function sstep(e: number, t: number, n: number) {
  if (t <= e) return n >= t ? 1 : 0;
  const o = Math.min(1, Math.max(0, (n - e) / (t - e)));
  return o * o * (3 - 2 * o);
}

// ---------------------------------------------------------------- lienzo intermedio

let scratch: HTMLCanvasElement | null = null;
function scratchCtx(w: number, h: number) {
  const c = scratch ?? (scratch = document.createElement('canvas'));
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c.getContext('2d')!;
}
function blit(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, w: number, h: number) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, w, h);
}

// ---------------------------------------------------------------- SKY (Ou)

const SKY_DEFAULTS = { scale: 45, distortion: 50, swirl: 40 }; // b1
const SKY_TIME = 0.1; // $u
const SKY_EDGE = 0.12; // Fa
const SKY_BAND = 0.16; // oc

/** N2 */
function hash3(e: number, t: number, n: number) {
  const o = Math.sin(e * 127.1 + t * 311.7 + n * 74.7) * 43758.5453;
  return o - Math.floor(o);
}
/** Lu */
function vnoise3(e: number, t: number, n: number) {
  const o = Math.floor(e), r = Math.floor(t), l = e - o, c = t - r;
  const d = l * l * (3 - 2 * l), a = c * c * (3 - 2 * c);
  const u = hash3(o, r, n), h = hash3(o + 1, r, n), p = hash3(o, r + 1, n), f = hash3(o + 1, r + 1, n);
  return u + (h - u) * d + (p - u) * a + (u - h - p + f) * d * a;
}
/** po */
function fbmSky(e: number, t: number, n: number, o: number) {
  let r = 0, l = 0.5, c = 1, d = 0;
  for (let a = 0; a < o; a++) { r += l * vnoise3(e * c, t * c, n + a * 31); d += l; l *= 0.5; c *= 2; }
  return r / d;
}

function drawSky(img: ImageData, t: number, n: number, o: string[], r: number[] | undefined, l: Record<string, number>, c: number) {
  const a = o.length;
  const u = o.map(toOklab);
  const h = bandEdges(a, r);
  const p = 0.55 + (1 - (l.scale ?? SKY_DEFAULTS.scale) / 100) * 1.9;
  const f = 0.1 + ((l.distortion ?? SKY_DEFAULTS.distortion) / 100) * 0.42;
  const m = (l.swirl ?? SKY_DEFAULTS.swirl) / 100;
  const C = c * SKY_TIME;
  const b = 2.5 * p;
  let x = 0, F = 0;
  for (let R = 1; R < a; R++) {
    if (lum(o[R]) > lum(o[x])) x = R;
    if (lum(o[R]) < lum(o[F])) F = R;
  }
  const S = toOklab('#FFFFFF');
  const $ = S[0] + (u[x][0] - S[0]) * 0.18, D = S[1] + (u[x][1] - S[1]) * 0.18, P = S[2] + (u[x][2] - S[2]) * 0.18;
  const y = $ + (u[F][0] - $) * 0.3, j = D + (u[F][1] - D) * 0.3, v = P + (u[F][2] - P) * 0.3;
  const I = img.data;
  for (let R = 0; R < n; R++) {
    const M = (R + 0.5) / n;
    let w = u[0][0], E = u[0][1], k = u[0][2];
    for (let T = 1; T < a; T++) {
      const G = sstep(h[T] - SKY_BAND, h[T] + SKY_BAND, M);
      w += (u[T][0] - w) * G; E += (u[T][1] - E) * G; k += (u[T][2] - k) * G;
    }
    const B = 0.02 + 0.2 * sstep(0.15, 0.85, 1 - M) + 0.12 * Math.exp(-((M - 0.34) * (M - 0.34)) / 0.045);
    const L = (1 - M) * (1 - M);
    for (let T = 0; T < t; T++) {
      const H = (T + 0.5) / t + C * (0.25 + m * 0.6);
      const W = fbmSky(H * b * 0.7 + C * 0.5, M * b * 0.7, 5, 2);
      const U = fbmSky(H * b * 0.7 - 2.2, M * b * 0.7 + C * 0.35, 17, 2);
      const V = H + f * (W - 0.5) * 1.7;
      const K = M + f * (U - 0.5);
      const ie = fbmSky(V * b * (1 - m * 0.45), K * b * (1.7 + m * 0.8), 7, 5) + B * 0.62 - 0.7 - 0.34 * sstep(0.44, 0.66, M);
      const te = sstep(-SKY_EDGE, SKY_EDGE, ie);
      const re = sstep(SKY_EDGE, SKY_EDGE * 3.2, ie);
      const z = Math.min(1, te + L * 0.12 * (0.35 + 0.65 * W));
      let ne = w + ($ - w) * z, ae = E + (D - E) * z, X = k + (P - k) * z;
      const Z = re * 0.22 * (0.4 + 0.6 * U);
      ne += (y - ne) * Z; ae += (j - ae) * Z; X += (v - X) * Z;
      const ee = oklabToBytes(ne, ae, X);
      const oe = (R * t + T) * 4;
      I[oe] = ee[0]; I[oe + 1] = ee[1]; I[oe + 2] = ee[2]; I[oe + 3] = 255;
    }
  }
}

// ---------------------------------------------------------------- AURORA (Tu)

const AURORA_DEFAULTS = { scale: 47, distortion: 62, swirl: 40 }; // bn
const AURORA_TIME = 0.35; // Pu
const STAR_GRID = 60; // ac

/** m4: rampa por luminancia (0..1). */
function auroraRamp(e: string[]) {
  const t = [...e].sort((r, l) => lum(l) - lum(r));
  const n = t.length;
  const o = (r: string) => hexRgb(r).map((l) => l / 255);
  return { rim: o(t[0]), glow: o(t[Math.min(1, n - 1)]), horizon: o(t[Math.min(n - 1, Math.max(1, n - 2))]), deep: o(t[n - 1]) };
}
/** $2 */
function hash2(e: number, t: number) {
  const n = Math.sin(e * 127.1 + t * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
/** us */
function vnoise2(e: number, t: number) {
  const n = Math.floor(e), o = Math.floor(t);
  let r = e - n, l = t - o;
  r = r * r * (3 - 2 * r); l = l * l * (3 - 2 * l);
  const c = hash2(n, o), d = hash2(n + 1, o), a = hash2(n, o + 1), u = hash2(n + 1, o + 1);
  return c + (d - c) * r + (a - c) * l + (c - d - a + u) * r * l;
}
const RC = Math.cos(0.5), RS = Math.sin(0.5); // ic, rc
/** Pi */
function fbmAurora(e: number, t: number, n: number) {
  let o = 0, r = 0.5, l = e, c = t;
  for (let d = 0; d < n; d++) {
    o += r * vnoise2(l, c);
    const a = RC * l - RS * c, u = RS * l + RC * c;
    l = a * 2.02 + 37; c = u * 2.02 + 17; r *= 0.5;
  }
  return o;
}

function drawAurora(img: ImageData, t: number, n: number, o: string[], l: Record<string, number>, c: number) {
  const a = auroraRamp(o);
  // C4
  const u = 1 + (1 - (l.scale ?? AURORA_DEFAULTS.scale) / 100) * 2.8;
  const h = (l.distortion ?? AURORA_DEFAULTS.distortion) / 100;
  const p = 0.15 + ((l.swirl ?? AURORA_DEFAULTS.swirl) / 100) * 1.1;
  const f = c * AURORA_TIME;
  const m = t / n;
  const C = [1, 0.3];
  const b = 0.05 + h * 0.22;
  const x = (vnoise2(f * 0.11, 71.3) - 0.5) * 0.9;
  const F = (vnoise2(f * 0.07, 41.7) - 0.5) * 0.35;
  const S = new Float32Array(t), $ = new Float32Array(t);
  for (let v = 0; v < t; v++) {
    const A = ((v + 0.5) / t - 0.5) * m;
    const I = (fbmAurora(A * u * 0.6 + f * p * 0.3, f * 0.09, 2) - 0.5) * 1.6;
    const R = (w: number) => {
      const E = w * u * u * 0.65 + f * p * 0.7 + I;
      return 0.5 + 0.5 * (0.78 * Math.sin(E) + 0.22 * Math.sin(2 * E + 2.1));
    };
    const M = R(A);
    S[v] = (M - 0.5) * 2 + A * F;
    $[v] = Math.abs(R(A + 0.012) - M) / 0.012;
  }
  const D = [0, 1].map((v) => {
    const A = u * (1 + v * 0.15), I = p * (0.75 + v * 0.25);
    const R = new Float32Array(t), M = new Float32Array(t), w = new Float32Array(t), E = new Float32Array(t), k = new Float32Array(t);
    for (let B = 0; B < t; B++) {
      const L = ((B + 0.5) / t - 0.5) * m;
      const T = sstep(0.35, 0.65, fbmAurora(L * A * 0.5 + f * I * 0.4 + v * 21.3, v * 3.77 + f * 0.07, 2));
      const G = fbmAurora(L * A * 2.6 + f * I + v * 3.7, v * 7.31 + f * 0.13, 3) - 0.5;
      R[B] = 0.31 + v * 0.12 + b * S[B];
      const H = $[B], W = H * b * 2, U = Math.sqrt(1 + Math.min(W * W * 2.5, 5));
      M[B] = (0.17 + h * 0.07) * (0.7 + T * 0.85) * (1 - v * 0.2) * U;
      const V = 1 + (0.25 + 1.15 * h) * sstep(1.1, 3, H * b * 6);
      const K = 0.78 + 0.22 * vnoise2(L * 1.1 - f * 1.3, 5.5 + v * 2.2);
      w[B] = (0.6 + 0.4 * T) * V * K;
      E[B] = L * A * (4.5 + 2 * T) + G * 2.2 + f * I * 1.6;
      const Y = vnoise2(L * A * 1.4 + f * I * 0.8 + v * 17.3, v * 4.77);
      const ie = 0.85 + 0.15 * vnoise2(L * A * 3.1 + f * 2.8, 7.7 + v * 3);
      k[B] = (0.45 + 0.55 * sstep(0.26, 0.72, Y)) * ie;
    }
    return { spine: R, height: M, lum: w, xr: E, bundle: k };
  });
  const P = (v: number, A: number, I: number, R: number) => {
    const M = D[v];
    const w = ((A + 0.5) / t - 0.5) * m;
    const E = M.xr[A] + Math.max(I, 0) * M.height[A] * (x + w * 0.22) * 3;
    const k = R * 0.8 + v * 9.13;
    let B = 0.5 * vnoise2(E, k) + 0.28 * vnoise2(E * 2.7 + 13.7, k * 1.7 + 5.2) + 0.14 * vnoise2(E * 6.1 + 31.9, k * 2.3 + 11.4);
    B += 0.08 * vnoise2(E * 12.3 + 57.1, k * 2.9 + 23.7);
    const L = 0.55 + 0.45 * sstep(0.3, 0.7, B);
    const T = 0.1 + 0.9 * sstep(0.38, 0.6, B);
    return (L + (T - L) * h) * M.bundle[A];
  };
  const j = img.data;
  for (let v = 0; v < n; v++) {
    const A = 1 - (v + 0.5) / n;
    const I = 1 - sstep(0, 0.22, A);
    const R = I * I * 0.18;
    const M = a.deep[0] + (a.horizon[0] - a.deep[0]) * R;
    const w = a.deep[1] + (a.horizon[1] - a.deep[1]) * R;
    const E = a.deep[2] + (a.horizon[2] - a.deep[2]) * R;
    const k = 0.299 * M + 0.587 * w + 0.114 * E;
    const B = sstep(0.03, 0.12, A) * (1 - sstep(0.25, 0.6, k));
    for (let L = 0; L < t; L++) {
      const T = ((L + 0.5) / t - 0.5) * m;
      let G = 0, H = 0, W = 0, U = 0;
      for (let Y = 0; Y < 2; Y++) {
        const ie = D[Y];
        const te = (A - ie.spine[L]) / ie.height[L];
        if (te < -1.2 || te > 2.2) continue;
        const re = P(Y, L, te, A);
        const z = ie.lum[L];
        const ne = te - 0.15;
        const ae = ne < 0 ? 0.26 : 0.55;
        const X = Math.exp(-(ne * ne) / (2 * ae * ae));
        const Z = X * (0.28 + 0.72 * re);
        const ee = C[Y] * z;
        const oe = X * X * 0.75;
        const q = sstep(0.35, 1.05, te) * 0.5;
        const le = sstep(-0.12, -0.38, ne) * 0.3;
        let ue = a.glow[0] + (a.rim[0] - a.glow[0]) * oe;
        let se = a.glow[1] + (a.rim[1] - a.glow[1]) * oe;
        let he = a.glow[2] + (a.rim[2] - a.glow[2]) * oe;
        ue += (a.deep[0] - ue) * q; se += (a.deep[1] - se) * q; he += (a.deep[2] - he) * q;
        ue += (a.horizon[0] - ue) * le; se += (a.horizon[1] - se) * le; he += (a.horizon[2] - he) * le;
        const Fe = Z * (0.88 + h * 0.36) * ee;
        G += ue * Fe; H += se * Fe; W += he * Fe; U += Fe;
      }
      let V = 0;
      if (B > 0 && U < 0.45) {
        const Y = T * STAR_GRID, ie = A * STAR_GRID;
        const te = Math.floor(Y), re = Math.floor(ie);
        const z = hash2(te, re);
        if (z > 0.96) {
          const ne = hash2(te + 11.3, re + 11.3) * 0.6 + 0.2;
          const ae = hash2(te + 27.7, re + 27.7) * 0.6 + 0.2;
          const X = Math.hypot(Y - te - ne, ie - re - ae);
          const Z = 0.6 + 0.4 * Math.sin(c * (2 + z * 6) + z * 100);
          const ee = (z - 0.96) / 0.04;
          V = Math.pow(Math.max(0, 1 - X / 0.14), 4) * (0.3 + 0.7 * ee) * Z;
          V *= B * Math.max(0, 1 - U * 2.2);
        }
      }
      const K = (v * t + L) * 4;
      j[K] = Math.min(255, (M + G + 0.95 * V) * 255);
      j[K + 1] = Math.min(255, (w + H + 0.97 * V) * 255);
      j[K + 2] = Math.min(255, (E + W + V) * 255);
      j[K + 3] = 255;
    }
  }
}

// ---------------------------------------------------------------- SILK (Yu → f6)

const SILK_DEFAULTS = { angle: 32, warp: 65, streak: 48, sheen: 62, scale: 15, light: 25, seed: 2, thread: 45, glow: 42, folds: 7, depth: 65 }; // ct
/** _1 */
const CLOTH = { swirlA: 0.3, swirlB: 0.05, pitch: 0.35, widthWarp: 0.45, ampVar: 0.4, roll: 0.05, pinch: 0.03, swell: 0.6 };
/** bt */
const SHADE = {
  fill: 0.12, wrap: 0.42, crest: 0.8, crestScale: 0.055, crestEdge: 0.45, flank: 0.4, flankPow: 6, rim: 0.2, bodyRange: 0.56,
  saturation: 1.22, sheenGain: 1.7, sheenWhite: 0.55, exposure: 1.05, gamma: 1.2, core: 0.3, weave: 0.035, weavePx: 3,
};
const TAU = Math.PI * 2; // Mi
interface Cloth { angle: number; folds: number; drape: number; tension: number; depth: number; zoom: number; phase: number; time: number }

/** Zn */
const clampN = (e: number, t: number, n: number) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));

/** Ku + n2: paleta 256×1 en bytes RGB (interpolación OKLab con smoothstep). */
function silkPalette(colors: string[], divs?: number[]): Uint8Array {
  const n = colors.length;
  const o = bandCenters(n, divs).map((c) => c / 100);
  const r = colors.map(toOklab);
  const out = new Uint8Array(256 * 3);
  for (let c = 0; c < 256; c++) {
    const d = c / 255;
    let a = 0, u = 0, h = 0;
    if (d <= o[0]) { a = 0; u = 0; }
    else if (d >= o[n - 1]) { a = n - 1; u = n - 1; }
    else for (let f = 0; f < n - 1; f++) {
      if (d >= o[f] && d <= o[f + 1]) { a = f; u = f + 1; h = (d - o[f]) / Math.max(1e-6, o[f + 1] - o[f]); break; }
    }
    const p = h * h * (3 - 2 * h);
    out.set(oklabToBytes(r[a][0] + (r[u][0] - r[a][0]) * p, r[a][1] + (r[u][1] - r[a][1]) * p, r[a][2] + (r[u][2] - r[a][2]) * p), c * 3);
  }
  return out;
}
/** un */
function clothCoords(e: number, t: number, n: Cloth): [number, number] {
  const o = CLOTH, r = Math.cos(n.angle), l = Math.sin(n.angle);
  let c = (e * r + t * l) / n.zoom, d = (-e * l + t * r) / n.zoom;
  const a = n.phase, u = n.time, h = 0.35 + n.drape * o.swirlA;
  const p = h * Math.sin(1.9 * d + 0.6 * c + a + u) + o.swirlB * Math.sin(4.1 * d - 1.3 * c + a * 0.7 - u * 0.6);
  const f = h * 0.6 * Math.sin(1.7 * c - 0.5 * d + a * 1.3 - u * 0.8) + o.swirlB * Math.sin(3.7 * c + 1.1 * d + a * 0.4 + u * 0.5);
  c += p; d += f;
  const m = 1 - n.tension * 0.5 * Math.exp(-Math.pow((d + 0.45) * 1.7, 2));
  return [((c + 0.2) / m - 0.2) * n.folds, d];
}
/** k1: altura de la tela. */
function cloth(e: number, t: number, n: Cloth) {
  const o = CLOTH;
  const [r, l] = clothCoords(e, t, n);
  const c = n.phase;
  const d = r + o.widthWarp * Math.sin(r * 0.53 + l * 0.7 + c) + 0.1 * Math.sin(r * 1.31 - l * 1.1 + c * 0.6 + n.time * 0.5);
  const a = d * o.pitch;
  const u = a + o.roll * Math.sin(TAU * a + c * 0.4);
  const h = 0.6 + o.ampVar * Math.sin(d * 0.71 + l * 0.9 + c * 1.3);
  const p = 0.8 + 0.2 * Math.sin(l * 2.4 + d * 0.4 + n.time * 0.3);
  let f = h * p * (0.5 + 0.5 * Math.cos(TAU * u));
  const m = 0.5 + 0.5 * Math.sin(d * 0.37 + l * 1.7 + c * 0.8);
  f += n.tension * o.pinch * m * (0.5 + 0.5 * Math.cos(TAU * (a * 2.6 + 0.25 * Math.sin(l * 2.1 + c))));
  f += n.drape * o.swell * Math.sin((d / n.folds) * 2 + l * 1.3 + c);
  return n.depth * (0.42 / Math.sqrt(n.folds)) * f;
}
/** c6: normal. */
function clothNormal(e: number, t: number, n: Cloth, o = 0.001): number[] {
  const r = (cloth(e + o, t, n) - cloth(e - o, t, n)) / (2 * o);
  const l = (cloth(e, t + o, n) - cloth(e, t - o, n)) / (2 * o);
  const c = Math.hypot(r, l, 1);
  return [-r / c, -l / c, 1 / c];
}
/** ji */
function palAt(e: Uint8Array, t: number): number[] {
  const n = Math.max(0, Math.min(1, t)) * 255, o = Math.floor(n), r = Math.min(255, o + 1), l = n - o;
  return [0, 1, 2].map((c) => e[o * 3 + c] * (1 - l) + e[r * 3 + c] * l);
}
/** h3 */
const dot3 = (e: number[], t: number[]) => e[0] * t[0] + e[1] * t[1] + e[2] * t[2];
/** d9 */
const norm3 = (e: number[]) => { const t = Math.hypot(...e) || 1; return e.map((n) => n / t); };

function drawSilk(img: ImageData, t: number, n: number, o: Uint8Array, p0: Record<string, number>, time: number) {
  // t2: mis claves → las del original
  const r = {
    angle: p0.angle ?? SILK_DEFAULTS.angle,
    warp: p0.drape ?? SILK_DEFAULTS.warp,
    streak: p0.tension ?? SILK_DEFAULTS.streak,
    sheen: p0.sheen ?? SILK_DEFAULTS.sheen,
    scale: p0.zoom ?? SILK_DEFAULTS.scale,
    light: Math.min(70, Math.max(-70, p0.light ?? SILK_DEFAULTS.light)),
    seed: p0.seed ?? SILK_DEFAULTS.seed,
    thread: p0.thread ?? SILK_DEFAULTS.thread,
    glow: p0.glow ?? SILK_DEFAULTS.glow,
    folds: p0.folds ?? SILK_DEFAULTS.folds,
    depth: p0.depth ?? SILK_DEFAULTS.depth,
  };
  const c = SHADE;
  // l9
  const d: Cloth = {
    angle: (r.angle * Math.PI) / 180,
    folds: clampN(r.folds, 2, 16),
    drape: clampN(r.warp, 0, 100) / 100,
    tension: clampN(r.streak, 0, 100) / 100,
    depth: clampN(r.depth, 0, 100) / 100,
    zoom: 1 + clampN(r.scale, 0, 100) / 100,
    phase: (r.seed % 997) * 1.618034,
    time: time * 0.12,
  };
  const a = t / n;
  const u = Math.min(1, 1.6 / a);
  // c9
  const la = ((r.angle + r.light - 25) * Math.PI) / 180;
  const h = norm3([Math.cos(la) * 0.95, Math.sin(la) * 0.95, 0.55]);
  const p = norm3([h[0], h[1], h[2] + 1]);
  const f = r.sheen / 100;
  const m = r.thread / 100;
  const C = r.glow / 100;
  const b = c.crestScale * (1.4 + (0.7 - 1.4) * f);
  const x = c.sheenGain * (0.7 + C * 0.9);
  const F = palAt(o, 0.97);
  const S = palAt(o, 0.86);
  const $ = F.map((j) => j + (255 - j) * c.sheenWhite);
  const P = (j: number, v: number, A: number) => {
    const I = Math.max(0, Math.min(1, (A - j) / (v - j)));
    return I * I * (3 - 2 * I);
  };
  const y = 0.012;
  const data = img.data;
  for (let j = 0; j < n; j++) for (let v = 0; v < t; v++) {
    const A = ((v + 0.5) / t - 0.5) * a * u;
    const I = ((j + 0.5) / n - 0.5) * u;
    const R = cloth(A, I, d);
    const M = clothNormal(A, I, d);
    const w = clothCoords(A + 0.001, I, d)[0] - clothCoords(A - 0.001, I, d)[0];
    const E = clothCoords(A, I + 0.001, d)[0] - clothCoords(A, I - 0.001, d)[0];
    const k = Math.hypot(w, E) + 1e-6;
    const B = w / k, L = E / k;
    const T = -(cloth(A + B * y, I + L * y, d) + cloth(A - B * y, I - L * y, d) - 2 * R) / (y * y);
    let G = 1;
    for (let Ae = 1; Ae <= 10; Ae++) {
      const Be = Ae * 0.022;
      const Se = R + h[2] * Be - cloth(A + h[0] * Be, I + h[1] * Be, d);
      G = Math.min(G, Math.max(0, Math.min(1, 0.6 + Se / (Be * 0.45))));
    }
    const H = Math.max(0, (cloth(A + 0.03, I, d) + cloth(A - 0.03, I, d) + cloth(A, I + 0.03, d) + cloth(A, I - 0.03, d)) * 0.25 - R);
    const W = Math.exp(-H * 16);
    const U = dot3(M, h);
    let V = Math.max(0, Math.min(1, (U + c.wrap) / (1 + c.wrap)));
    V = V * V * (3 - 2 * V);
    let K = (c.fill + (1 - c.fill) * V * G) * W;
    const Y = clothCoords(A, I, d);
    const ie = Y[0] / d.folds, te = Y[1];
    const re = P(-0.15, 0.45, U) * G;
    const z = T * b;
    const ne = P(0.35, 0.35 + c.crestEdge, z) * re * (0.55 + 0.45 * Math.sin(Y[1] * 3.1 + Y[0] * 0.35 + d.phase * 0.9 + d.time * 0.4));
    const ae = P(0.72, 0.9, z) * re;
    const X = Math.max(dot3(M, p), 0);
    const Z = Math.pow(X, c.flankPow) * G;
    let ee = c.crest * ne + c.core * ae + c.flank * Z;
    const oe = Math.max(0, Math.min(1, c.rim * Math.pow(1 - Math.max(M[2], 0), 2.5) * (1 - V)));
    const q = u / n;
    let le = Math.sin((6.2831853 * (A * B + I * L)) / (q * c.weavePx) + te * 6);
    le *= 0.7 + 0.3 * Math.sin(ie * d.folds * 1.9 + te * 3 + d.phase);
    K *= 1 + le * m * c.weave;
    ee *= 1 + le * m * c.weave * 1.5;
    const ue = K * c.exposure;
    const se = Math.pow(Math.max(0, Math.min(1, (ue * (2.51 * ue + 0.03)) / (ue * (2.43 * ue + 0.59) + 0.14))), c.gamma) * c.bodyRange;
    const he = palAt(o, se);
    const Fe = 0.2126 * he[0] + 0.7152 * he[1] + 0.0722 * he[2];
    const ye = 1 - Math.exp(-ee * x);
    const Te = (j * t + v) * 4;
    for (let Ae = 0; Ae < 3; Ae++) {
      const Be = Math.max(0, Math.min(255, Fe + (he[Ae] - Fe) * c.saturation));
      const Se = Be + (S[Ae] - Be) * oe;
      data[Te + Ae] = Se + ($[Ae] - Se) * ye;
    }
    data[Te + 3] = 255;
  }
}

// ---------------------------------------------------------------- WATERCOLOR (Da → y6)

const WC_MAX = 960; // nr
type Technique = 'wash' | 'pools' | 'veil';
interface WcParams {
  wetness: number; pigment: number; scale: number; spread: number; blooms: number; granulation: number;
  edges: number; texture: number; paperWarmth: number; coverage: number; seed: number; angle: number;
  layers: number; technique: Technique;
}
/** yo */
const WC_DEFAULTS: WcParams = {
  wetness: 68, pigment: 54, scale: 54, spread: 48, blooms: 28, granulation: 32, edges: 40, texture: 26,
  paperWarmth: 22, coverage: 76, seed: 17, angle: 330, layers: 5, technique: 'wash',
};
const TECHNIQUES: Technique[] = ['wash', 'pools', 'veil'];

/** Xt (mis claves → las del original). */
function watercolorParams(p: Record<string, number>): WcParams {
  const src: Record<string, number | undefined> = {
    wetness: p.wetness, pigment: p.pigment, scale: p.size, spread: p.spread, blooms: p.blooms,
    granulation: p.granulation, edges: p.edges, texture: p.texture, paperWarmth: p.warmth,
    coverage: p.coverage, seed: p.seed, angle: p.angle, layers: p.layers,
  };
  const n = (k: keyof Omit<WcParams, 'technique'>, lo = 0, hi = 100) => {
    const d = src[k];
    return typeof d === 'number' && Number.isFinite(d) ? Math.min(hi, Math.max(lo, d)) : WC_DEFAULTS[k];
  };
  return {
    wetness: n('wetness'), pigment: n('pigment'), scale: n('scale'), spread: n('spread'), blooms: n('blooms'),
    granulation: n('granulation'), edges: n('edges'), texture: n('texture'), paperWarmth: n('paperWarmth'),
    coverage: n('coverage'), seed: Math.round(n('seed', 1, 9999)), angle: n('angle', 0, 360),
    layers: Math.round(n('layers', 2, 8)),
    technique: TECHNIQUES[p.technique as number] ?? WC_DEFAULTS.technique,
  };
}
/** h9 */
function lcg(seed: number) {
  let t = seed >>> 0;
  return () => ((t = (Math.imul(t, 1664525) + 1013904223) >>> 0), t / 4294967296);
}
let wcNoise: Uint8Array | null = null;
/** M2: ruido RGBA 256² con LCG semilla 1977. */
function noiseTex() {
  if (wcNoise) return wcNoise;
  const m = new Uint8Array(256 * 256 * 4);
  const rnd = lcg(1977);
  for (let e = 0; e < m.length; e++) m[e] = Math.floor(rnd() * 256);
  return (wcNoise = m);
}
/** nn: ruido de valor sobre la textura, canal n. */
function field(M2: Uint8Array, e: number, t: number, n: number) {
  const o = Math.floor(e), r = Math.floor(t);
  let l = e - o, c = t - r;
  l = l * l * (3 - 2 * l); c = c * c * (3 - 2 * c);
  const d = o & 255, a = (o + 1) & 255, u = (r & 255) * 256, h = ((r + 1) & 255) * 256;
  const p = M2[(u + d) * 4 + n], f = M2[(u + a) * 4 + n], m = M2[(h + d) * 4 + n], C = M2[(h + a) * 4 + n];
  return (p + (f - p) * l + (m - p + (p - f - m + C) * l) * c) / 255;
}
/** u3 */
const sstepC = (e: number, t: number, n: number) => {
  const o = Math.max(0, Math.min(1, (n - e) / (t - e)));
  return o * o * (3 - 2 * o);
};
/** C6 */
function absorptions(colors: string[]): number[][] {
  const t = colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 12);
  return (t.length ? t : ['#387D99', '#8B79AD', '#DF929F', '#E4B879']).map((c) => hexRgb(c).map((r) => -Math.log(Math.max(0.025, r / 255))));
}
/** L1 */
const osc = (e: number, t: number, n: number) => Math.sin(e * t + n) - Math.sin(n);
/** p9 */
const flow = (e: number) => [0.32 * osc(e, 0.72, 0), 0.3 * osc(e, 0.57, 1.3), 0.28 * osc(e, 0.39, 0.7), 0.3 * osc(e, 0.83, 2.1)];
/** f9 */
function watercolorLayers(e: WcParams, colors: string[], divs: number[] | undefined, o = 0) {
  const r = lcg(e.seed * 8191);
  const l = absorptions(colors);
  const valid = divs?.length === l.length - 1 && divs.every((p, f) => Number.isFinite(p) && p >= (divs[f - 1] ?? 0) && p <= 1);
  const d = [0, ...(valid ? divs! : l.slice(1).map((_, f) => (f + 1) / l.length)), 1];
  const a = l.map((_, f) => d[f + 1] - d[f]);
  const u = l.map((_, f) => (d[f + 1] + d[f]) * 0.5);
  const out: { x: number; y: number; rx: number; ry: number; c: number; s: number; strength: number; color: number[]; bloom: number[] }[] = [];
  for (let p = 0; p < e.layers; p++) {
    const f = (p + 0.5) / e.layers;
    const m = a.map(($, D) => $ * Math.exp(-0.5 * ((f - u[D]) / (0.13 + 0.2 / e.layers)) ** 2));
    const C = Math.max(1e-8, m.reduce(($, D) => $ + D, 0));
    const b = [0, 1, 2].map(($) => l.reduce((D, P, y) => D + (P[$] * m[y]) / C, 0));
    const x = p * 1.71 + e.seed * 0.007;
    const F = (r() - 0.5) * 2.5 + 0.12 * osc(o, 0.47, x);
    const S = (0.12 + (e.coverage / 100) * 0.26) * (0.76 + r() * 0.46);
    const px = (f - 0.5) * 1.4 + (r() - 0.5) * 0.2 + 0.09 * osc(o, 0.67, x);
    const py = Math.sin(f * Math.PI * 2 + e.seed * 0.7) * 0.2 + (r() - 0.5) * 0.28 + 0.075 * osc(o, 0.59, x + 1.6);
    out.push({
      x: px,
      y: py,
      rx: S * (e.technique === 'veil' ? 1.7 : 1.22) * (1 + 0.09 * osc(o, 0.81, x)),
      ry: S * (e.technique === 'pools' ? 0.84 : 1.1) * (1 + 0.09 * osc(o, 0.63, x + 1.8)),
      c: Math.cos(F),
      s: Math.sin(F),
      strength: 0.68 + r() * 0.4,
      color: b,
      bloom: [0.36 * Math.sin(p * 2.3 + 1) + 0.12 * osc(o, 0.41, x), 0.36 * Math.cos(p * 1.7) + 0.12 * osc(o, 0.53, x + 1.2), 0.04 * osc(o, 0.65, x)],
    });
  }
  return out;
}
/** g9 */
function fitSize(e: number, t: number, n: number): [number, number] {
  const o = Math.min(1, n / Math.max(e, t));
  return [Math.max(1, Math.round(e * o)), Math.max(1, Math.round(t * o))];
}

let wcCanvas: HTMLCanvasElement | null = null; // p3
let wcKey = ''; // f3

/** y6 */
function drawWatercolor(ctx: CanvasRenderingContext2D, t: number, n: number, o: string[], h: WcParams, l: number[] | undefined, cap: number, time: number) {
  if (!(t > 0 && n > 0 && Number.isFinite(t) && Number.isFinite(n))) return;
  const a = Number.isFinite(time) ? Math.max(0, Math.min(1e6, time)) : 0; // u9
  const u = flow(a);
  const p = watercolorLayers(h, o, l, a);
  const [f, m] = fitSize(t, n, Math.min(WC_MAX, Math.max(1, cap)));
  const C = wcCanvas ?? (wcCanvas = document.createElement('canvas'));
  const key = JSON.stringify([f, m, o, h, l, a]);
  if (wcKey === key) { blit(ctx, C, t, n); return; }
  if (C.width !== f) C.width = f;
  if (C.height !== m) C.height = m;
  const x = C.getContext('2d')!;
  const F = x.createImageData(f, m);
  const M2 = noiseTex();
  const S = f / m, $ = Math.max(1, S);
  const D = (h.angle * Math.PI) / 180, P = Math.cos(D), y = Math.sin(D);
  const j = 1.75 - (h.scale / 100) * 1.2;
  const v = (h.seed * 13.71) % 197, A = (h.seed * 7.93) % 211;
  const I = 0.25 + (h.spread / 100) * 1.4;
  const R = h.wetness / 100;
  const M = 0.025 + R * 0.31 + (h.technique === 'veil' ? 0.13 : 0);
  const w = 0.014 + M * 0.13;
  const E = Math.min(620, Math.min(f, m) * 0.45);
  const k = Math.min(210, E * 0.45);
  const B = [0.995 - (0.005 * h.paperWarmth) / 100, 0.994 - (0.045 * h.paperWarmth) / 100, 0.989 - (0.122 * h.paperWarmth) / 100];
  const L = new Float64Array(4), T = new Float64Array(4), G = new Float64Array(4);
  for (let H = 0; H < m; H++) for (let W = 0; W < f; W++) {
    const U = (((W + 0.5) / f - 0.5) * S) / $;
    const V = ((H + 0.5) / m - 0.5) / $;
    const K = (U * P - V * y) * j, Y = (U * y + V * P) * j;
    for (let q = 0; q < 4; q++) L[q] = field(M2, K * 3.7 + v + u[0], Y * 3.7 + A + u[1], q);
    for (let q = 0; q < 4; q++) T[q] = field(M2, K * 11.8 + v + L[0] * 1.7 + u[2], Y * 11.8 + A + L[1] * 1.7 + u[3], q);
    for (let q = 0; q < 4; q++) G[q] = field(M2, K * 43 + v + T[0] * 0.8 + u[0] * 0.35, Y * 43 + A + T[1] * 0.8 + u[1] * 0.35, q);
    const ie = ((L[0] - 0.5) * 0.44 + (T[0] - 0.5) * 0.16 + (G[0] - 0.5) * 0.027) * I;
    const te = ((L[1] - 0.5) * 0.44 + (T[1] - 0.5) * 0.16 + (G[1] - 0.5) * 0.027) * I;
    const re = field(M2, U * k + 71, V * k + 13, 1);
    const z = (field(M2, U * E + 37, V * E + 89, 0) - 0.5) * 0.68 + (re - 0.5) * 0.32;
    const ne = Math.max(0.15, 1 + ((z * h.granulation) / 100) * 0.85 + (((G[1] - 0.5) * h.granulation) / 100) * 0.32);
    let ae = 0, X = 0, Z = 0;
    for (let q = 0; q < p.length; q++) {
      const le = p[q];
      const ue = K + ie - le.x, se = Y + te - le.y;
      const he = (ue * le.c - se * le.s) / le.rx;
      const Fe = (ue * le.s + se * le.c) / le.ry;
      const ye = Math.sqrt(he * he + Fe * Fe) + (G[2] - 0.5) * 0.08;
      if (ye > 1 + M + 0.08) continue;
      const Te = 1 - sstepC(1 - M, 1 + M, ye);
      const Ae = 0.55 + L[q % 2 ? 3 : 2] * 0.8 + (T[2] - 0.5) * 0.34;
      const Be = Math.exp(-(((ye - (0.97 - M * 0.28)) / w) ** 2)) * (h.edges / 100) * (0.12 + T[3] * 0.45) * (1 - R * 0.45);
      const Se = he - le.bloom[0], et = Fe - le.bloom[1];
      const xt = 0.2 + (h.blooms / 100) * (0.32 + le.bloom[2]);
      const ut = Math.sqrt(Se * Se + et * et) + (T[3] - 0.5) * 0.42 + (G[3] - 0.5) * 0.13;
      const pt = (1 - sstepC(xt - 0.09, xt + 0.08, ut)) * h.blooms / 100;
      const Ht = Math.exp(-(((ut - xt - 0.045) / 0.036) ** 2)) * (h.blooms / 100) * 0.33;
      const Ie = (Te * Ae * (1 - pt * 0.78) + Be + Ht * Te) * ne * le.strength * (h.pigment / 100) * 1.05;
      ae += le.color[0] * Ie; X += le.color[1] * Ie; Z += le.color[2] * Ie;
    }
    const ee = 1 + ((z * h.texture) / 100) * 0.095 + ((field(M2, U * k + 71, V * k + 13, 2) - 0.5) * h.texture / 100) * 0.026;
    const oe = (H * f + W) * 4;
    F.data[oe] = B[0] * Math.exp(-ae) * ee * 255;
    F.data[oe + 1] = B[1] * Math.exp(-X) * ee * 255;
    F.data[oe + 2] = B[2] * Math.exp(-Z) * ee * 255;
    F.data[oe + 3] = 255;
  }
  x.putImageData(F, 0, 0);
  wcKey = key;
  blit(ctx, C, t, n);
}

// ---------------------------------------------------------------- entrada

/**
 * Respaldo CPU del original para SKY, AURORA, SILK y WATERCOLOR.
 * `t` es el reloj del original (arranca en 20.75). Devuelve false para otros tipos.
 */
export function drawOriginalCpu(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number): boolean {
  const type = state.type;
  if (type !== 'SKY' && type !== 'AURORA' && type !== 'SILK' && type !== 'WATERCOLOR') return false;
  if (!state.colors.length || !(w > 0 && h > 0)) return false;
  const params = state.params ?? {};

  if (type === 'WATERCOLOR') {
    // Da → y6: el lienzo de trabajo se encaja en min(960, maxRes) y se escala a w×h.
    drawWatercolor(ctx, w, h, state.colors, watercolorParams(params), state.stops, maxRes, t - T0);
    return true;
  }

  const k = Math.min(1, maxRes / Math.max(w, h));
  const rw = Math.max(1, Math.round(w * k)), rh = Math.max(1, Math.round(h * k));
  const sctx = scratchCtx(rw, rh);
  const img = sctx.createImageData(rw, rh);
  if (type === 'SKY') drawSky(img, rw, rh, state.colors, state.stops, params, t);
  else if (type === 'AURORA') drawAurora(img, rw, rh, state.colors, params, t);
  else drawSilk(img, rw, rh, silkPalette(state.colors, state.stops), params, t - T0);
  sctx.putImageData(img, 0, 0);
  blit(ctx, scratch!, w, h);
  return true;
}
