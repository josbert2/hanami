// The capture editor: the screenshot at its real resolution with shapes on top (arrow, line, rectangle, ellipse, pen,
// highlighter, text, step numbers and a pixelated cover for private data). Shapes are kept as objects, so undo and redo
// are just moving them between two lists, and the PNG is drawn again at full size when copying or saving.
"use strict";

const COLORS = [
  { value: "#f43f5e", label: "Rojo" },
  { value: "#f472b6", label: "Rosa" },
  { value: "#facc15", label: "Amarillo" },
  { value: "#22c55e", label: "Verde" },
  { value: "#3b82f6", label: "Azul" },
  { value: "#ffffff", label: "Blanco" },
  { value: "#111111", label: "Negro" },
];
const STROKE_WIDTHS = [3, 6, 10];
const TEXT_SIZES = [22, 32, 46];
const NUMBER_RADII = [14, 18, 24];
const HIGHLIGHT_ALPHA = 0.35;
const HIGHLIGHT_FACTOR = 4;
const BLUR_BLOCK_PX = 12;
const MIN_SHAPE_PX = 3;
const SNAP_ANGLE = Math.PI / 4;
const STATUS_MS = 1800;
const TOOL_KEYS = { a: "arrow", l: "line", r: "rect", e: "ellipse", p: "pen", h: "highlighter", t: "text", n: "number", b: "blur" };

const canvas = document.getElementById("canvas");
const context = canvas.getContext("2d");
const textInput = document.getElementById("text-input");
const statusLine = document.getElementById("status");

const image = new Image();
const state = { tool: "arrow", color: COLORS[0].value, widthIndex: 1, shapes: [], undone: [], draft: null };

// ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const lineWidthOf = (shape) => STROKE_WIDTHS[shape.widthIndex] * (shape.tool === "highlighter" ? HIGHLIGHT_FACTOR : 1);

const drawArrow = (target, shape) => {
  const { x1, y1, x2, y2 } = shape;
  const width = lineWidthOf(shape);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = Math.max(12, width * 3.6);
  const baseX = x2 - Math.cos(angle) * head * 0.8;
  const baseY = y2 - Math.sin(angle) * head * 0.8;
  target.beginPath();
  target.moveTo(x1, y1);
  target.lineTo(baseX, baseY);
  target.stroke();
  target.beginPath();
  target.moveTo(x2, y2);
  target.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
  target.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
  target.closePath();
  target.fill();
};

// Private data under a mosaic: the region is shrunk and blown back up without smoothing.
const drawBlur = (target, shape) => {
  const x = Math.round(Math.min(shape.x1, shape.x2));
  const y = Math.round(Math.min(shape.y1, shape.y2));
  const width = Math.round(Math.abs(shape.x2 - shape.x1));
  const height = Math.round(Math.abs(shape.y2 - shape.y1));
  if (width < 1 || height < 1) return;
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.ceil(width / BLUR_BLOCK_PX));
  small.height = Math.max(1, Math.ceil(height / BLUR_BLOCK_PX));
  small.getContext("2d").drawImage(image, x, y, width, height, 0, 0, small.width, small.height);
  target.save();
  target.imageSmoothingEnabled = false;
  target.drawImage(small, 0, 0, small.width, small.height, x, y, width, height);
  target.restore();
};

const drawShape = (target, shape) => {
  target.save();
  target.strokeStyle = shape.color;
  target.fillStyle = shape.color;
  target.lineWidth = lineWidthOf(shape);
  target.lineCap = "round";
  target.lineJoin = "round";
  switch (shape.tool) {
    case "arrow":
      drawArrow(target, shape);
      break;
    case "line":
      target.beginPath();
      target.moveTo(shape.x1, shape.y1);
      target.lineTo(shape.x2, shape.y2);
      target.stroke();
      break;
    case "rect":
      target.beginPath();
      target.roundRect(Math.min(shape.x1, shape.x2), Math.min(shape.y1, shape.y2), Math.abs(shape.x2 - shape.x1), Math.abs(shape.y2 - shape.y1), 4);
      target.stroke();
      break;
    case "ellipse":
      target.beginPath();
      target.ellipse((shape.x1 + shape.x2) / 2, (shape.y1 + shape.y2) / 2, Math.abs(shape.x2 - shape.x1) / 2, Math.abs(shape.y2 - shape.y1) / 2, 0, 0, Math.PI * 2);
      target.stroke();
      break;
    case "pen":
    case "highlighter":
      if (shape.tool === "highlighter") {
        target.globalAlpha = HIGHLIGHT_ALPHA;
        target.lineCap = "butt";
        target.globalCompositeOperation = "multiply";
      }
      target.beginPath();
      shape.points.forEach(([x, y], index) => (index ? target.lineTo(x, y) : target.moveTo(x, y)));
      target.stroke();
      break;
    case "text": {
      const size = TEXT_SIZES[shape.widthIndex];
      target.font = `700 ${size}px Inter, system-ui, sans-serif`;
      target.textBaseline = "top";
      // A dark (or light) halo keeps the text readable on any background.
      target.lineWidth = Math.max(3, size / 7);
      target.strokeStyle = shape.color === "#111111" ? "rgba(255,255,255,.85)" : "rgba(0,0,0,.55)";
      shape.text.split("\n").forEach((line, index) => {
        target.strokeText(line, shape.x, shape.y + index * size * 1.2);
        target.fillText(line, shape.x, shape.y + index * size * 1.2);
      });
      break;
    }
    case "number": {
      const radius = NUMBER_RADII[shape.widthIndex];
      target.beginPath();
      target.arc(shape.x, shape.y, radius, 0, Math.PI * 2);
      target.fill();
      target.lineWidth = Math.max(2, radius / 6);
      target.strokeStyle = "#ffffff";
      target.stroke();
      target.fillStyle = shape.color === "#ffffff" || shape.color === "#facc15" ? "#111111" : "#ffffff";
      target.font = `800 ${Math.round(radius * 1.15)}px Inter, system-ui, sans-serif`;
      target.textAlign = "center";
      target.textBaseline = "middle";
      target.fillText(String(shape.number), shape.x, shape.y + radius * 0.06);
      break;
    }
    case "blur":
      drawBlur(target, shape);
      break;
  }
  target.restore();
};

const render = () => {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  for (const shape of state.shapes) drawShape(context, shape);
  if (state.draft) drawShape(context, state.draft);
};

// ── Pointer → image coordinates ─────────────────────────────────────────────────────────────────────────────────────
const toImage = (event) => {
  const box = canvas.getBoundingClientRect();
  return [((event.clientX - box.left) / box.width) * canvas.width, ((event.clientY - box.top) / box.height) * canvas.height];
};
// Shift keeps lines at 45° steps and boxes square.
const constrain = (shape, isShift) => {
  if (!isShift) return shape;
  const dx = shape.x2 - shape.x1;
  const dy = shape.y2 - shape.y1;
  if (shape.tool === "arrow" || shape.tool === "line") {
    const angle = Math.round(Math.atan2(dy, dx) / SNAP_ANGLE) * SNAP_ANGLE;
    const length = Math.hypot(dx, dy);
    return { ...shape, x2: shape.x1 + Math.cos(angle) * length, y2: shape.y1 + Math.sin(angle) * length };
  }
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { ...shape, x2: shape.x1 + Math.sign(dx || 1) * side, y2: shape.y1 + Math.sign(dy || 1) * side };
};

const commit = (shape) => {
  state.shapes.push(shape);
  state.undone = [];
  render();
};

const nextNumber = () => state.shapes.filter((shape) => shape.tool === "number").length + 1;

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  if (!textInput.hidden) return commitText();
  const [x, y] = toImage(event);
  const base = { tool: state.tool, color: state.color, widthIndex: state.widthIndex };
  if (state.tool === "text") return openText(event, x, y);
  if (state.tool === "number") return commit({ ...base, x, y, number: nextNumber() });
  canvas.setPointerCapture(event.pointerId);
  state.draft = state.tool === "pen" || state.tool === "highlighter" ? { ...base, points: [[x, y]] } : { ...base, x1: x, y1: y, x2: x, y2: y };
});
canvas.addEventListener("pointermove", (event) => {
  if (!state.draft) return;
  const [x, y] = toImage(event);
  if (state.draft.points) state.draft.points.push([x, y]);
  else state.draft = constrain({ ...state.draft, x2: x, y2: y }, event.shiftKey);
  render();
});
canvas.addEventListener("pointerup", () => {
  const draft = state.draft;
  state.draft = null;
  if (!draft) return;
  const isTiny = draft.points ? draft.points.length < 2 : Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < MIN_SHAPE_PX;
  if (isTiny) return render();
  commit(draft);
});

// ── Text ────────────────────────────────────────────────────────────────────────────────────────────────────────────
let textAt = null;
const openText = (event, x, y) => {
  const box = canvas.getBoundingClientRect();
  const scale = box.width / canvas.width;
  const size = TEXT_SIZES[state.widthIndex] * scale;
  textAt = { x, y, color: state.color, widthIndex: state.widthIndex };
  Object.assign(textInput.style, { left: `${event.clientX}px`, top: `${event.clientY - 52}px`, fontSize: `${size}px`, color: state.color, height: `${size * 1.3}px`, width: `${size * 2}px` });
  textInput.value = "";
  textInput.hidden = false;
  requestAnimationFrame(() => textInput.focus());
};
const commitText = () => {
  const text = textInput.value.trimEnd();
  textInput.hidden = true;
  if (text && textAt) commit({ tool: "text", ...textAt, text });
  textAt = null;
};
textInput.addEventListener("input", () => {
  const lines = textInput.value.split("\n");
  const size = parseFloat(textInput.style.fontSize);
  textInput.style.width = `${Math.max(2, ...lines.map((line) => line.length * 0.62 + 1)) * size}px`;
  textInput.style.height = `${lines.length * size * 1.25 + 4}px`;
});
textInput.addEventListener("keydown", (event) => {
  event.stopPropagation();
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    commitText();
  } else if (event.key === "Escape") {
    textInput.hidden = true;
    textAt = null;
  }
});
textInput.addEventListener("blur", () => !textInput.hidden && commitText());

// ── Toolbar ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const colorsGroup = document.querySelector(".colors");
// Built in code: the editor's CSP blocks style attributes written in HTML, not styles set from a script.
for (const color of COLORS) {
  const button = Object.assign(document.createElement("button"), { type: "button" });
  Object.assign(button.dataset, { color: color.value, tip: color.label });
  button.setAttribute("role", "radio");
  button.setAttribute("aria-label", color.label);
  const swatch = document.createElement("i");
  swatch.style.background = color.value;
  button.append(swatch);
  colorsGroup.append(button);
}

const syncToolbar = () => {
  for (const button of document.querySelectorAll("[data-tool]")) button.setAttribute("aria-pressed", String(button.dataset.tool === state.tool));
  for (const button of document.querySelectorAll("[data-color]")) button.setAttribute("aria-checked", String(button.dataset.color === state.color));
  for (const button of document.querySelectorAll("[data-width]")) {
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(Number(button.dataset.width) === state.widthIndex));
  }
  document.getElementById("undo").disabled = !state.shapes.length;
  document.getElementById("redo").disabled = !state.undone.length;
  canvas.style.cursor = state.tool === "text" ? "text" : "crosshair";
};

document.querySelector(".bar").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.tool) state.tool = button.dataset.tool;
  if (button.dataset.color) state.color = button.dataset.color;
  if (button.dataset.width) state.widthIndex = Number(button.dataset.width);
  syncToolbar();
});

const undo = () => {
  const shape = state.shapes.pop();
  if (shape) state.undone.push(shape);
  render();
  syncToolbar();
};
const redo = () => {
  const shape = state.undone.pop();
  if (shape) state.shapes.push(shape);
  render();
  syncToolbar();
};

// ── Output ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const exportPng = () => {
  commitText();
  const output = document.createElement("canvas");
  output.width = canvas.width;
  output.height = canvas.height;
  const target = output.getContext("2d");
  target.drawImage(image, 0, 0);
  for (const shape of state.shapes) drawShape(target, shape);
  return output.toDataURL("image/png");
};

let statusTimer = 0;
const say = (text) => {
  statusLine.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => (statusLine.textContent = ""), STATUS_MS);
};

const copy = async (thenClose = false) => {
  const result = await window.captureEditor.copy(exportPng());
  say(result?.ok ? "Copiada al portapapeles" : "No se pudo copiar");
  if (result?.ok && thenClose) window.captureEditor.close();
};
const save = async () => {
  const result = await window.captureEditor.save(exportPng());
  if (result?.ok) say(`Guardada en ${result.path}`);
};

document.getElementById("undo").addEventListener("click", undo);
document.getElementById("redo").addEventListener("click", redo);
document.getElementById("copy").addEventListener("click", () => void copy());
document.getElementById("save").addEventListener("click", () => void save());
document.getElementById("close").addEventListener("click", () => window.captureEditor.close());

document.addEventListener("keydown", (event) => {
  const isMod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (isMod && key === "z") {
    event.preventDefault();
    return event.shiftKey ? redo() : undo();
  }
  if (isMod && key === "y") {
    event.preventDefault();
    return redo();
  }
  if (isMod && key === "c") {
    event.preventDefault();
    return void copy();
  }
  if (isMod && key === "s") {
    event.preventDefault();
    return void save();
  }
  if (key === "enter") return void copy(true);
  if (key === "escape") return window.captureEditor.close();
  if (!isMod && TOOL_KEYS[key]) {
    state.tool = TOOL_KEYS[key];
    syncToolbar();
  }
});

// ── Start ───────────────────────────────────────────────────────────────────────────────────────────────────────────
window.captureEditor.image().then((dataUrl) => {
  image.onload = () => {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    render();
    syncToolbar();
  };
  image.src = dataUrl;
});
