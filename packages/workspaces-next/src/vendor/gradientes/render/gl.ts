// @ts-nocheck
import { VERT } from './shaders';

/**
 * Textura: por defecto RGB width×1 en la unidad 0 con CLAMP (compatibilidad).
 * Con `height`, `format: 'rgba'`, `unit` y `wrap: 'repeat'` sirve para texturas de ruido 2D.
 * Si trae `cacheKey` y coincide con la última subida a esa unidad, no se vuelve a subir.
 */
export type TextureUniform = {
  texture: Uint8Array;
  width: number;
  height?: number;
  format?: 'rgb' | 'rgba';
  unit?: number;
  wrap?: 'clamp' | 'repeat';
  cacheKey?: string;
};
/** Arreglo de vectores (p. ej. `uniform vec2 u_turn[8]`): `values` va plano. */
export type VecArrayUniform = { vec: 2 | 3 | 4; values: number[] };
export type Uniform = number | number[] | { floats: number[] } | VecArrayUniform | TextureUniform;

/** Un canvas WebGL fuera de pantalla compartido; compila cada shader una sola vez. */
class GLRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  private programs = new Map<string, WebGLProgram>();
  private locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private texture: WebGLTexture;
  private textures = new Map<number, WebGLTexture>();
  private textureKeys = new Map<number, string | undefined>();

  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('WebGL no está disponible en este navegador');
    this.gl = gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.texture = gl.createTexture()!;
    this.textures.set(0, this.texture);
    // Si la GPU pierde el contexto, el próximo frame crea un renderizador nuevo.
    this.canvas.addEventListener('webglcontextlost', () => { shared = null; });
  }

  private program(frag: string) {
    let prog = this.programs.get(frag);
    if (prog) return prog;
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
    this.programs.set(frag, prog);
    this.locations.set(prog, new Map());
    return prog;
  }

  private loc(prog: WebGLProgram, name: string) {
    const cache = this.locations.get(prog)!;
    if (!cache.has(name)) cache.set(name, this.gl.getUniformLocation(prog, name));
    return cache.get(name)!;
  }

  render(frag: string, width: number, height: number, uniforms: Record<string, Uniform>) {
    const gl = this.gl;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const prog = this.program(frag);
    gl.useProgram(prog);
    gl.viewport(0, 0, width, height);
    const attr = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(this.loc(prog, 'u_res'), width, height);
    for (const [name, value] of Object.entries(uniforms)) {
      const l = this.loc(prog, name);
      if (!l) continue;
      if (typeof value === 'number') gl.uniform1f(l, value);
      else if (Array.isArray(value)) {
        if (value.length === 2) gl.uniform2fv(l, value);
        else if (value.length === 3) gl.uniform3fv(l, value);
        else gl.uniform4fv(l, value);
      } else if ('floats' in value) {
        gl.uniform1fv(l, value.floats);
      } else if ('vec' in value) {
        if (value.vec === 2) gl.uniform2fv(l, value.values);
        else if (value.vec === 3) gl.uniform3fv(l, value.values);
        else gl.uniform4fv(l, value.values);
      } else {
        const unit = value.unit ?? 0;
        let tex = this.textures.get(unit);
        if (!tex) {
          tex = gl.createTexture()!;
          this.textures.set(unit, tex);
        }
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (value.cacheKey === undefined || this.textureKeys.get(unit) !== value.cacheKey) {
          const fmt = value.format === 'rgba' ? gl.RGBA : gl.RGB;
          const wrap = value.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, fmt, value.width, value.height ?? 1, 0, fmt, gl.UNSIGNED_BYTE, value.texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
          this.textureKeys.set(unit, value.cacheKey);
        }
        gl.uniform1i(l, unit);
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}

let shared: GLRenderer | null = null;
export const glRenderer = () => (shared ??= new GLRenderer());
