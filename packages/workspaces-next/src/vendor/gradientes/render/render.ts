// @ts-nocheck
import { hexToOklab, hexToRgb, luminance, oklabToRgb, paletteLut, fourTones, stopWeights } from '../lib/color';
import type { GradientState, Point } from '../lib/types';
import { glRenderer } from './gl';
import { AURORA, SILK, SKY, WATERCOLOR } from './shaders';
import { drawImageLayer, drawText } from './layers';
import { drawLineSet } from './lines';
import { drawOriginalShader } from './origGl';
import { drawOriginalCpu } from './origCpu';
import { drawOriginalA } from './origA';
import { drawOriginalB } from './origB';
import { GLOW_LAYOUTS, LINE_LAYOUTS } from '../lib/lines';
import { drawArch, drawIos, drawNoise, drawRetro, drawStill, drawBalls, drawBars, drawBeehive, drawBlocks, drawForms, drawGlint, drawSkyline, drawConic, drawGlass, drawMist, drawPixel, drawPrism, drawRings, drawWaves, drawRadial, drawStripes, drawSunrise } from './cpu';

const TIME_OFFSET = 20.75;

/** Convierte segundos reales en el reloj de animación según la velocidad. */
export const animTime = (seconds: number, speed: number) => TIME_OFFSET + seconds * (speed / 100) * 1.2;

/** Tamaños base de cada mancha del mesh (ancho%, alto%). */
const MESH_SIZES: [number, number][] = [[72, 58], [56, 72], [78, 62], [50, 44], [90, 76], [62, 50], [66, 60], [58, 66]];

export function meshLayers(state: GradientState) {
  const spread = (state.params.spread ?? 100) / 100;
  const base = [...state.colors].sort((a, b) => luminance(b) - luminance(a))[0];
  const weights = stopWeights(state.colors.length, state.stops);
  const layers = state.colors.map((c, i) => {
    const [w, h] = MESH_SIZES[i % MESH_SIZES.length];
    const [x, y] = state.points[i] ?? [0.5, 0.5];
    const k = spread * Math.min(1.45, Math.max(0.55, Math.sqrt(weights[i])));
    return { color: c, x, y, w: w * k, h: h * k };
  });
  return { base, layers };
}

function drawMesh(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const { base, layers } = meshLayers(state);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // Las capas se pintan en orden inverso para que la primera quede arriba, como en CSS.
  for (const l of [...layers].reverse()) {
    const rx = (l.w / 100) * w, ry = (l.h / 100) * h;
    ctx.save();
    ctx.translate(l.x * w, l.y * h);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const [r, gg, b] = hexToRgb(l.color).map((v) => Math.round(v * 255));
    g.addColorStop(0, `rgba(${r},${gg},${b},1)`);
    g.addColorStop(0.22, `rgba(${r},${gg},${b},1)`);
    g.addColorStop(0.72, `rgba(${r},${gg},${b},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}

/** Paradas en OKLab muestreadas para imitar `linear-gradient(... in oklab)` en canvas. */
export function oklabStops(colors: string[], n = 24, stops?: number[]) {
  const lut = paletteLut(colors, n, stops);
  return Array.from({ length: n }, (_, i) => `rgb(${lut[i * 3]},${lut[i * 3 + 1]},${lut[i * 3 + 2]})`);
}

function drawLinear(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number) {
  const a = ((state.params.angle ?? 180) * Math.PI) / 180;
  // Misma geometría que CSS: la línea pasa por el centro y llega a las esquinas.
  const len = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  const dx = (Math.sin(a) * len) / 2, dy = (-Math.cos(a) * len) / 2;
  const g = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
  const stops = oklabStops(state.colors, 32, state.stops);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Posición animada (0..1) del punto i en el tiempo t, igual que el original. */
export function flowPoint(i: number, t: number): Point {
  const fract = (x: number) => x - Math.floor(x);
  const phase = i * 0.37;
  return [0.5 + 0.5 * Math.sin(t * (0.6 + fract(i / 3) * 0.9) + phase), 0.5 + 0.5 * Math.cos(t * (0.8 + fract((i + 1) / 4)) + phase * 1.5)];
}

const PIN_DRIFT = 0.2;
const flowZoom = (scale: number) => 0.4 + (scale / 100) * 1.2;

/** Dónde se ven los anillos de Flow cuando no hay puntos fijados (posición en el reloj inicial). */
export function defaultFlowRings(n: number, scale: number): Point[] {
  const z = flowZoom(scale);
  return Array.from({ length: n }, (_, i) => {
    const p = flowPoint(i, TIME_OFFSET);
    return [Math.min(0.97, Math.max(0.03, 0.5 + (p[0] - 0.5) * z)), Math.min(0.97, Math.max(0.03, 0.5 + (p[1] - 0.5) * z))];
  });
}

const flowBuffer = document.createElement('canvas');

/**
 * Flow, portado del original: mezcla por distancia inversa de puntos que se mueven solos
 * (o fijados por el usuario), con deformación en 2 octavas y remolino.
 * `fast`: sRGB con peso 1/d⁴ (vista animada); si no, OKLab con 1/d^3.5 (quieto y export).
 */
function drawFlow(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, fast: boolean, maxRes: number) {
  // El original pinta a una resolución fija (240×160 animado, 640×420 quieto) y la estira.
  let bw: number, bh: number;
  if (fast) [bw, bh] = [240, 160];
  else if (maxRes <= 640) [bw, bh] = [640, 420];
  else {
    // Export: el lado mayor llega a 1600 px, con la proporción real.
    const k = Math.min(1, 1600 / Math.max(w, h));
    [bw, bh] = [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
  }
  if (flowBuffer.width !== bw || flowBuffer.height !== bh) { flowBuffer.width = bw; flowBuffer.height = bh; }
  const bctx = flowBuffer.getContext('2d')!;
  const img = bctx.createImageData(bw, bh);
  const px = img.data;
  const n = state.colors.length;
  const cols = fast ? state.colors.map((c) => hexToRgb(c).map((v) => v * 255)) : state.colors.map(hexToOklab);
  const dist = (state.params.distortion ?? 60) / 100;
  const swirl = (state.params.swirl ?? 10) / 100;
  const zoom = flowZoom(state.params.scale ?? 50);
  const centers = state.colors.map((_, i): Point => {
    const pin = state.pinned ? state.points[i] : undefined;
    if (!pin) return flowPoint(i, t);
    const now = flowPoint(i, t), base = flowPoint(i, TIME_OFFSET);
    return [(pin[0] - 0.5) / zoom + 0.5 + (PIN_DRIFT * (now[0] - base[0])) / zoom, (pin[1] - 0.5) / zoom + 0.5 + (PIN_DRIFT * (now[1] - base[1])) / zoom];
  });
  const weights = stopWeights(n, state.stops);
  for (let row = 0; row < bh; row++) {
    const v = (row + 0.5) / bh;
    for (let col = 0; col < bw; col++) {
      let x = ((col + 0.5) / bw - 0.5) / zoom + 0.5;
      let y = (v - 0.5) / zoom + 0.5;
      const r = smooth(0, 1, Math.hypot(x - 0.5, y - 0.5));
      const inner = 1 - r;
      for (let k = 1; k <= 2; k++) {
        x += ((dist * inner) / k) * Math.sin(t + k * 0.4 * smooth(0, 1, y)) * Math.cos(0.2 * t + k * 2.4 * smooth(0, 1, y));
        y += ((dist * inner) / k) * Math.cos(t + k * 2 * smooth(0, 1, x));
      }
      const ang = 3 * swirl * r;
      const c = Math.cos(-ang), sn = Math.sin(-ang);
      const dx = x - 0.5, dy = y - 0.5;
      x = c * dx - sn * dy + 0.5;
      y = sn * dx + c * dy + 0.5;
      let A = 0, B = 0, C = 0, W = 0;
      for (let i = 0; i < n; i++) {
        const ex = x - centers[i][0], ey = y - centers[i][1];
        const d2 = ex * ex + ey * ey;
        const wgt = weights[i] / ((fast ? d2 * d2 : d2 ** 1.75) + 1e-4);
        A += cols[i][0] * wgt; B += cols[i][1] * wgt; C += cols[i][2] * wgt; W += wgt;
      }
      const inv = 1 / Math.max(1e-4, W);
      const o = (row * bw + col) * 4;
      if (fast) {
        px[o] = A * inv; px[o + 1] = B * inv; px[o + 2] = C * inv;
      } else {
        const rgb = oklabToRgb([A * inv, B * inv, C * inv]);
        px[o] = rgb[0] * 255; px[o + 1] = rgb[1] * 255; px[o + 2] = rgb[2] * 255;
      }
      px[o + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(flowBuffer, 0, 0, w, h);
}

const rgb3 = (c: [number, number, number]) => [c[0], c[1], c[2]];

function drawShader(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number) {
  const k = Math.min(1, maxRes / Math.max(w, h));
  const rw = Math.max(2, Math.round(w * k)), rh = Math.max(2, Math.round(h * k));
  const p = state.params;
  const [c0, c1, c2, c3] = fourTones(state.colors).map(rgb3);
  let canvas: HTMLCanvasElement;
  if (state.type === 'SKY') {
    const a = ((p.dir ?? 0) * Math.PI) / 2;
    canvas = glRenderer().render(SKY, rw, rh, {
      u_t: t, u_c0: c0, u_c1: c1, u_c2: c2, u_c3: c3,
      u_scale: p.scale / 100, u_warp: (p.distortion / 100) * 0.6, u_wind: (p.swirl / 100) * 0.3,
      u_dir: [Math.sin(a), Math.cos(a)],
    });
  } else if (state.type === 'AURORA') {
    canvas = glRenderer().render(AURORA, rw, rh, {
      u_t: t, u_c0: c0, u_c1: c1, u_c2: c2, u_c3: c3,
      u_freq: 1 + (1 - p.scale / 100) * 2.5, u_fold: p.distortion / 100,
      u_drift: 0.15 + (p.swirl / 100) * 1.1, u_stars: p.stars / 100,
    });
  } else if (state.type === 'WATERCOLOR') {
    canvas = glRenderer().render(WATERCOLOR, rw, rh, watercolorUniforms(state, t));
  } else {
    const la = ((p.angle + p.light - 25) * Math.PI) / 180;
    const L = [Math.cos(la) * 0.95, Math.sin(la) * 0.95, 0.55];
    const len = Math.hypot(L[0], L[1], L[2]);
    const sorted = [...state.colors].sort((a, b) => luminance(a) - luminance(b));
    canvas = glRenderer().render(SILK, rw, rh, {
      u_t: t - TIME_OFFSET, u_pal: { texture: paletteLut(sorted, 256), width: 256 },
      u_angle: (p.angle * Math.PI) / 180, u_folds: p.folds, u_depth: p.depth / 100,
      u_drape: p.drape / 100, u_zoom: 1 + p.zoom / 100, u_sheen: p.sheen / 100,
      u_light: L.map((v) => v / len),
    });
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, w, h);
}

/** Genera las capas de pigmento con un generador pseudoaleatorio sembrado. */
function watercolorUniforms(state: GradientState, t: number) {
  const p = state.params;
  let seed = (p.seed * 9301 + 49297) % 233280;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const n = Math.round(p.layers);
  const size = 0.25 + (p.size / 100) * 0.5;
  const shape: number[] = [], pigment: number[] = [], rot: number[] = [];
  for (let i = 0; i < 8; i++) {
    const [r, g, b] = hexToRgb(state.colors[i % state.colors.length]);
    shape.push((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.8, size * (0.7 + rnd() * 0.7), size * (0.5 + rnd() * 0.5));
    pigment.push(-Math.log(Math.max(0.025, r)), -Math.log(Math.max(0.025, g)), -Math.log(Math.max(0.025, b)), 0.6 + rnd() * 0.5);
    rot.push(rnd() * Math.PI);
  }
  const strength = (p.pigment / 100) * 1.1;
  for (let i = 0; i < 8; i++) pigment[i * 4 + 3] *= strength;
  return {
    u_t: t, u_shape: shape, u_pigment: pigment, u_rot: { floats: rot }, u_layers: n, u_seed: (p.seed * 0.618) % 97,
    u_wet: p.wetness / 100, u_edges: p.edges / 100, u_blooms: p.blooms / 100, u_grain: p.granulation / 100,
    u_warmth: p.warmth / 100, u_spread: p.spread / 100,
  };
}

let noiseTile: HTMLCanvasElement | null = null;
function grainPattern(ctx: CanvasRenderingContext2D) {
  if (!noiseTile) {
    noiseTile = document.createElement('canvas');
    noiseTile.width = noiseTile.height = 160;
    const nctx = noiseTile.getContext('2d')!;
    const img = nctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
  }
  return ctx.createPattern(noiseTile, 'repeat')!;
}

const warnedGl = new Set<string>();
const baseBuffer = document.createElement('canvas');

export interface RenderOptions {
  /** Resolución máxima interna para los tipos costosos (Flow y shaders). */
  maxRes?: number;
  /** Escala del grano y del desenfoque respecto de la vista previa. */
  pixelScale?: number;
  /** Vista animada: calidad rápida donde el original también la usa (Flow). */
  fast?: boolean;
}

/** Dibuja un frame completo en `ctx` (w×h px) para el tiempo de animación `t`. */
export function renderFrame(ctx: CanvasRenderingContext2D, state: GradientState, t: number, w: number, h: number, opts: RenderOptions = {}) {
  const maxRes = opts.maxRes ?? 640;
  const px = opts.pixelScale ?? 1;
  const blur = state.soften * px;
  if (blur > 0 && (baseBuffer.width !== w || baseBuffer.height !== h)) {
    baseBuffer.width = w;
    baseBuffer.height = h;
  }
  const tctx = blur > 0 ? baseBuffer.getContext('2d')! : ctx;

  // Renderers portados del original; si el tipo no es de esos lotes, siguen los propios.
  if (drawOriginalA(tctx, state, w, h, t, maxRes) || drawOriginalB(tctx, state, w, h, t, maxRes)) {
    /* listo */
  } else switch (state.type) {
    case 'MESH': drawMesh(tctx, state, w, h); break;
    case 'LINEAR': drawLinear(tctx, state, w, h); break;
    case 'FLOW': drawFlow(tctx, state, w, h, t, opts.fast ?? false, maxRes); break;
    case 'SUNRISE': drawSunrise(tctx, state, w, h, maxRes); break;
    case 'STRIPES': drawStripes(tctx, state, w, h, t, maxRes); break;
    case 'BARS': drawBars(tctx, state, w, h, t, maxRes); break;
    case 'RADIAL': drawRadial(tctx, state, w, h); break;
    case 'CONIC': drawConic(tctx, state, w, h); break;
    case 'PRISM': drawPrism(tctx, state, w, h, t, maxRes); break;
    case 'RINGS': drawRings(tctx, state, w, h, t, maxRes); break;
    case 'GLOW': drawLineSet(tctx, state.colors, state.lines ?? GLOW_LAYOUTS[0].lines, w, h, t); break;
    case 'WAVES': drawWaves(tctx, state, w, h, t, maxRes); break;
    case 'MIST': drawMist(tctx, state, w, h, t, maxRes); break;
    case 'PIXEL': drawPixel(tctx, state, w, h, t, maxRes); break;
    case 'BLOCKS': drawBlocks(tctx, state, w, h, maxRes); break;
    case 'GLASS': drawGlass(tctx, state, w, h, t, maxRes); break;
    case 'BEEHIVE': drawBeehive(tctx, state, w, h, t, maxRes); break;
    case 'BALLS': drawBalls(tctx, state, w, h, t, maxRes); break;
    case 'GLINT': drawGlint(tctx, state, w, h, t, maxRes); break;
    case 'SKYLINE': drawSkyline(tctx, state, w, h, t, maxRes); break;
    case 'FORMS': drawForms(tctx, state, w, h); break;
    case 'STILL': drawStill(tctx, state, w, h, maxRes); break;
    case 'IOS': drawIos(tctx, state, w, h); break;
    case 'ARCH': drawArch(tctx, state, w, h, maxRes); break;
    case 'NOISE': drawNoise(tctx, state, w, h, maxRes); break;
    case 'RETRO': drawRetro(tctx, state, w, h, t, maxRes); break;
    case 'LINES': drawLineSet(tctx, state.colors, state.lines ?? LINE_LAYOUTS[0].lines, w, h, t); break;
    default:
      try {
        // Primero el shader del original; los míos quedan como respaldo.
        if (!drawOriginalShader(tctx, state, w, h, t, maxRes)) drawShader(tctx, state, w, h, t, maxRes);
      } catch (err) {
        // Sin WebGL (o con un shader que no compila en esta GPU): degradado lineal de respaldo.
        if (!warnedGl.has(state.type)) {
          warnedGl.add(state.type);
          console.warn(`WebGL falló en ${state.type}, se usa el respaldo por CPU: ${err instanceof Error ? err.message : String(err)}`);
        }
        // Respaldo por CPU del original; si tampoco aplica, un degradado lineal.
        const cpuRes = opts.fast ? 240 : Math.min(maxRes, 960);
        if (!drawOriginalCpu(tctx, state, w, h, t, cpuRes)) drawLinear(tctx, { ...state, params: { ...state.params, angle: 180 } }, w, h);
      }
  }

  if (blur > 0) {
    // Debajo va la imagen nítida, así el borde del desenfoque no queda transparente y nada se estira.
    ctx.drawImage(baseBuffer, 0, 0);
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.drawImage(baseBuffer, 0, 0);
    ctx.restore();
  }

  if (state.grain > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = (state.grain / 100) * 0.5;
    const pat = grainPattern(ctx);
    if (px !== 1) pat.setTransform(new DOMMatrix().scale(px));
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (state.image) drawImageLayer(ctx, state.image, w, h);
  if (state.text) drawText(ctx, state.text, w, h);
  for (const t of state.extraTexts ?? []) drawText(ctx, t, w, h);
}
