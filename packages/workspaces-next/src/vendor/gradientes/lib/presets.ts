// @ts-nocheck
import { DEFAULT_IMAGE, DEFAULT_TEXT, TYPES, pointsFor, type TextLayer } from './types';
import type { LayoutText, LineSpec } from './lines';
import { evenStops, luminance } from './color';
import type { GradientState, GradientType } from './types';
import { ORIGINAL_PRESETS } from './presetData';
import { SILHOUETTES } from './shapes';

export interface Preset {
  name: string;
  colors: string[];
  params?: Record<string, number>;
  stops?: number[];
  grain?: number;
  soften?: number;
  speed?: number;
  /** Títulos del póster; el primero va a la capa de texto principal. */
  texts?: LayoutText[];
  /** Líneas (Lines y Glow). */
  lines?: LineSpec[];
}

const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Tinta que mejor contrasta con el fondo. */
export const inkFor = (bg: string) => (contrast(bg, '#2A2622') >= contrast(bg, '#FBF8F3') ? '#2A2622' : '#FBF8F3');

/** Aplica los textos de un preset: el primero a la capa principal y el resto como textos secundarios. */
export function applyTexts(state: GradientState, texts: LayoutText[] | undefined, bg = state.colors[0]): GradientState {
  if (!texts) return state;
  const toLayer = (t: LayoutText, base: TextLayer): TextLayer => ({
    ...base,
    shadow: 0,
    blur: 0,
    rotate: 0,
    ...(t as Partial<TextLayer>),
    color: t.color ?? inkFor(bg),
  });
  if (!texts.length) return { ...state, text: { ...state.text, content: '' }, extraTexts: [] };
  const [first, ...rest] = texts;
  return { ...state, text: toLayer(first, { ...DEFAULT_TEXT, lineHeight: 1.2 }), extraTexts: rest.map((t) => toLayer(t, { ...DEFAULT_TEXT, lineHeight: 1.2 })) };
}

const OWN_PRESETS: Record<GradientType, Preset[]> = {
  MESH: [
    { name: 'Atardecer', colors: ['#B7282E', '#EE7800', '#F8B500', '#FEF263'] },
    { name: 'Laguna', colors: ['#EAF4FC', '#A0D8EF', '#007BBB', '#274A78'] },
    { name: 'Algodón', colors: ['#FCE4EC', '#F8BBD0', '#C5CAE9', '#B3E5FC', '#FFF9C4'] },
    { name: 'Menta', colors: ['#E8F5E9', '#A5D6A7', '#26A69A', '#00695C'] },
    { name: 'Ciruela', colors: ['#2D1B3D', '#6B3A6E', '#D6658F', '#F4B8A8'] },
  ],
  FLOW: [
    { name: 'Ópalo', colors: ['#F6F9FF', '#9BE0E8', '#C4B5F7', '#F8B8D9'], params: { scale: 52, distortion: 46, swirl: 8 } },
    { name: 'Llamarada', colors: ['#FFF6DE', '#FFC24B', '#F4664D', '#8A2E5E'] },
    { name: 'Marea eléctrica', colors: ['#DFFBFF', '#6FD8F2', '#4C5BE0', '#2A2450'] },
    { name: 'Nube iridiscente', colors: ['#EAF4FC', '#1E50A2', '#F09199', '#895B8A'] },
    { name: 'Musgo', colors: ['#F1F5E1', '#B8D08A', '#5E8C4A', '#203A2C'], params: { scale: 40, distortion: 75, swirl: 30 } },
  ],
  SKY: [
    { name: 'Mediodía', colors: ['#F7FBFF', '#BFE3FA', '#6FB6EA', '#2E6FB8'] },
    { name: 'Hora dorada', colors: ['#FFF4DC', '#FFC98B', '#F2846B', '#7B4A8C'] },
    { name: 'Tormenta', colors: ['#D9DEE6', '#8E9AAD', '#4A5568', '#1C2230'] },
    { name: 'Rosado', colors: ['#FFF0F3', '#FFC2D1', '#E58EB3', '#6D5BA8'] },
  ],
  AURORA: [
    { name: 'Boreal', colors: ['#0B1026', '#1C3A5E', '#3FD1A0', '#C6F7E2'] },
    { name: 'Violeta', colors: ['#0D0A1F', '#2B1B54', '#B061F2', '#F5C6FF'] },
    { name: 'Polar', colors: ['#050B14', '#12324A', '#5AD7F0', '#E4FBFF'] },
    { name: 'Fuego', colors: ['#120708', '#3A1220', '#F25C54', '#FFD6A5'] },
  ],
  SILK: [
    { name: 'Champaña', colors: ['#2B2118', '#7A5C3E', '#D4B48A', '#FFF3DC'] },
    { name: 'Esmeralda', colors: ['#03140F', '#0E4A3A', '#2FA27F', '#C8F5E3'] },
    { name: 'Rubí', colors: ['#1A0307', '#5E0B1C', '#C2264A', '#FFC7D1'] },
    { name: 'Medianoche', colors: ['#05070F', '#1A2346', '#4D6BC4', '#DDE6FF'] },
  ],
  SUNRISE: [
    { name: 'Amanecer', colors: ['#2B2D5C', '#8E4B7A', '#F28C6B', '#FFD9A0', '#FFF4E0'] },
    { name: 'Bruma', colors: ['#E8ECEF', '#C9D3DC', '#9FB1C2', '#6E869E'], params: { blend: 95, brush: 10 } },
    { name: 'Lavanda', colors: ['#F7F0FA', '#E0C8EE', '#B795D6', '#7A5AA8'], params: { blend: 70, tilt: -8, curve: 30 } },
    { name: 'Cobre', colors: ['#1E120E', '#6B2E1F', '#C2643C', '#F3B27A'], params: { blend: 55, brush: 45 } },
  ],
  WATERCOLOR: [
    { name: 'Piscina', colors: ['#109BDA', '#19BBE3', '#52D9E8', '#8BE9EA'] },
    { name: 'Durazno', colors: ['#F4A28C', '#F7C59F', '#E76F51', '#FFD6BA'], params: { seed: 42, layers: 6 } },
    { name: 'Glicina', colors: ['#8E7CC3', '#C3B1E1', '#6A4C93', '#E0BBE4'], params: { seed: 7, wetness: 85, blooms: 50 } },
    { name: 'Bosque', colors: ['#2D6A4F', '#52B788', '#95D5B2', '#1B4332'], params: { seed: 101, edges: 70, granulation: 60 } },
  ],
  PRISM: [
    { name: 'Ultravioleta', colors: ['#1E3AB8', '#7FA8F0', '#8E5BE8', '#C078F0', '#F8B8E8'] },
    { name: 'Coral', colors: ['#3D0C11', '#D61C4E', '#F77E21', '#FAC213', '#FEF9A7'] },
    { name: 'Glaciar', colors: ['#03045E', '#0077B6', '#00B4D8', '#90E0EF', '#CAF0F8'], params: { count: 18, spread: 70 } },
  ],
  STRIPES: [
    { name: 'Caramelo', colors: ['#FFE8D6', '#FFB4A2', '#E5989B', '#B5838D'] },
    { name: 'Marina', colors: ['#F1FAEE', '#A8DADC', '#457B9D', '#1D3557'], params: { angle: 90, count: 9, softness: 4, wave: 30 } },
    { name: 'Retro', colors: ['#F4A261', '#E76F51', '#2A9D8F', '#E9C46A'], params: { angle: 0, count: 4, softness: 2, wave: 0 } },
  ],
  BARS: [
    { name: 'Neón', colors: ['#0B0B1A', '#3A0CA3', '#7209B7', '#F72585', '#4CC9F0'] },
    { name: 'Ecualizador', colors: ['#06141B', '#11698E', '#19A7CE', '#F6F1F1'], params: { count: 18, gap: 25, ramp: 90 } },
    { name: 'Brasa', colors: ['#120A06', '#7A1E0E', '#E85D04', '#FFBA08'], params: { count: 11, gap: 55, ramp: 50 } },
  ],
  RADIAL: [
    { name: 'Halo', colors: ['#FFF7E6', '#FFC7A1', '#E86A92', '#3B1F4A'] },
    { name: 'Foco', colors: ['#E0FBFC', '#98C1D9', '#3D5A80', '#1B263B'], params: { x: 30, y: 25, radius: 140 } },
    { name: 'Lima', colors: ['#F7FFE0', '#C7F464', '#4ECDC4', '#1A535C'] },
  ],
  CONIC: [
    { name: 'Prisma', colors: ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#9B5DE5'] },
    { name: 'Pastel', colors: ['#FFD6E0', '#FFEFCF', '#D4F1F4', '#E2D4F7'] },
    { name: 'Ónix', colors: ['#0F0F0F', '#3A3A3A', '#BDBDBD', '#3A3A3A'], params: { angle: 0, x: 50, y: 50 } },
  ],
  RINGS: [
    { name: 'Eco', colors: ['#0D1B2A', '#1B263B', '#415A77', '#E0E1DD'] },
    { name: 'Hipnosis', colors: ['#FF006E', '#FB5607', '#FFBE0B', '#3A86FF'], params: { count: 12, melt: 60 } },
    { name: 'Gota', colors: ['#E3F6F5', '#BAE8E8', '#2C698D', '#272643'], params: { count: 4, melt: 15, glow: 70, x: 30, y: 60 } },
  ],
  GLOW: [
    { name: 'Luciérnagas', colors: ['#07070F', '#F9C74F', '#F9844A', '#90BE6D'] },
    { name: 'Nebulosa', colors: ['#0A0618', '#7B2CBF', '#E0AAFF', '#3C096C', '#F72585'], params: { size: 70, intensity: 70 } },
    { name: 'Hielo', colors: ['#020B14', '#48CAE4', '#CAF0F8', '#0077B6'], params: { size: 35 } },
  ],
  WAVES: [
    { name: 'Olas', colors: ['#EAF4FC', '#A0D8EF', '#007BBB', '#274A78'] },
    { name: 'Dunas', colors: ['#FFF1D6', '#F4C38E', '#D98A4E', '#8C4A2F', '#3E1F17'], params: { amplitude: 30, frequency: 15, softness: 40 } },
    { name: 'Aurora boreal', colors: ['#181B3A', '#316745', '#68BE8D', '#A2D7DD'] },
  ],
  MIST: [
    { name: 'Montañas', colors: ['#F2E9E4', '#C9ADA7', '#9A8C98', '#4A4E69', '#22223B'] },
    { name: 'Alba', colors: ['#FFF3E2', '#FFC9A9', '#E39B8B', '#7D5A7A', '#2E2442'], params: { sun: 80, haze: 45 } },
    { name: 'Bosque', colors: ['#E9F5DB', '#B5C99A', '#718355', '#3A4D39', '#1A2419'], params: { peaks: 30, haze: 75, sun: 0 } },
  ],
  PIXEL: [
    { name: 'Quilt', colors: ['#1D3557', '#457B9D', '#A8DADC', '#F1FAEE', '#E63946'] },
    { name: 'Caramelos', colors: ['#2B2D42', '#FF99C8', '#FCF6BD', '#D0F4DE', '#A9DEF9'], params: { blocks: 10, round: 100, gap: 40 } },
    { name: 'Mosaico', colors: ['#0B132B', '#1C2541', '#3A506B', '#5BC0BE', '#6FFFE9'], params: { blocks: 32, gap: 10, round: 0, steps: 4 } },
  ],
  BLOCKS: [
    { name: 'Túnel', colors: ['#03071E', '#6A040F', '#D00000', '#F48C06', '#FFBA08'] },
    { name: 'Escalera', colors: ['#F8F9FA', '#DEE2E6', '#ADB5BD', '#495057', '#212529'], params: { steps: 14, x: 30, y: 70 } },
    { name: 'Menta', colors: ['#D8F3DC', '#95D5B2', '#52B788', '#2D6A4F', '#081C15'], params: { direction: 1 } },
  ],
  GLASS: [
    { name: 'Vitral', colors: ['#3A0CA3', '#4361EE', '#4CC9F0', '#F72585'] },
    { name: 'Burbujas', colors: ['#FFDDD2', '#E29578', '#83C5BE', '#006D77'], params: { shape: 1, tiles: 6, refract: 80 } },
    { name: 'Escarcha', colors: ['#F8F9FA', '#CED4DA', '#89C2D9', '#2C7DA0'], params: { tiles: 14, frost: 80 } },
  ],
  BEEHIVE: [
    { name: 'Panal', colors: ['#3D2B1F', '#A0522D', '#E9A23B', '#FFE29A'] },
    { name: 'Turquesa', colors: ['#022B3A', '#1F7A8C', '#BFDBF7', '#E1E5F2'], params: { cell: 20, gap: 15 } },
  ],
  BALLS: [
    { name: 'Golf', colors: ['#F5F5F0', '#FF6B6B', '#4ECDC4', '#FFE66D', '#1A535C'] },
    { name: 'Perlas', colors: ['#EDE7E3', '#F8C8DC', '#B8E0D2', '#D6EADF'], params: { size: 30, shine: 90 } },
  ],
  GLINT: [
    { name: 'Polvo de estrellas', colors: ['#0B0C2A', '#2C2A6B', '#7A5FB8', '#E6C7F2'] },
    { name: 'Champaña', colors: ['#2B1D0E', '#8C6239', '#E8C07D', '#FFF5DD'], params: { sparkles: 70 } },
  ],
  SKYLINE: [
    { name: 'Ciudad al atardecer', colors: ['#FFD6A5', '#FF9F80', '#9B5DE5', '#3A1C71', '#120C2B'] },
    { name: 'Noche', colors: ['#5C7AEA', '#3D56B2', '#14279B', '#0B1340', '#050816'], params: { windows: 80 } },
  ],
  FORMS: [
    { name: 'Bauhaus', colors: ['#F2E8DC', '#E63946', '#1D3557', '#F4A261'] },
    { name: 'Nubes', colors: ['#FBF8F3', '#F7C6C7', '#BDE0FE', '#CDB4DB'], params: { edge: 70, distort: 50 } },
  ],
  STILL: [], IOS: [], ARCH: [], NOISE: [], RETRO: [], LINES: [],
  LINEAR: [
    { name: 'Neblina lunar', colors: ['#DDDBE0', '#B0A8B8'] },
    { name: 'Cielo', colors: ['#007BBB', '#A0D8EF', '#EAF4FC'] },
    { name: 'Durazno', colors: ['#FFE5D0', '#FFB59E', '#F2777A'] },
    { name: 'Noche', colors: ['#0F2027', '#203A43', '#2C5364'] },
  ],
};

/** Forms: cada silueta trae su póster (colores, forma, suavizado y grano). */
const FORM_PRESETS: Preset[] = SILHOUETTES.map((s, i) => ({
  name: s.name,
  colors: s.stops,
  params: { shape: i, blur: 0, ...s.form },
  soften: s.soften,
  grain: s.grain,
}));

/** Primero los presets del original; después los propios cuyo nombre no se repita. */
export const PRESETS = Object.fromEntries(
  (Object.keys(OWN_PRESETS) as GradientType[]).map((t) => {
    if (t === 'FORMS') return [t, FORM_PRESETS];
    const original = ORIGINAL_PRESETS[t] ?? [];
    // Si el original trae presets para el tipo, se usan sólo esos (como en el original).
    return [t, original.length ? original : OWN_PRESETS[t]];
  }),
) as Record<GradientType, Preset[]>;

export function stateFromPreset(type: GradientType, preset: Preset, prev?: GradientState): GradientState {
  const def = TYPES[type];
  const state: GradientState = {
    type,
    name: preset.name,
    colors: [...preset.colors],
    points: pointsFor(preset.colors.length, prev?.points),
    stops: preset.stops ?? evenStops(preset.colors.length),
    params: { ...def.defaults, ...preset.params },
    speed: preset.speed ?? def.speed,
    grain: preset.grain ?? prev?.grain ?? 6,
    soften: preset.soften ?? prev?.soften ?? 0,
    text: prev?.text ?? DEFAULT_TEXT,
    extraTexts: prev?.extraTexts ?? [],
    image: prev?.image ?? DEFAULT_IMAGE,
    // Lines y Glow conservan su arreglo al cambiar sólo la paleta.
    lines: preset.lines ?? (prev?.type === type ? prev.lines : undefined),
  };
  return applyTexts(state, preset.texts);
}

const WORDS = ['Ethereal', 'Iridescent', 'Luminescence', 'Aurora', 'Nebula', 'Petrichor', 'Mellifluous', 'Sonorous', 'Gossamer', 'Halcyon', 'Reverie', 'Limerence', 'Solitude', 'Saudade', 'Eunoia', 'Ephemeral', 'Tranquil', 'Vellichor', 'Zephyr', 'Evanescent', 'Serendipity'];

/** Estado inicial: Flow "Iridescent cloud" con una palabra al azar en el centro, como el original. */
export function initialState(): GradientState {
  const s = stateFromPreset('FLOW', PRESETS.FLOW[0]);
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  // El centro de "Iridescent cloud" es claro: el original elige tinta oscura ahí.
  return { ...s, text: { ...DEFAULT_TEXT, content: word, size: 9, lineHeight: 1.2, shadow: 10, blur: 30, color: '#2A2622' } };
}

export function randomState(prev?: GradientState): GradientState {
  const types = Object.keys(PRESETS) as GradientType[];
  const type = types[Math.floor(Math.random() * types.length)];
  const list = PRESETS[type];
  return stateFromPreset(type, list[Math.floor(Math.random() * list.length)], prev);
}
