// @ts-nocheck
import type { LineSpec } from './lines';
export type GradientType = 'MESH' | 'FLOW' | 'SKY' | 'AURORA' | 'SILK' | 'SUNRISE' | 'WATERCOLOR' | 'PRISM' | 'LINEAR' | 'STRIPES' | 'BARS' | 'RADIAL' | 'CONIC' | 'RINGS' | 'GLOW' | 'WAVES' | 'MIST' | 'PIXEL' | 'BLOCKS' | 'GLASS' | 'BEEHIVE' | 'BALLS' | 'GLINT' | 'SKYLINE' | 'FORMS' | 'STILL' | 'IOS' | 'ARCH' | 'NOISE' | 'RETRO' | 'LINES';

export type Point = [number, number]; // 0..1

export interface GradientState {
  type: GradientType;
  name: string;
  colors: string[];
  points: Point[];
  /** Flow: los anillos fijan sus colores (si no, los puntos se mueven solos). */
  pinned?: boolean;
  /** Cortes entre bandas de color (n-1 valores en 0..1). */
  stops: number[];
  params: Record<string, number>;
  speed: number; // 0..100
  grain: number; // 0..100
  soften: number; // 0..80
  text: TextLayer;
  /** Textos secundarios que trae un preset (firma, bajada). */
  extraTexts?: TextLayer[];
  image: ImageLayer;
  /** Líneas de Lines y Glow. */
  lines?: LineSpec[];
}

export interface TextLayer {
  content: string;
  font: string;
  color: string;
  size: number; // % del ancho del lienzo
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  spacing: number; // em
  lineHeight: number;
  rotate: number;
  shadow: number;
  blur: number;
  x: number;
  y: number;
}

export interface ImageLayer {
  src: string | null; // data URL
  size: number; // % del ancho del lienzo
  rotate: number;
  round: number;
  opacity: number;
  shadow: number;
  x: number;
  y: number;
}

export const FONTS = ['Instrument Serif', 'Inter', 'Playfair Display', 'Fraunces', 'Space Grotesk', 'Bricolage Grotesque', 'DM Serif Display', 'JetBrains Mono', 'Caveat', 'Quicksand', 'Archivo Black', 'Bebas Neue', 'Bodoni Moda'];

export const DEFAULT_TEXT: TextLayer = {
  content: '', font: 'Instrument Serif', color: '#1D1C20', size: 9, bold: false, italic: false, align: 'center',
  spacing: 0, lineHeight: 1.1, rotate: 0, shadow: 0, blur: 0, x: 0.5, y: 0.5,
};

export const DEFAULT_IMAGE: ImageLayer = { src: null, size: 24, rotate: 0, round: 0, opacity: 100, shadow: 0, x: 0.5, y: 0.5 };

export type Frame = 'fit' | '1:1' | '4:5' | '9:16' | '16:9';

export interface Control {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  options?: { value: number; label: string }[];
}

export interface TypeDef {
  id: GradientType;
  label: string;
  animated: boolean;
  draggable: boolean;
  controls: Control[];
  defaults: Record<string, number>;
  speed: number;
}

const DIRECTION: Control = {
  key: 'dir',
  label: 'Dirección',
  min: 0,
  max: 3,
  options: [
    { value: 0, label: 'Arriba' },
    { value: 1, label: 'Derecha' },
    { value: 2, label: 'Abajo' },
    { value: 3, label: 'Izquierda' },
  ],
};

export const TYPES: Record<GradientType, TypeDef> = {
  MESH: {
    id: 'MESH',
    label: 'Mesh',
    animated: false,
    draggable: true,
    controls: [{ key: 'spread', label: 'Tamaño', min: 20, max: 160 }],
    defaults: { spread: 100 },
    speed: 0,
  },
  FLOW: {
    id: 'FLOW',
    label: 'Flow',
    animated: true,
    draggable: true,
    controls: [
      { key: 'scale', label: 'Escala', min: 0, max: 100 },
      { key: 'distortion', label: 'Distorsión', min: 0, max: 100 },
      { key: 'swirl', label: 'Remolino', min: 0, max: 100 },
    ],
    defaults: { scale: 50, distortion: 60, swirl: 10 },
    speed: 30,
  },
  SKY: {
    id: 'SKY',
    label: 'Sky',
    animated: true,
    draggable: false,
    controls: [
      { key: 'scale', label: 'Escala', min: 0, max: 100 },
      { key: 'distortion', label: 'Deformación', min: 0, max: 100 },
      { key: 'swirl', label: 'Viento', min: 0, max: 100 },
      DIRECTION,
    ],
    defaults: { scale: 45, distortion: 50, swirl: 40, dir: 0 },
    speed: 22,
  },
  AURORA: {
    id: 'AURORA',
    label: 'Aurora',
    animated: true,
    draggable: false,
    controls: [
      { key: 'scale', label: 'Escala', min: 0, max: 100 },
      { key: 'distortion', label: 'Pliegue', min: 0, max: 100 },
      { key: 'swirl', label: 'Deriva', min: 0, max: 100 },
      DIRECTION,
    ],
    defaults: { scale: 47, distortion: 62, swirl: 40, dir: 0 },
    speed: 26,
  },
  SILK: {
    id: 'SILK',
    label: 'Silk',
    animated: true,
    draggable: false,
    controls: [
      { key: 'folds', label: 'Pliegues', min: 2, max: 16 },
      { key: 'depth', label: 'Profundidad', min: 0, max: 100 },
      { key: 'drape', label: 'Caída', min: 0, max: 100 },
      { key: 'angle', label: 'Ángulo', min: 0, max: 180 },
      { key: 'zoom', label: 'Acercamiento', min: 0, max: 100 },
      { key: 'light', label: 'Luz', min: -70, max: 70 },
      { key: 'sheen', label: 'Brillo', min: 0, max: 100 },
      { key: 'tension', label: 'Tensión', min: 0, max: 100 },
      { key: 'thread', label: 'Hilos', min: 0, max: 100 },
      { key: 'glow', label: 'Resplandor', min: 0, max: 100 },
      { key: 'seed', label: 'Semilla', min: 0, max: 996 },
    ],
    defaults: { folds: 7, depth: 65, drape: 65, angle: 32, zoom: 15, light: 25, sheen: 62, tension: 48, thread: 45, glow: 42, seed: 2 },
    speed: 20,
  },
  SUNRISE: {
    id: 'SUNRISE', label: 'Sunrise', animated: false, draggable: false,
    controls: [
      { key: 'blend', label: 'Fundido', min: 0, max: 100 },
      { key: 'tilt', label: 'Inclinación', min: -45, max: 45 },
      { key: 'curve', label: 'Curva', min: -100, max: 100 },
      { key: 'brush', label: 'Pincel', min: 0, max: 100 },
      { key: 'tooth', label: 'Grano', min: 0, max: 100 },
    ],
    defaults: { blend: 85, tilt: 0, curve: 0, brush: 20, tooth: 24 },
    speed: 0,
  },

  WATERCOLOR: {
    id: 'WATERCOLOR',
    label: 'Watercolors',
    animated: true,
    draggable: false,
    controls: [
      { key: 'layers', label: 'Capas', min: 2, max: 8 },
      { key: 'size', label: 'Tamaño', min: 0, max: 100 },
      { key: 'wetness', label: 'Humedad', min: 0, max: 100 },
      { key: 'pigment', label: 'Pigmento', min: 0, max: 100 },
      { key: 'spread', label: 'Expansión', min: 0, max: 100 },
      { key: 'edges', label: 'Bordes secos', min: 0, max: 100 },
      { key: 'blooms', label: 'Floraciones', min: 0, max: 100 },
      { key: 'granulation', label: 'Granulado', min: 0, max: 100 },
      { key: 'warmth', label: 'Papel cálido', min: 0, max: 100 },
      { key: 'coverage', label: 'Cobertura', min: 0, max: 100 },
      { key: 'texture', label: 'Textura', min: 0, max: 100 },
      { key: 'angle', label: 'Ángulo', min: 0, max: 360 },
      { key: 'technique', label: 'Técnica', min: 0, max: 2, options: [{ value: 0, label: 'Lavado' }, { value: 1, label: 'Charcos' }, { value: 2, label: 'Velo' }] },
      { key: 'seed', label: 'Semilla', min: 1, max: 9999 },
    ],
    defaults: { layers: 5, size: 54, wetness: 68, pigment: 54, spread: 48, edges: 40, blooms: 28, granulation: 32, warmth: 22, coverage: 76, texture: 26, angle: 330, technique: 0, seed: 17 },
    speed: 24,
  },
  PRISM: {
    id: 'PRISM', label: 'Prism', animated: true, draggable: false,
    controls: [
      { key: 'variant', label: 'Variante', min: 0, max: 1, options: [{ value: 0, label: 'Prism' }, { value: 1, label: 'Clásico' }] },
      { key: 'count', label: 'Columnas', min: 3, max: 16 },
      { key: 'shape', label: 'Forma', min: 0, max: 4, options: [{ value: 0, label: 'Cresta' }, { value: 1, label: 'Valle' }, { value: 2, label: 'Marea' }, { value: 3, label: 'Diagonal' }, { value: 4, label: 'Lente' }] },
      { key: 'direction', label: 'Dirección', min: 0, max: 3, options: [{ value: 0, label: 'Arriba' }, { value: 1, label: 'Derecha' }, { value: 2, label: 'Abajo' }, { value: 3, label: 'Izquierda' }] },
      { key: 'motion', label: 'Movimiento', min: 0, max: 2, options: [{ value: 0, label: 'Expandir' }, { value: 1, label: 'Reunir' }, { value: 2, label: 'Respirar' }] },
      { key: 'size', label: 'Tamaño', min: 40, max: 180 },
      { key: 'height', label: 'Altura', min: 0, max: 100 },
      { key: 'focus', label: 'Centro', min: 0, max: 100 },
      { key: 'position', label: 'Posición', min: 0, max: 100 },
      { key: 'blend', label: 'Fusión', min: 0, max: 100 },
      { key: 'facets', label: 'Facetas', min: 0, max: 100 },
      { key: 'reverse', label: 'Invertir colores', min: 0, max: 1, options: [{ value: 0, label: 'No' }, { value: 1, label: 'Sí' }] },
    ],
    defaults: { variant: 0, count: 11, shape: 0, direction: 0, motion: 0, size: 100, height: 60, focus: 50, position: 50, blend: 65, facets: 35, reverse: 0 },
    speed: 20,
  },

  STRIPES: {
    id: 'STRIPES', label: 'Stripes', animated: true, draggable: false,
    controls: [
      { key: 'angle', label: 'Ángulo', min: 0, max: 180 },
      { key: 'softness', label: 'Suavidad', min: 0, max: 100 },
      { key: 'wave', label: 'Onda', min: 0, max: 100 },
    ],
    defaults: { angle: 0, softness: 14, wave: 12 },
    speed: 20,
  },

  BARS: {
    id: 'BARS', label: 'Bars', animated: true, draggable: false,
    controls: [
      { key: 'variant', label: 'Variante', min: 0, max: 1, options: [{ value: 0, label: 'Barras' }, { value: 1, label: 'Columnas' }] },
      { key: 'count', label: 'Cantidad', min: 3, max: 32 },
      { key: 'gap', label: 'Separación', min: -50, max: 50 },
      { key: 'envelope', label: 'Envolvente', min: 0, max: 2, options: [{ value: 0, label: 'Rampa' }, { value: 1, label: 'Curva' }, { value: 2, label: 'Plana' }] },
    ],
    defaults: { variant: 0, count: 7, gap: -20, envelope: 0 },
    speed: 25,
  },

  RADIAL: {
    id: 'RADIAL',
    label: 'Radial',
    animated: false,
    draggable: false,
    controls: [
      { key: 'x', label: 'Centro X', min: 0, max: 100 },
      { key: 'y', label: 'Centro Y', min: 0, max: 100 },
      { key: 'radius', label: 'Radio', min: 20, max: 200 },
    ],
    defaults: { x: 50, y: 50, radius: 100 },
    speed: 0,
  },
  CONIC: {
    id: 'CONIC',
    label: 'Conic',
    animated: false,
    draggable: false,
    controls: [
      { key: 'angle', label: 'Ángulo', min: 0, max: 360 },
      { key: 'x', label: 'Centro X', min: 0, max: 100 },
      { key: 'y', label: 'Centro Y', min: 0, max: 100 },
    ],
    defaults: { angle: 210, x: 50, y: 50 },
    speed: 0,
  },
  RINGS: {
    id: 'RINGS', label: 'Rings', animated: false, draggable: false,
    controls: [
      { key: 'count', label: 'Ondas', min: 5, max: 24 },
      { key: 'melt', label: 'Derretido', min: 0, max: 100 },
      { key: 'glow', label: 'Brillo', min: 0, max: 100 },
      { key: 'sweep', label: 'Barrido de luz', min: 0, max: 100 },
      { key: 'x', label: 'Origen X', min: 0, max: 100 },
      { key: 'y', label: 'Origen Y', min: 0, max: 100 },
    ],
    defaults: { count: 12, melt: 0, glow: 100, sweep: 100, x: 0, y: 0 },
    speed: 0,
  },

  GLOW: {
    id: 'GLOW', label: 'Glow', animated: true, draggable: false,
    controls: [],
    defaults: {},
    speed: 25,
  },
  WAVES: {
    id: 'WAVES', label: 'Waves', animated: false, draggable: false,
    controls: [],
    defaults: {},
    speed: 0,
  },

  MIST: {
    id: 'MIST', label: 'Mist', animated: true, draggable: false,
    controls: [
      { key: 'ranges', label: 'Cordilleras', min: 3, max: 9 },
      { key: 'horizon', label: 'Horizonte', min: 20, max: 58 },
      { key: 'peaks', label: 'Picos', min: 0, max: 100 },
      { key: 'sharp', label: 'Afilado', min: 0, max: 100 },
      { key: 'haze', label: 'Niebla', min: 0, max: 100 },
      { key: 'sun', label: 'Sol', min: 0, max: 100 },
      { key: 'drift', label: 'Deriva', min: 0, max: 100 },
      { key: 'seed', label: 'Semilla', min: 0, max: 9999 },
    ],
    defaults: { ranges: 5, horizon: 44, peaks: 50, sharp: 55, haze: 50, sun: 64, drift: 55, seed: 7 },
    speed: 10,
  },

  PIXEL: {
    id: 'PIXEL', label: 'Pixel', animated: true, draggable: false,
    controls: [
      { key: 'style', label: 'Estilo', min: 0, max: 2, options: [{ value: 0, label: 'Quilt' }, { value: 1, label: 'Orbes' }, { value: 2, label: 'Vidrio' }] },
      { key: 'blocks', label: 'Bloques', min: 4, max: 40 },
      { key: 'steps', label: 'Pasos', min: 2, max: 16 },
      { key: 'weave', label: 'Trama', min: 0, max: 100 },
      { key: 'gap', label: 'Separación', min: 0, max: 30 },
      { key: 'round', label: 'Redondeo', min: 0, max: 100 },
      { key: 'glow', label: 'Brillo', min: 0, max: 100 },
      { key: 'fill', label: 'Relleno', min: 0, max: 100 },
    ],
    defaults: { style: 0, blocks: 13, steps: 12, weave: 20, gap: 4, round: 100, glow: 45, fill: 50 },
    speed: 30,
  },

  BLOCKS: {
    id: 'BLOCKS', label: 'Blocks', animated: false, draggable: false,
    controls: [
      { key: 'steps', label: 'Pasos', min: 1, max: 14 },
      { key: 'edge', label: 'Borde', min: 0, max: 100 },
      { key: 'width', label: 'Ancho', min: 0, max: 100 },
      { key: 'height', label: 'Alto', min: 0, max: 100 },
      { key: 'zoom', label: 'Zoom', min: 0, max: 100 },
      { key: 'ox', label: 'Posición X', min: 0, max: 100 },
      { key: 'oy', label: 'Posición Y', min: 0, max: 100 },
      { key: 'x', label: 'Foco X', min: 0, max: 100 },
      { key: 'y', label: 'Foco Y', min: 0, max: 100 },
      { key: 'direction', label: 'Dirección', min: 0, max: 1, options: [{ value: 0, label: 'Hacia fuera' }, { value: 1, label: 'Hacia dentro' }] },
    ],
    defaults: { steps: 1, edge: 50, width: 50, height: 50, zoom: 50, ox: 50, oy: 50, x: 50, y: 50, direction: 0 },
    speed: 0,
  },

  GLASS: {
    id: 'GLASS', label: 'Glassy', animated: true, draggable: false,
    controls: [
      { key: 'shape', label: 'Forma', min: 0, max: 9, options: [{ value: 0, label: 'Cuadrado' }, { value: 1, label: 'Círculo' }, { value: 2, label: 'Hexágono' }, { value: 3, label: 'Trébol' }, { value: 4, label: 'Flor' }, { value: 5, label: 'Festón' }, { value: 6, label: 'Corazón' }, { value: 7, label: 'Estrella' }, { value: 8, label: 'Hoja' }, { value: 9, label: 'Gota' }] },
      { key: 'tiles', label: 'Piezas', min: 4, max: 13 },
      { key: 'spread', label: 'Dispersión', min: 0, max: 100 },
      { key: 'cell', label: 'Tamaño', min: 0, max: 100 },
      { key: 'frost', label: 'Escarcha', min: 0, max: 100 },
      { key: 'refract', label: 'Refracción', min: 0, max: 100 },
      { key: 'lens', label: 'Lente', min: -100, max: 100 },
    ],
    defaults: { shape: 0, tiles: 8, spread: 100, cell: 50, frost: 50, refract: 50, lens: 0 },
    speed: 30,
  },

  BEEHIVE: {
    id: 'BEEHIVE', label: 'Beehive', animated: false, draggable: false,
    controls: [
      { key: 'style', label: 'Estilo', min: 0, max: 1, options: [{ value: 0, label: 'Panal' }, { value: 1, label: 'Mosaico' }] },
      { key: 'cell', label: 'Celda', min: 0, max: 100 },
    ],
    defaults: { style: 0, cell: 50 },
    speed: 0,
  },

  BALLS: {
    id: 'BALLS', label: 'Balls', animated: false, draggable: false,
    controls: [
      { key: 'style', label: 'Estilo', min: 0, max: 1, options: [{ value: 0, label: 'Convexo' }, { value: 1, label: 'Golf' }] },
      { key: 'size', label: 'Tamaño', min: 0, max: 100 },
    ],
    defaults: { style: 0, size: 50 },
    speed: 0,
  },

  GLINT: {
    id: 'GLINT', label: 'Glint', animated: false, draggable: false,
    controls: [{ key: 'sparkles', label: 'Destellos', min: 0, max: 100 }],
    defaults: { sparkles: 50 },
    speed: 0,
  },

  SKYLINE: {
    id: 'SKYLINE', label: 'Skyline', animated: false, draggable: false,
    controls: [{ key: 'city', label: 'Ciudad', min: 0, max: 4, options: [{ value: 0, label: 'San Francisco' }, { value: 1, label: 'Nueva York' }, { value: 2, label: 'París' }, { value: 3, label: 'Londres' }, { value: 4, label: 'Sídney' }] }],
    defaults: { city: 0 },
    speed: 0,
  },

  FORMS: {
    id: 'FORMS', label: 'Forms', animated: false, draggable: false,
    controls: [
      { key: 'fade', label: 'Desvanecido', min: 0, max: 100 },
      { key: 'stretchX', label: 'Ancho', min: 45, max: 180 },
      { key: 'stretchY', label: 'Alto', min: 45, max: 180 },
      { key: 'skew', label: 'Distorsión', min: -45, max: 45 },
      { key: 'blur', label: 'Desenfoque', min: 0, max: 100 },
      { key: 'size', label: 'Tamaño', min: 20, max: 200 },
      { key: 'x', label: 'Posición X', min: -20, max: 120 },
      { key: 'y', label: 'Posición Y', min: -20, max: 120 },
      { key: 'rotate', label: 'Rotación', min: -180, max: 180 },
    ],
    defaults: { shape: 0, x: 50, y: 98, size: 154, rotate: 0, fade: 86, bloom: 48, stretchX: 100, stretchY: 100, skew: 0, blur: 0 },
    speed: 0,
  },
  STILL: {
    id: 'STILL', label: 'Still', animated: false, draggable: false,
    controls: [
      { key: 'positions', label: 'Posiciones', min: 0, max: 100 },
      { key: 'mixing', label: 'Mezcla', min: 0, max: 100 },
      { key: 'rotation', label: 'Rotación', min: 0, max: 360 },
      { key: 'waveX', label: 'Onda X', min: 0, max: 100 },
      { key: 'waveY', label: 'Onda Y', min: 0, max: 100 },
      { key: 'shiftX', label: 'Desfase X', min: 0, max: 100 },
      { key: 'shiftY', label: 'Desfase Y', min: 0, max: 100 },
      { key: 'meltGrain', label: 'Borde granulado', min: 0, max: 100 },
    ],
    defaults: { positions: 2, mixing: 93, rotation: 270, waveX: 100, waveY: 100, shiftX: 60, shiftY: 21, meltGrain: 0 },
    speed: 0,
  },
  IOS: {
    id: 'IOS', label: 'iOS', animated: false, draggable: false,
    controls: [],
    defaults: {},
    speed: 0,
  },

  ARCH: {
    id: 'ARCH', label: 'Arch', animated: false, draggable: false,
    controls: [],
    defaults: {},
    speed: 0,
  },

  NOISE: {
    id: 'NOISE', label: 'Noise', animated: false, draggable: false,
    controls: [
      { key: 'angle', label: 'Ángulo', min: 0, max: 180 },
      { key: 'stretch', label: 'Estirado', min: 0, max: 100 },
      { key: 'spread', label: 'Contraste', min: 0, max: 100 },
    ],
    defaults: { angle: 32, stretch: 62, spread: 55 },
    speed: 0,
  },
  RETRO: {
    id: 'RETRO', label: 'Retro', animated: true, draggable: false,
    controls: [],
    defaults: {},
    speed: 20,
  },

  LINES: {
    id: 'LINES', label: 'Lines', animated: true, draggable: false,
    controls: [],
    defaults: {},
    speed: 15,
  },
  LINEAR: {
    id: 'LINEAR',
    label: 'Linear',
    animated: false,
    draggable: false,
    controls: [{ key: 'angle', label: 'Ángulo', min: 0, max: 360 }],
    defaults: { angle: 180 },
    speed: 0,
  },
};

export const CATEGORIES: { id: string; label: string; types: GradientType[] }[] = [
  { id: 'popular', label: 'Popular', types: ['FLOW', 'SKY', 'SUNRISE', 'AURORA', 'WATERCOLOR', 'MESH', 'FORMS', 'BARS', 'PRISM'] },
  { id: 'fields', label: 'Campos', types: ['FLOW', 'SKY', 'SUNRISE', 'AURORA', 'SILK', 'WATERCOLOR', 'MESH', 'STILL', 'RETRO', 'IOS', 'NOISE'] },
  { id: 'strips', label: 'Franjas', types: ['LINEAR', 'STRIPES', 'BARS', 'PRISM', 'WAVES', 'LINES'] },
  { id: 'objects', label: 'Objetos', types: ['GLOW', 'GLASS', 'RINGS', 'PIXEL', 'BLOCKS', 'BEEHIVE', 'BALLS', 'RADIAL', 'CONIC', 'ARCH'] },
  { id: 'scenes', label: 'Escenas', types: ['FORMS', 'GLINT', 'MIST', 'SKYLINE'] },
];

export const DEFAULT_POINTS: Point[] = [
  [0.16, 0.82], [0.78, 0.26], [0.88, 0.84], [0.24, 0.16], [0.5, 0.55], [0.62, 0.98],
  [0.4, 0.3], [0.7, 0.6],
];

export function pointsFor(n: number, prev: Point[] = []): Point[] {
  return Array.from({ length: n }, (_, i) => prev[i] ?? DEFAULT_POINTS[i % DEFAULT_POINTS.length]);
}
