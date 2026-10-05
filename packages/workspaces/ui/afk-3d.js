// Mochi 3D for the AFK screen: a rice-cake Mochi in three.js over a shader background (líquido, blur, malla,
// aurora boreal, ondas, bokeh) in one of ten palettes. Asleep it breathes with its eyes closed; when you come near
// it wakes and follows you, a poke squishes it and it answers, petting makes it happy. three.js is local
// (vendor/three.module.min.js) and only loads the first time this template is used.
let threeModule = null;
const loadThree = () => (threeModule ??= import("./vendor/three.module.min.js"));

export const MOCHI_3D_MATERIALS = { arcilla: "Arcilla", gelatina: "Gelatina", terciopelo: "Terciopelo" };
export const MOCHI_3D_MODES = ["Líquido", "Blur", "Malla", "Aurora boreal", "Ondas", "Bokeh"];
export const MOCHI_3D_PALETTES = {
  aurora: { label: "Aurora", c: ["#0b0d1a", "#3b5bdb", "#9b6bff", "#ff7ab6", "#5ee6d0"], stars: 0 },
  oceano: { label: "Océano", c: ["#06121c", "#0e4d92", "#1fa2c9", "#7fe3f0", "#2b6cb0"], stars: 0 },
  brasa: { label: "Brasa", c: ["#140807", "#a3434f", "#e0784f", "#f4c27a", "#6b2140"], stars: 0 },
  lima: { label: "Lima", c: ["#0b0e08", "#2e4a12", "#6f9a1a", "#c6f432", "#1f3d2b"], stars: 0 },
  noche: { label: "Noche", c: ["#03040a", "#0d1433", "#1d2a5c", "#0b2a3f", "#6f86d6"], stars: 1 },
  sakura: { label: "Sakura", c: ["#140810", "#6b2d5c", "#d9658f", "#ffc2d4", "#8e3b5b"], stars: 0 },
  bosque: { label: "Bosque", c: ["#050d08", "#14532d", "#2f855a", "#9ae6b4", "#1c4532"], stars: 0 },
  duna: { label: "Duna", c: ["#160d07", "#7a4a2a", "#c97f4a", "#f6dcb8", "#e3a46f"], stars: 0 },
  grafito: { label: "Grafito", c: ["#0e0e0f", "#262628", "#3a3a3e", "#8a8d93", "#55575c"], stars: 0 },
  neon: { label: "Neón", c: ["#05030c", "#0077ff", "#ff2bd6", "#00e5ff", "#c6f432"], stars: 0 },
};
export const MOCHI_3D_DEFAULTS = { material: "arcilla", mode: 1, palette: "aurora", grain: 0.2, speed: 1 };

const BACKGROUND_SHADER = `
      varying vec2 vUv;
      uniform float uTime, uAspect, uSpeed, uStars, uMode, uPrev, uFade, uGrain;
      uniform vec2 uRes, uMouse;
      uniform vec3 uC0, uC1, uC2, uC3, uC4;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      // Six kinds of background over the same palette: uC0 is the dark base, uC1..uC4 the colors.
      vec3 liquid(vec2 p, float t) {
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3.5 * q + vec2(1.7, 9.2) + 1.2 * t), fbm(p + 3.5 * q + vec2(8.3, 2.8) - 0.9 * t));
        float f = fbm(p + 3.0 * r);
        vec3 col = uC0;
        col = mix(col, uC1, smoothstep(0.25, 0.85, f));
        col = mix(col, uC2, smoothstep(0.35, 1.05, length(q)) * 0.85);
        col = mix(col, uC3, smoothstep(0.55, 0.95, r.x) * 0.7);
        col = mix(col, uC4, pow(smoothstep(0.45, 0.9, f * r.y * 1.6), 2.0) * 0.55);
        float fold = smoothstep(0.0, 0.04, abs(fract(f * 3.0 + t * 2.0) - 0.5) - 0.44);
        return col + (1.0 - fold) * 0.035;
      }
      // Big soft orbs drifting on slow loops, one of them follows the mouse: the classic blurred gradient.
      vec3 orb(vec3 col, vec3 tint, vec2 p, vec2 center, float radius, float amount) {
        vec2 d = p - center;
        return mix(col, tint, exp(-dot(d, d) / (radius * radius)) * amount);
      }
      vec3 blurry(vec2 p, vec2 m, float t) {
        float a = uAspect;
        vec3 col = mix(uC0, uC1, 0.25);
        col = orb(col, uC1, p, vec2(sin(t * 3.1) * a * 0.7, cos(t * 2.3) * 0.6), 1.05, 0.9);
        col = orb(col, uC2, p, vec2(cos(t * 2.6 + 1.0) * a * 0.75, sin(t * 3.4 + 2.0) * 0.7), 0.95, 0.85);
        col = orb(col, uC3, p, vec2(sin(t * 2.0 + 4.0) * a * 0.6, cos(t * 2.8 + 1.5) * 0.65), 0.8, 0.75);
        col = orb(col, uC4, p, vec2(cos(t * 3.7 + 3.0) * a * 0.8, sin(t * 1.9 + 5.0) * 0.55), 0.7, 0.7);
        return orb(col, uC3, p, m, 0.55, 0.45);
      }
      // Mesh gradient: five color points drifting slowly, blended by distance, like a design tool's mesh.
      vec3 meshPoint(vec3 sum, inout float total, vec2 uv, vec2 point, vec3 tint) {
        vec2 d = uv - point;
        float w = 1.0 / pow(dot(d, d) + 0.02, 1.6);
        total += w;
        return sum + tint * w;
      }
      vec3 mesh(vec2 uv, vec2 m, float t) {
        vec2 q = uv + 0.03 * vec2(sin(uv.y * 5.0 + t * 5.0), cos(uv.x * 4.0 - t * 4.0));
        float total = 0.0;
        vec3 sum = vec3(0.0);
        sum = meshPoint(sum, total, q, vec2(0.08 + 0.06 * sin(t * 3.0), 0.92), mix(uC3, vec3(1.0), 0.12));
        sum = meshPoint(sum, total, q, vec2(0.92, 0.88 + 0.05 * cos(t * 2.4)), uC2);
        sum = meshPoint(sum, total, q, vec2(0.12, 0.1 + 0.05 * cos(t * 2.0)), mix(uC4, uC3, 0.35));
        sum = meshPoint(sum, total, q, vec2(0.9 + 0.05 * sin(t * 2.7), 0.12), mix(uC1, uC2, 0.35));
        sum = meshPoint(sum, total, q, vec2(0.5 + 0.2 * sin(t * 1.6), 0.5 + 0.15 * cos(t * 1.9)), mix(uC2, uC3, 0.5));
        sum = meshPoint(sum, total, q, m, mix(uC3, vec3(1.0), 0.2));
        return mix(sum / total, uC0, 0.12);
      }
      // Northern lights: three curtains of rays over a night sky.
      vec3 aurora(vec2 uv, vec2 p, float t) {
        vec3 col = mix(mix(uC0, uC1, 0.45), uC0, smoothstep(0.0, 0.8, uv.y));
        for (int i = 0; i < 3; i++) {
          float layer = float(i);
          float x = p.x * 0.7 + layer * 1.3;
          float n = fbm(vec2(x * 2.6, t * 1.6 + layer * 3.0));
          float base = 0.3 + n * 0.36 + layer * 0.06;
          float h = uv.y - base;
          float band = smoothstep(-0.02, 0.06, h) * exp(-max(h, 0.0) * (5.0 - layer));
          float rays = 0.4 + 0.6 * pow(noise(vec2(x * 14.0 + t * 3.0, layer)), 2.0);
          vec3 tint = layer < 0.5 ? mix(uC3, vec3(0.3, 1.0, 0.65), 0.6) : layer < 1.5 ? mix(uC2, vec3(0.25, 0.9, 1.0), 0.55) : uC4;
          col += tint * band * rays * 1.25;
        }
        return col + mix(uC2, vec3(0.3, 0.9, 0.8), 0.3) * 0.4 * exp(-uv.y * 4.0);
      }
      // Stacked waves with a glossy edge, pushed by the mouse.
      vec3 waves(vec2 uv, vec2 p, vec2 m, float t) {
        vec3 col = mix(uC0, uC1, 0.2 + uv.y * 0.3);
        for (int i = 0; i < 6; i++) {
          float k = float(i);
          float y = 0.7 - k * 0.1 + 0.05 * sin(p.x * 1.3 + t * 6.0 + k * 1.7) + 0.025 * sin(p.x * 2.9 - t * 4.0 + k);
          y += 0.05 * exp(-dot(p - m, p - m) * 2.0);
          float d = uv.y - y;
          vec3 tint = mod(k, 4.0) < 0.5 ? uC2 : mod(k, 4.0) < 1.5 ? uC3 : mod(k, 4.0) < 2.5 ? uC4 : uC1;
          col = mix(col, mix(tint, uC0, 0.35 + k * 0.07), smoothstep(0.006, -0.006, d) * 0.9);
          col += exp(-d * d * 22000.0) * 0.22;
        }
        return col;
      }
      // Out-of-focus lights floating up over a soft blur.
      vec3 bokeh(vec2 p, vec2 m, float t) {
        vec3 col = mix(uC0, blurry(p, m, t), 0.62);
        for (int i = 0; i < 40; i++) {
          float k = float(i);
          float speed = 0.5 + hash(vec2(k, 2.0));
          vec2 center = vec2((hash(vec2(k, 1.0)) * 2.0 - 1.0) * uAspect * 1.15, mod(hash(vec2(k, 3.0)) * 2.8 + t * 1.2 * speed, 2.8) - 1.4);
          float size = hash(vec2(k, 4.0));
          float radius = 0.04 + 0.22 * size * size;
          float d = length(p - center);
          float disc = smoothstep(radius, radius * 0.25, d);
          float ring = smoothstep(radius * 0.18, 0.0, abs(d - radius * 0.82)) * 0.5;
          vec3 tint = hash(vec2(k, 5.0)) < 0.33 ? uC2 : hash(vec2(k, 5.0)) < 0.66 ? uC3 : uC4;
          float clockZone = smoothstep(0.75, 0.95, center.y) * smoothstep(0.6, 0.35, abs(center.x));
          col += mix(tint, vec3(1.0), 0.35) * (disc * 0.6 + ring * 0.25) * (0.7 + 0.3 * sin(t * 8.0 + k)) * (1.0 - clockZone * 0.8);
        }
        return col;
      }
      vec3 backgroundFor(float mode, vec2 uv, vec2 p, vec2 m, vec2 muv, float t) {
        if (mode < 0.5) return liquid(p, t);
        if (mode < 1.5) return blurry(p, m, t);
        if (mode < 2.5) return mesh(uv, muv, t);
        if (mode < 3.5) return aurora(uv, p, t);
        if (mode < 4.5) return waves(uv, p, m, t);
        return bokeh(p, m, t);
      }
      void main() {
        vec2 uv = vUv;
        vec2 p = (uv - 0.5) * vec2(uAspect, 1.0) * 2.2;
        vec2 m = (uMouse - 0.5) * vec2(uAspect, 1.0) * 2.2;
        float md = length(p - m);
        if (uMode < 0.5) p += (p - m) * 0.22 * exp(-md * md * 1.4);
        float t = uTime * 0.05 * uSpeed;
        vec3 col = backgroundFor(uMode, uv, p, m, uMouse, t);
        if (uFade < 1.0) col = mix(backgroundFor(uPrev, uv, p, m, uMouse, t), col, smoothstep(0.0, 1.0, uFade));
        float vig = smoothstep(1.4, 0.2, length((uv - vec2(0.5, 0.45)) * vec2(uAspect * 0.75, 1.0)));
        float vigFloor = uMode > 1.5 && uMode < 2.5 ? 0.96 : 0.55;
        col *= mix(vigFloor, 1.05, vig);
        if (uStars > 0.0) {
          vec2 g = uv * vec2(uAspect, 1.0) * 55.0; vec2 id = floor(g); float h = hash(id);
          vec2 offset = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
          float d = length(fract(g) - 0.5 - offset * 0.6);
          float clockZone = smoothstep(0.62, 0.72, uv.y) * smoothstep(0.24, 0.14, abs(uv.x - 0.5));
          float s = step(0.972, h) * (smoothstep(0.06, 0.0, d) + smoothstep(0.2, 0.0, d) * 0.12) * (0.55 + 0.45 * sin(uTime * 1.6 + h * 40.0)) * (1.0 - clockZone);
          col += s * uStars * 1.1;
        }
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col += (hash(uv * uRes + fract(uTime) * 100.0) - 0.5) * (0.01 + uGrain * 0.1) * (0.35 + luma);
        gl_FragColor = vec4(col, 1.0);
      }`;
const NOISE = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }`;

const radialTexture = (THREE, stops) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
};
// A flour-dust speckle: what makes the clay read as a rice cake and not plastic.
const speckleTexture = (THREE) => {
  const size = 512;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const context = canvas.getContext("2d");
  context.fillStyle = "rgb(150,150,150)";
  context.fillRect(0, 0, size, size);
  for (let index = 0; index < 9000; index++) {
    const shade = Math.random() < 0.5 ? 110 + Math.random() * 30 : 170 + Math.random() * 60;
    context.fillStyle = `rgba(${shade},${shade},${shade},${0.35 + Math.random() * 0.4})`;
    context.beginPath();
    context.arc(Math.random() * size, Math.random() * size, Math.random() * 1.6 + 0.3, 0, Math.PI * 2);
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
};

// mountMochi3D(host, { canvas, zzz, bubble, options, lines, interactive }) → { update(options), destroy() }.
// `host` is what the scene fills; `zzz` and `bubble` are optional overlay elements it keeps next to Mochi's head.
export const mountMochi3D = async (host, { canvas, zzz = null, bubble = null, options = {}, lines = [], interactive = true, maxPixelRatio = 1.5 }) => {
  const THREE = await loadThree();
  if (!host.isConnected) return { update() {}, destroy() {} };
  const settings = { ...MOCHI_3D_DEFAULTS, ...options };
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const disposables = [];
  const keep = (thing) => (disposables.push(thing), thing);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, maxPixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 1.25, 5.3);
  camera.lookAt(0, -0.05, 0);

  // A soft sky made from the palette: Mochi reflects the colors around it, with no hard softbox squares.
  const pmrem = keep(new THREE.PMREMGenerator(renderer));
  const envUniforms = { uTop: { value: new THREE.Color("#ffffff") }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() } };
  const envScene = new THREE.Scene();
  const envSphere = new THREE.Mesh(keep(new THREE.SphereGeometry(10, 48, 24)), keep(new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: envUniforms,
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uMid, uLow;
      void main() {
        float h = vDir.y;
        vec3 col = mix(uMid, uTop, smoothstep(0.0, 0.9, h));
        col = mix(col, uLow, smoothstep(0.0, -0.6, h));
        float key = pow(max(dot(vDir, normalize(vec3(0.6, 0.7, 0.6))), 0.0), 18.0);
        col += vec3(1.0, 0.97, 0.92) * key * 2.2;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })));
  envScene.add(envSphere);
  let envTarget = null;
  const rebuildEnvironment = () => {
    envTarget?.dispose();
    envTarget = pmrem.fromScene(envScene, 0.02);
    scene.environment = envTarget.texture;
  };
  scene.environmentIntensity = 0.75;

  // ── Background: one fullscreen quad, six kinds, crossfading when you switch ──
  const bgUniforms = {
    uTime: { value: 0 }, uAspect: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uSpeed: { value: 1 }, uStars: { value: 0 },
    uMode: { value: 0 }, uPrev: { value: 0 }, uFade: { value: 1 }, uGrain: { value: 0.2 },
    uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() }, uC4: { value: new THREE.Color() },
  };
  const background = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: BACKGROUND_SHADER,
  })));
  background.frustumCulled = false;
  background.renderOrder = -1;
  scene.add(background);
  const paletteUniforms = [bgUniforms.uC0, bgUniforms.uC1, bgUniforms.uC2, bgUniforms.uC3, bgUniforms.uC4];
  const paletteTarget = paletteUniforms.map(() => new THREE.Color());
  let starsTarget = 0;

  const key = new THREE.DirectionalLight("#fff4e6", 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight("#9b6bff", 3.2);
  rim.position.set(-3, 2.4, -4);
  scene.add(key, rim, new THREE.HemisphereLight("#ffffff", "#222233", 0.35));

  // ── Mochi: wider and flatter at the bottom, a jiggle and a poke dent in the vertex shader, blush painted on ──
  const bodyGeometry = keep(new THREE.SphereGeometry(1, 160, 120));
  {
    const position = bodyGeometry.attributes.position;
    const vertex = new THREE.Vector3();
    for (let index = 0; index < position.count; index++) {
      vertex.fromBufferAttribute(position, index);
      if (vertex.y < -0.3) {
        const t = (-0.3 - vertex.y) / 0.7;
        vertex.y += t * t * 0.28;
      }
      const widen = 1 + 0.08 * THREE.MathUtils.smoothstep(-vertex.y, -0.2, 0.6);
      position.setXYZ(index, vertex.x * widen, vertex.y, vertex.z * widen);
    }
    bodyGeometry.computeVertexNormals();
  }
  const BOTTOM = -0.72;
  const CHEEK = { x: 0.52, y: 0.06, z: 0.85 };
  const bodyUniforms = {
    uTime: { value: 0 }, uPoke: { value: 0 }, uPokePos: { value: new THREE.Vector3(0, 0, 1) }, uWobble: { value: 0.014 },
    uBlush: { value: 0.42 }, uBlushColor: { value: new THREE.Color("#ff8fa3") },
    uCheekL: { value: new THREE.Vector3(-CHEEK.x, CHEEK.y, CHEEK.z).normalize() }, uCheekR: { value: new THREE.Vector3(CHEEK.x, CHEEK.y, CHEEK.z).normalize() },
  };
  const withJiggle = (material) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, bodyUniforms);
      shader.vertexShader = `uniform float uTime; uniform float uPoke; uniform vec3 uPokePos; uniform float uWobble; varying vec3 vObj;\n${NOISE}\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vObj = position;
         float wob = snoise(position * 1.4 + vec3(0.0, uTime * 0.35, 0.0)) * uWobble;
         float pokeDistance = distance(position, uPokePos);
         float dent = uPoke * exp(-pokeDistance * pokeDistance * 9.0) * 0.22;
         transformed += normal * (wob - dent);`,
      );
      shader.fragmentShader = `uniform float uBlush; uniform vec3 uBlushColor, uCheekL, uCheekR; varying vec3 vObj;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         vec3 dir = normalize(vObj);
         float cheek = max(exp(-pow(distance(dir, uCheekL), 2.0) * 34.0), exp(-pow(distance(dir, uCheekR), 2.0) * 34.0));
         diffuseColor.rgb = mix(diffuseColor.rgb, uBlushColor, cheek * uBlush);
         diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.74, 0.15, vObj.y));`,
      );
    };
    return keep(material);
  };
  const speckle = keep(speckleTexture(THREE));
  const MATERIALS = {
    arcilla: withJiggle(new THREE.MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 0.8, roughnessMap: speckle, bumpMap: speckle, bumpScale: 0.35, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffffff") })),
    gelatina: withJiggle(new THREE.MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 0.2, transmission: 0.72, thickness: 2.2, ior: 1.33, attenuationColor: new THREE.Color("#f3f1ec"), attenuationDistance: 0.9, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.6, iridescenceIOR: 1.3, sheen: 0.35, sheenColor: new THREE.Color("#ffffff"), emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.06 })),
    terciopelo: withJiggle(new THREE.MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 1, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color("#c9b8ff") })),
  };
  const SPRING = { arcilla: { k: 150, damping: 14 }, gelatina: { k: 170, damping: 6 }, terciopelo: { k: 120, damping: 11 } };

  const SIZE = 0.62;
  const BASE_Y = -0.34;
  const mochi = new THREE.Group();
  mochi.position.y = BASE_Y;
  mochi.scale.setScalar(SIZE);
  scene.add(mochi);
  const body = new THREE.Mesh(bodyGeometry, MATERIALS.arcilla);
  mochi.add(body);
  const BODY_SCALE = new THREE.Vector3(1.18, 0.95, 1.05);
  body.scale.copy(BODY_SCALE);
  const collider = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 24, 16)), keep(new THREE.MeshBasicMaterial()));
  collider.visible = false;
  body.add(collider);

  const onSurface = (x, y, z, lift) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(lift);
  const facing = (normal) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
  const eyeMaterial = keep(new THREE.MeshPhysicalMaterial({ color: "#18181c", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const eyeGeometry = keep(new THREE.CapsuleGeometry(0.068, 0.1, 8, 20));
  const glintGeometry = keep(new THREE.SphereGeometry(0.018, 12, 8));
  const arcGeometry = keep(new THREE.TorusGeometry(0.06, 0.017, 10, 28, Math.PI));
  const capGeometry = keep(new THREE.SphereGeometry(0.017, 10, 8));
  const glintMaterial = keep(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const eyes = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    const point = onSurface(side * 0.33, 0.27, 0.9, 0.99);
    pivot.position.copy(point);
    pivot.quaternion.copy(facing(point));
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.scale.set(1, 1, 0.55);
    const glint = new THREE.Mesh(glintGeometry, glintMaterial);
    glint.position.set(0.022, 0.05, 0.05);
    eye.add(glint);
    const arc = new THREE.Mesh(arcGeometry, eyeMaterial);
    arc.position.z = 0.012;
    for (const end of [-1, 1]) {
      const cap = new THREE.Mesh(capGeometry, eyeMaterial);
      cap.position.x = end * 0.06;
      arc.add(cap);
    }
    arc.visible = false;
    pivot.add(eye, arc);
    body.add(pivot);
    return { eye, glint, arc };
  });

  // The floor: a light pool tinted by the palette and a tight contact shadow, so it reads on dark backgrounds too.
  const floorTexture = keep(radialTexture(THREE, [[0, "rgba(255,255,255,1)"], [0.42, "rgba(255,255,255,0.7)"], [0.7, "rgba(255,255,255,0.18)"], [1, "rgba(255,255,255,0)"]]));
  const shadow = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.1, 1.7)), keep(new THREE.MeshBasicMaterial({ map: floorTexture, color: "#000000", transparent: true, depthWrite: false, opacity: 0.85 })));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = BASE_Y + BOTTOM * BODY_SCALE.y * SIZE + 0.004;
  const pool = new THREE.Mesh(keep(new THREE.PlaneGeometry(9, 5)), keep(new THREE.MeshBasicMaterial({ map: floorTexture, transparent: true, depthWrite: false, opacity: 0.3, blending: THREE.AdditiveBlending })));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = shadow.position.y - 0.002;
  pool.scale.setScalar(SIZE);
  shadow.renderOrder = 1;
  scene.add(pool, shadow);

  // ── Settings ──
  let materialName = "arcilla";
  const apply = (next) => {
    Object.assign(settings, next);
    const palette = MOCHI_3D_PALETTES[settings.palette] ?? MOCHI_3D_PALETTES.aurora;
    palette.c.forEach((hex, index) => paletteTarget[index].set(hex));
    starsTarget = palette.stars;
    rim.color.set(palette.c[2]);
    pool.material.color.set(palette.c[3]);
    MATERIALS.terciopelo.sheenColor.set(palette.c[4]).lerp(new THREE.Color("#ffffff"), 0.45);
    envUniforms.uMid.value.set(palette.c[2]).lerp(new THREE.Color("#ffffff"), 0.35);
    envUniforms.uLow.value.set(palette.c[0]);
    rebuildEnvironment();
    const color = settings.mochiColor || "#f3f1ec";
    for (const material of Object.values(MATERIALS)) material.color.set(color);
    MATERIALS.gelatina.attenuationColor.set(color);
    const isDark = new THREE.Color(color).getHSL({}).l < 0.4;
    eyeMaterial.color.set(isDark ? "#f3f1ec" : "#18181c");
    glintMaterial.color.set(isDark ? "#18181c" : "#ffffff");
    const nextMaterial = MATERIALS[settings.material] ? settings.material : "arcilla";
    if (nextMaterial !== materialName) state.squashV -= 3;
    materialName = nextMaterial;
    body.material = MATERIALS[materialName];
    const mode = Math.max(0, Math.min(5, Number(settings.mode) || 0));
    if (mode !== bgUniforms.uMode.value) {
      bgUniforms.uPrev.value = bgUniforms.uMode.value;
      bgUniforms.uMode.value = mode;
      bgUniforms.uFade.value = 0;
    }
    bgUniforms.uGrain.value = Number(settings.grain) || 0;
    bgUniforms.uSpeed.value = Number(settings.speed) || 0;
  };

  // ── Behaviour ──
  const state = {
    awake: false, lastTouch: -1e9, eye: 0.1, eyeV: 0, yaw: 0, yawV: 0, pitch: 0.12, pitchV: 0,
    dragYaw: 0, dragYawV: 0, squash: 0, squashV: 0, jumpY: 0, jumpV: 0, petting: 0, nextBlink: 3, blinkUntil: 0,
  };
  const pointer = { ndc: new THREE.Vector2(0, -0.2), uv: new THREE.Vector2(0.5, 0.5), smoothUv: new THREE.Vector2(0.5, 0.5), down: false, moved: 0, lastX: 0, lastY: 0 };
  const raycaster = new THREE.Raycaster();
  const spring = (x, v, target, k, damping, dt) => {
    const nextV = v + ((target - x) * k - v * damping) * dt;
    return [x + nextV * dt, nextV];
  };
  let bubbleTimer = 0;
  const say = (text) => {
    if (!bubble || !text) return;
    bubble.textContent = text;
    bubble.classList.add("is-on");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("is-on"), 2400);
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const WAKE_LINES = ["¿Mm? Ah, eres tú", "Estaba soñando con tus commits"];
  const hitMochi = () => {
    raycaster.setFromCamera(pointer.ndc, camera);
    return raycaster.intersectObject(collider, false)[0] ?? null;
  };
  const touch = (now) => {
    if (!state.awake) {
      state.awake = true;
      state.jumpV = 2.2;
      say(pick(WAKE_LINES));
    }
    state.lastTouch = now;
  };
  const readPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    pointer.ndc.set(x * 2 - 1, -(y * 2 - 1));
    pointer.uv.set(x, 1 - y);
  };
  const onMove = (event) => {
    readPointer(event);
    const now = performance.now() / 1000;
    const distance = Math.min(Math.hypot(event.clientX - pointer.lastX, event.clientY - pointer.lastY), 24);
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (pointer.down) {
      pointer.moved += distance;
      state.dragYaw += event.movementX * 0.012;
      state.dragYawV = event.movementX * 0.6;
      return touch(now);
    }
    const isOver = Boolean(hitMochi());
    canvas.classList.toggle("is-over", isOver);
    if (isOver) {
      touch(now);
      if (state.awake) state.petting = Math.min(1, state.petting + distance * 0.004);
    } else if (state.awake) {
      state.lastTouch = Math.max(state.lastTouch, now - 3);
    }
  };
  const onDown = (event) => {
    readPointer(event);
    if (!hitMochi()) return;
    pointer.down = true;
    pointer.moved = 0;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("is-dragging");
  };
  const onUp = (event) => {
    if (!pointer.down) return;
    pointer.down = false;
    canvas.classList.remove("is-dragging");
    readPointer(event);
    const hit = hitMochi();
    if (pointer.moved >= 6 || !hit) return;
    bodyUniforms.uPokePos.value.copy(body.worldToLocal(hit.point.clone()).normalize());
    bodyUniforms.uPoke.value = 1;
    state.squashV -= 5.5;
    const wasAwake = state.awake;
    touch(performance.now() / 1000);
    if (wasAwake) {
      state.jumpV = 3.4;
      say(pick(lines.length ? lines : ["¡Oye!"]));
    }
  };
  if (interactive) {
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
  }

  const resize = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    bgUniforms.uAspect.value = camera.aspect;
    bgUniforms.uRes.value.set(width, height);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  const anchor = new THREE.Vector3();
  const place = (element, local, dx, dy) => {
    if (!element) return;
    anchor.copy(local);
    body.localToWorld(anchor).project(camera);
    element.style.translate = `${((anchor.x + 1) / 2) * host.clientWidth + dx}px ${((1 - anchor.y) / 2) * host.clientHeight + dy}px`;
  };
  const HEAD = new THREE.Vector3(0.92, 0.55, 0.2);
  const BUBBLE_AT = new THREE.Vector3(-0.85, 0.66, 0.3);

  apply({});
  paletteUniforms.forEach((uniform, index) => uniform.value.copy(paletteTarget[index]));
  bgUniforms.uStars.value = starsTarget;
  bgUniforms.uPrev.value = bgUniforms.uMode.value;
  bgUniforms.uFade.value = 1;

  const clock = new THREE.Clock();
  let elapsed = 0;
  const frame = () => {
    const dt = Math.min(clock.getDelta(), 1 / 30);
    elapsed += dt;
    const now = performance.now() / 1000;
    const motion = reducedMotion ? 0.3 : 1;
    bgUniforms.uTime.value = elapsed * motion;
    bodyUniforms.uTime.value = elapsed * motion;
    pointer.smoothUv.lerp(pointer.uv, 1 - Math.exp(-dt * 3));
    bgUniforms.uMouse.value.copy(pointer.smoothUv);
    paletteUniforms.forEach((uniform, index) => uniform.value.lerp(paletteTarget[index], 1 - Math.exp(-dt * 2.5)));
    bgUniforms.uStars.value += (starsTarget - bgUniforms.uStars.value) * (1 - Math.exp(-dt * 2.5));
    bgUniforms.uFade.value = Math.min(1, bgUniforms.uFade.value + dt * 1.4);

    if (state.awake && now - state.lastTouch > 7 && !pointer.down) state.awake = false;
    state.petting = Math.max(0, state.petting - dt * 0.9);
    if (state.awake && elapsed > state.nextBlink) {
      state.blinkUntil = elapsed + 0.12;
      state.nextBlink = elapsed + 2.5 + Math.random() * 3.5;
    }
    const eyeTarget = !state.awake ? 0.1 : elapsed < state.blinkUntil ? 0.08 : 1;
    [state.eye, state.eyeV] = spring(state.eye, state.eyeV, eyeTarget, state.awake ? 260 : 30, state.awake ? 22 : 9, dt);
    // Asleep: a curve down (︶). Petted: a happy curve up (︵). Otherwise the open capsule, which blinks.
    const arcMode = !state.awake ? "sleep" : state.petting > 0.35 ? "happy" : null;
    for (const { eye, glint, arc } of eyes) {
      eye.visible = !arcMode;
      arc.visible = Boolean(arcMode);
      arc.rotation.z = arcMode === "sleep" ? Math.PI : 0;
      eye.scale.y = Math.max(0.06, state.eye);
      glint.visible = state.eye > 0.45;
    }
    bodyUniforms.uBlush.value = (0.42 + state.petting * 0.35 + (state.awake ? 0.05 : 0)) * (materialName === "gelatina" ? 0.55 : 1);

    const yawTarget = state.awake ? THREE.MathUtils.clamp(pointer.ndc.x * 0.55, -0.55, 0.55) : 0;
    const pitchTarget = state.awake ? THREE.MathUtils.clamp(-pointer.ndc.y * 0.3 - 0.05, -0.3, 0.3) : 0.12;
    [state.yaw, state.yawV] = spring(state.yaw, state.yawV, yawTarget, 40, 10, dt);
    [state.pitch, state.pitchV] = spring(state.pitch, state.pitchV, pitchTarget, 40, 10, dt);
    if (!pointer.down) [state.dragYaw, state.dragYawV] = spring(state.dragYaw, state.dragYawV, 0, 8, 4, dt);
    mochi.rotation.set(state.pitch, state.yaw + state.dragYaw, Math.sin(elapsed * 0.8) * 0.02 * motion);

    const { k, damping } = SPRING[materialName];
    [state.squash, state.squashV] = spring(state.squash, state.squashV, 0, k, damping, dt);
    state.jumpV -= 14 * dt;
    state.jumpY += state.jumpV * dt;
    if (state.jumpY < 0) {
      if (state.jumpV < -1.2) state.squashV -= Math.abs(state.jumpV) * 1.3;
      state.jumpY = 0;
      state.jumpV = 0;
    }
    const breath = (state.awake ? Math.sin(elapsed * 2.2) * 0.012 : Math.sin(elapsed * 1.3) * 0.028) * motion;
    const purr = state.petting > 0.3 ? Math.sin(elapsed * 60) * 0.004 * state.petting : 0;
    const stretch = breath + state.squash * 0.18 + purr;
    const wide = 1 - stretch * 0.55;
    body.scale.set(BODY_SCALE.x * wide, BODY_SCALE.y * (1 + stretch), BODY_SCALE.z * wide);
    body.position.y = -BOTTOM * BODY_SCALE.y * stretch;
    mochi.position.y = BASE_Y + state.jumpY * SIZE;
    bodyUniforms.uPoke.value *= Math.exp(-dt * 5);
    bodyUniforms.uWobble.value = (0.012 + state.petting * 0.02 + (materialName === "gelatina" ? 0.01 : 0)) * motion;
    const lift = Math.min(state.jumpY, 1);
    shadow.scale.setScalar(SIZE * (1 - lift * 0.35));
    shadow.material.opacity = 0.85 * (1 - lift * 0.55);

    place(zzz, HEAD, 0, 0);
    if (zzz) zzz.style.opacity = state.awake ? "0" : "1";
    place(bubble, BUBBLE_AT, -8, 0);
    renderer.render(scene, camera);
  };
  // Only renders while it can be seen: a hidden tab or a preview scrolled away costs nothing.
  let isVisible = true;
  const run = () => renderer.setAnimationLoop(document.hidden || !isVisible ? null : frame);
  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    run();
  });
  visibility.observe(host);
  document.addEventListener("visibilitychange", run);
  run();

  return {
    update: (next) => apply(next),
    destroy: () => {
      renderer.setAnimationLoop(null);
      document.removeEventListener("visibilitychange", run);
      visibility.disconnect();
      resizeObserver.disconnect();
      clearTimeout(bubbleTimer);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      envTarget?.dispose();
      for (const thing of disposables) thing.dispose?.();
      // No forceContextLoss: Chrome takes a forced loss as a crash and blocks new WebGL contexts on the page.
      renderer.dispose();
    },
  };
};
