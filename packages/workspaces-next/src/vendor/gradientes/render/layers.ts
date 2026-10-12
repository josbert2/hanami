// @ts-nocheck
import type { ImageLayer, TextLayer } from '../lib/types';

/** Avisos cuando termina de cargar una fuente o imagen, para volver a dibujar. */
const listeners = new Set<() => void>();
export function onAssetReady(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
const notify = () => listeners.forEach((cb) => cb());

const images = new Map<string, HTMLImageElement>();
function getImage(src: string) {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.onload = notify;
    img.src = src;
    images.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

const requestedFonts = new Set<string>();
function ensureFont(font: string) {
  if (requestedFonts.has(font) || !document.fonts) return;
  requestedFonts.add(font);
  document.fonts.load(font).then(notify, () => {});
}

/** El tamaño del texto es un % del ancho del lienzo, como en el original. */
export function textFont(layer: TextLayer, w: number) {
  return `${layer.italic ? 'italic ' : ''}${layer.bold ? 700 : 400} ${(layer.size / 100) * w}px "${layer.font}"`;
}

/** Caja que ocupa el texto (centro, ancho y alto en px del lienzo), para el arrastre. */
export function textBounds(ctx: CanvasRenderingContext2D, layer: TextLayer, w: number, h: number) {
  const size = (layer.size / 100) * w;
  ctx.save();
  ctx.font = textFont(layer, w);
  ctx.letterSpacing = `${layer.spacing * size}px`;
  const lines = layer.content.split('\n');
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width), 10);
  ctx.restore();
  // Con alineación izquierda, x es el borde izquierdo; con derecha, el derecho.
  const shift = layer.align === 'left' ? width / 2 : layer.align === 'right' ? -width / 2 : 0;
  return { x: layer.x * w + shift, y: layer.y * h, width, height: size * layer.lineHeight * lines.length };
}

export function drawText(ctx: CanvasRenderingContext2D, layer: TextLayer, w: number, h: number) {
  if (!layer.content.trim()) return;
  const font = textFont(layer, w);
  ensureFont(font);
  const size = (layer.size / 100) * w;
  const lines = layer.content.split('\n');
  const lh = size * layer.lineHeight;
  ctx.save();
  ctx.translate(layer.x * w, layer.y * h);
  ctx.rotate((layer.rotate * Math.PI) / 180);
  ctx.font = font;
  ctx.letterSpacing = `${layer.spacing * size}px`;
  ctx.textAlign = layer.align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = layer.color;
  const s = layer.shadow / 100, b = layer.blur / 100;
  if (s > 0 || b > 0) {
    ctx.shadowColor = `rgba(0,0,0,${0.18 + 0.34 * s})`;
    ctx.shadowBlur = size * (s * 0.08 + b * 0.5);
    ctx.shadowOffsetY = size * s * 0.14;
  }
  lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lh));
  ctx.restore();
}


export function imageBounds(layer: ImageLayer, w: number, h: number) {
  const img = layer.src ? getImage(layer.src) : null;
  const width = (layer.size / 100) * w;
  const ratio = img ? img.naturalHeight / img.naturalWidth : 1;
  return { x: layer.x * w, y: layer.y * h, width, height: width * ratio };
}

export function drawImageLayer(ctx: CanvasRenderingContext2D, layer: ImageLayer, w: number, h: number) {
  if (!layer.src) return;
  const img = getImage(layer.src);
  if (!img) return;
  const b = imageBounds(layer, w, h);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate((layer.rotate * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity / 100;
  if (layer.shadow > 0) {
    ctx.shadowColor = `rgba(0,0,0,${0.15 + (layer.shadow / 100) * 0.4})`;
    ctx.shadowBlur = (layer.shadow / 100) * b.width * 0.15;
    ctx.shadowOffsetY = (layer.shadow / 100) * b.width * 0.03;
  }
  const r = (layer.round / 100) * Math.min(b.width, b.height) * 0.5;
  let source: CanvasImageSource = img;
  if (r > 0) {
    // Se recorta en un lienzo aparte para que la sombra siga la forma redondeada.
    const clip = document.createElement('canvas');
    clip.width = Math.max(1, Math.round(b.width));
    clip.height = Math.max(1, Math.round(b.height));
    const c = clip.getContext('2d')!;
    c.beginPath();
    c.roundRect(0, 0, clip.width, clip.height, r);
    c.clip();
    c.drawImage(img, 0, 0, clip.width, clip.height);
    source = clip;
  }
  ctx.drawImage(source, -b.width / 2, -b.height / 2, b.width, b.height);
  ctx.restore();
}
