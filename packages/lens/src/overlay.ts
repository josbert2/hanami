import { getLatestFiber } from "bippy";
import { compositeFromElement, componentChain, fiberName, hostElements, shortValue } from "./fiber-utils";
import {
  type MoveDrag,
  beginMove,
  cancelMove,
  dropTarget,
  editCount,
  exportCss,
  finishMove,
  resetAll,
  undo,
  updateMove,
} from "./move";
import { styles } from "./styles";
import {
  type SessionSummary,
  describeReason,
  endSession,
  getStats,
  liveSession,
  onRenders,
  startSession,
} from "./tracker";

type Mode = "off" | "inspect" | "move";

interface Flash {
  rect: DOMRect;
  born: number;
  count: number;
  name: string;
}

interface Point {
  x: number;
  y: number;
  t: number;
}

const FLASH_MS = 700;
const TRAIL_MS = 2500;
const MAX_TRAIL = 3000;

const esc = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);

const px = (value: number) => `${Math.round(value)}`;

const describeElement = (element: Element) => {
  const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join("");
  return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${classes}`;
};

const fpsClass = (fps: number) => (fps >= 55 ? "good" : fps >= 40 ? "mid" : "bad");

export const mountOverlay = () => {
  const host = document.createElement("div");
  host.id = "react-lens";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${styles}</style>
<div class="root">
  <canvas></canvas>
  <div class="hud" hidden></div>
  <aside class="panel" hidden>
    <div data-slot="header"></div>
    <div data-slot="live"></div>
    <div data-slot="summary"></div>
    <div data-slot="edits"></div>
  </aside>
  <div class="toolbar">
    <span class="brand">react<b>lens</b></span>
    <button data-act="inspect" aria-pressed="false" title="Inspeccionar (Alt+I)">Inspeccionar <kbd>⌥I</kbd></button>
    <button data-act="move" aria-pressed="false" title="Mover elementos (Alt+M)">Mover <kbd>⌥M</kbd></button>
    <span class="sep"></span>
    <button data-act="renders" aria-pressed="true" title="Destellos de render">Renders</button>
    <button data-act="trail" aria-pressed="true" title="Trayectoria del elemento">Trayectoria</button>
    <span class="sep"></span>
    <span class="counter">0 renders</span>
  </div>
  <div class="toast"></div>
</div>`;
  document.documentElement.appendChild(host);

  const $ = <T extends Element>(selector: string) => shadow.querySelector(selector) as T;
  const canvas = $<HTMLCanvasElement>("canvas");
  const ctx = canvas.getContext("2d")!;
  const hud = $<HTMLDivElement>(".hud");
  const panel = $<HTMLElement>(".panel");
  const toolbar = $<HTMLDivElement>(".toolbar");
  const counter = $<HTMLSpanElement>(".counter");
  const toastEl = $<HTMLDivElement>(".toast");
  const slots = {
    header: $<HTMLDivElement>('[data-slot="header"]'),
    live: $<HTMLDivElement>('[data-slot="live"]'),
    summary: $<HTMLDivElement>('[data-slot="summary"]'),
    edits: $<HTMLDivElement>('[data-slot="edits"]'),
  };

  let mode: Mode = "off";
  let showRenders = true;
  let showTrail = true;
  let pointer = { x: 0, y: 0 };
  let pointerDown = false;
  let suppressClick = false;
  let hovered: Element | null = null;
  let hoveredBox: { margin: number[]; border: number[]; padding: number[] } | null = null;
  let selected: Element | null = null;
  let autoTracked: Element | null = null;
  let candidates: Array<{ element: Element; rect: DOMRect }> = [];
  let trail: Point[] = [];
  let ghost: DOMRect | null = null;
  let ghostUntil = 0;
  let moveDrag: MoveDrag | null = null;
  let moveTarget: HTMLElement | null = null;
  let summary: SessionSummary | null = null;
  let totalRenders = 0;
  let frameDelta = 16.7;
  const flashes = new Map<Element, Flash>();

  const isOurs = (event: Event) => event.composedPath().includes(host);

  const elementAt = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => el !== host && el !== document.documentElement) ?? null;

  const toast = (message: string) => {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(() => toastEl.classList.remove("show"), 1600);
  };

  const setHtml = (el: Element, html: string) => {
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  // ---------- canvas ----------

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener("resize", resize);

  const label = (text: string, x: number, y: number, color: string) => {
    ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
    const width = ctx.measureText(text).width + 10;
    const top = y - 18 < 0 ? y + 2 : y - 18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, top, width, 16, 4);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x + 5, top + 12);
  };

  const flashColor = (count: number, alpha: number) => {
    const heat = Math.min(count / 8, 1);
    const r = Math.round(142 + (240 - 142) * heat);
    const g = Math.round(97 + (68 - 97) * heat);
    const b = Math.round(227 + (56 - 227) * heat);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const drawFlashes = (now: number) => {
    // Etiquetas sólo en los más calientes: en una lista, una por fila es puro ruido.
    const hottest = [...flashes.values()]
      .filter((flash) => flash.count > 2 && now - flash.born < FLASH_MS * 0.6)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    const labelled = new Set<string>();
    for (const [element, flash] of flashes) {
      const age = now - flash.born;
      if (age > FLASH_MS) {
        flashes.delete(element);
        continue;
      }
      const alpha = 1 - age / FLASH_MS;
      const { left, top, width, height } = flash.rect;
      ctx.fillStyle = flashColor(flash.count, alpha * 0.08);
      ctx.fillRect(left, top, width, height);
      ctx.strokeStyle = flashColor(flash.count, alpha);
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);
      if (hottest.includes(flash) && !labelled.has(flash.name)) {
        labelled.add(flash.name);
        label(`${flash.name} ×${flash.count}`, left, top, flashColor(flash.count, alpha));
      }
    }
  };

  const readBox = (element: Element) => {
    const style = getComputedStyle(element);
    const sides = (prefix: string, suffix = "") =>
      ["top", "right", "bottom", "left"].map((side) => Number.parseFloat(style.getPropertyValue(`${prefix}-${side}${suffix}`)) || 0);
    return { margin: sides("margin"), border: sides("border", "-width"), padding: sides("padding") };
  };

  // Rectángulo con un hueco interior: pinta sólo el anillo entre `outer` e `inner`.
  const ring = (outer: number[], inner: number[], color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(outer[0], outer[1], outer[2], outer[3]);
    ctx.rect(inner[0] + inner[2], inner[1], -inner[2], inner[3]);
    ctx.fill();
  };

  const inset = (box: number[], [t, r, b, l]: number[]) => [box[0] + l, box[1] + t, box[2] - l - r, box[3] - t - b];

  const drawBoxModel = (element: Element) => {
    if (!hoveredBox) return;
    const rect = element.getBoundingClientRect();
    const [mt, mr, mb, ml] = hoveredBox.margin;
    const marginBox = [rect.left - ml, rect.top - mt, rect.width + ml + mr, rect.height + mt + mb];
    const borderBox = [rect.left, rect.top, rect.width, rect.height];
    const paddingBox = inset(borderBox, hoveredBox.border);
    const contentBox = inset(paddingBox, hoveredBox.padding);
    ring(marginBox, borderBox, "rgba(246, 178, 107, .35)");
    ring(borderBox, paddingBox, "rgba(255, 229, 153, .45)");
    ring(paddingBox, contentBox, "rgba(147, 196, 125, .4)");
    ctx.fillStyle = "rgba(111, 168, 220, .35)";
    ctx.fillRect(contentBox[0], contentBox[1], contentBox[2], contentBox[3]);
    const fiber = compositeFromElement(element);
    const name = fiber ? `<${fiberName(fiber)}> ` : "";
    label(`${name}${describeElement(element)}  ${px(rect.width)}×${px(rect.height)}`, rect.left, rect.top, "#8e61e3");
  };

  const drawSelected = () => {
    if (!selected?.isConnected) return;
    const rect = selected.getBoundingClientRect();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#8e61e3";
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
  };

  const drawMove = () => {
    if (!moveDrag) return;
    const rect = moveDrag.element.getBoundingClientRect();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#3ecf8e";
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
    const dx = pointer.x - moveDrag.startX + moveDrag.baseX;
    const dy = pointer.y - moveDrag.startY + moveDrag.baseY;
    label(`translate ${px(dx)}, ${px(dy)}`, rect.left, rect.top, "#1f9d6b");
    if (moveTarget) {
      const target = moveTarget.getBoundingClientRect();
      ctx.strokeStyle = "#3ecf8e";
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(target.left, target.top, target.width, target.height);
      ctx.setLineDash([]);
      label("soltar aquí para reordenar", target.left, target.bottom + 20, "#1f9d6b");
    }
  };

  const tracked = () => selected ?? autoTracked;

  const trackMotion = (now: number) => {
    // Durante un drag sin selección, sigue al primer ancestro del objetivo que se mueva.
    if (pointerDown && !selected && !autoTracked) {
      for (const candidate of candidates) {
        const rect = candidate.element.getBoundingClientRect();
        if (Math.abs(rect.left - candidate.rect.left) + Math.abs(rect.top - candidate.rect.top) > 3) {
          autoTracked = candidate.element;
          ghost = candidate.rect;
          trail = [{ x: ghost.left + ghost.width / 2, y: ghost.top + ghost.height / 2, t: now }];
          break;
        }
      }
    }
    const target = tracked();
    if (!target?.isConnected) return;
    const rect = target.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const last = trail.at(-1);
    if (!last || Math.hypot(x - last.x, y - last.y) > 0.5) trail.push({ x, y, t: now });
    if (!pointerDown) trail = trail.filter((point) => now - point.t < TRAIL_MS);
    if (trail.length > MAX_TRAIL) trail.splice(0, trail.length - MAX_TRAIL);
  };

  const velocity = () => {
    const now = performance.now();
    const recent = trail.filter((point) => now - point.t < 120);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const last = recent.at(-1)!;
    const dt = Math.max(now - first.t, 16);
    return (Math.hypot(last.x - first.x, last.y - first.y) / dt) * 1000;
  };

  const drawTrail = (now: number) => {
    if (trail.length > 1) {
      ctx.setLineDash([]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 1; i < trail.length; i++) {
        const age = pointerDown ? 0 : now - trail[i].t;
        const alpha = Math.max(0, 1 - age / TRAIL_MS) * (0.35 + (0.65 * i) / trail.length);
        ctx.strokeStyle = `rgba(62, 207, 142, ${alpha})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
        if (i % 6 === 0) {
          ctx.fillStyle = `rgba(62, 207, 142, ${alpha})`;
          ctx.beginPath();
          ctx.arc(trail[i].x, trail[i].y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const head = trail.at(-1)!;
      ctx.fillStyle = "#3ecf8e";
      ctx.beginPath();
      ctx.arc(head.x, head.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ghost && (pointerDown || now < ghostUntil)) {
      const target = tracked();
      ctx.strokeStyle = "rgba(142, 97, 227, .9)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(ghost.left + 0.5, ghost.top + 0.5, ghost.width, ghost.height);
      if (target?.isConnected) {
        const rect = target.getBoundingClientRect();
        const dx = rect.left - ghost.left;
        const dy = rect.top - ghost.top;
        ctx.beginPath();
        ctx.moveTo(ghost.left + ghost.width / 2, ghost.top + ghost.height / 2);
        ctx.lineTo(rect.left + rect.width / 2, rect.top + rect.height / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        label(`Δ ${px(dx)}, ${px(dy)} px`, ghost.left, ghost.top, "#6d45c4");
      }
      ctx.setLineDash([]);
    }
  };

  const updateHud = () => {
    const live = liveSession();
    if (!live || live.elapsed < 80) {
      hud.hidden = true;
      return;
    }
    const fps = Math.min(60, 1000 / frameDelta);
    const target = tracked();
    const fiber = target ? compositeFromElement(target) : null;
    const who = fiber ? `&lt;${esc(fiberName(fiber))}&gt; ` : "";
    hud.hidden = false;
    hud.innerHTML = `${who}${px(velocity())} px/s · <span class="${fpsClass(fps)}">${px(fps)} fps</span> · ${live.renders} renders`;
    hud.style.left = `${Math.min(pointer.x + 18, innerWidth - hud.offsetWidth - 8)}px`;
    hud.style.top = `${Math.min(pointer.y + 18, innerHeight - 30)}px`;
  };

  let lastFrame = performance.now();
  let lastPanel = 0;
  const frame = (now: number) => {
    frameDelta = frameDelta * 0.85 + (now - lastFrame) * 0.15;
    lastFrame = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (showRenders) drawFlashes(now);
    if (mode !== "off" && hovered && !moveDrag) drawBoxModel(hovered);
    drawMove();
    if (mode !== "move") {
      trackMotion(now);
      if (showTrail) drawTrail(now);
    }
    drawSelected();
    updateHud();
    if (now - lastPanel > 200) {
      lastPanel = now;
      counter.textContent = `${totalRenders.toLocaleString()} renders`;
      renderLive();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // ---------- panel ----------

  const updatePanelVisibility = () => {
    panel.hidden = !selected && !summary && !editCount();
  };

  const renderHeader = () => {
    if (!selected) {
      setHtml(slots.header, "");
      return;
    }
    const fiber = compositeFromElement(selected);
    const chain = componentChain(fiber, 5);
    setHtml(
      slots.header,
      `<header>
        <div class="title">
          <h2>${esc(chain[0] ? `<${chain[0]}>` : describeElement(selected))}</h2>
          <div class="chain">${esc(describeElement(selected))}${chain.length > 1 ? ` · en ${esc(chain.slice(1).join(" › "))}` : ""}</div>
        </div>
        <button data-act="parent" title="Seleccionar el elemento padre">↑ padre</button>
        <button data-act="deselect" title="Quitar selección (Esc)">✕</button>
      </header>`,
    );
  };

  const renderLive = () => {
    if (!selected?.isConnected) {
      setHtml(slots.live, "");
      return;
    }
    const base = compositeFromElement(selected);
    const fiber = base ? getLatestFiber(base) : null;
    const stats = fiber ? getStats(fiber) : undefined;
    const rect = selected.getBoundingClientRect();
    const style = getComputedStyle(selected);
    const ago = stats?.lastAt ? (performance.now() - stats.lastAt) / 1000 : null;
    const props = fiber?.memoizedProps ? Object.entries(fiber.memoizedProps).filter(([key]) => key !== "children") : [];
    const motion = ["transform", "translate", "transition", "will-change", "position", "display", "z-index"]
      .map((name) => [name, style.getPropertyValue(name)] as const)
      .filter(([, value]) => value && value !== "none" && value !== "auto" && value !== "all 0s ease 0s");

    setHtml(
      slots.live,
      `<section>
        <h3>Renders</h3>
        <div class="big">
          <div><strong>${stats?.count ?? 0}</strong><span>total</span></div>
          <div><strong>${ago === null ? "—" : ago < 1 ? "ahora" : `${ago.toFixed(0)}s`}</strong><span>último</span></div>
        </div>
        ${stats?.last ? `<div class="reason">por ${esc(describeReason(stats.last))}</div>` : `<div class="hint">Sin renders registrados desde que abriste la página.</div>`}
      </section>
      <section>
        <h3>Movimiento</h3>
        <dl class="grid">
          <dt>posición</dt><dd>${px(rect.left)}, ${px(rect.top)}</dd>
          <dt>tamaño</dt><dd>${px(rect.width)} × ${px(rect.height)}</dd>
          <dt>velocidad</dt><dd>${px(velocity())} px/s</dd>
          ${ghost ? `<dt>desde el inicio</dt><dd>Δ ${px(rect.left - ghost.left)}, ${px(rect.top - ghost.top)}</dd>` : ""}
          ${motion.map(([name, value]) => `<dt>${name}</dt><dd>${esc(value)}</dd>`).join("")}
        </dl>
      </section>
      ${
        props.length
          ? `<section><h3>Props</h3><dl class="grid">${props
              .slice(0, 14)
              .map(([key, value]) => `<dt>${esc(key)}</dt><dd>${esc(shortValue(value))}</dd>`)
              .join("")}</dl></section>`
          : ""
      }`,
    );
  };

  const renderSummary = () => {
    if (!summary) {
      setHtml(slots.summary, "");
      return;
    }
    const cascade = summary.top.find((entry) => entry.reasons.includes("padre") && entry.count > 20);
    setHtml(
      slots.summary,
      `<section>
        <h3>Última interacción</h3>
        <div class="big">
          <div><strong>${(summary.duration / 1000).toFixed(1)}s</strong><span>duración</span></div>
          <div><strong>${summary.renders}</strong><span>renders</span></div>
          <div><strong class="${fpsClass(summary.fpsMin)}">${px(summary.fpsMin)}</strong><span>fps mín</span></div>
          <div><strong class="${fpsClass(summary.fpsAvg)}">${px(summary.fpsAvg)}</strong><span>fps prom</span></div>
        </div>
        <div class="hint" style="margin-bottom:8px">${summary.commits} commits · ${summary.longFrames} frames &gt; 50ms</div>
        ${
          summary.top.length
            ? `<ul class="top">${summary.top
                .map((entry) => `<li><span>&lt;${esc(entry.name)}&gt;</span><b>×${entry.count}</b><small>${esc(entry.reasons)}</small></li>`)
                .join("")}</ul>`
            : `<div class="hint">No hubo renders de React durante la interacción.</div>`
        }
        ${cascade ? `<div class="tip">&lt;${esc(cascade.name)}&gt; se re-renderizó ${cascade.count} veces sólo porque renderizó su padre. Envolverlo en <b>memo()</b> probablemente lo evita.</div>` : ""}
      </section>`,
    );
  };

  const renderEdits = () => {
    const count = editCount();
    setHtml(
      slots.edits,
      count
        ? `<section>
            <h3>Cambios de layout (${count})</h3>
            <div class="row">
              <button data-act="undo">Deshacer</button>
              <button data-act="copy">Copiar CSS</button>
              <button data-act="reset">Restablecer</button>
            </div>
          </section>`
        : "",
    );
    updatePanelVisibility();
  };

  const select = (element: Element | null) => {
    selected = element;
    autoTracked = null;
    trail = [];
    ghost = null;
    renderHeader();
    renderLive();
    updatePanelVisibility();
  };

  // ---------- modos ----------

  const setMode = (next: Mode) => {
    mode = mode === next ? "off" : next;
    hovered = null;
    hoveredBox = null;
    for (const button of toolbar.querySelectorAll("button[data-act]")) {
      const act = (button as HTMLElement).dataset.act;
      if (act === "inspect" || act === "move") button.setAttribute("aria-pressed", String(act === mode));
    }
    document.documentElement.style.cursor = mode === "off" ? "" : mode === "move" ? "move" : "crosshair";
  };

  const setHovered = (element: Element | null) => {
    if (element === hovered) return;
    hovered = element;
    hoveredBox = element ? readBox(element) : null;
  };

  const act = (action: string | undefined) => {
    switch (action) {
      case "inspect":
      case "move":
        setMode(action);
        break;
      case "renders":
        showRenders = !showRenders;
        flashes.clear();
        break;
      case "trail":
        showTrail = !showTrail;
        break;
      case "parent":
        if (selected?.parentElement && selected.parentElement !== document.body) select(selected.parentElement);
        break;
      case "deselect":
        select(null);
        break;
      case "undo":
        if (!undo()) toast("Nada que deshacer");
        renderEdits();
        break;
      case "copy": {
        const css = exportCss();
        navigator.clipboard.writeText(css).then(
          () => toast("CSS copiado"),
          () => {
            console.info(css);
            toast("No se pudo copiar: quedó en la consola");
          },
        );
        break;
      }
      case "reset":
        resetAll();
        renderEdits();
        break;
    }
    for (const button of toolbar.querySelectorAll("button[data-act]")) {
      const name = (button as HTMLElement).dataset.act;
      if (name === "renders") button.setAttribute("aria-pressed", String(showRenders));
      if (name === "trail") button.setAttribute("aria-pressed", String(showTrail));
    }
  };

  shadow.addEventListener("click", (event) => {
    const button = (event.target as Element).closest("button[data-act]") as HTMLElement | null;
    if (button) act(button.dataset.act);
  });

  // ---------- eventos de la página ----------

  onRenders((renders) => {
    totalRenders += renders.length;
    if (!showRenders) return;
    const now = performance.now();
    for (const render of renders) {
      for (const element of hostElements(render.fiber)) {
        if (host.contains(element)) continue;
        const rect = element.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        const previous = flashes.get(element);
        const count = previous && now - previous.born < 1000 ? previous.count + 1 : 1;
        flashes.set(element, { rect, born: now, count, name: render.name });
      }
    }
  });

  addEventListener(
    "pointermove",
    (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (moveDrag) {
        updateMove(moveDrag, event.clientX, event.clientY);
        moveTarget = dropTarget(moveDrag, event.clientX, event.clientY, host);
        return;
      }
      if (mode !== "off" && !isOurs(event)) setHovered(elementAt(event.clientX, event.clientY));
    },
    true,
  );

  addEventListener(
    "pointerdown",
    (event) => {
      if (isOurs(event) || event.button !== 0) return;
      pointerDown = true;
      if (mode === "inspect") {
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressClick = true;
        select(hovered);
        setMode("off");
        return;
      }
      if (mode === "move") {
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressClick = true;
        if (hovered instanceof HTMLElement) {
          moveDrag = beginMove(hovered, event.clientX, event.clientY);
          select(hovered);
        }
        return;
      }
      suppressClick = false;
      const now = performance.now();
      if (selected?.isConnected) {
        ghost = selected.getBoundingClientRect();
        trail = [{ x: ghost.left + ghost.width / 2, y: ghost.top + ghost.height / 2, t: now }];
      } else {
        autoTracked = null;
        ghost = null;
        trail = [];
        candidates = [];
        let node = event.target instanceof Element ? event.target : null;
        while (node && node !== document.body && candidates.length < 6) {
          candidates.push({ element: node, rect: node.getBoundingClientRect() });
          node = node.parentElement;
        }
      }
      startSession();
    },
    true,
  );

  const release = (event: PointerEvent) => {
    if (!pointerDown) return;
    pointerDown = false;
    if (moveDrag) {
      event.stopImmediatePropagation();
      finishMove(moveDrag, moveTarget, event.clientX, event.clientY);
      moveDrag = null;
      moveTarget = null;
      renderEdits();
      return;
    }
    const result = endSession();
    // Un click sin movimiento ni renders no reemplaza el resumen anterior.
    if (result && (result.renders > 0 || result.duration > 250)) {
      summary = result;
      renderSummary();
      updatePanelVisibility();
    }
    ghostUntil = performance.now() + TRAIL_MS;
    candidates = [];
  };
  addEventListener("pointerup", release, true);
  addEventListener("pointercancel", release, true);

  // Mientras se inspecciona o se mueve, la página no debe recibir clicks.
  for (const type of ["click", "mousedown", "mouseup", "dblclick", "touchstart"]) {
    addEventListener(
      type,
      (event) => {
        if (isOurs(event)) return;
        if (mode !== "off" || suppressClick) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (type === "click") suppressClick = false;
        }
      },
      { capture: true, passive: false },
    );
  }

  addEventListener(
    "keydown",
    (event) => {
      if (event.altKey && event.code === "KeyI") {
        event.preventDefault();
        setMode("inspect");
      } else if (event.altKey && event.code === "KeyM") {
        event.preventDefault();
        setMode("move");
      } else if (event.key === "Escape") {
        if (moveDrag) {
          cancelMove(moveDrag);
          moveDrag = null;
          moveTarget = null;
        } else if (mode !== "off") setMode(mode);
        else select(null);
      } else if (event.key === "ArrowUp" && mode !== "off" && hovered?.parentElement) {
        event.preventDefault();
        setHovered(hovered.parentElement);
      } else if ((event.ctrlKey || event.metaKey) && event.key === "z" && mode === "move") {
        event.preventDefault();
        act("undo");
      }
    },
    true,
  );
};
