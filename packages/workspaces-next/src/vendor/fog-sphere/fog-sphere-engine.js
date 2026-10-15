// Fog Sphere engine (React Bits Pro replica): a ray-marched shell of fog warped by folded turbulence, seen from an
// orbiting camera, with an optional separable Gaussian blur done off-screen. Plain WebGL2 so it runs without a bundler;
// FogSphere.jsx wraps it for React.

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const SCENE = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uAngle;
uniform int uSteps;
uniform int uIters;
uniform float uAmp;
uniform float uFreq;
uniform float uExp;
uniform float uRadius;
uniform float uPass;
uniform float uBright;
uniform float uMix;
uniform float uInvert;
uniform float uOpacity;
uniform vec3 uCore;
uniform vec3 uGlow;
uniform vec3 uBackground;
out vec4 outColor;

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  vec3 ro = vec3(0.0, 0.0, -8.5);
  vec3 rd = normalize(vec3(uv, 1.9));
  float c = cos(uAngle);
  float s = sin(uAngle);
  mat2 orbit = mat2(c, -s, s, c);
  ro.xz = orbit * ro.xz;
  rd.xz = orbit * rd.xz;

  float z = 0.0;
  float density = 0.0;
  vec3 tint = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    if (i >= uSteps) break;
    vec3 p = ro + rd * z;
    // Folded turbulence: each octave pushes the point sideways by a sine of another axis, so the shell turns into
    // stacked ribbons. Frequency is in "bands per sphere", scaled to world units.
    float f = uFreq * 0.6;
    for (int j = 0; j < 10; j++) {
      if (j >= uIters) break;
      p += uAmp * sin(p.yzx * f + uTime) / (f * sqrt(f / (uFreq * 0.6))) * vec3(1.0, 0.1, 0.35);
      f *= uExp;
    }
    float shell = abs(length(p) - uRadius);
    float d = uPass + shell * 0.4;
    float w = 1.0 / d;
    density += w;
    tint += mix(uCore, uGlow, clamp(uMix + shell * 0.6 - 0.3, 0.0, 1.0)) * w;
    z += d;
  }
  vec3 color = tint / max(density, 1e-4);
  float glow = 1.0 - exp(-density * uBright * 9.0);
  vec3 rgb = uInvert > 0.5
    ? clamp(uBackground - (1.0 - color) * glow, 0.0, 1.0)
    : clamp(uBackground + color * glow, 0.0, 1.0);
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  outColor = vec4((rgb + dither) * uOpacity, uOpacity);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uSize;
uniform vec2 uTexel;
uniform vec2 uDirection;
uniform float uRadius;
out vec4 outColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float x = float(i) / 8.0;
    float w = exp(-x * x * 2.0);
    sum += texture(uTexture, uv + uDirection * uTexel * x * uRadius) * w;
    total += w;
  }
  outColor = sum / total;
}`;

export const FOG_SPHERE_DEFAULTS = {
  speed: 1,
  rotationSpeed: 0.1,
  rayMarchSteps: 20,
  turbulenceIters: 10,
  turbulenceAmplitude: 2.5,
  turbulenceFrequency: 7.5,
  turbulenceExponent: 2.1,
  sphereRadius: 2.9,
  passthrough: 0.05,
  brightness: 0.0005,
  coreColor: '#D946EF',
  glowColor: '#F472B6',
  colorMix: 0.5,
  backgroundColor: '#0A0A0A',
  invertForLight: false,
  opacity: 1,
  dpr: 1.5,
  blur: 1,
  blurResolution: 1
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

// Same ranges as the Pro component's controls.
export const normalizeFogSphere = props => {
  const p = { ...FOG_SPHERE_DEFAULTS, ...props };
  return {
    speed: clamp(p.speed, 0.1, 3),
    rotationSpeed: clamp(p.rotationSpeed, 0, 1),
    rayMarchSteps: Math.round(clamp(p.rayMarchSteps, 8, 32)),
    turbulenceIters: Math.round(clamp(p.turbulenceIters, 2, 10)),
    turbulenceAmplitude: clamp(p.turbulenceAmplitude, 0, 3),
    turbulenceFrequency: clamp(p.turbulenceFrequency, 1, 10),
    turbulenceExponent: clamp(p.turbulenceExponent, 1.1, 3),
    sphereRadius: clamp(p.sphereRadius, 0.5, 6),
    passthrough: clamp(p.passthrough, 0.01, 0.5),
    brightness: clamp(p.brightness, 0.0001, 0.005),
    coreColor: String(p.coreColor),
    glowColor: String(p.glowColor),
    colorMix: clamp(p.colorMix, 0, 1),
    backgroundColor: String(p.backgroundColor),
    invertForLight: Boolean(p.invertForLight),
    opacity: clamp(p.opacity, 0, 1),
    dpr: clamp(p.dpr, 1, 3),
    blur: clamp(p.blur, 0, 12),
    blurResolution: clamp(p.blurResolution, 0.25, 1)
  };
};

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.warn('FogSphere:', gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
};

const link = (gl, source) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};

const hexToRgb = value => {
  const hex = String(value).replace('#', '');
  const full = hex.length === 3 ? [...hex].map(ch => ch + ch).join('') : hex.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  return Number.isNaN(n) ? [0, 0, 0] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Mounts the effect on `canvas`, sized to `container`. `getSettings` returns the normalized settings on every frame,
// so props can change without remounting. Returns { wake, destroy }.
export const mountFogSphere = (container, canvas, getSettings) => {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false
  });
  if (!gl) return null;
  const scene = link(gl, SCENE);
  const blur = link(gl, BLUR);
  if (!scene || !blur) return null;

  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Two off-screen targets for the blur: scene → A, horizontal A → B, vertical B → screen.
  const targets = [0, 1].map(() => ({ texture: gl.createTexture(), framebuffer: gl.createFramebuffer(), width: 0, height: 0 }));
  const sizeTarget = (target, width, height) => {
    if (target.width === width && target.height === height) return;
    target.width = width;
    target.height = height;
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
  };

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const state = { time: 0, angle: 0 };
  let ratio = 1;
  let raf = 0;
  let last = 0;
  let visible = true;

  const drawScene = (s, width, height) => {
    const u = scene.uniforms;
    gl.viewport(0, 0, width, height);
    gl.useProgram(scene.program);
    gl.uniform2f(u.uResolution, width, height);
    gl.uniform1f(u.uTime, state.time);
    gl.uniform1f(u.uAngle, state.angle);
    gl.uniform1i(u.uSteps, s.rayMarchSteps);
    gl.uniform1i(u.uIters, s.turbulenceIters);
    gl.uniform1f(u.uAmp, s.turbulenceAmplitude);
    gl.uniform1f(u.uFreq, s.turbulenceFrequency);
    gl.uniform1f(u.uExp, s.turbulenceExponent);
    gl.uniform1f(u.uRadius, s.sphereRadius);
    gl.uniform1f(u.uPass, s.passthrough);
    gl.uniform1f(u.uBright, s.brightness);
    gl.uniform1f(u.uMix, s.colorMix);
    gl.uniform1f(u.uInvert, s.invertForLight ? 1 : 0);
    gl.uniform1f(u.uOpacity, s.opacity);
    gl.uniform3fv(u.uCore, hexToRgb(s.coreColor));
    gl.uniform3fv(u.uGlow, hexToRgb(s.glowColor));
    gl.uniform3fv(u.uBackground, hexToRgb(s.backgroundColor));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drawBlur = (source, width, height, direction, radius) => {
    const u = blur.uniforms;
    gl.viewport(0, 0, width, height);
    gl.useProgram(blur.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform1i(u.uTexture, 0);
    gl.uniform2f(u.uSize, width, height);
    gl.uniform2f(u.uTexel, 1 / source.width, 1 / source.height);
    gl.uniform2f(u.uDirection, direction[0], direction[1]);
    gl.uniform1f(u.uRadius, radius);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const render = () => {
    const s = getSettings();
    gl.bindVertexArray(vao);
    if (s.blur <= 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      drawScene(s, canvas.width, canvas.height);
      return;
    }
    const width = Math.max(1, Math.round(canvas.width * s.blurResolution));
    const height = Math.max(1, Math.round(canvas.height * s.blurResolution));
    const [a, b] = targets;
    sizeTarget(a, width, height);
    sizeTarget(b, width, height);
    // Blur is given in CSS pixels; in the off-screen target that is ratio * blurResolution texels. The kernel
    // reaches about 2σ, so the radius is twice the blur.
    const radius = s.blur * ratio * s.blurResolution * 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.framebuffer);
    drawScene(s, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.framebuffer);
    drawBlur(a, width, height, [1, 0], radius);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    drawBlur(b, canvas.width, canvas.height, [0, 1], radius);
  };

  const frame = now => {
    raf = 0;
    if (!visible || document.hidden) return;
    const s = getSettings();
    const dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
    last = now;
    if (!reduce) {
      state.time += dt * s.speed;
      state.angle += dt * s.speed * s.rotationSpeed;
    }
    render();
    if (!reduce) raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const s = getSettings();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, s.dpr);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    render();
    wake();
  };

  const onVisibility = () => {
    last = 0;
    wake();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const intersection = new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    if (visible) {
      last = 0;
      wake();
    }
  });
  intersection.observe(container);
  document.addEventListener('visibilitychange', onVisibility);
  resize();

  let lastDpr = getSettings().dpr;
  return {
    // Call after settings change: re-sizes if dpr moved, redraws when idle (reduced motion) and keeps the loop alive.
    wake: () => {
      const s = getSettings();
      if (s.dpr !== lastDpr) {
        lastDpr = s.dpr;
        resize();
        return;
      }
      if (!raf) render();
      wake();
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const target of targets) {
        gl.deleteTexture(target.texture);
        gl.deleteFramebuffer(target.framebuffer);
      }
      gl.deleteProgram(scene.program);
      gl.deleteProgram(blur.program);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
};
