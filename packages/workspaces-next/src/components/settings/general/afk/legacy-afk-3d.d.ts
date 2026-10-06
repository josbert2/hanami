declare module "@legacy-ui/afk-3d.js" {
  export interface Mochi3DOptions {
    material: string;
    mode: number;
    palette: string;
    grain: number;
    speed: number;
    mochiColor?: string;
  }
  export interface Mochi3DPalette {
    label: string;
    c: string[];
    stars: number;
  }
  export interface Mochi3DScene {
    update: (options: Partial<Mochi3DOptions>) => void;
    destroy: () => void;
  }
  export interface Mochi3DMount {
    canvas: HTMLCanvasElement;
    zzz?: HTMLElement | null;
    bubble?: HTMLElement | null;
    options?: Partial<Mochi3DOptions>;
    lines?: string[];
    interactive?: boolean;
    maxPixelRatio?: number;
  }
  export const MOCHI_3D_MATERIALS: Record<string, string>;
  export const MOCHI_3D_MODES: string[];
  export const MOCHI_3D_PALETTES: Record<string, Mochi3DPalette>;
  export const MOCHI_3D_DEFAULTS: Mochi3DOptions;
  export const mountMochi3D: (host: HTMLElement, mount: Mochi3DMount) => Promise<Mochi3DScene>;
}
