interface LensDotMatrixMountOptions {
  size?: number;
  dotSize?: number;
  color?: string;
  colorPreset?: string;
  animated?: boolean;
  ariaLabel?: string;
}

interface LensDotMatrixApi {
  loaders: { id: string; title: string }[];
  families: { prefix: string; label: string }[];
  colors: { id: string; label: string; swatch: string }[];
  mount: (host: Element, loaderId: string, options?: LensDotMatrixMountOptions) => void;
  unmount: (host: Element) => void;
}

interface Window {
  LensDotMatrix?: LensDotMatrixApi;
}
