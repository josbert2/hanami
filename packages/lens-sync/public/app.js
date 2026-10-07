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

setupMochis();
drawStill();
animate();
reducedMotion.addEventListener("change", drawStill);
setupCopyButtons();
