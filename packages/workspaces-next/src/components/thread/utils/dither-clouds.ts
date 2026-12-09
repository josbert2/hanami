// Nubes tramadas (la idea del fondo de paradev.com): ruido fractal que se deforma solo, tramado con una matriz Bayer
// de 8×8 en cuadritos de 3 px cada 4 px, con dos bandas más densas (arriba y abajo) y estrellas que titilan.
// Una segunda capa de ruido, más lenta y abierta, tiñe zonas de las nubes con los rosados de Hanami (sakura y pétalo claro).
// Corre a 15 cuadros por segundo; con «reducir movimiento» se dibuja una vez y queda quieto.
const CELL_PX = 4;
const DOT_PX = 3;
const FRAME_MS = 1000 / 15;
const DRIFT_PER_FRAME = 0.0044;
const STAR_COUNT = 70;
const SPARKLE_EVERY = 13;
const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const HASH_SIZE = 256;
const hashTable = new Float32Array(HASH_SIZE * HASH_SIZE);
for (let y = 0; y < HASH_SIZE; y++) for (let x = 0; x < HASH_SIZE; x++) hashTable[y * HASH_SIZE + x] = hash(x, y);
const lattice = (x: number, y: number) => hashTable[(y & 255) * HASH_SIZE + (x & 255)] ?? 0;
const smooth = (t: number) => t * t * (3 - 2 * t);
const valueNoise = (x: number, y: number) => {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const u = smooth(x - cellX);
  const v = smooth(y - cellY);
  const a = lattice(cellX, cellY);
  const b = lattice(cellX + 1, cellY);
  const c = lattice(cellX, cellY + 1);
  const d = lattice(cellX + 1, cellY + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) => {
  let sum = 0;
  let amplitude = 0.5;
  for (let octave = 0; octave < 5; octave++) {
    sum += amplitude * valueNoise(x, y);
    x *= 2.03;
    y *= 2.03;
    amplitude *= 0.5;
  }
  return sum;
};
const STARS = Array.from({ length: STAR_COUNT }, (_, index) => ({ x: hash(index, 1.7), y: hash(index, 9.3), sparkle: index % SPARKLE_EVERY === 0, isPink: index % 3 === 0, phase: hash(index, 4.1) * Math.PI * 2 }));
const CLOUD_RGB = [232, 232, 236] as const;
const SAKURA_RGB = [240, 100, 143] as const;
const PETAL_RGB = [247, 163, 189] as const;
const mix = (from: readonly number[], to: readonly number[], amount: number) => from.map((channel, index) => Math.round(channel + ((to[index] ?? channel) - channel) * amount));
// 0 = nube gris, 1 = rosa pleno: manchas grandes que se mueven más lento que las nubes.
const pinkness = (u: number, v: number, drift: number) => {
  const x = u * 2.4 + drift * 0.5 + 31;
  const y = v * 1.8 - drift * 0.2 + 11;
  const noise = valueNoise(x, y) * 0.65 + valueNoise(x * 2.1, y * 2.1) * 0.35;
  return smooth(Math.min(1, Math.max(0, (noise - 0.48) / 0.2)));
};

const drawFrame = (context: CanvasRenderingContext2D, width: number, height: number, frame: number) => {
  const columns = Math.ceil(width / CELL_PX);
  const rows = Math.ceil(height / CELL_PX);
  const drift = frame * DRIFT_PER_FRAME;
  context.clearRect(0, 0, width, height);
  for (let row = 0; row < rows; row++) {
    const v = row / rows;
    for (let column = 0; column < columns; column++) {
      const u = column / columns;
      const x = u * 7.5 + drift;
      const y = v * 4.2;
      const warp = fbm(x * 0.6 + 7.3, y * 0.6 - drift * 0.5);
      // Denser near the top and in a band that slopes down toward the bottom left.
      const bands = 0.75 * Math.exp(-(((v - 0.08 - u * 0.06) / 0.17) ** 2)) + 0.8 * Math.exp(-(((v - 0.72 + (1 - u) * 0.25) / 0.22) ** 2));
      const density = (fbm(x + warp * 1.8, y + warp * 0.9) * (0.55 + bands * 0.6) - 0.53) * 3.2;
      if (density <= 0) continue;
      const level = Math.min(density, 0.82);
      if (level * 64 <= (BAYER[row % 8]?.[column % 8] ?? 0)) continue;
      const pink = pinkness(u, v, drift);
      const [red, green, blue] = pink > 0 ? mix(CLOUD_RGB, level > 0.5 ? PETAL_RGB : SAKURA_RGB, pink * 0.9) : CLOUD_RGB;
      context.fillStyle = `rgba(${red},${green},${blue},${0.14 + level * (0.38 + pink * 0.12)})`;
      context.fillRect(column * CELL_PX, row * CELL_PX, DOT_PX, DOT_PX);
    }
  }
  for (const star of STARS) {
    const twinkle = 0.45 + 0.55 * Math.sin(frame * 0.09 + star.phase) ** 2;
    const x = Math.floor((star.x * width) / CELL_PX) * CELL_PX;
    const y = Math.floor((star.y * height) / CELL_PX) * CELL_PX;
    const starRgb = star.isPink ? PETAL_RGB.join(",") : "255,255,255";
    context.fillStyle = `rgba(${starRgb},${(star.sparkle ? 0.9 : 0.55) * twinkle})`;
    context.fillRect(x, y, DOT_PX, DOT_PX);
    if (!star.sparkle) continue;
    context.fillStyle = `rgba(${starRgb},${0.45 * twinkle})`;
    for (const [dx, dy] of [[-CELL_PX, 0], [CELL_PX, 0], [0, -CELL_PX], [0, CELL_PX]] as const) context.fillRect(x + dx, y + dy, DOT_PX, DOT_PX);
  }
};

// Draws into the canvas while it's on screen and the tab is visible; returns the cleanup.
export const startDitherClouds = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let isOnScreen = true;
  const draw = () => width > 0 && height > 0 && drawFrame(context, width, height, frame);
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  };
  const sync = () => {
    const shouldPlay = !isStill && isOnScreen && document.visibilityState === "visible";
    if (shouldPlay && timer === undefined) {
      timer = setInterval(() => {
        frame += 1;
        draw();
      }, FRAME_MS);
    } else if (!shouldPlay && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    isOnScreen = Boolean(entry?.isIntersecting);
    sync();
  });
  visibilityObserver.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  resize();
  sync();
  return () => {
    clearInterval(timer);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    document.removeEventListener("visibilitychange", sync);
  };
};
