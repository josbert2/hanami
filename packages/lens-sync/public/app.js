const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mochis = [];

const setupMochis = () => {
  if (!window.MochiEngine) return;
  const { BotEngine } = window.MochiEngine;
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  for (const canvas of document.querySelectorAll("canvas[data-mochi]")) {
    const cssSize = Number(canvas.dataset.size) || 48;
    canvas.width = Math.round(cssSize * pixelRatio);
    canvas.height = Math.round(cssSize * pixelRatio);
    canvas.style.width = `${cssSize}px`;
    canvas.style.height = `${cssSize}px`;
    const engine = new BotEngine();
    engine.setState(canvas.dataset.mochi, true);
    mochis.push({ engine, canvas, context: canvas.getContext("2d"), isVisible: true });
  }
};

const drawStill = () => {
  for (const mochi of mochis) {
    mochi.engine.update(0.6);
    mochi.context.clearRect(0, 0, mochi.canvas.width, mochi.canvas.height);
    mochi.engine.draw(mochi.context, mochi.canvas.width, mochi.canvas.height);
  }
};

const animate = () => {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const mochi = mochis.find((candidate) => candidate.canvas === entry.target);
      if (mochi) mochi.isVisible = entry.isIntersecting;
    }
  });
  for (const mochi of mochis) observer.observe(mochi.canvas);
  let lastTime = performance.now();
  const frame = (now) => {
    const deltaSeconds = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (reducedMotion.matches) {
      requestAnimationFrame(frame);
      return;
    }
    for (const mochi of mochis) {
      if (!mochi.isVisible) continue;
      mochi.engine.update(deltaSeconds);
      mochi.context.clearRect(0, 0, mochi.canvas.width, mochi.canvas.height);
      mochi.engine.draw(mochi.context, mochi.canvas.width, mochi.canvas.height);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

const setupCopyButtons = () => {
  const toast = document.querySelector(".copied");
  let hideTimer = 0;
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        toast.querySelector("span").textContent = `Copiado: ${button.dataset.copy}`;
      } catch {
        toast.querySelector("span").textContent = "No se pudo copiar. Selecciónalo y cópialo a mano.";
      }
      toast.dataset.on = "true";
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => (toast.dataset.on = "false"), 1800);
    });
  }
};

// Hero background: cherry-blossom branches drawn in ASCII that drift and twinkle slowly (still with reduced motion).
const ASCII_RAMP = ".·:+*✿❀#";
const BRANCHES = [[0.95, 0.2, 0.2], [0.03, 0.45, 0.15], [0.86, 0.66, 0.16]];
const INK = { blossom: "#f0648f", speck: "#3b2a33" };
const FRAME_MS = 70;
const hash = (x, y) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
const valueNoise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => valueNoise(x, y) * 0.55 + valueNoise(x * 2.3, y * 2.3) * 0.3 + valueNoise(x * 5.1, y * 5.1) * 0.15;

const ascii = { canvas: null, context: null, width: 0, height: 0, isVisible: true, bloomStart: -Infinity, ripples: [] };
// On load the blossoms open outward from each branch: a cell shows up when the bloom reaches it and climbs the ramp
// (. · : + * ✿) to its own character. BLOOM_FRAME_MS runs it smoother than the slow idle drift.
const BLOOM_MS = 2200;
const BLOOM_FRAME_MS = 33;
const CELL_GROW_MS = 380;
// A click in the hero sends a ring of blossoms out from the pointer; it widens and fades over RIPPLE_MS.
const RIPPLE_MS = 1600;
const RIPPLE_SPEED = 0.55; // px per ms
const RIPPLE_WIDTH = 38;

const sizeAscii = () => {
  const { canvas } = ascii;
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  ascii.width = canvas.clientWidth;
  ascii.height = canvas.clientHeight;
  canvas.width = ascii.width * pixelRatio;
  canvas.height = ascii.height * pixelRatio;
  ascii.context = canvas.getContext("2d");
  ascii.context.scale(pixelRatio, pixelRatio);
  ascii.context.font = '500 13px "Geist Mono", ui-monospace, monospace';
  ascii.context.textBaseline = "top";
};

const drawAscii = (time) => {
  const { context, width, height } = ascii;
  const cellWidth = 9, cellHeight = 14;
  const drift = time * 0.00004;
  context.clearRect(0, 0, width, height);
  for (let y = 0; y < height; y += cellHeight) {
    for (let x = 0; x < width; x += cellWidth) {
      const nx = x / width, ny = y / height;
      const branch = BRANCHES.reduce((sum, [bx, by, r]) => sum + Math.exp(-((nx - bx) ** 2 + ((ny - by) * (height / width)) ** 2) / (r * r)), 0);
      const seed = hash(x * 0.37, y * 0.71);
      const pulse = Math.sin(time * 0.0012 + seed * 6.283) * 0.08;
      let value = fbm(x * 0.02 + drift * 40, y * 0.02 - drift * 18) * 1.1 + branch * 0.72 - 1.02 + pulse;
      for (const ripple of ascii.ripples) {
        const age = time - ripple.start;
        const ring = (Math.hypot(x - ripple.x, y - ripple.y) - age * RIPPLE_SPEED) / RIPPLE_WIDTH;
        value += Math.exp(-ring * ring) * (1 - age / RIPPLE_MS) * 0.55;
      }
      if (value <= 0) continue;
      const sinceBloom = time - ascii.bloomStart;
      if (sinceBloom < BLOOM_MS) {
        const reach = Math.min(...BRANCHES.map(([bx, by]) => Math.hypot(nx - bx, (ny - by) * (height / width))));
        const grown = (sinceBloom - reach * 1500 - seed * 260) / CELL_GROW_MS;
        if (grown <= 0) continue;
        value *= Math.min(1, grown);
      }
      const isSpeck = seed < 0.14;
      context.fillStyle = isSpeck ? INK.speck : INK.blossom;
      context.globalAlpha = isSpeck ? 0.85 : Math.min(1, 0.45 + value * 1.6);
      context.fillText(ASCII_RAMP[Math.min(ASCII_RAMP.length - 1, Math.floor(value * 2.4 * ASCII_RAMP.length))], x, y);
    }
  }
};

const setupAscii = () => {
  ascii.canvas = document.querySelector(".ascii");
  if (!ascii.canvas) return;
  sizeAscii();
  if (!reducedMotion.matches) ascii.bloomStart = performance.now();
  drawAscii(performance.now());
  new IntersectionObserver(([entry]) => (ascii.isVisible = entry.isIntersecting)).observe(ascii.canvas);
  let lastWidth = window.innerWidth;
  let timer = 0;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(timer);
    timer = setTimeout(() => {
      sizeAscii();
      drawAscii(performance.now());
    }, 150);
  });
  let lastFrame = 0;
  const frame = (now) => {
    ascii.ripples = ascii.ripples.filter((ripple) => now - ripple.start < RIPPLE_MS);
    const frameMs = now - ascii.bloomStart < BLOOM_MS || ascii.ripples.length ? BLOOM_FRAME_MS : FRAME_MS;
    if (ascii.isVisible && !reducedMotion.matches && now - lastFrame >= frameMs) {
      lastFrame = now;
      drawAscii(now);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.fonts?.ready.then(() => drawAscii(performance.now()));
  ascii.canvas.parentElement.addEventListener("pointerdown", (event) => {
    if (reducedMotion.matches || event.target.closest("a, button")) return;
    const rect = ascii.canvas.getBoundingClientRect();
    ascii.ripples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, start: performance.now() });
  });
};

// The thin bars of the "Automático" card.
const drawBars = () => {
  let index = 0;
  for (const group of document.querySelectorAll("[data-bars]")) {
    for (let n = 0; n < Number(group.dataset.bars); n++) {
      index += 1;
      const bar = document.createElement("i");
      bar.style.height = `${46 + ((index * 37) % 44)}%`;
      group.append(bar);
    }
  }
};

// The featured download follows the visitor's system; its card in the grid is marked as theirs.
const DOWNLOADS_BY_OS = {
  windows: { logo: "os-windows", name: "Windows 10 y 11", meta: "Versión 0.1.0 · 106 MB · instalador .exe, sin WSL", cta: "Descargar para Windows", href: "/downloads/workspaces-setup-0.1.0.exe" },
  mac: { logo: "os-apple", name: "macOS · Apple Silicon", meta: "Versión 0.2.5 · 108 MB · .dmg · con Intel, mira abajo", cta: "Descargar para Mac", href: "/downloads/workspaces-lens-0.2.5-mac-arm64.dmg" },
  linux: { logo: "os-linux", name: "Linux · Debian y Ubuntu", meta: "Versión 0.2.5 · 87 MB · .deb · también hay AppImage", cta: "Descargar para Linux", href: "/downloads/workspaces-lens_0.2.5_amd64.deb" },
};

const detectOs = () => {
  const platform = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent).toLowerCase();
  if (platform.includes("mac")) return "mac";
  if (platform.includes("linux") && !/android/.test(navigator.userAgent.toLowerCase())) return "linux";
  return "windows";
};

const setupFeaturedDownload = () => {
  const featured = document.querySelector("[data-featured]");
  if (!featured) return;
  const os = detectOs();
  const download = DOWNLOADS_BY_OS[os];
  featured.querySelector("[data-featured-logo] use").setAttribute("href", `#${download.logo}`);
  featured.querySelector("[data-featured-name]").textContent = download.name;
  featured.querySelector("[data-featured-meta]").textContent = download.meta;
  featured.querySelector("[data-featured-cta]").textContent = download.cta;
  featured.querySelector("[data-featured-link]").setAttribute("href", download.href);
  document.querySelector(`.os-card[data-os="${os}"]`)?.classList.add("is-yours");
};

setupMochis();
drawStill();
animate();
reducedMotion.addEventListener("change", drawStill);
setupCopyButtons();
// El dial del pie se traza una sola vez, cuando entra en pantalla.
function setupDial() {
  const dial = document.querySelector(".dial");
  if (!dial) return;
  if (!("IntersectionObserver" in window)) return dial.classList.add("is-drawn");
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    dial.classList.add("is-drawn");
    io.disconnect();
  }, { threshold: 0.35 });
  io.observe(dial);
}

// Cards rise in when scrolled to, staggered within their group. Whatever is already on screen at load stays put,
// so nothing visible ever blinks out.
const REVEAL_SELECTOR = ".feature, .extras > div, .featured, .os-card, .steps > li, .card.app, .sync";
function setupReveal() {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-in");
      io.unobserve(entry.target);
    }
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  const siblingIndex = new Map();
  for (const element of document.querySelectorAll(REVEAL_SELECTOR)) {
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    const index = siblingIndex.get(element.parentElement) ?? 0;
    siblingIndex.set(element.parentElement, index + 1);
    element.style.setProperty("--i", String(index));
    element.classList.add("reveal");
    io.observe(element);
  }
}

setupAscii();
drawBars();
setupFeaturedDownload();
setupDial();
setupReveal();
