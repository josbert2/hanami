import { type RefObject, useEffect, useRef } from "react";

// El templo de la pantalla de carga (workspaces-desktop/ui/index.html), de fondo del login: la foto de unas ruinas
// tramada en puntos del color de acento con un dither ordenado. Detrás de Mochi y la tarjeta queda un óvalo casi vacío
// para que se lea, y un clic fuera del formulario suelta una onda que ilumina los puntos.
const SCENE_URL = "/login/empty-chat-scene.jpg";
const CELL = 2;
const SCENE_MIN_WIDTH = 1600;
const SCENE_ASPECT = 9 / 16;
const LEVELS = { low: 0.14, high: 0.9, max: 0.85, fade: 0.12, blur: 0.6, quietFloor: 0 };
// El suelo iluminado bajo el templo brilla más que el resto; se baja un poco.
const GROUND = { x: 0.55, y: 0.6, rx: 0.16, ry: 0.07, amount: 0.18 };
const QUIET_PAD = 90;
const QUIET_INNER = 0.85;
const QUIET_OUTER = 1.6;
const RIPPLE_SPEED = 0.5;
const RIPPLE_BAND = 26;
const RIPPLE_LIFETIME = 2400;
const RIPPLE_WOBBLE = 22;
const RIPPLE_STRENGTH = 0.7;
const HIGHLIGHT_MIX = 0.6;
const TROUGH_STRENGTH = 0.6;
const TROUGH_LAG = 30;
const RIPPLE_REACH = RIPPLE_BAND * 2.5 + RIPPLE_WOBBLE + TROUGH_LAG;
const MAX_RIPPLES = 4;
const RIPPLE_SETTLED = 0.04;
const STRAY_RADIUS = 2;
const RESIZE_DELAY_MS = 120;
const FALLBACK_ACCENT = "#c6f432";
const INTERACTIVE = "a, button, input, textarea, select, label, summary, details, form";
const BAYER = Uint8Array.from(
  [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21],
  (v) => Math.round(((v + 0.5) / 64) * 255),
);

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
interface Ripple {
  x: number;
  y: number;
  start: number;
  phaseA: number;
  phaseB: number;
}
interface Field {
  cols: number;
  rows: number;
  density: Uint8Array;
  dots: Uint8Array;
  image: ImageData;
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const union = (a: Rect, b: Rect): Rect => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

// El acento de Ajustes (--accent) en RGB; si no se puede leer, el lima de siempre.
const readAccent = (): [number, number, number] => {
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return [198, 244, 50];
  probe.fillStyle = FALLBACK_ACCENT;
  probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || FALLBACK_ACCENT;
  const hex = probe.fillStyle.startsWith("#") ? probe.fillStyle : FALLBACK_ACCENT;
  const value = Number.parseInt(hex.slice(1, 7), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

// Dither ordenado y sin puntos sueltos (sin otro punto a 2 celdas).
const ditherDots = (density: Uint8Array, cols: number, rows: number) => {
  const dots = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    const index = row * cols + col;
    dots[index] = (density[index] ?? 0) > (BAYER[(row & 7) * 8 + (col & 7)] ?? 0) ? 1 : 0;
  }
  const clean = dots.slice();
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    const index = row * cols + col;
    if (!dots[index]) continue;
    let lonely = true;
    for (let dy = -STRAY_RADIUS; dy <= STRAY_RADIUS && lonely; dy += 1) {
      const y = row + dy;
      if (y < 0 || y >= rows) continue;
      for (let dx = -STRAY_RADIUS; dx <= STRAY_RADIUS; dx += 1) {
        const x = col + dx;
        if ((dx || dy) && x >= 0 && x < cols && dots[y * cols + x]) {
          lonely = false;
          break;
        }
      }
    }
    if (lonely) clean[index] = 0;
  }
  return clean;
};

export const LoginTemple = ({ quietRef }: { quietRef: RefObject<HTMLElement | null> }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
    const accent = readAccent();
    const highlight = accent.map((c) => Math.round(c + (255 - c) * HIGHLIGHT_MIX));
    let field: Field | null = null;
    let ripples: Ripple[] = [];
    let dirty: Rect | null = null;
    let frame = 0;
    let resizeTimer = 0;
    let isDisposed = false;

    const densityOf = (scene: HTMLImageElement, cols: number, rows: number) => {
      const scratch = document.createElement("canvas");
      scratch.width = cols;
      scratch.height = rows;
      const sctx = scratch.getContext("2d", { willReadFrequently: true });
      const density = new Uint8Array(cols * rows);
      if (!sctx) return density;
      const width = cols * CELL;
      const height = rows * CELL;
      // Cubre la ventana: en ventanas altas la escena crece para no terminar antes del borde de arriba.
      const sceneWidth = Math.max(width, SCENE_MIN_WIDTH, height / SCENE_ASPECT);
      const sceneHeight = sceneWidth * SCENE_ASPECT;
      const left = (width - sceneWidth) / 2;
      const top = height - sceneHeight;
      sctx.imageSmoothingQuality = "high";
      sctx.filter = `blur(${LEVELS.blur}px)`;
      sctx.drawImage(scene, left / CELL, top / CELL, sceneWidth / CELL, sceneHeight / CELL);
      const pixels = sctx.getImageData(0, 0, cols, rows).data;
      const box = quietRef.current?.getBoundingClientRect() ?? new DOMRect(width / 2, height / 2, 0, 0);
      const qx = (box.left + box.right) / 2;
      const qy = (box.top + box.bottom) / 2;
      const qrx = box.width / 2 + QUIET_PAD;
      const qry = box.height / 2 + QUIET_PAD;
      for (let row = 0; row < rows; row += 1) {
        const y = row * CELL + CELL / 2;
        const fade = smoothstep(top, top + sceneHeight * LEVELS.fade, y);
        if (fade === 0) continue;
        for (let col = 0; col < cols; col += 1) {
          const index = row * cols + col;
          const base = index * 4;
          if (pixels[base + 3] === 0) continue;
          const luminance = (0.2126 * (pixels[base] ?? 0) + 0.7152 * (pixels[base + 1] ?? 0) + 0.0722 * (pixels[base + 2] ?? 0)) / 255;
          const tone = smoothstep(LEVELS.low, LEVELS.high, luminance);
          if (tone === 0) continue;
          const x = col * CELL;
          const gx = (x - width * GROUND.x) / (width * GROUND.rx);
          const gy = (y - height * GROUND.y) / (height * GROUND.ry);
          const ground = 1 - GROUND.amount * Math.exp(-(gx * gx + gy * gy));
          const quiet = LEVELS.quietFloor + (1 - LEVELS.quietFloor) * smoothstep(QUIET_INNER, QUIET_OUTER, Math.hypot((x - qx) / qrx, (y - qy) / qry));
          density[index] = Math.round(255 * LEVELS.max * tone * fade * quiet * ground);
        }
      }
      return density;
    };

    const paintCell = (current: Field, col: number, row: number, now: number) => {
      const index = row * current.cols + col;
      let value = (current.density[index] ?? 0) / 255;
      let crest = 0;
      let disturbance = 0;
      if (ripples.length) {
        const x = col * CELL + CELL / 2;
        const y = row * CELL + CELL / 2;
        for (const r of ripples) {
          const age = now - r.start;
          const radius = age * RIPPLE_SPEED;
          const dx = x - r.x;
          const dy = y - r.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (Math.abs(distance - radius) > RIPPLE_REACH) continue;
          const angle = Math.atan2(dy, dx);
          const wobble = RIPPLE_WOBBLE * (0.6 * Math.sin(angle * 3 + r.phaseA + age / 400) + 0.4 * Math.sin(angle * 5 + r.phaseB));
          const offset = (distance + wobble - radius) / RIPPLE_BAND;
          const troughOffset = offset + TROUGH_LAG / RIPPLE_BAND;
          const life = 1 - age / RIPPLE_LIFETIME;
          const fade = life * life;
          const ring = Math.exp(-offset * offset) * fade;
          crest += ring;
          const delta = RIPPLE_STRENGTH * ring - TROUGH_STRENGTH * Math.exp(-troughOffset * troughOffset) * fade;
          value += delta;
          disturbance += Math.abs(delta);
        }
      }
      const bytes = current.image.data;
      const base = index * 4;
      const lit = Math.min(1, crest * 1.4);
      for (let c = 0; c < 3; c += 1) bytes[base + c] = (accent[c] ?? 0) + ((highlight[c] ?? 0) - (accent[c] ?? 0)) * lit;
      const isOn = disturbance < RIPPLE_SETTLED ? current.dots[index] === 1 : value * 255 > (BAYER[(row & 7) * 8 + (col & 7)] ?? 0);
      bytes[base + 3] = isOn ? 255 : 0;
    };
    const paintRect = (current: Field, rect: Rect, now: number) => {
      for (let row = rect.y0; row < rect.y1; row += 1) for (let col = rect.x0; col < rect.x1; col += 1) paintCell(current, col, row, now);
      ctx.putImageData(current.image, 0, 0, rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    };
    const rippleRect = (current: Field, now: number) =>
      ripples.reduce<Rect | null>((rect, r) => {
        const reach = (now - r.start) * RIPPLE_SPEED + RIPPLE_REACH;
        const next = {
          x0: Math.max(0, Math.floor((r.x - reach) / CELL)),
          y0: Math.max(0, Math.floor((r.y - reach) / CELL)),
          x1: Math.min(current.cols, Math.ceil((r.x + reach) / CELL)),
          y1: Math.min(current.rows, Math.ceil((r.y + reach) / CELL)),
        };
        return rect ? union(rect, next) : next;
      }, null);

    const tick = (now: number) => {
      frame = 0;
      if (!field) return;
      ripples = ripples.filter((r) => now - r.start < RIPPLE_LIFETIME);
      const live = rippleRect(field, now);
      const rect = live && dirty ? union(live, dirty) : live || dirty;
      if (rect && rect.x1 > rect.x0 && rect.y1 > rect.y0) paintRect(field, rect, now);
      dirty = live;
      if (ripples.length || dirty) frame = requestAnimationFrame(tick);
    };

    const scene = new Image();
    scene.src = SCENE_URL;
    const build = () => {
      if (isDisposed) return;
      const cols = Math.ceil(innerWidth / CELL);
      const rows = Math.ceil(innerHeight / CELL);
      const density = densityOf(scene, cols, rows);
      canvas.width = cols;
      canvas.height = rows;
      canvas.style.width = `${cols * CELL}px`;
      canvas.style.height = `${rows * CELL}px`;
      field = { cols, rows, density, dots: ditherDots(density, cols, rows), image: ctx.createImageData(cols, rows) };
      dirty = null;
      paintRect(field, { x0: 0, y0: 0, x1: cols, y1: rows }, performance.now());
      canvas.classList.add("is-ready");
    };
    scene.decode().then(build, () => {});

    const onPointerUp = (event: globalThis.PointerEvent) => {
      if (!field || reduceQuery.matches || event.button !== 0 || (event.target instanceof Element && event.target.closest(INTERACTIVE))) return;
      ripples.push({ x: event.clientX, y: event.clientY, start: performance.now(), phaseA: Math.random() * Math.PI * 2, phaseB: Math.random() * Math.PI * 2 });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => scene.complete && build(), RESIZE_DELAY_MS);
    };
    addEventListener("pointerup", onPointerUp);
    addEventListener("resize", onResize);
    return () => {
      isDisposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(resizeTimer);
      removeEventListener("pointerup", onPointerUp);
      removeEventListener("resize", onResize);
    };
  }, [quietRef]);

  return <canvas ref={canvasRef} className="login-temple" aria-hidden="true" />;
};
