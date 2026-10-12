// @ts-nocheck
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { animTime, meshLayers, oklabStops, renderFrame } from '../render/render';
import { TYPES, type GradientState } from './types';
import { cssStops } from '../render/cpu';

const PREVIEW_WIDTH = 900;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gradiente';

function renderCanvas(state: GradientState, w: number, h: number, t: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  renderFrame(canvas.getContext('2d')!, state, t, w, h, { maxRes: 4096, pixelScale: w / PREVIEW_WIDTH });
  return canvas;
}

export async function exportImage(state: GradientState, w: number, h: number, t: number, format: 'png' | 'jpeg') {
  const canvas = renderCanvas(state, w, h, t);
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('El navegador no pudo generar una imagen de ese tamaño. Prueba con uno menor.'))), `image/${format}`, 0.92),
  );
  download(blob, `${slug(state.name)}-${w}x${h}.${format === 'png' ? 'png' : 'jpg'}`);
}

export function downloadText(text: string, filename: string, mime: string) {
  download(new Blob([text], { type: `${mime};charset=utf-8` }), filename);
}

/** Tipos que CSS dibuja igual que el lienzo (sin grano). */
export const CSS_EXACT = new Set(['MESH', 'LINEAR', 'RADIAL', 'CONIC']);

/** Declaraciones CSS de fondo, sin selector. */
function cssDeclarations(state: GradientState): string[] {
  const p = state.params;
  const blur = state.soften > 0 ? [`filter: blur(${state.soften}px);`] : [];
  if (state.type === 'LINEAR') return [`background: linear-gradient(${p.angle}deg in oklab, ${cssStops(state)});`, ...blur];
  if (state.type === 'RADIAL') return [`background: radial-gradient(${((p.radius / 100) * 70.71).toFixed(1)}% ${((p.radius / 100) * 70.71).toFixed(1)}% at ${p.x}% ${p.y}% in oklab, ${cssStops(state)});`, ...blur];
  if (state.type === 'CONIC') return [`background: conic-gradient(from ${p.angle}deg at ${p.x}% ${p.y}% in oklab, ${[...state.colors, state.colors[0]].join(', ')});`, ...blur];
  const { base, layers } = meshLayers(state);
  const radials = layers.map(
    (l) => `radial-gradient(${l.w.toFixed(0)}% ${l.h.toFixed(0)}% at ${(l.x * 100).toFixed(1)}% ${(l.y * 100).toFixed(1)}%, ${l.color} 0%, ${l.color} 22%, ${l.color}00 72%)`,
  );
  return [`background-color: ${base};`, `background-image:\n    ${radials.join(',\n    ')};`, ...blur];
}

const approxNote = (state: GradientState) =>
  CSS_EXACT.has(state.type) ? '' : `/* ${TYPES[state.type].label} no se puede hacer en CSS: esto es una aproximación, exporta PNG o MP4 para el resultado real. */\n`;

export function cssFor(state: GradientState): string {
  return `${approxNote(state)}.gradiente {\n  ${cssDeclarations(state).join('\n  ')}\n}`;
}

export function jsonFor(state: GradientState): string {
  return JSON.stringify({ version: 1, ...state }, null, 2);
}

export function reactFor(state: GradientState): string {
  let name = slug(state.name).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Gradiente';
  if (/^\d/.test(name)) name = `Gradiente${name}`;
  const style = cssDeclarations(state)
    .map((d) => {
      const [prop, ...rest] = d.split(':');
      const value = rest.join(':').trim().replace(/;$/, '').replace(/\n\s*/g, ' ');
      const key = prop.trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      return `  ${key}: ${JSON.stringify(value)},`;
    })
    .join('\n');
  const note = CSS_EXACT.has(state.type) ? '' : `// ${TYPES[state.type].label} se dibuja en canvas: este componente usa una aproximación en CSS.\n// Para el resultado exacto, exporta PNG o MP4 y úsalo como fondo.\n`;
  const text = state.text.content.trim()
    ? `\n      <span style={{ position: 'absolute', left: '${(state.text.x * 100).toFixed(1)}%', top: '${(state.text.y * 100).toFixed(1)}%', transform: 'translate(-50%, -50%) rotate(${state.text.rotate}deg)', font: '${state.text.italic ? 'italic ' : ''}${state.text.bold ? 700 : 400} ${state.text.size}cqw "${state.text.font}"', color: '${state.text.color}', letterSpacing: '${state.text.spacing}em', lineHeight: ${state.text.lineHeight}, textAlign: '${state.text.align}', whiteSpace: 'pre' }}>{${JSON.stringify(state.text.content)}}</span>`
    : '';
  return `${note}import type { CSSProperties, ReactNode } from 'react';

const background: CSSProperties = {
${style}
};

export function ${name}({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', containerType: 'size', ...style }}>
      <div style={{ position: 'absolute', inset: 0, ...background }} />${text}
      {children}
    </div>
  );
}
`;
}

/** Página HTML autónoma. Los tipos que CSS no dibuja van como imagen incrustada. */
export function htmlFor(state: GradientState, t: number): string {
  // Sólo en CSS puro si no hay grano, imagen ni textos secundarios (que no van en el CSS).
  const exact = CSS_EXACT.has(state.type) && state.grain === 0 && !state.image.src && !(state.extraTexts ?? []).some((t) => t.content.trim());
  const bg = exact ? cssDeclarations(state).join('\n      ') : `background: url(${renderCanvas(state, 1920, 1080, t).toDataURL('image/jpeg', 0.9)}) center / cover;`;
  const tl = state.text;
  const fonts = tl.content.trim() ? `\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(tl.font)}:ital,wght@0,400;0,700;1,400;1,700&display=swap" />` : '';
  const escape = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const text = tl.content.trim() && exact
    ? `\n  <h1 style="position:absolute;left:${(tl.x * 100).toFixed(1)}%;top:${(tl.y * 100).toFixed(1)}%;transform:translate(-50%,-50%) rotate(${tl.rotate}deg);margin:0;font:${tl.italic ? 'italic ' : ''}${tl.bold ? 700 : 400} ${tl.size}vw/${tl.lineHeight} '${tl.font}';letter-spacing:${tl.spacing}em;color:${tl.color};text-align:${tl.align};white-space:pre">${escape(tl.content)}</h1>`
    : '';
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escape(state.name)}</title>${fonts}
  <style>
    html, body { margin: 0; height: 100%; }
    body { position: relative; overflow: hidden; }
    .gradiente {
      position: fixed;
      inset: ${state.soften ? `-${state.soften * 2}px` : '0'};
      ${bg}
    }
  </style>
</head>
<body>
  <div class="gradiente"></div>${text}
</body>
</html>
`;
}

/** SVG: Linear, Radial y Mesh como gradientes vectoriales; el resto, como imagen incrustada. */
export function svgFor(state: GradientState, w: number, h: number, t: number): string {
  const p = state.params;
  const stops = (colors: string[], positions: number[]) => colors.map((c, i) => `<stop offset="${(positions[i] * 100).toFixed(2)}%" stop-color="${c}"/>`).join('');
  let body: string;
  if (state.type === 'LINEAR') {
    const a = (p.angle * Math.PI) / 180;
    const len = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
    const dx = (Math.sin(a) * len) / 2, dy = (-Math.cos(a) * len) / 2;
    const lut = oklabStops(state.colors, 32, state.stops);
    body = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${w / 2 - dx}" y1="${h / 2 - dy}" x2="${w / 2 + dx}" y2="${h / 2 + dy}">${stops(lut, lut.map((_, i) => i / (lut.length - 1)))}</linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`;
  } else if (state.type === 'RADIAL') {
    const r = (p.radius / 100) * Math.hypot(w, h) * 0.5;
    const lut = oklabStops(state.colors, 32, state.stops);
    body = `<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${(p.x / 100) * w}" cy="${(p.y / 100) * h}" r="${r}">${stops(lut, lut.map((_, i) => i / (lut.length - 1)))}</radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`;
  } else if (state.type === 'MESH') {
    const { base, layers } = meshLayers(state);
    const defs = layers.map((l, i) => `<radialGradient id="m${i}"><stop offset="0%" stop-color="${l.color}"/><stop offset="22%" stop-color="${l.color}"/><stop offset="72%" stop-color="${l.color}" stop-opacity="0"/><stop offset="100%" stop-color="${l.color}" stop-opacity="0"/></radialGradient>`).join('');
    const shapes = [...layers].reverse().map((l) => `<ellipse cx="${l.x * w}" cy="${l.y * h}" rx="${(l.w / 100) * w}" ry="${(l.h / 100) * h}" fill="url(#m${layers.indexOf(l)})"/>`).join('');
    body = `<defs>${defs}</defs><rect width="${w}" height="${h}" fill="${base}"/>${shapes}`;
  } else {
    body = `<image width="${w}" height="${h}" href="${renderCanvas(state, w, h, t).toDataURL('image/png')}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
}

export { slug };

export interface Mp4Options {
  width: number;
  height: number;
  seconds: number;
  quality: 'fast' | 'high' | 'ultra';
  onProgress?: (f: number) => void;
  signal?: AbortSignal;
}

const QUALITY = { fast: [0.2, 6e6, 32e6], high: [0.4, 10e6, 48e6], ultra: [0.55, 12e6, 64e6] } as const;
const FPS = 30;

export function canExportMp4() {
  return typeof window !== 'undefined' && 'VideoEncoder' in window;
}

export async function exportMp4(state: GradientState, opts: Mp4Options) {
  const w = opts.width & ~1, h = opts.height & ~1;
  const [bpp, minRate, maxRate] = QUALITY[opts.quality];
  const bitrate = Math.round(Math.min(maxRate, Math.max(minRate, w * h * FPS * bpp)));

  let config: VideoEncoderConfig | null = null;
  for (const codec of ['avc1.640034', 'avc1.4d0034', 'avc1.4d0028']) {
    const c: VideoEncoderConfig = { codec, width: w, height: h, bitrate, framerate: FPS, bitrateMode: 'variable', hardwareAcceleration: 'prefer-hardware', latencyMode: 'quality' };
    if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; }
  }
  if (!config) throw new Error('Este navegador no puede codificar H.264 a ese tamaño');

  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: FPS }, fastStart: 'in-memory' });
  let failure: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { failure = e as Error; },
  });
  encoder.configure(config);

  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d')!;
  const tail = document.createElement('canvas');
  tail.width = w; tail.height = h;
  const tctx = tail.getContext('2d')!;
  const render = { maxRes: opts.quality === 'ultra' ? 4096 : 960, pixelScale: w / PREVIEW_WIDTH };

  try {
    const total = opts.seconds * FPS;
    let lastYield = performance.now();
    for (let i = 0; i < total; i++) {
      if (opts.signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
      if (failure) throw failure;
      const s = i / FPS;
      renderFrame(octx, state, animTime(s, state.speed), w, h, render);
      // Primer segundo: fundido con el final para que el video quede en loop sin corte.
      if (s < 1) {
        renderFrame(tctx, state, animTime(s + opts.seconds, state.speed), w, h, render);
        const k = s * s * (3 - 2 * s);
        octx.save();
        octx.globalAlpha = 1 - k;
        octx.drawImage(tail, 0, 0);
        octx.restore();
      }
      const frame = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      opts.onProgress?.((i + 1) / total);
      while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
      if (performance.now() - lastYield > 96) { await new Promise((r) => setTimeout(r, 0)); lastYield = performance.now(); }
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  muxer.finalize();
  download(new Blob([muxer.target.buffer], { type: 'video/mp4' }), `${slug(state.name)}-${w}x${h}.mp4`);
}
