// vendor/mochi-premium.js (packages/workspaces/ui): live WebGL2 shader backgrounds, loaded in index.html.

interface PremiumUniform {
  tipo: number;
  valor: number[];
}

interface PremiumShaderSpec {
  vs: string;
  fs: string;
  atributos?: string[];
  ritmos?: Record<string, number>;
  resolucion?: string[];
  uniforms: Record<string, PremiumUniform>;
}

interface PremiumBackground {
  set: (name: string, value: number | number[]) => void;
  setSpeed: (speed: number) => void;
  setPalette: (hexes: string[]) => void;
  destroy: () => void;
}

interface MochiPremiumLibrary {
  readonly backgrounds: string[];
  mount: (canvas: HTMLCanvasElement, id: string) => PremiumBackground | null;
  describe: (id: string) => Pick<PremiumShaderSpec, "uniforms" | "ritmos" | "resolucion"> | null;
  register: (id: string, spec: PremiumShaderSpec) => boolean;
}

interface Window {
  MochiPremium?: MochiPremiumLibrary;
}
