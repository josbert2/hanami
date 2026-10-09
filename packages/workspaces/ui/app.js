import { enhanceSelect } from "./picker.js";
import { initEdgeNotes } from "./edgenotes.js";
import { initNotesView } from "./notes-view.js";
import { initCopyView } from "./copy-view.js";
import { initPinnedAsk } from "./pinned-ask.js";
import { initAttachmentsView } from "./attachments-view.js";
import { initTabsView } from "./tabs.js";
import { initOffice } from "./office.js";
import { FEATURES } from "./features/data.js";
import { AVATAR_SIZE, EMOTIONS, EMOTION_LABELS, GEMS, GEM_NAMES, SHAPES, SHAPE_LABELS, colorStops, drawAgentAvatar, drawFace, outlineOf, paintAgentAvatars } from "./agent-avatar.js";
import "./tooltip.js";
import { createQuestionCard } from "./question-card.js";
import { createIslandMotion } from "./island-motion.js";
import { initOcio } from "./ocio/ocio.js";
import { MOCHI_3D_DEFAULTS, MOCHI_3D_MATERIALS, MOCHI_3D_MODES, MOCHI_3D_PALETTES, mountMochi3D } from "./afk-3d.js";
import { dismissNotification, keyedNoticeId, notify, setNoticeSink, setNotificationPreferences } from "./notify.js";
import { createKnowledgeCanvas } from "./knowledge.js";
import { initAgentDoc } from "./agent-doc.js";

// Lens Workspaces UI: talks to server.mjs over /api and its SSE stream; Mochi (Coucou's engine) shows each state.

const QUICK_ACTIONS = [
  { label: "Levantar servidores", prompt: "Levanta los servidores de desarrollo de este proyecto y dime las URLs." },
  { label: "Bajar cambios", prompt: "Baja los cambios del repo (git pull) y dime qué llegó." },
  { label: "Subir al repo", prompt: "Haz commit de los cambios con un buen mensaje y súbelos al repo." },
  { label: "Correr tests", prompt: "Corre los tests del proyecto y resume lo que falla." },
  { label: "¿Qué cambió?", prompt: "Resume los cambios sin commit que hay en el repo." },
];
const RUN_STATE_TO_MOCHI = { working: "working", approval: "approval", finished: "finished", error: "error", idle: "idle", rest: "sleeping" };
const STATE_COLORS = { working: "#22d3ee", approval: "#f5a524", finished: "#34d399", error: "#ff8d97", idle: "#6b7079", rest: "#6b7079" };
const STATE_LABELS = { working: "trabajando", approval: "espera tu permiso", finished: "listo", error: "con error", idle: "detenido", rest: "en calma" };
const SHORT_STATE_LABELS = { working: "trabajando", approval: "permiso", finished: "listo", error: "error", idle: "detenido" };
const FINISHED_VISIBLE_MS = 8000;
const MOCHI_MAX_STEP_SECONDS = 0.05;
const EFFORT_LABELS = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };

// Icons and one-line explanations for the pickers (lucide-style strokes).
const svgIcon = (path) => `<svg viewBox="0 0 24 24" width="15" height="15">${path}</svg>`;
const CLAUDE_MARK = svgIcon('<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"></path>');
const PICKER_DETAILS = {
  model: {
    "claude-opus-5-5": { icon: CLAUDE_MARK, description: "El más capaz, para trabajo difícil" },
    "claude-fable-5-1": { icon: CLAUDE_MARK },
    "claude-sonnet-5-5": { icon: CLAUDE_MARK, description: "Rápido y capaz para el día a día" },
    "claude-haiku-4-5": { icon: CLAUDE_MARK, description: "El más rápido y económico" },
  },
  effort: {
    low: { meter: 1, description: "Responde rápido, piensa poco" },
    medium: { meter: 2, description: "Equilibrio entre velocidad y cuidado" },
    high: { meter: 3, description: "Piensa más a fondo" },
    xhigh: { meter: 4, description: "Para tareas difíciles" },
    max: { meter: 5, description: "Todo el razonamiento posible" },
  },
  access: {
    ask: {
      icon: svgIcon('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>'),
      description: "Te pregunta antes de cada herramienta",
    },
    edits: { icon: svgIcon('<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>'), description: "Edita archivos solo; pregunta por comandos" },
    full: { icon: svgIcon('<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"></path>'), description: "Hace todo sin preguntar" },
    plan: { icon: svgIcon('<path d="M3 6h18M3 12h12M3 18h8"></path>'), description: "Solo lee y propone un plan" },
  },
};
// A golden crown for the one workspace that deserves it (Ajustes del workspace → Apariencia → Corona).
const CROWN_ICON = '<svg viewBox="0 0 24 24" class="crown-icon" aria-hidden="true"><defs><linearGradient id="crown-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset="1" stop-color="#f5a524"/></linearGradient></defs><path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 18H5Z" fill="url(#crown-gold)" stroke="#8a5a0b" stroke-width="1.2" stroke-linejoin="round"/><rect x="5" y="18.5" width="14" height="2.5" rx="1" fill="#f5a524" stroke="#8a5a0b" stroke-width="1"/><circle cx="12" cy="13.5" r="1.4" fill="#ff5a5f"/></svg>';
const GAUGE_ICON = svgIcon('<path d="m12 14 4-4"></path><path d="M3.34 19a10 10 0 1 1 17.32 0"></path>');
const pickerFor = (kind, title) => ({
  title,
  describe: (value) => {
    const detail = PICKER_DETAILS[kind][value] ?? {};
    return kind === "effort" ? { ...detail, icon: GAUGE_ICON, menuIcon: false } : detail;
  },
});

const byId = (id) => document.getElementById(id);
const escapeHtml = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const api = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Error ${response.status}`);
  return data;
};

const state = {
  config: null,
  workspaces: [],
  workspaceId: localStorage.getItem("lens-ws-current"),
  sessionId: null,
  viewKey: null,
  sessions: [],
  runs: new Map(),
  finishedRuns: new Map(),
  itemsByKey: new Map(),
  streamingByRun: new Map(),
  permissions: new Map(),
  attachments: [],
  agentation: { connected: false, pending: {} },
  queues: new Map(),
  usageByKey: new Map(),
  windowByModel: {},
};

// ── Attachments ─────────────────────────────────────────────────────────────

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ATTACHMENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

// Attachments: every file uploads to the server with its progress (a ring with the percentage); images also go
// to Claude as image blocks, the rest by path, so it opens them with Read.
const FILE_KINDS = [
  { kind: "pdf", pattern: /\.pdf$/i, color: "var(--red)" },
  { kind: "sheet", pattern: /\.(xlsx?|csv|numbers|ods)$/i, color: "var(--green)" },
  { kind: "slides", pattern: /\.(pptx?|key|odp)$/i, color: "#a78bfa" },
  { kind: "code", pattern: /\.(m?[jt]sx?|json|css|html|py|php|rb|go|rs|sql|sh|ya?ml|toml)$/i, color: "var(--cyan)" },
  { kind: "doc", pattern: /\.(docx?|md|txt|rtf|pages|odt)$/i, color: "var(--indigo-soft)" },
  { kind: "media", pattern: /\.(mp4|mov|webm|mkv|mp3|wav|m4a|ogg)$/i, color: "#f472b6" },
  { kind: "zip", pattern: /\.(zip|tar|gz|tgz|rar|7z)$/i, color: "var(--amber)" },
];
const fileKindOf = (name) => FILE_KINDS.find((candidate) => candidate.pattern.test(name)) ?? { kind: "file", color: "var(--dim)" };
const UPLOAD_RING = 2 * Math.PI * 9;

const pasteMarkup = (attachment) => {
  const previewLines = attachment.text.split("\n").filter((line) => line.trim()).slice(0, 4);
  const size = attachment.text.length >= 1000 ? `${(attachment.text.length / 1000).toFixed(1).replace(".", ",")} k caracteres` : `${attachment.text.length} caracteres`;
  return `<div class="attachment is-paste" data-attachment="${attachment.id}" title="${escapeHtml(attachment.text.slice(0, 400))}">
    <span class="paste-sheet" aria-hidden="true">${previewLines.map((line) => `<i>${escapeHtml(line.trim().slice(0, 60))}</i>`).join("")}</span>
    <span class="paste-info"><b>Texto pegado</b><small>${attachment.lines} ${attachment.lines === 1 ? "línea" : "líneas"} · ${size}</small></span>
    <button type="button" class="attachment-remove" data-remove-attachment="${attachment.id}" aria-label="Quitar texto pegado">×</button></div>`;
};

const referenceAttachmentMarkup = (attachment) => `<div class="attachment is-image is-reference" data-attachment="${attachment.id}" title="Referencia: ${escapeHtml(`${attachment.reference.app} · ${attachment.reference.title}`)}">
    <img src="${escapeHtml(attachment.reference.thumbUrl)}" alt="${escapeHtml(attachment.reference.app)}"><span class="reference-tag">${escapeHtml(attachment.reference.app)}</span>
    <button type="button" class="attachment-remove" data-remove-attachment="${attachment.id}" aria-label="Quitar referencia">×</button></div>`;

const quoteMarkup = (attachment) => `<div class="attachment is-paste is-quote" data-attachment="${attachment.id}" title="${escapeHtml(attachment.text.slice(0, 400))}">
    <span class="quote-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M7 7h4v4H8a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1ZM15 7h4v4h-3a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1Z"></path></svg></span>
    <span class="paste-info"><b>${escapeHtml(attachment.source?.label ?? "Cita")}</b><small>${escapeHtml(attachment.text.replace(/\s+/g, " ").slice(0, 60))}</small></span>
    <button type="button" class="attachment-remove" data-remove-attachment="${attachment.id}" aria-label="Quitar cita">×</button></div>`;

const attachmentMarkup = (attachment) => {
  if (attachment.isPaste) return pasteMarkup(attachment);
  if (attachment.isQuote) return quoteMarkup(attachment);
  if (attachment.isReference) return referenceAttachmentMarkup(attachment);
  const ring = attachment.status === "uploading"
    ? `<span class="attachment-progress" aria-label="Subiendo ${attachment.progress}%"><svg viewBox="0 0 22 22" width="22" height="22"><circle cx="11" cy="11" r="9" class="ring-track"></circle><circle cx="11" cy="11" r="9" class="ring-fill" style="stroke-dasharray: ${UPLOAD_RING}; stroke-dashoffset: ${UPLOAD_RING * (1 - attachment.progress / 100)}"></circle></svg><b>${attachment.progress}%</b></span>`
    : "";
  const remove = `<button type="button" class="attachment-remove" data-remove-attachment="${attachment.id}" aria-label="Quitar ${escapeHtml(attachment.name)}">×</button>`;
  const stateClass = attachment.status === "uploading" ? " is-uploading" : attachment.status === "error" ? " is-error" : "";
  if (attachment.isImage) {
    return `<div class="attachment is-image${stateClass}" data-attachment="${attachment.id}" title="${escapeHtml(attachment.name)}"><img src="${attachment.url}" alt="${escapeHtml(attachment.name)}">${ring}${remove}</div>`;
  }
  const { color } = fileKindOf(attachment.name);
  const extension = (attachment.name.split(".").pop() ?? "").slice(0, 4).toUpperCase();
  return `<div class="attachment is-file${stateClass}" data-attachment="${attachment.id}" title="${escapeHtml(attachment.name)}" style="--kind: ${color}">
    <span class="attachment-icon"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path><path d="M14 3v5h5"></path></svg>${extension ? `<i>${escapeHtml(extension)}</i>` : ""}</span>
    <span class="attachment-name">${escapeHtml(attachment.name)}</span>${ring}${remove}</div>`;
};

const renderAttachments = () => {
  if (document.getElementById("dev-pane")?.dataset.surface === "references") queueMicrotask(renderReferences);
  const container = byId("attachments");
  container.hidden = !state.attachments.length;
  container.innerHTML = state.attachments.map(attachmentMarkup).join("");
};
const updateAttachment = (attachment) => {
  const element = byId("attachments").querySelector(`[data-attachment="${attachment.id}"]`);
  if (element) element.outerHTML = attachmentMarkup(attachment);
};

const uploadAttachment = (attachment, file) => {
  const request = new XMLHttpRequest();
  request.open("POST", `/api/uploads?name=${encodeURIComponent(file.name || "archivo")}`);
  request.upload.onprogress = (event) => {
    if (!event.lengthComputable) return;
    const progress = Math.min(99, Math.round((event.loaded / event.total) * 100));
    if (progress === attachment.progress) return;
    attachment.progress = progress;
    updateAttachment(attachment);
  };
  request.onload = () => {
    if (request.status !== 200) {
      attachment.status = "error";
      updateAttachment(attachment);
      return;
    }
    attachment.path = JSON.parse(request.responseText).path;
    attachment.progress = 100;
    attachment.status = attachment.isImage && !attachment.data ? "reading" : "ready";
    updateAttachment(attachment);
  };
  request.onerror = () => {
    attachment.status = "error";
    updateAttachment(attachment);
  };
  request.send(file);
};

// `sources` maps a File to where it came from (a path on disk or the page URL), when the drop told us.
const addFiles = (files, sources = new Map()) => {
  for (const file of files) {
    if (ATTACHMENT_TYPES.has(file.type) && file.size > MAX_ATTACHMENT_BYTES) {
      compressImage(file)
        .then((smaller) => addFiles([smaller], new Map([[smaller, sources.get(file)]])))
        .catch(() => notify({ kind: "error", title: "No pude achicar la imagen", body: escapeHtml(file.name) }));
      continue;
    }
    const isImage = ATTACHMENT_TYPES.has(file.type) && file.size <= MAX_ATTACHMENT_BYTES;
    const attachment = {
      id: crypto.randomUUID(),
      name: file.name || "imagen",
      mediaType: file.type,
      isImage,
      url: isImage ? URL.createObjectURL(file) : "",
      data: null,
      progress: 0,
      status: "uploading",
      path: null,
      source: sources.get(file) ?? null,
    };
    state.attachments.push(attachment);
    if (isImage) {
      const reader = new FileReader();
      reader.onload = () => {
        attachment.data = String(reader.result).split(",")[1];
        if (attachment.status === "reading") {
          attachment.status = "ready";
          updateAttachment(attachment);
        }
      };
      reader.readAsDataURL(file);
    }
    uploadAttachment(attachment, file);
  }
  renderAttachments();
};

// A big paste goes into the attachments row as a card instead of flooding the composer; its text joins the message on send.
const PASTE_CARD_MIN_LINES = 8;
const PASTE_CARD_MIN_CHARS = 800;
const pastedTexts = () => state.attachments.filter((attachment) => attachment.isPaste).map((attachment) => attachment.text);

const isUploadingAttachments = () => state.attachments.some((attachment) => ["uploading", "reading"].includes(attachment.status));
const attachedImages = () =>
  state.attachments.filter((attachment) => attachment.isImage && attachment.data).map(({ mediaType, data }) => ({ mediaType, data }));
// Files that aren't sent as images travel by path, appended to the message.
// Chosen design references travel as their file paths and library ids, so Claude opens them before designing.
const referencesNote = () => {
  const references = state.attachments.filter((attachment) => attachment.isReference).map((attachment) => attachment.reference);
  return references.length
    ? `Referencias de diseño elegidas (pantallas reales; ábrelas con Read antes de diseñar, o con mcp__mobbin-pro__get_screen por id). Son inspiración, no para copiar:\n${references.map((reference) => `- #${reference.id} ${reference.app} · ${reference.title}: ${reference.path}`).join("\n")}`
    : "";
};
// Quotes picked with "Citar" go first, as markdown quotes, so the message reads "about this: …".
const quotedTexts = () =>
  state.attachments
    .filter((attachment) => attachment.isQuote)
    .map((attachment) =>
      attachment.source
        ? `De ${attachment.source.label.toLowerCase().startsWith("terminal") ? "la terminal" : `el ${attachment.source.label}`}:\n\`\`\`${attachment.source.fence}\n${attachment.text}\n\`\`\``
        : attachment.text.split("\n").map((line) => `> ${line}`).join("\n"),
    );
// @agent in the message: tell Claude to hand that part to the subagent (it has them all for this workspace).
const agentCallNote = (text) => {
  const called = agentLibrary.list.filter((agent) => agentAppliesHere(agent) && new RegExp(`(^|\\s)@${agent.id}(?![\\w-])`).test(text));
  return called.length
    ? called.map((agent) => `Delega lo que pido con @${agent.id} en el subagente "${agent.id}" (${agent.name}): usa la herramienta Agent con subagent_type "${agent.id}".`).join("\n")
    : "";
};
const withAttachedFiles = (typedText) => {
  const text = [...quotedTexts(), typedText.trim(), ...pastedTexts(), referencesNote(), agentCallNote(typedText), agentTriggerNote(typedText)].filter(Boolean).join("\n\n");
  const files = state.attachments.filter((attachment) => !attachment.isImage && attachment.path);
  // Where each dropped file came from, so Claude can go to the original (and its folder) instead of the copy.
  const origins = state.attachments.filter((attachment) => attachment.source && !attachment.isPaste);
  const withFiles = files.length ? `${text}\n\nArchivos adjuntos (ábrelos con Read):\n${files.map((attachment) => `- ${attachment.path}`).join("\n")}`.trim() : text;
  return origins.length
    ? `${withFiles}\n\nDe dónde vienen los adjuntos:\n${origins.map((attachment) => `- ${attachment.name} ← ${attachment.source}${attachment.path ? ` (copia: ${attachment.path})` : ""}`).join("\n")}`
    : withFiles;
};
// Sending waits for uploads: the attachments blink so it's clear why nothing went out yet.
const holdForUploads = () => {
  if (!isUploadingAttachments()) return false;
  const container = byId("attachments");
  container.classList.remove("is-waiting");
  void container.offsetWidth;
  container.classList.add("is-waiting");
  return true;
};

// ── Mochi ────────────────────────────────────────────────────────────────────

const mochiEngines = new WeakMap();
const hexToUnitRgb = (hex) => {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
};
// A workspace's Mochi: "classic" (Coucou's white), "workspace" (a soft tint of its color) or a hex.
const mixWithWhite = (hex, amount) => {
  const [r, g, b] = hexToUnitRgb(hex);
  const mix = (channel) => Math.round((channel + (1 - channel) * amount) * 255).toString(16).padStart(2, "0");
  return `#${mix(r)}${mix(g)}${mix(b)}`;
};
const mochiColorFor = (workspace) => {
  const choice = workspace?.mochiColor ?? "classic";
  if (choice === "classic") return "";
  if (choice === "workspace") return mixWithWhite(workspace.color, 0.45);
  return choice;
};
const mochiAttrs = (workspace) =>
  workspace ? ` data-mochi-color="${mochiColorFor(workspace)}" data-mochi-emote="${workspace.mochiEmote ?? ""}"` : "";
// The canvases (and which are on screen) are looked up twice a second, not every frame; a sleeping or idle
// Mochi is drawn at ~20 fps, an active one at full speed.
const MOCHI_SCAN_MS = 500;
const MOCHI_CALM_FRAME_MS = 50;
let mochiCanvases = [];
let lastMochiScan = 0;
const mochiLive = document.getElementsByClassName("mochi");
let mochiSeenCount = -1;
const paintMochis = (time) => {
  const library = window.MochiEngine;
  if (library) {
    // A live collection is free to read: a new or removed Mochi rescans right away, so none starts blank.
    if (time - lastMochiScan > MOCHI_SCAN_MS || mochiLive.length !== mochiSeenCount) {
      mochiSeenCount = mochiLive.length;
      lastMochiScan = time;
      mochiCanvases = [...document.querySelectorAll("canvas.mochi")].filter((canvas) => canvas.offsetParent || canvas.id === "island-mochi");
    }
    for (const canvas of mochiCanvases) {
      if (!canvas.isConnected) continue;
      let entry = mochiEngines.get(canvas);
      const calm = ["sleeping", "idle"].includes(library.BOT_STATES?.[canvas.dataset.mochi]?.lensBase ?? (canvas.dataset.mochi || "idle"));
      if (entry && calm && time - (entry.drawnAt ?? 0) < MOCHI_CALM_FRAME_MS) continue;
      const step = Math.min(MOCHI_MAX_STEP_SECONDS, (time - (entry?.drawnAt ?? time)) / 1000);
      const wanted = canvas.dataset.mochi || "idle";
      if (!entry) {
        entry = { engine: new library.BotEngine(), state: null };
        mochiEngines.set(canvas, entry);
      }
      if (entry.state !== wanted) {
        entry.engine.setState(wanted, entry.state === null);
        entry.state = wanted;
      }
      // Per-workspace Mochi: body color (hex) and a permanent mood.
      const color = canvas.dataset.mochiColor || "";
      if (entry.color !== color) {
        entry.color = color;
        entry.engine.bodyColor = color ? hexToUnitRgb(color) : null;
      }
      const emote = canvas.dataset.mochiEmote || "";
      if (entry.emote !== emote) {
        entry.emote = emote;
        entry.engine.setPermanentEmote(emote || null);
      }
      entry.drawnAt = time;
      entry.engine.update(step);
      const context = canvas.getContext("2d");
      context.clearRect(0, 0, canvas.width, canvas.height);
      entry.engine.draw(context, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(paintMochis);
};
requestAnimationFrame(paintMochis);

// Mochi talks: a comic bubble that pops in, types itself out and leaves.
const MOCHI_LINES = {
  idle: [
    "¿Le metemos a algo?",
    "Estoy listo cuando tú digas.",
    "Pídeme lo que sea… bueno, casi.",
    "¿Arreglamos algo hoy?",
    "Tip: escribe / para ver tus comandos.",
    "Tip: con @ mencionas un archivo.",
    "Me encanta cuando los tests pasan.",
    "Puedo leerme el repo en un ratito.",
    "¿Qué hay de nuevo en {ws}?",
    "{ws} y yo nos llevamos bien.",
  ],
  hover: ["¡Hola!", "¡Ey! ¿Qué tal?", "Aquí estoy.", "¿Me necesitas?"],
  happy: ["¡Qué bien que viniste!", "Hoy se siente productivo."],
  love: ["Te quiero, eh.", "Eres mi humano favorito."],
  wink: ["Lo tengo.", "Confía en mí."],
  proud: ["Soy bueno en esto.", "Modestia aparte…"],
  surprised: ["¡Oh!", "¿Viste eso?"],
  greet: ["¡Hola, hola!", "¡Bienvenido de vuelta!"],
  slap: ["¡Ay!", "¡Oye, para!", "Eso dolió…"],
  dizzy: ["Todo da vueltas…", "¿Quién apagó la gravedad?"],
};
const pickLine = (kind) => {
  const lines = MOCHI_LINES[kind] ?? MOCHI_LINES.idle;
  return lines[Math.floor(Math.random() * lines.length)].replace("{ws}", currentWorkspace()?.name ?? "este proyecto");
};
let bubbleTimer = 0;
let typeTimer = 0;
const mochiSay = (text, duration = 2600) => {
  const bubble = byId("hero-bubble");
  if (!bubble) return;
  clearTimeout(bubbleTimer);
  clearInterval(typeTimer);
  bubble.hidden = false;
  bubble.classList.remove("is-leaving");
  bubble.textContent = "";
  bubble.style.animation = "none";
  void bubble.offsetWidth;
  bubble.style.animation = "";
  let index = 0;
  typeTimer = setInterval(() => {
    bubble.textContent = text.slice(0, ++index);
    if (index >= text.length) clearInterval(typeTimer);
  }, 24);
  bubbleTimer = setTimeout(() => {
    bubble.classList.add("is-leaving");
    bubbleTimer = setTimeout(() => (bubble.hidden = true), 220);
  }, duration + text.length * 24);
};
byId("messages").addEventListener("mouseover", (event) => {
  const canvas = event.target.closest(".hero-mochi");
  if (!canvas || canvas.dataset.greeted === "true") return;
  canvas.dataset.greeted = "true";
  setTimeout(() => delete canvas.dataset.greeted, 8000);
  mochiSay(pickLine("hover"), 1800);
});

// Tapping the welcome Mochi annoys it; three quick taps and it gets dizzy (the Coucou slap).
byId("messages").addEventListener("click", (event) => {
  const canvas = event.target.closest(".hero-mochi");
  const engine = canvas && mochiEngines.get(canvas)?.engine;
  if (!engine || canvas.dataset.mochi === "dizzy") return;
  engine.onDizzy = () => {
    mochiSay(pickLine("dizzy"), 2200);
    canvas.dataset.mochi = "dizzy";
    canvas.closest(".hero-stage")?.classList.add("is-dizzy");
    setTimeout(() => {
      canvas.dataset.mochi = "idle";
      canvas.closest(".hero-stage")?.classList.remove("is-dizzy");
    }, 2600);
  };
  engine.slap();
  if (canvas.dataset.mochi !== "dizzy") mochiSay(pickLine("slap"), 1200);
});

// The welcome Mochi follows the pointer and every few seconds does something cute.
const HERO_MOVES = ["happy", "love", "wink", "proud", "surprised", "greet", "happy", "wink"];
const heroEngine = () => {
  const canvas = document.querySelector(".hero-mochi");
  return canvas && canvas.offsetParent ? mochiEngines.get(canvas)?.engine : null;
};
setInterval(() => {
  const engine = heroEngine();
  if (!engine || document.hidden) return;
  const move = HERO_MOVES[Math.floor(Math.random() * HERO_MOVES.length)];
  if (move === "greet") engine.greet?.();
  else engine.triggerEmote?.(move, 1.8);
  // About half the time it says something to go with it.
  if (Math.random() < 0.55) mochiSay(pickLine(Math.random() < 0.5 ? move : "idle"));
}, 5200);
// ── Charla de la barra lateral ──────────────────────────────────────────────────────────────────
// Cada tanto (al azar, entre 20 y 50 s) un Mochi dormido se despierta un ratito, mira al de al lado y le dice algo
// según lo que está haciendo el otro: al que trabaja lo alienta, al que espera permiso lo apura, al que se equivocó
// lo consuela. A veces el otro contesta. Uno por vez, nunca con la pestaña oculta ni con «reducir movimiento».
const SIDEBAR_CHAT = {
  working: ["¡Vamos, tú puedes!", "Sácalo, sácalo…", "Te veo con todo.", "Yo te cuido la espalda… desde acá.", "Eso compila seguro.", "Uf, cuánto teclea este.", "No te olvides de hacer commit.", "¿Necesitas una mano? Mañana, eh.", "Esa función se ve linda.", "Dale que ya casi."],
  approval: ["Te está esperando, eh.", "Dile que sí, dile que sí.", "Alguien tiene que darle permiso…", "Está mirando fijo, no lo dejes así."],
  question: ["Te hizo una pregunta, ¿viste?", "Contéstale, que se aburre.", "Está con la duda…"],
  error: ["Tranqui, a todos nos pasa.", "Respira y prueba de nuevo.", "Ese error no es tuyo, es del universo.", "Un café y sale."],
  finished: ["¡Bien ahí!", "Eso merece una siesta.", "Terminaste antes que yo… y yo duermo.", "¡Choca esos cinco!"],
  sleeping: ["Zzz… ¿estás despierto?", "Cinco minutitos más…", "Soñé con un merge sin conflictos.", "Psst… ¿tú también duermes?", "Shh, que nadie nos vea."],
};
const SIDEBAR_REPLY = {
  working: ["¡Gracias!", "Shh, estoy concentrado.", "Ya casi…", "Tú sigue durmiendo.", "Ok, ok, ya voy.", "Gracias, crack."],
  approval: ["¡Eso le digo yo!", "Sigo esperando…"],
  question: ["Es que no sé qué hacer…"],
  error: ["Gracias… lo intento de nuevo.", "Snif."],
  finished: ["¡Gracias! Me voy a dormir también.", "Hecho y derecho."],
  sleeping: ["Zzz…", "Mmm… cinco minutos…", "¿Eh? ¿Qué?"],
};
const sidebarChatKind = (state) => {
  if (!state || ["sleeping", "idle"].includes(state)) return "sleeping";
  if (/approval/.test(state)) return "approval";
  if (/question/.test(state)) return "question";
  if (/error|ratelimit/.test(state)) return "error";
  if (/finished|done/.test(state)) return "finished";
  return "working";
};
const randomOf = (list) => list[Math.floor(Math.random() * list.length)];
let sidebarChatBusy = false;
const sidebarBubble = (canvas, text, duration) =>
  new Promise((resolve) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return resolve();
    const bubble = document.createElement("div");
    bubble.className = "sidebar-chat-bubble";
    bubble.style.left = `${rect.right + 6}px`;
    bubble.style.top = `${rect.top + rect.height / 2}px`;
    document.body.append(bubble);
    let index = 0;
    const typing = setInterval(() => {
      bubble.textContent = text.slice(0, ++index);
      if (index >= text.length) clearInterval(typing);
    }, 26);
    setTimeout(() => {
      bubble.classList.add("is-leaving");
      setTimeout(() => (bubble.remove(), resolve()), 220);
    }, duration + text.length * 26);
  });
const sidebarChat = async () => {
  if (sidebarChatBusy || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches || appearance.sidebarChat === "off") return;
  const rows = [...document.querySelectorAll("#workspace-list .workspace-row")].filter((row) => row.offsetParent && row.querySelector("canvas.mochi"));
  const pairs = [];
  rows.forEach((row, index) => {
    const canvas = row.querySelector("canvas.mochi");
    if (canvas.dataset.mochi !== "sleeping") return;
    for (const neighbor of [rows[index - 1], rows[index + 1]]) {
      const other = neighbor?.querySelector("canvas.mochi");
      if (!other) continue;
      // Los que trabajan tienen el doble de chances: es lo más gracioso.
      const weight = sidebarChatKind(other.dataset.mochi) === "sleeping" ? 1 : 3;
      for (let i = 0; i < weight; i++) pairs.push([canvas, other, Math.sign(neighbor.getBoundingClientRect().top - row.getBoundingClientRect().top)]);
    }
  });
  if (!pairs.length) return;
  const [sleeper, other, direction] = randomOf(pairs);
  const kind = sidebarChatKind(other.dataset.mochi);
  sidebarChatBusy = true;
  // Se despierta, mira al vecino (arriba o abajo) y habla; después vuelve a dormir si nadie cambió su estado.
  sleeper.dataset.mochi = "idle";
  const engine = () => mochiEngines.get(sleeper)?.engine;
  setTimeout(() => {
    const e = engine();
    if (e) { e.lookX = 0.15; e.lookY = direction * 0.9; e.triggerEmote?.(kind === "error" ? "surprised" : kind === "finished" ? "happy" : "wink", 1.6); }
  }, 120);
  try {
    await sidebarBubble(sleeper, randomOf(SIDEBAR_CHAT[kind]), 1700);
    if (Math.random() < 0.6 && other.isConnected) {
      const otherEngine = mochiEngines.get(other)?.engine;
      if (otherEngine) { otherEngine.lookY = -direction * 0.9; otherEngine.triggerEmote?.(kind === "sleeping" ? "surprised" : "happy", 1.4); }
      await new Promise((resolve) => setTimeout(resolve, 250));
      await sidebarBubble(other, randomOf(SIDEBAR_REPLY[kind]), 1300);
    }
  } finally {
    if (sleeper.isConnected && sleeper.dataset.mochi === "idle") sleeper.dataset.mochi = "sleeping";
    const e = engine();
    if (e) { e.lookX = 0; e.lookY = 0; }
    sidebarChatBusy = false;
  }
};
const scheduleSidebarChat = () => setTimeout(() => void sidebarChat().finally(scheduleSidebarChat), 20000 + Math.random() * 30000);
scheduleSidebarChat();
window.__sidebarChat = sidebarChat; // para probarla desde la consola
document.addEventListener("pointermove", (event) => {
  const canvas = document.querySelector(".hero-mochi");
  const engine = heroEngine();
  if (!canvas || !engine) return;
  const rect = canvas.getBoundingClientRect();
  engine.lookX = Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / 500));
  engine.lookY = Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / 400));
});

// ── Markdown (small, escaped first) ─────────────────────────────────────────

// A local file Claude points to (file:///…/mockup.html or /home/…/shot.png, bare or in backticks) becomes a button that
// opens it through Workspaces (/api/local/…): a web page can't follow file:// links.
const LOCAL_FILE_LINK = /(?:<code>)?(?:file:\/\/)?(\/home\/[^\s<`"']+?\.(?:html?|png|jpe?g|gif|webp|svg|pdf|mp4|webm))(?:<\/code>)?(?=[\s<.,;:!?)]|$)/g;
const localFileButton = (_, path) => {
  const name = path.split("/").pop();
  const isPage = /\.html?$/.test(path);
  const label = isPage ? (/mockup/i.test(path) ? "Abrir mockup" : "Abrir página") : /\.(png|jpe?g|gif|webp|svg)$/.test(path) ? "Ver imagen" : "Abrir archivo";
  const href = `/api/local${path.split("/").map(encodeURIComponent).join("/")}`;
  return `<a class="local-file" href="${href}" target="_blank" rel="noreferrer" data-tip="${path}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"></path></svg><b>${label}</b><span>${name}</span></a>`;
};
// A source file Claude names (`frontend/src/routes/profile.tsx`, or a bare /home/… path) becomes a chip: its type's icon
// and name, the full path on hover, and a click opens it in the side panel with its diff and Claude's edits.
const FILE_EXTENSIONS = "tsx?|jsx?|mjs|cjs|css|scss|sass|less|php|py|rb|go|rs|java|kt|swift|vue|svelte|astro|json|mdx?|ya?ml|toml|sql|sh|env|twig|html?|xml|prisma|graphql|lock";
const FILE_PATH = new RegExp(`^(?:~|\\.{1,2})?\\/?[\\w@.$[\\]()+-]+(?:\\/[\\w@.$[\\]()+-]+)*\\.(?:${FILE_EXTENSIONS})$`);
const FILE_COLORS = { ts: "#3b9eff", tsx: "#3b9eff", js: "#f5d76e", jsx: "#f5d76e", mjs: "#f5d76e", cjs: "#f5d76e", css: "#f472b6", scss: "#f472b6", php: "#a78bfa", py: "#3dd68c", json: "#f5a524", md: "#a3a3a3", mdx: "#a3a3a3", html: "#ff8d97", htm: "#ff8d97", vue: "#3dd68c", svelte: "#ff8d97", sql: "#22d3ee", sh: "#c6f432", yml: "#ff8d97", yaml: "#ff8d97" };
const fileChip = (path) => {
  const name = path.split("/").pop();
  const extension = name.split(".").pop().toLowerCase();
  const color = FILE_COLORS[extension] ?? "#a3a3a3";
  return `<button type="button" class="file-chip" data-file-chip="${path}" data-tip="${path}" style="--file: ${color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg><span class="file-chip-ext">${extension}</span><span class="file-chip-name">${name}</span></button>`;
};
const inlineMarkdown = (text) =>
  text
    .replace(LOCAL_FILE_LINK, localFileButton)
    .replace(new RegExp(`(^|[\\s(])(\\/home\\/[^\\s<\`"']+\\.(?:${FILE_EXTENSIONS}))(?=[\\s<.,;:!?)]|$)`, "g"), (_, before, path) => `${before}${fileChip(path)}`)
    .replace(/`([^`]+)`/g, (match, inner) =>
      /^https?:\/\/\S+$/.test(inner.trim()) ? `<a href="${inner.trim()}" target="_blank" rel="noreferrer">${inner.trim()}</a>` : inner.includes("/") && FILE_PATH.test(inner.trim()) ? fileChip(inner.trim()) : `<code>${inner}</code>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    // Bare URLs become links too (they turn into source chips in Claude's answers).
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noreferrer">$2</a>');

// Sources as chips (after Kobra): in Claude's answers, a link that is just a URL or a domain becomes a pill with the
// site's favicon and name, and links in a row merge into one ("GitHub +1") that opens the list. Descriptive links
// stay links, with the favicon in front.
const SITE_NAMES = { "github.com": "GitHub", "developer.mozilla.org": "MDN", "stackoverflow.com": "Stack Overflow", "npmjs.com": "npm", "www.npmjs.com": "npm", "docs.anthropic.com": "Anthropic", "en.wikipedia.org": "Wikipedia", "es.wikipedia.org": "Wikipedia", "youtube.com": "YouTube", "www.youtube.com": "YouTube" };
const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};
const siteName = (host) => SITE_NAMES[host] ?? host.replace(/^www\./, "").split(".").slice(-2, -1)[0]?.replace(/^./, (letter) => letter.toUpperCase()) ?? host;
// Served by Workspaces, which asks the site itself and caches it: no icon service learns what Claude cites.
const faviconUrl = (host) => `/api/favicon?host=${encodeURIComponent(host)}`;
const sourceIcon = (host) => `<span class="source-icon" aria-hidden="true">${escapeHtml(siteName(host)[0] ?? "?")}<img src="${faviconUrl(host)}" alt="" loading="lazy" onerror="this.remove()"></span>`;
// A link Claude hands you on its own (a dev server, a page) is a soft pastel pill you open with one click: local
// ones show host:port and the path (green), the rest the site's name and the path (blue). Several in a row still
// merge into one chip with the list.
const LOCAL_HOST = /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|[\w-]+\.(test|local|localhost))$/i;
const urlPill = (href) => {
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const isLocal = LOCAL_HOST.test(url.hostname);
  const name = isLocal ? url.host : siteName(url.hostname);
  // Long paths read by their last meaningful piece (a mockup's folder, not «/api/local» or «mockup.html»).
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length > 1 && /^(index|mockup)\.html?$/i.test(segments.at(-1))) segments.pop();
  const tail = segments.length > 2 ? `…/${segments.at(-1)}` : segments.length ? `/${segments.join("/")}` : "";
  const path = `${tail}${segments.length > 2 ? "" : url.search}`.slice(0, 44);
  const icon = isLocal ? '<span class="url-pill-dot" aria-hidden="true"></span>' : sourceIcon(url.hostname);
  return `<a class="url-pill${isLocal ? " is-local" : ""}" href="${escapeHtml(href)}" target="_blank" rel="noreferrer" title="${escapeHtml(href)}">${icon}<b>${escapeHtml(name)}</b>${path ? `<span>${escapeHtml(path)}</span>` : ""}<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"></path></svg></a>`;
};
const isBareLink = (anchor) => {
  const text = anchor.textContent.trim();
  const host = hostOf(anchor.href);
  return /^https?:\/\//.test(text) || text === host || text === host.replace(/^www\./, "");
};
const chipifySources = (html) => {
  if (!html.includes("<a ")) return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const anchor of template.content.querySelectorAll("a[href^='http']:not(.source-link)")) {
    if (!anchor.parentNode || anchor.closest(".source-chip")) continue;
    if (!isBareLink(anchor)) {
      anchor.classList.add("source-link");
      anchor.insertAdjacentHTML("afterbegin", sourceIcon(hostOf(anchor.href)));
      continue;
    }
    // Gather this link and the bare links right after it (only spaces, commas or "·" between them).
    const run = [anchor];
    let next = anchor.nextSibling;
    while (next) {
      if (next.nodeType === Node.TEXT_NODE && /^[\s,·|]*$/.test(next.textContent)) {
        next = next.nextSibling;
        continue;
      }
      if (next.nodeType === Node.ELEMENT_NODE && next.matches("a[href^='http']") && isBareLink(next)) {
        run.push(next);
        next = next.nextSibling;
        continue;
      }
      break;
    }
    const urls = run.map((link) => link.href);
    const first = hostOf(urls[0]);
    if (run.length === 1) {
      const pill = urlPill(anchor.getAttribute("href") ?? anchor.href);
      if (pill) {
        anchor.insertAdjacentHTML("beforebegin", pill);
        anchor.remove();
        continue;
      }
    }
    const chip = document.createElement("span");
    chip.className = "source-chip";
    chip.innerHTML = `<button type="button" class="source-chip-button" data-source-chip aria-haspopup="true" aria-expanded="false" aria-label="${urls.length} fuente${urls.length === 1 ? "" : "s"}: ${escapeHtml(urls.map((url) => siteName(hostOf(url))).join(", "))}">${sourceIcon(first)}<span class="source-name">${escapeHtml(siteName(first))}</span>${urls.length > 1 ? `<span class="source-more">+${urls.length - 1}</span>` : ""}</button>
      <span class="source-list" role="menu">${urls.map((url) => `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer" role="menuitem">${sourceIcon(hostOf(url))}<span><b>${escapeHtml(siteName(hostOf(url)))}</b><small>${escapeHtml(url.replace(/^https?:\/\//, "").slice(0, 70))}</small></span></a>`).join("")}</span>`;
    // Remove the separators between merged links, then swap the run for the chip.
    for (let index = 1; index < run.length; index++) {
      while (run[index].previousSibling && run[index].previousSibling !== run[index - 1]) run[index].previousSibling.remove();
    }
    run[0].replaceWith(chip);
    for (const link of run.slice(1)) link.remove();
  }
  return template.innerHTML;
};
document.addEventListener("click", (event) => {
  const button = event.target.closest?.("[data-source-chip]");
  for (const open of document.querySelectorAll(".source-chip.is-open")) {
    if (open !== button?.parentElement) {
      open.classList.remove("is-open");
      open.querySelector("[data-source-chip]").setAttribute("aria-expanded", "false");
    }
  }
  if (!button) return;
  const chip = button.parentElement;
  const isOpen = !chip.classList.contains("is-open");
  chip.classList.toggle("is-open", isOpen);
  button.setAttribute("aria-expanded", String(isOpen));
});

// Code blocks in answers: a header with the language and "Copiar", colored line by line with the diff
// card's highlighter (highlightCode, further down; called only at render time).
const unescapeHtml = (text) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const COPY_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path></svg>';
const codeBlockHtml = (escapedCode, language) => {
  const raw = unescapeHtml(escapedCode);
  return `<div class="code-block"><div class="code-head"><span class="code-lang">${escapeHtml(language || "código")}</span><button type="button" class="code-copy" data-copy-code>${COPY_ICON}<span>Copiar</span></button></div><pre><code>${raw.split("\n").map((codeLine) => highlightCode(codeLine)).join("\n")}</code></pre></div>`;
};
document.addEventListener("click", async (event) => {
  const button = event.target.closest?.("[data-copy-code]");
  if (!button) return;
  const code = button.closest(".code-block")?.querySelector("code")?.textContent ?? "";
  await navigator.clipboard.writeText(code).catch(() => {});
  const label = button.querySelector("span");
  label.textContent = "Copiado";
  button.classList.add("is-done");
  setTimeout(() => {
    label.textContent = "Copiar";
    button.classList.remove("is-done");
  }, 1500);
});

// Tables in answers: a card with the title (the short line right above it), the row count and "Copiar" (the
// Markdown back), the first column as the row's label ("0. Bases (1-2 sem)" becomes a number pill, a name and a
// quiet note), quotes as quotes. Wide ones scroll sideways; in a narrow column each row turns into a card.
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const tableCells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
const plainText = (escaped) => escaped.replace(/`/g, "").replace(/\*\*/g, "");
const tableCellHtml = (cell) => inlineMarkdown(cell).replace(/&quot;(.{2,}?)&quot;/g, '<q class="md-q">$1</q>');
const tableLabelHtml = (cell) => {
  const step = /^(\d+)\.\s+(.*?)(?:\s*\(([^)]+)\))?$/.exec(cell);
  if (!step) return `<span class="md-label">${tableCellHtml(cell)}</span>`;
  return `<span class="md-step">${step[1]}</span><span class="md-label">${tableCellHtml(step[2])}${step[3] ? `<small>${tableCellHtml(step[3])}</small>` : ""}</span>`;
};
const tableHtml = (rows, title) => {
  const [head, ...body] = rows;
  const columns = head.length;
  const cell = (row, index) => row[index] ?? "";
  return `<div class="md-table" style="--md-cols: ${columns}">
    <div class="md-table-head">${title ? `<span class="md-table-title">${inlineMarkdown(title)}</span>` : ""}<span class="md-table-count">${body.length} ${body.length === 1 ? "fila" : "filas"}</span><button type="button" class="code-copy md-table-copy" data-copy-table>${COPY_ICON}<span>Copiar</span></button></div>
    <div class="md-table-scroll"><table>
      <thead><tr>${head.map((name, index) => `<th data-md="${name}"${index === 0 ? ' class="is-label"' : ""}>${inlineMarkdown(name)}</th>`).join("")}</tr></thead>
      <tbody>${body.map((row) => `<tr>${head.map((name, index) => `<td data-md="${cell(row, index)}" data-label="${plainText(name)}"${index === 0 ? ' class="is-label"' : ""}>${index === 0 ? tableLabelHtml(cell(row, index)) : tableCellHtml(cell(row, index))}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
  </div>`;
};
document.addEventListener("click", async (event) => {
  const button = event.target.closest?.("[data-copy-table]");
  if (!button) return;
  const rows = [...button.closest(".md-table").querySelectorAll("tr")].map((row) => [...row.children].map((cell) => unescapeHtml(cell.dataset.md ?? cell.textContent)));
  const markdown = rows.map((row, index) => `| ${row.join(" | ")} |${index === 0 ? `\n|${row.map(() => "---").join("|")}|` : ""}`).join("\n");
  await navigator.clipboard.writeText(markdown).catch(() => {});
  const label = button.querySelector("span");
  label.textContent = "Copiada";
  button.classList.add("is-done");
  setTimeout(() => {
    label.textContent = "Copiar";
    button.classList.remove("is-done");
  }, 1500);
});

const renderMarkdown = (source) => {
  const blocks = [];
  const lines = escapeHtml(source).split("\n");
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(`<p>${inlineMarkdown(paragraph.join("<br>"))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push(`<${list.tag}>${list.items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.startsWith("```")) {
      flushParagraph();
      flushList();
      const language = line.slice(3).trim().toLowerCase();
      const code = [];
      index++;
      while (index < lines.length && !lines[index].startsWith("```")) code.push(lines[index++]);
      blocks.push(codeBlockHtml(code.join("\n"), language));
      continue;
    }
    // A table: a row of cells right above a |---|---| line, then every following line that still has a "|".
    if (line.includes("|") && TABLE_SEPARATOR.test(lines[index + 1] ?? "") && lines[index + 1].includes("-")) {
      // A single short line just above it (no period at the end) is the table's title, not a paragraph.
      const title = paragraph.length === 1 && paragraph[0].length <= 60 && !/[.:;!?]$/.test(paragraph[0].trim()) ? paragraph[0].trim() : "";
      if (title) paragraph = [];
      flushParagraph();
      flushList();
      const rows = [tableCells(line)];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) rows.push(tableCells(lines[index++]));
      index--;
      blocks.push(tableHtml(rows, title));
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push("<hr>");
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push(`<h3>${inlineMarkdown(heading[2])}</h3>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? "ul" : "ol";
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push((bullet ?? numbered)[1]);
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks.join("");
};

// ── Helpers ─────────────────────────────────────────────────────────────────

const currentWorkspace = () => state.workspaces.find((workspace) => workspace.id === state.workspaceId);
// Profiles (see the Profiles section at the end): which one is active and which workspaces it shows.
const profiles = { activeId: "principal", list: [] };
const activeProfileOf = () => profiles.list.find((profile) => profile.id === profiles.activeId) ?? profiles.list[0];
// The sidebar shows the active profile's workspaces ("Principal", with no list, shows the ones no other profile claims).
const profileWorkspaces = () => {
  const active = activeProfileOf();
  const ids = active?.workspaceIds;
  if (Array.isArray(ids)) return state.workspaces.filter((workspace) => ids.includes(workspace.id));
  const claimed = new Set(profiles.list.flatMap((other) => (other.id !== active?.id && Array.isArray(other.workspaceIds) ? other.workspaceIds : [])));
  return state.workspaces.filter((workspace) => !claimed.has(workspace.id));
};
const runsOfWorkspace = (workspaceId) => [...state.runs.values()].filter((run) => run.workspaceId === workspaceId);
const runForView = () =>
  [...state.runs.values()].find(
    (run) => run.workspaceId === state.workspaceId && (run.sessionId ? run.sessionId === state.sessionId : `run:${run.runId}` === state.viewKey),
  );
const keyForRun = (run) => (run.sessionId ? run.sessionId : `run:${run.runId}`);
const relativeTime = (timestamp) => {
  const minutes = Math.round((Date.now() - timestamp) / 60000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
};

// What a run waits on from you: a pending permission or question always wins over the state the run reports, which
// can say "working" (a subagent's step, or another permission resolved) while a question still waits.
const runAttention = (run) => {
  const pending = [...state.permissions.values()].filter((permission) => permission.runId === run.runId);
  if (pending.some((permission) => permission.toolName !== "AskUserQuestion")) return "approval";
  if (pending.length) return "question";
  return run.state === "approval" ? "approval" : null;
};
const ATTENTION_LABEL = { approval: "Esperando tu permiso", question: "Te pregunta" };

const workspaceState = (workspaceId) => {
  const live = runsOfWorkspace(workspaceId);
  if (live.some(runAttention)) return "approval";
  if (live.length) return "working";
  const finished = [...state.finishedRuns.values()].find((run) => run.workspaceId === workspaceId);
  return finished ? finished.state : null;
};

// ── Appearance: everything under Ajustes → Apariencia, saved in one localStorage object and mirrored
// as data-pref-* on <html> so the CSS can react (the head script applies it before first paint) ──
// ── Loaders: the original CSS pixels plus every dot-matrix loader of the lens, in one preference ──
const PIXEL_LOADERS = [
  { id: "px-spiral", title: "Espiral" },
  { id: "px-wave", title: "Onda" },
  { id: "px-rain", title: "Lluvia" },
  { id: "px-diagonal", title: "Diagonal" },
  { id: "px-pulse", title: "Latido" },
  { id: "px-checker", title: "Ajedrez" },
];
// Pro loaders: CSS only (styles.css, "Pro loaders"), drawn with the same nine <i> as the pixel ones.
const PRO_LOADERS = [
  { id: "pro-orbit", title: "Anillo orbital" },
  { id: "pro-breath", title: "Puntos que respiran" },
  { id: "pro-shim", title: "Barra shimmer" },
  { id: "pro-waves", title: "Ondas" },
  { id: "pro-comet", title: "Cometa" },
  { id: "pro-morph", title: "Morph de Mochi" },
  { id: "pro-bars", title: "Ecualizador" },
  { id: "pro-ring", title: "Anillo de puntos" },
];
const isCssLoader = (id) => id.startsWith("px-") || id.startsWith("pro-");
const LOADER_FAMILIES = [{ prefix: "px-", label: "Píxeles" }, { prefix: "pro-", label: "Pro" }, ...(window.LensDotMatrix?.families ?? [])];
const loaderOptions = () => [...PIXEL_LOADERS, ...PRO_LOADERS, ...(window.LensDotMatrix?.loaders ?? [])];
const LOADER_COLORS = [
  { id: "indigo", label: "Índigo", swatch: "#a5b4fc", solid: "#a5b4fc" },
  { id: "accent", label: "Acento del tema", swatch: "var(--accent, #c6f432)", solid: "var(--accent, #c6f432)" },
  { id: "violet", label: "Violeta", swatch: "#a78bfa", solid: "#a78bfa" },
  { id: "mint", label: "Menta", swatch: "#34d399", solid: "#34d399" },
  // The color of the state of the place the loader sits in (data-loader-state), Trabajando by default.
  { id: "state", label: "Por estado", swatch: "var(--loader-state, var(--state-working))", solid: "var(--loader-state, var(--state-working))" },
  ...(window.LensDotMatrix?.colors ?? []).filter((color) => color.id.startsWith("grad-")),
];
const loaderColorProps = () => {
  const color = LOADER_COLORS.find((candidate) => candidate.id === appearance.loaderColor) ?? LOADER_COLORS[0];
  return color.solid ? { color: color.solid } : { colorPreset: color.id };
};
// Ajustes → Estados keeps its maps (colors, loaders, Mochi by state) as JSON strings in the appearance prefs.
const parseJsonPref = (text) => {
  try {
    const value = JSON.parse(text || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
};
// The loader of a place: Trabajando uses the main one; a subagent can have its own, or "none".
const loaderFor = (pixels) => {
  const place = pixels.closest("[data-loader-state]")?.dataset.loaderState;
  const own = place && place !== "working" ? parseJsonPref(appearance.stateLoaders)[place] : null;
  return own || appearance.loader;
};
// Every loader in the app is a ".pixels" span; with a dot-matrix loader chosen, each one gets it mounted inside.
const hydrateLoader = (pixels) => {
  if (pixels.closest("[data-loader-fixed]")) return;
  const loaderId = loaderFor(pixels);
  pixels.style.setProperty("--loader-swatch", (LOADER_COLORS.find((color) => color.id === appearance.loaderColor) ?? LOADER_COLORS[0]).swatch);
  if (pixels.closest(".loader-pick")) return;
  const isDotMatrix = loaderId !== "none" && !isCssLoader(loaderId) && window.LensDotMatrix;
  const host = pixels.querySelector(":scope > [data-dmx-live]");
  if (!isDotMatrix) {
    if (host) {
      window.LensDotMatrix?.unmount(host);
      host.remove();
    }
    delete pixels.dataset.dmx;
    pixels.dataset.pattern = loaderId;
    return;
  }
  const key = `${loaderId}:${appearance.loaderColor}`;
  if (pixels.dataset.dmx === key) return;
  pixels.dataset.dmx = key;
  const liveHost = host ?? pixels.appendChild(Object.assign(document.createElement("span"), { className: "pixels-dmx" }));
  liveHost.dataset.dmxLive = "true";
  window.LensDotMatrix.mount(liveHost, loaderId, { size: 16, dotSize: 2.6, ...loaderColorProps() });
};
const refreshLoaders = () => {
  for (const pixels of document.querySelectorAll(".pixels")) {
    delete pixels.dataset.dmx;
    hydrateLoader(pixels);
  }
};
new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches(".pixels")) hydrateLoader(node);
      for (const pixels of node.querySelectorAll(".pixels")) hydrateLoader(pixels);
    }
  }
}).observe(document.body, { childList: true, subtree: true });

const APPEARANCE_DEFAULTS = { scheme: "dark", panel: 220, compact: "off", contrast: 100, glass: 80, diff: "classic", motion: "on", grouping: "on", font: "inter", size: 13, mono: "jetbrains", wrap: "off", leading: "normal", monoSize: 13, loader: "px-spiral", loaderColor: "indigo", typeAdvanced: "off", streamMotion: "shimmer", streamColor: "workspace", streamCustom: "#3b9eff", streamSpeed: 20, streamSettle: 870, streamBlur: "off", streamBlurPx: 0, streamIntensity: 1, streamUnit: "word", streamDot: "off", sounds: "on", soundVolume: 60, soundStyle: "suave", soundFinished: "on", soundAttention: "on", soundError: "on", soundPedido: "on", soundSend: "off", soundHidden: "off", minimap: "on", islandOthers: "on", islandPlace: "header", islandSize: "m", unreadMode: "sessions", pinnedAsk: "on", sessionTabs: "off", desktopNotify: "off", autoArchiveDays: 0, archiveOnMerge: "on", readingFont: "inter", readingSize: 15, stateUnify: "on", statePalette: "grafito", stateColors: "", stateLoaders: "", stateMochi: "", stateTemplate: "" };
const appearance = (() => {
  try {
    return { ...APPEARANCE_DEFAULTS, ...JSON.parse(localStorage.getItem("lens-ws-appearance") || "{}") };
  } catch {
    return { ...APPEARANCE_DEFAULTS };
  }
})();
const lightQuery = matchMedia("(prefers-color-scheme: light)");
const resolveScheme = (value) => (value === "system" ? (lightQuery.matches ? "light" : "dark") : value);
lightQuery.addEventListener("change", () => {
  if (appearance.scheme === "system") document.documentElement.dataset.scheme = resolveScheme("system");
});
const setAppearance = (key, value) => {
  appearance[key] = value;
  const root = document.documentElement;
  root.dataset[`pref${key[0].toUpperCase()}${key.slice(1)}`] = value;
  if (key === "contrast") root.style.setProperty("--pref-contrast", value / 100);
  if (key === "glass") root.style.setProperty("--glass-pct", `${value}%`);
  if (key === "panel") root.style.setProperty("--panel-ms", `${value}ms`);
  if (key === "scheme") root.dataset.scheme = resolveScheme(value);
  const changed = Object.fromEntries(Object.entries(appearance).filter(([name, current]) => current !== APPEARANCE_DEFAULTS[name]));
  try {
    localStorage.setItem("lens-ws-appearance", JSON.stringify(changed));
  } catch {}
};

// ── Estados (Ajustes → Estados): one color per state, from a palette plus the ones you set by hand, and the
// loader and Mochi of each. The palettes are also :root[data-pref-state-palette] rules in styles.css (first paint);
// single colors go inline on <html> as --state-*. ──
const STATE_KEYS = ["working", "subagent", "approval", "question", "done", "error", "unread", "idle"];
const STATE_INFO = {
  working: { label: "Trabajando", hint: "Corre un pedido", sample: "Leyendo styles.css" },
  subagent: { label: "Subagente", hint: "Un agente trabaja por Claude", sample: "Un subagente: leyendo app.js" },
  approval: { label: "Espera tu permiso", hint: "Bash, Edit o Write sin permiso", sample: "Espera tu permiso · Bash" },
  question: { label: "Pregunta", hint: "Tarjeta de pregunta abierta", sample: "Te hace una pregunta" },
  done: { label: "Listo", hint: "Terminó el pedido", sample: "Listo · 4 archivos" },
  error: { label: "Con error", hint: "El pedido falló", sample: "Con error" },
  unread: { label: "No leída", hint: "Terminó y no la abriste", sample: "Respuesta nueva" },
  idle: { label: "En calma", hint: "Nada corriendo", sample: "Detenido" },
};
// "accent" is the theme accent. Every color passes 3:1 on #1a1a1a.
const STATE_PALETTES = [
  { id: "grafito", label: "Grafito", colors: { working: "accent", subagent: "#a5b4fc", approval: "#f5a524", question: "#22d3ee", done: "#34d399", error: "#ff8d97", unread: "#3ddcff", idle: "#6b6b6b" } },
  { id: "neon", label: "Neón", colors: { working: "#b4ff39", subagent: "#ff3cac", approval: "#fbbf24", question: "#00c6ff", done: "#39ffb6", error: "#ff6b6b", unread: "#00d4ff", idle: "#6b6b6b" } },
  { id: "pastel", label: "Pastel", colors: { working: "#dcf58f", subagent: "#c4b5fd", approval: "#ffd27a", question: "#bae6fd", done: "#a7f3d0", error: "#ffb3b6", unread: "#a5f3fc", idle: "#737373" } },
  { id: "mono", label: "Mono", hint: "por forma", colors: { working: "#ededed", subagent: "#d6d6d6", approval: "#d6d6d6", question: "#d6d6d6", done: "#a3a3a3", error: "#ededed", unread: "#ffffff", idle: "#6b6b6b" } },
  { id: "atardecer", label: "Atardecer", colors: { working: "#ff9f43", subagent: "#e8417f", approval: "#ffc371", question: "#ffd9a0", done: "#ffe29a", error: "#ff5f6d", unread: "#f472b6", idle: "#7a6e60" } },
];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const accentHex = () => {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  return HEX_COLOR.test(value) ? value : "#c6f432";
};
const paletteColor = (paletteId, key) => {
  const color = (STATE_PALETTES.find((palette) => palette.id === paletteId) ?? STATE_PALETTES[0]).colors[key];
  return color === "accent" ? accentHex() : color;
};
// Everything the Estados section edits, as plain values (the maps parsed).
const stateSettings = (source = appearance) => ({
  stateUnify: source.stateUnify,
  statePalette: source.statePalette,
  stateColors: parseJsonPref(source.stateColors),
  stateLoaders: parseJsonPref(source.stateLoaders),
  stateMochi: parseJsonPref(source.stateMochi),
  loader: source.loader,
  loaderColor: source.loaderColor,
  stateTemplate: source.stateTemplate ?? "",
});
const stateColorOf = (settings, key) => (HEX_COLOR.test(settings.stateColors[key] ?? "") ? settings.stateColors[key] : paletteColor(settings.statePalette, key));
// WCAG contrast, for the warnings under 3:1.
const luminance = (hex) => hexToUnitRgb(hex).map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
const contrastRatio = (first, second) => {
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};
const formatRatio = (ratio) => `${ratio.toFixed(1).replace(".", ",")}:1`;

// A run's state in these terms: a subagent is a run whose step is the Agent/Task tool.
const isSubagentRun = (run) => run?.state === "working" && /^(?:preparando: )?delegando/i.test(run.activity ?? "");
const stateKeyOf = (runState, run, attention) => {
  if (runState === "approval") return attention === "question" ? "question" : "approval";
  if (runState === "working") return isSubagentRun(run) ? "subagent" : "working";
  return { finished: "done", error: "error", rest: "idle" }[runState] ?? null;
};
const STATE_TOKEN = { working: "working", approval: "approval", finished: "done", error: "error", idle: "idle", rest: "idle" };
const stateColor = (runState) => (appearance.stateUnify !== "off" && STATE_TOKEN[runState] ? `var(--state-${STATE_TOKEN[runState]})` : STATE_COLORS[runState]);

// Mochi: each of our states rides on one of the engine's (its face, badge and one-shot moves) with its own color.
const MOCHI_ANIMS = [
  ["working", "Trabaja, con puntos"], ["thinking", "Piensa, mira arriba"], ["searching", "Busca de lado a lado"],
  ["approval", "Salta con «!»"], ["question", "Inclina la cabeza con «?»"], ["finished", "Da una vuelta"],
  ["error", "Se sacude"], ["ratelimit", "Suda, cansado"], ["sleeping", "Duerme"], ["idle", "Quieto"], ["dizzy", "Mareado"],
];
const MOCHI_DEFAULT_ANIM = { working: "working", subagent: "working", approval: "approval", question: "question", done: "finished", error: "error", unread: "idle", idle: "sleeping" };
let mochiPristine = null;
let mochiPatched = false;
const patchMochiEngine = (library) => {
  if (mochiPatched) return;
  mochiPatched = true;
  const proto = library.BotEngine.prototype;
  const original = proto.setState;
  proto.setState = function setState(name, force = false) {
    const custom = library.BOT_STATES[name];
    if (!custom?.lensBase) return original.call(this, name, force || Boolean(this.cfg?.lensBase));
    original.call(this, custom.lensBase, force);
    this.cfg = custom;
    this.colT = custom.color;
    this.setBadge(custom.badge);
  };
};
// The color Mochi takes in a state: your own, else the state's (with "unificar" on), else the engine's.
const mochiColorOf = (settings, key) => {
  const own = settings.stateMochi[key]?.color;
  if (HEX_COLOR.test(own ?? "")) return own;
  return settings.stateUnify !== "off" ? stateColorOf(settings, key) : null;
};
const mochiAnimOf = (settings, key) => {
  const anim = settings.stateMochi[key]?.anim;
  return MOCHI_ANIMS.some(([id]) => id === anim) ? anim : MOCHI_DEFAULT_ANIM[key];
};
// Registers "<prefix>-<state>" in the engine; a new prefix each time, so every Mochi on screen switches over.
const registerMochiStates = (prefix, settings) => {
  const library = window.MochiEngine;
  if (!library?.BOT_STATES || !library.BotEngine) return false;
  mochiPristine ??= Object.fromEntries(Object.entries(library.BOT_STATES).map(([name, config]) => [name, { ...config }]));
  patchMochiEngine(library);
  for (const key of STATE_KEYS) {
    const anim = mochiAnimOf(settings, key);
    const base = mochiPristine[anim] ?? mochiPristine.idle;
    const hex = mochiColorOf(settings, key);
    const color = hex ? hexToUnitRgb(hex) : base.color;
    library.BOT_STATES[`${prefix}-${key}`] = { ...base, color, badge: base.badge ? { ...base.badge, color } : null, lensBase: anim };
  }
  return true;
};
let mochiVersion = 0;
let liveMochiPrefix = "";
const mochiStateFor = (runState, run, attention) => {
  const key = liveMochiPrefix && stateKeyOf(runState, run, attention);
  return key ? `${liveMochiPrefix}-${key}` : RUN_STATE_TO_MOCHI[runState] ?? "idle";
};
// Saved prefs → the page: single colors inline on <html>, and the Mochi states.
const applyStateTheme = () => {
  const settings = stateSettings();
  const root = document.documentElement;
  for (const key of STATE_KEYS) {
    const own = settings.stateColors[key];
    if (HEX_COLOR.test(own ?? "")) root.style.setProperty(`--state-${key}`, own);
    else root.style.removeProperty(`--state-${key}`);
  }
  mochiVersion += 1;
  const usesOwnMochi = settings.stateUnify !== "off" || Object.keys(settings.stateMochi).length > 0;
  liveMochiPrefix = usesOwnMochi && registerMochiStates(`lens${mochiVersion}`, settings) ? `lens${mochiVersion}` : "";
};
applyStateTheme();
// Working follows the accent: a new accent (or theme) recolors Mochi too.
new MutationObserver(() => {
  applyStateTheme();
  if (state.workspaces?.length) renderIsland();
  if (studio.draft) renderStatesStudio();
}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-accent", "data-theme"] });

// ── Texto en vivo: Claude's answer arrives word by word. Each word fades in through a gradient (from the workspace
// color, the theme accent or a preset) and settles into the text color; "Shimmer" runs a light band across the tail.
// Words get a birth time when they arrive, paced to a steady rhythm, and every re-render resumes each word's
// animation where it was (negative delay), so rebuilding the thread never restarts them. ──
const STREAM_MOTIONS = [
  { id: "kobra", label: "Kobra" },
  { id: "bloques", label: "Bloques" },
  { id: "shimmer", label: "Shimmer" },
  { id: "ola", label: "Ola" },
  { id: "subida", label: "Subida" },
  { id: "giro", label: "Giro 3D" },
  { id: "brillo", label: "Brillo" },
  { id: "niebla", label: "Niebla" },
  { id: "caida", label: "Caída" },
  { id: "humo", label: "Humo" },
  { id: "enfoque", label: "Enfoque" },
  { id: "barrido", label: "Barrido" },
  { id: "tinta", label: "Tinta" },
  { id: "fantasma", label: "Fantasma" },
  { id: "classic", label: "Clásico" },
];
const STREAM_COLORS = [
  { id: "workspace", label: "Color del workspace" },
  { id: "custom", label: "Tu color" },
  { id: "accent", label: "Acento del tema", base: "var(--accent, #c6f432)" },
  { id: "reflejo", label: "Reflejo", stops: ["oklch(0.55 0.2 262)", "oklch(0.95 0.05 230)", "oklch(0.72 0.17 245)"] },
  { id: "aurora", label: "Aurora", stops: ["oklch(0.78 0.13 250)", "oklch(0.72 0.16 295)", "oklch(0.76 0.12 350)"] },
  { id: "oceano", label: "Océano", stops: ["oklch(0.5 0.16 255)", "oklch(0.7 0.15 235)", "oklch(0.85 0.1 210)"] },
  { id: "brasa", label: "Brasa", stops: ["#a3434f", "#e0784f", "#f4c27a"] },
  { id: "mono", label: "Mono", stops: ["#55575c", "#8a8d93", "#c4c6ca"] },
];
const STREAM_SAMPLES = [
  { label: "Respuesta", text: "Revisé los últimos commits de main: el boot del lens ya vive en el plugin de Vite, los mockups se agrupan por workspace y las reglas llegan a cada sesión. Nada toca producción." },
  { label: "El tren", text: "Miss the keys on ls and sl sends a steam locomotive across the terminal instead, at its own unhurried pace. It was written in 1993 as a gentle punishment for fast fingers." },
  { label: "Corto", text: "Ya quedó en main. Lo probé pegando 25 líneas y se mandaron completas." },
];
const streamPreview = { sample: 0, custom: "" };
const STREAM_SWEEP_MS = 1400;
const STREAM_BACKLOG_MS = 900;
// One color made into the three stops: deep, icy highlight, the color itself.
const stopsFromColor = (color) => [`color-mix(in oklch, ${color} 75%, black)`, `color-mix(in oklch, ${color} 25%, white)`, color];
const streamStops = (workspaceColor) => {
  const choice = STREAM_COLORS.find((color) => color.id === appearance.streamColor) ?? STREAM_COLORS[0];
  if (choice.stops) return choice.stops;
  if (choice.id === "custom") return stopsFromColor(appearance.streamCustom);
  return stopsFromColor(choice.base ?? workspaceColor ?? "#3b9eff");
};
// How much each word starts blurred: the "Difuminado" slider (the old on/off switch meant 5 px). By letter there are
// many more pieces in flight, so each gets half, which keeps the blur cheap.
const streamBlurPx = () => {
  const blur = Number(appearance.streamBlurPx) || (appearance.streamBlur === "on" ? 5 : 0);
  return appearance.streamUnit === "char" ? blur / 2 : blur;
};
const streamStyle = (element, workspaceColor) => {
  const [c1, c2, c3] = streamStops(workspaceColor);
  const settle = Number(appearance.streamSettle);
  element.style.cssText += `;--stream-c1: ${c1}; --stream-c2: ${c2}; --stream-c3: ${c3}; --stream-settle: ${settle}ms; --stream-blur: ${streamBlurPx()}px; --stream-move: stream-move-${appearance.streamMotion}; --stream-sweeps: ${Math.ceil(settle / STREAM_SWEEP_MS)}; --stream-sweep: ${STREAM_SWEEP_MS}ms; --stream-k: ${appearance.streamIntensity}; --stream-slot: ${1000 / Number(appearance.streamSpeed)}ms`;
  element.classList.toggle("stream-shimmer", appearance.streamMotion === "shimmer");
  element.classList.toggle("stream-has-dot", appearance.streamDot === "on");
};
const isInlineCode = (node) => node.tagName === "CODE" && !node.closest("pre");
// Wraps the words of an element's text in animated spans; bornAt(index) says when each word arrived.
const wrapLiveWords = (element, bornAt, now, { offset = 0 } = {}) => {
  const settle = Number(appearance.streamSettle);
  // Inline `code` arrives as one word on the clock (its chip fades in whole); code blocks stay as they are.
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (node.nodeType === Node.ELEMENT_NODE) return isInlineCode(node) && !node.closest(".live-word, .source-chip, .url-pill, .source-icon, .file-chip, .local-file, [data-frozen]") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      return node.parentElement.closest("pre, code, .live-word, .source-chip, .url-pill, .source-icon, .file-chip, .local-file, [data-frozen]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  let wordIndex = offset;
  for (const textNode of textNodes) {
    if (textNode.nodeType === Node.ELEMENT_NODE) {
      const age = now - bornAt(wordIndex);
      wordIndex += 1;
      if (age < settle) {
        textNode.classList.add("live-word", "live-code");
        textNode.style.animationDelay = `${-age}ms, ${-age}ms`;
      }
      continue;
    }
    const parts = textNode.textContent.split(/(\s+)/);
    if (parts.every((part) => !part.trim())) continue;
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      if (!part.trim()) {
        fragment.append(part);
        continue;
      }
      // By letter, the word's letters stay in one unbreakable box and each one animates on its own.
      const pieces = appearance.streamUnit === "char" ? [...part] : [part];
      const box = pieces.length > 1 ? Object.assign(document.createElement("span"), { className: "live-letters" }) : fragment;
      for (const piece of pieces) {
        const age = now - bornAt(wordIndex);
        wordIndex += 1;
        // Settled pieces stay plain text: only the tail pays for animation.
        if (age >= settle) {
          box.append(piece);
          continue;
        }
        const word = document.createElement("span");
        word.className = "live-word";
        word.textContent = piece;
        word.style.animationDelay = `${-age}ms, ${-age}ms`;
        if (appearance.streamMotion === "shimmer") word.style.setProperty("--stream-phase", `${(-((now - age) % STREAM_SWEEP_MS) / STREAM_SWEEP_MS) * 50}vw`);
        box.append(word);
      }
      if (box !== fragment) fragment.append(box);
    }
    textNode.replaceWith(fragment);
  }
};
const streamClocks = new Map();
// When the final text replaces the live one, it keeps the same clock until its last word has landed and settled, so
// words still queued keep their turn instead of all appearing at once. Keyed by the final text item's id.
const finishingClocks = new Map();
// Reasoning text as it streams, per run; the status line shows its last words.
const thinkingByRun = new Map();
const clockFor = (runId) => {
  if (!streamClocks.has(runId)) streamClocks.set(runId, { born: [], last: 0 });
  return streamClocks.get(runId);
};
const isClockDone = (clock) => performance.now() > clock.last + Number(appearance.streamSettle) + 200;
// "Bloques" (after T3 Code): no word animation; each new paragraph, list or code block fades in once, on its turn.
const fadeLiveBlocks = (element, bornAt, now) => {
  const settle = Number(appearance.streamSettle);
  [...element.children].forEach((block, index) => {
    if (block.matches(".message-meta")) return;
    const age = now - bornAt(index);
    if (age >= settle) return;
    block.classList.add("live-block");
    block.style.animationDelay = `${-age}ms`;
  });
};
const animateStreaming = (element, clock, workspaceColor) => {
  if (appearance.streamMotion === "classic") return;
  const now = performance.now();
  if (appearance.streamMotion === "bloques") {
    streamStyle(element, workspaceColor);
    fadeLiveBlocks(element, (index) => (clock.born[index] ??= (clock.last = Math.max(now, clock.last + 250))), now);
    return;
  }
  const slot = 1000 / Number(appearance.streamSpeed);
  streamStyle(element, workspaceColor);
  wrapLiveWords(
    element,
    (index) => {
      if (clock.born[index] === undefined) {
        // A steady rhythm; when a big chunk lands and the queue grows, it catches up faster instead of lagging.
        const backlog = clock.last - now;
        const next = Math.max(now, clock.last + (backlog > STREAM_BACKLOG_MS ? slot / 3 : slot));
        clock.born[index] = next;
        clock.last = next;
      }
      return clock.born[index];
    },
    now,
  );
};
const playStreamPreview = () => {
  const preview = document.getElementById("stream-preview");
  if (!preview) return;
  const workspaceColor = currentWorkspace()?.color;
  const text = streamPreview.custom.trim() || STREAM_SAMPLES[streamPreview.sample].text;
  if (appearance.streamMotion === "classic") {
    preview.innerHTML = `<p>${escapeHtml(text.slice(0, -18))}<span class="stream-tail">${escapeHtml(text.slice(-18))}</span></p>`;
    return;
  }
  const slot = 1000 / Number(appearance.streamSpeed);
  const start = performance.now() + 250;
  if (appearance.streamMotion === "bloques") {
    preview.innerHTML = (text.match(/[^.!?]+[.!?]*/g) ?? [text]).map((sentence) => `<p>${escapeHtml(sentence.trim())}</p>`).join("");
    streamStyle(preview, workspaceColor);
    fadeLiveBlocks(preview, (index) => start + index * 450, performance.now());
    return;
  }
  preview.innerHTML = `<p>${escapeHtml(text)}</p>`;
  streamStyle(preview, workspaceColor);
  wrapLiveWords(preview, (index) => start + index * slot, performance.now());
};

// ── Sidebar ─────────────────────────────────────────────────────────────────

let lastSidebarKey = "";
// The workspace row's second line: what it's doing now, or when it was last touched.
// Variant 2 of the row: Mochi is the avatar, the logo a badge on its corner and a ring tells the state.
const WORKSPACE_RING = { working: "is-working", approval: "is-wait", finished: "is-ok", error: "is-error" };
const SUB_ICON_OK = '<svg class="workspace-sub-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12S6.07 1.25 12 1.25 22.75 6.07 22.75 12 17.93 22.75 12 22.75Zm0-20C6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25 21.25 17.1 21.25 12 17.1 2.75 12 2.75Z"/><path d="M10.58 15.58a.75.75 0 0 1-.53-.22l-2.83-2.83a.75.75 0 0 1 1.06-1.06l2.3 2.3 5.14-5.14a.75.75 0 0 1 1.06 1.06l-5.67 5.67a.75.75 0 0 1-.53.22Z"/></svg>';
const SUB_ICON_SHIELD = '<svg class="workspace-sub-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22.76c-1.09 0-2.17-.32-3.02-.95l-4.3-3.21c-1.14-.85-2.03-2.63-2.03-4.04V7.12c0-1.54 1.13-3.18 2.58-3.72l4.99-1.87c.99-.37 2.55-.37 3.54 0l4.99 1.87c1.45.54 2.58 2.18 2.58 3.72v7.43c0 1.42-.89 3.19-2.03 4.04L15 21.8c-.83.64-1.91.96-3 .96ZM10.75 2.94 5.76 4.81c-.85.32-1.6 1.4-1.6 2.32v7.43c0 .95.67 2.28 1.42 2.84l4.3 3.21c1.15.86 3.09.86 4.25 0l4.3-3.21c.76-.57 1.42-1.89 1.42-2.84V7.12c0-.91-.75-1.99-1.6-2.32l-4.99-1.87c-.68-.24-1.84-.24-2.51.01Z"/><path d="M10.66 14.23a.74.74 0 0 1-.53-.22l-1.61-1.61a.75.75 0 0 1 1.06-1.06l1.08 1.08 3.77-3.77a.75.75 0 0 1 1.06 1.06l-4.3 4.3a.74.74 0 0 1-.53.22Z"/></svg>';
const workspaceSubline = (workspace, runState) => {
  const working = runsOfWorkspace(workspace.id).filter((run) => run.state === "working").length;
  if (runState === "approval") {
    const onlyQuestions = runsOfWorkspace(workspace.id).map(runAttention).filter(Boolean).every((attention) => attention === "question");
    return `<span class="workspace-sub is-approval">${SUB_ICON_SHIELD}<span class="workspace-sub-text">${ATTENTION_LABEL[onlyQuestions ? "question" : "approval"]}</span></span>`;
  }
  const workingRuns = runsOfWorkspace(workspace.id).filter((run) => run.state === "working");
  if (runState === "working") return `<span class="workspace-sub is-live"${workingRuns.length && workingRuns.every(isSubagentRun) ? ' data-loader-state="subagent"' : ""}><span class="pixels" aria-hidden="true">${"<i></i>".repeat(9)}</span><span class="workspace-sub-text">Trabajando${working > 1 ? ` · ${working} sesiones` : ""}</span></span>`;
  if (runState === "finished") return `<span class="workspace-sub is-done">${SUB_ICON_OK}<span class="workspace-sub-text">Listo</span></span>`;
  if (runState === "error") return '<span class="workspace-sub is-error">Se detuvo con un error</span>';
  const last = workspace.id === state.workspaceId ? Math.max(workspace.lastActivity ?? 0, ...state.sessions.map((session) => session.lastModified ?? 0)) : workspace.lastActivity;
  return `<span class="workspace-sub">${last ? relativeTime(last).replace(/^h/, "H") : "Sin sesiones todavía"}</span>`;
};
// Unread: a session that changed after you last opened it.
const SEEN_KEY = "lens-ws-seen-sessions";
const seenSessions = (() => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
  } catch {
    return {};
  }
})();
const markSessionSeen = (session) => {
  if (!session) return;
  seenSessions[session.sessionId] = Math.max(Date.now(), session.lastModified ?? 0);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seenSessions));
  } catch {}
};
// Unread sessions of any workspace, from the summary's newest sessions (the open one counts from its live list).
const unreadCountOf = (workspace) => {
  const archived = new Set(workspace.archivedSessions ?? []);
  if (unreadMode() === "off") return 0;
  if (workspace.id === state.workspaceId) return state.sessions.filter((session) => !archived.has(session.sessionId) && isSessionUnreadRaw(session)).length;
  return (workspace.recentSessions ?? []).filter((session) => !archived.has(session.id) && seenSessions[session.id] !== undefined && session.mtime > seenSessions[session.id] + 1500).length;
};
// Respuestas nuevas (Ajustes → Interfaz): "sessions" marks each session and counts them on the workspace,
// "dot" only puts a dot on the workspace, "off" marks nothing.
const unreadMode = () => appearance.unreadMode ?? "sessions";
// Each thread always gets its own dot; the mode only changes the workspace above (count, a dot, or nothing).
const isSessionUnread = (session) => unreadMode() !== "off" && isSessionUnreadRaw(session);
const isSessionUnreadRaw = (session) => session.sessionId !== state.sessionId && seenSessions[session.sessionId] !== undefined && (session.lastModified ?? 0) > seenSessions[session.sessionId] + 1500;
const renderSidebar = () => {
  // Pinned workspaces live in their own section at the top, then the custom groups; the default categories
  // (always shown, with their count even at 0) close the list.
  const groups = new Map();
  const shown = profileWorkspaces();
  const pinned = shown.filter((workspace) => workspace.pinned);
  if (pinned.length) groups.set("Fijados", pinned);
  const grouped = appearance.grouping !== "off";
  if (grouped) for (const category of DEFAULT_CATEGORIES) groups.set(category, []);
  for (const workspace of shown) {
    if (workspace.pinned) continue;
    const group = grouped ? categoryOf(workspace) : "Proyectos";
    groups.set(group, [...(groups.get(group) ?? []), workspace]);
  }
  if (grouped) {
    for (const category of DEFAULT_CATEGORIES) {
      const members = groups.get(category);
      groups.delete(category);
      groups.set(category, members);
    }
  }
  const renderGroup = ([group, workspaces]) =>
        groupHeader(group, workspaces.length) +
        (collapsedGroups.has(group) ? "" : workspaces
          .map((workspace) => {
            const runState = workspaceState(workspace.id);
            const mochiState = runState ? RUN_STATE_TO_MOCHI[runState] : "sleeping";
            return `<button type="button" class="workspace-row" data-workspace="${workspace.id}" aria-current="${workspace.id === state.workspaceId}"${["rail", "both"].includes(appearance.compact) ? ` data-tip="${escapeHtml(workspace.name)}"` : ""}>
              <span class="workspace-avatar${WORKSPACE_RING[runState] ? ` ${WORKSPACE_RING[runState]}` : ""}">
                <canvas class="mochi" data-mochi="${mochiState}"${mochiAttrs(workspace)} width="56" height="56" style="width: 24px; height: 24px"></canvas>
                ${workspace.icon === "crown" ? `<span class="workspace-badge is-crown" title="Workspace principal">${CROWN_ICON}</span>` : `<span class="workspace-badge" style="background: color-mix(in srgb, ${workspace.color} 22%, #262626); color: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}${workspace.icon !== "letter" && faviconFor(workspace.id) ? `<img class="workspace-favicon" src="${faviconFor(workspace.id)}" alt="">` : ""}</span>`}
              </span>
              <span class="workspace-text"><span class="workspace-name">${escapeHtml(workspace.name)}</span>${workspaceSubline(workspace, runState)}</span>
              ${workspace.id === state.workspaceId && state.sessions.length ? `<span class="workspace-collapse" data-sessions-toggle role="button" tabindex="-1" aria-expanded="${!sessionsCollapsed}" aria-label="${sessionsCollapsed ? "Mostrar" : "Ocultar"} sesiones" title="${sessionsCollapsed ? "Mostrar" : "Ocultar"} sesiones"><svg viewBox="0 0 24 24" width="14" height="14"><path d="m6 9 6 6 6-6"></path></svg></span>` : ""}
              <span class="workspace-pin${justPinned === workspace.id ? " is-popping" : ""}" data-pin-workspace="${workspace.id}" role="button" tabindex="-1" aria-pressed="${Boolean(workspace.pinned)}" aria-label="${workspace.pinned ? "Desfijar" : "Fijar"} ${escapeHtml(workspace.name)}" title="${workspace.pinned ? "Desfijar" : "Fijar arriba"}"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg></span>
              <span class="workspace-gear" data-workspace-settings="${workspace.id}" role="button" tabindex="-1" aria-label="Configurar ${escapeHtml(workspace.name)}"><svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></span>
              ${pendingAnnotations(workspace.id) ? `<span class="annotation-count" title="Anotaciones de Agentation esperando">${pendingAnnotations(workspace.id)}</span>` : ""}
              ${unreadCountOf(workspace) ? `<span class="workspace-unread${unreadMode() === "dot" ? " is-dot" : ""}" title="${unreadCountOf(workspace) === 1 ? "1 sesión con respuesta nueva" : `${unreadCountOf(workspace)} sesiones con respuesta nueva`}">${unreadMode() === "dot" ? "" : unreadCountOf(workspace)}</span>` : ""}
              ${(workspace.id === state.workspaceId ? currentSessionCount(workspace) : workspace.sessionCount) ? `<span class="workspace-count">${workspace.id === state.workspaceId ? currentSessionCount(workspace) : workspace.sessionCount}</span>` : ""}
            </button>${workspace.id === state.workspaceId && !sessionsCollapsed ? renderSessionSublist() : ""}`;
          })
          .join(""));
  // The default categories sit at the very bottom of the sidebar; pinned and custom groups stay on top.
  const entries = [...groups];
  // "En curso" leads (right after the pinned ones); "En pausa" and "Terminados" sit at the bottom.
  const BOTTOM_CATEGORIES = ["En pausa", "Terminados"];
  const topGroups = entries
    .filter(([group]) => !grouped || !BOTTOM_CATEGORIES.includes(group))
    .sort(([a], [b]) => (a === "Fijados" ? -2 : a === "En curso" ? -1 : 0) - (b === "Fijados" ? -2 : b === "En curso" ? -1 : 0));
  const bottomGroups = byGroupOrder(entries.filter(([group]) => grouped && BOTTOM_CATEGORIES.includes(group)));
  // The default categories always show, even empty ("En pausa (0)"); other empty groups stay out of the way.
  const filled = (groups) => groups.filter(([group, members]) => members?.length || (grouped && DEFAULT_CATEGORIES.includes(group)));
  const sidebarHtml = filled(byGroupOrder(topGroups)).map(renderGroup).join("") + (filled(bottomGroups).length ? `<div class="sidebar-bottom-groups">${filled(bottomGroups).map(renderGroup).join("")}</div>` : "");
  // Every event of a reply calls this; rebuilding identical rows made the list (and its Mochis) flicker.
  const sidebarKey = sidebarHtml.replace(/ is-entering/g, "");
  if (!sidebarHeldBack && (sidebarKey !== lastSidebarKey || sidebarHtml.includes(" is-entering"))) {
    lastSidebarKey = sidebarKey;
    // Patched in place, not replaced: only the rows (and texts) that changed are touched, so Mochi, the rings and
    // the pixel loaders keep running while "Razonando" turns into "Leyendo…".
    morphInto(byId("workspace-list"), sidebarHtml);
  }
  renderSyncDot();
  if (document.body.dataset.view === "settings") {
    byId("settings-agentation-dot").dataset.connected = String(state.agentation.connected);
  }
  const agentationStatus = byId("agentation-status");
  agentationStatus.dataset.connected = String(state.agentation.connected);
  agentationStatus.querySelector("span").textContent = state.agentation.connected
    ? "Agentation conectado"
    : "Agentation sin conexión";
};

// Each project's favicon is probed once; only the ones that loaded are drawn, so the letter never flickers.
const favicons = new Map();
const faviconFor = (workspaceId) => {
  if (!favicons.has(workspaceId)) {
    favicons.set(workspaceId, null);
    const url = `/api/workspaces/${workspaceId}/favicon`;
    const probe = new Image();
    probe.onload = () => {
      favicons.set(workspaceId, url);
      renderSidebar();
    };
    probe.src = url;
  }
  return favicons.get(workspaceId);
};

// The active workspace's conversations, nested under it like T3 Code's threads.
const SESSIONS_SHOWN = 6;
let showAllSessions = false;
let sessionsCollapsed = false;
try {
  sessionsCollapsed = localStorage.getItem("lens-ws-sessions-collapsed") === "true";
} catch {}
const PIN_ICON = '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';
const CLOCK_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>';
const BRANCH_ICON = '<svg class="sc-branch-icon" viewBox="0 0 24 24" width="11" height="11"><circle cx="6" cy="6" r="2.5"></circle><circle cx="6" cy="18" r="2.5"></circle><circle cx="18" cy="8" r="2.5"></circle><path d="M6 8.5v7M18 10.5c0 4-6 3-11 6"></path></svg>';
const PENCIL_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>';
const TRASH_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"></path></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M20 6 9 17l-5-5"></path></svg>';
const SESSION_MARK = '<svg viewBox="0 0 24 24" width="14" height="14" class="session-card-mark"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"></path></svg>';
let showArchivedSessions = false;
let showSnoozedSessions = false;
let showUnreadSessions = false;
let showOlderSessions = false;
const SNOOZE_ICON = '<svg viewBox="0 0 24 24" width="13" height="13"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 1.5M5 3 2 6M19 3l3 3"></path></svg>';
// Motion flags: the sublist animates in only when it (re)appears, not on every live re-render.
let animateSublist = true;
let justPinned = null;
const sessionStyle = () => {
  try {
    return localStorage.getItem("lens-ws-session-style") === "cards" ? "cards" : "list";
  } catch {
    return "list";
  }
};

// The open workspace's count leaves out the sessions from before it existed, unless you chose to see them.
const currentSessionCount = (workspace) => {
  const createdAt = Date.parse(workspace?.createdAt ?? "") || 0;
  return showOlderSessions || !createdAt ? state.sessions.length : state.sessions.filter((session) => (session.lastModified ?? 0) >= createdAt).length;
};
const renderSessionSublist = () => {
  if (!state.sessions.length) return "";
  const workspace = currentWorkspace();
  const pinnedIds = new Set(workspace?.pinnedSessions ?? []);
  const archivedIds = new Set(workspace?.archivedSessions ?? []);
  const snoozed = workspace?.snoozedSessions ?? {};
  const isSnoozed = (session) => (snoozed[session.sessionId] ?? 0) > Date.now();
  // A workspace added on a folder with history shows only what started after it; the rest waits under "Anteriores".
  const createdAt = Date.parse(workspace?.createdAt ?? "") || 0;
  const isOlder = (session) => !showOlderSessions && createdAt && (session.lastModified ?? 0) < createdAt && !pinnedIds.has(session.sessionId) && session.sessionId !== state.sessionId;
  const olderCount = state.sessions.filter((session) => createdAt && (session.lastModified ?? 0) < createdAt && !archivedIds.has(session.sessionId)).length;
  const active = state.sessions.filter((session) => !archivedIds.has(session.sessionId) && !isSnoozed(session) && !isOlder(session));
  const archived = state.sessions.filter((session) => archivedIds.has(session.sessionId));
  const snoozedList = state.sessions.filter((session) => !archivedIds.has(session.sessionId) && isSnoozed(session));
  const unreadList = active.filter((session) => isSessionUnread(session) && ![...state.runs.values()].some((candidate) => candidate.sessionId === session.sessionId));
  if (showUnreadSessions && !unreadList.length && !showArchivedSessions && !showSnoozedSessions) showUnreadSessions = false;
  const source = showArchivedSessions ? archived : showSnoozedSessions ? snoozedList : showUnreadSessions ? unreadList : active;
  const ordered = [...source.filter((session) => pinnedIds.has(session.sessionId)), ...source.filter((session) => !pinnedIds.has(session.sessionId))];
  const visible = showAllSessions ? ordered : ordered.slice(0, Math.max(SESSIONS_SHOWN, pinnedIds.size));
  const hidden = ordered.length - visible.length;
  // Two-line rows (variant 2 of the sidebar mockup) for everyone; the old cards are retired.
  const cards = false;
  const pinButton = (session) =>
    `<span class="session-pin${justPinned === session.sessionId ? " is-popping" : ""}" data-pin-session="${session.sessionId}" role="button" tabindex="-1" aria-pressed="${pinnedIds.has(session.sessionId)}" aria-label="${pinnedIds.has(session.sessionId) ? "Desfijar" : "Fijar"} sesión" title="${pinnedIds.has(session.sessionId) ? "Desfijar" : "Fijar arriba"}">${PIN_ICON}</span>`;
  const archiveButton = (session) =>
    `<span class="session-archive" data-archive-session="${session.sessionId}" role="button" tabindex="-1" aria-label="${archivedIds.has(session.sessionId) ? "Reabrir" : "Marcar como lista y archivar"}">${CHECK_ICON}</span>`;
  const snoozeButton = (session) =>
    `<span class="session-delete session-snooze" data-snooze-session="${session.sessionId}" role="button" tabindex="-1" aria-label="${isSnoozed(session) ? "Despertar" : "Posponer"} sesión" title="${isSnoozed(session) ? `Pospuesta hasta ${formatWhen(snoozed[session.sessionId])} · clic para despertarla` : "Posponer"}">${SNOOZE_ICON}</span>`;
  const renameButton = (session) =>
    `<span class="session-delete session-rename" data-rename-session="${session.sessionId}" role="button" tabindex="-1" aria-label="Renombrar sesión">${PENCIL_ICON}</span>`;
  const deleteButton = (session) =>
    `<span class="session-delete" data-delete-session="${session.sessionId}" role="button" tabindex="-1" aria-label="Borrar sesión">${TRASH_ICON}</span>`;
  const rows = visible
    .map((session, index) =>
      cards
        ? `<button type="button" class="session-row session-card" style="--i: ${index}" data-session="${session.sessionId}" aria-current="${session.sessionId === state.sessionId}" aria-label="${escapeHtml(session.title)}">
            <span class="sc-title">${escapeHtml(session.title)}</span>
            <span class="sc-time">${relativeTime(session.lastModified).replace(/^hace /, "")}</span>
            <span class="sc-meta"><i style="background: ${workspace?.color ?? "#a78bfa"}"></i>${(() => {
              const branch = [session.gitBranch, workspace?.git?.branch].find((candidate) => candidate && candidate !== "HEAD");
              return branch ? `${BRANCH_ICON}<span class="sc-branch">${escapeHtml(branch)}</span>` : `<span class="sc-branch is-none">sin git</span>`;
            })()}</span>
            <span class="sc-actions">${pinButton(session)}${snoozeButton(session)}${renameButton(session)}${archiveButton(session)}${deleteButton(session)}</span>
          </button>`
        : (() => {
            const run = [...state.runs.values()].find((candidate) => candidate.sessionId === session.sessionId);
            const branch = [session.gitBranch, workspace?.git?.branch].find((candidate) => candidate && candidate !== "HEAD");
            const isPinned = pinnedIds.has(session.sessionId);
            const unread = !run && isSessionUnread(session);
            // Variant 2 of the row: a node on the timeline tells the state; the second line says what is going on.
            const attention = run ? runAttention(run) : null;
            const isApproval = Boolean(attention);
            const isSub = !isApproval && isSubagentRun(run);
            const node = run ? (isApproval ? ` is-approval${attention === "question" ? " is-question" : ""}` : ` is-live${isSub ? " is-sub" : ""}`) : unread ? " is-new" : "";
            const time = isSnoozed(session) ? `hasta ${formatWhen(snoozed[session.sessionId])}` : run ? "ahora" : relativeTime(session.lastModified).replace(/^hace /, "");
            const sub = run
              ? `<span class="session-activity${isApproval ? " is-approval" : ""}${attention === "question" ? " is-question" : ""}${isSub ? " is-sub" : ""}">${escapeHtml(isApproval ? ATTENTION_LABEL[attention] : run.activity || "Trabajando")}</span>`
              : `${branch ? `${BRANCH_ICON}<span>${escapeHtml(branch)}</span>` : ""}${unread ? `${branch ? '<i aria-hidden="true">·</i>' : ""}<span>respuesta nueva</span>` : ""}`;
            return `<button type="button" class="session-row is-two-line is-node${unread ? " is-unread" : ""}" style="--i: ${index}" data-session="${session.sessionId}" aria-current="${session.sessionId === state.sessionId}" title="${escapeHtml(session.title)}">
            <span class="session-node${node}" aria-hidden="true"></span>
            <span class="session-title">${escapeHtml(session.title)}</span>
            <span class="session-when">${escapeHtml(time)}</span>
            <span class="session-sub">${sub}</span>
            <span class="session-extra">${isPinned ? `<span class="session-pinned" aria-label="Fijada">${PIN_ICON}</span>` : ""}</span>
            <span class="session-actions">${pinButton(session)}${snoozeButton(session)}${renameButton(session)}${deleteButton(session)}</span>
          </button>`;
          })(),
    )
    .join("");
  const more = hidden > 0
    ? `<button type="button" class="session-more" data-sessions-more>Ver ${hidden} más</button>`
    : showAllSessions && ordered.length > SESSIONS_SHOWN ? '<button type="button" class="session-more" data-sessions-more>Ver menos</button>' : "";
  const archivedToggle = (archived.length || showArchivedSessions) && !showSnoozedSessions
    ? `<button type="button" class="session-more" data-sessions-archived>${showArchivedSessions ? "← Volver a las activas" : `Archivadas (${archived.length})`}</button>`
    : "";
  const olderToggle = olderCount && !showArchivedSessions && !showSnoozedSessions
    ? `<button type="button" class="session-more" data-sessions-older>${showOlderSessions ? "Ocultar las anteriores" : `Anteriores al workspace (${olderCount})`}</button>`
    : "";
  const unreadToggle = (unreadList.length || showUnreadSessions) && !showArchivedSessions && !showSnoozedSessions
    ? `<button type="button" class="session-more is-unread-filter" data-sessions-unread aria-pressed="${showUnreadSessions}">${showUnreadSessions ? "← Ver todas" : `No leídas (${unreadList.length})`}</button>`
    : "";
  const snoozedToggle = (snoozedList.length || showSnoozedSessions) && !showArchivedSessions
    ? `<button type="button" class="session-more" data-sessions-snoozed>${showSnoozedSessions ? "← Volver a las activas" : `Pospuestas (${snoozedList.length})`}</button>`
    : "";
  const entering = animateSublist;
  animateSublist = false;
  return `<div class="session-sublist${cards ? " is-cards" : " is-timeline"}${entering ? " is-entering" : ""}">${rows || '<span class="session-empty">Nada por aquí.</span>'}${more}${unreadToggle}${olderToggle}${snoozedToggle}${archivedToggle}</div>`;
};

const DEFAULT_CATEGORIES = ["En curso", "En pausa", "Terminados"];
// "Trabajo" (the old default) and no group both mean "En curso".
// A workspace "En curso" with nothing running for over an hour moves to "En pausa" by itself, and comes back
// with its next activity. The one you have open stays put so the list doesn't move under you. «Nunca en pausa»
// (workspace.neverPause, in its settings) keeps it in "En curso" no matter how long it sits idle.
const AUTO_PAUSE_MS = 60 * 60 * 1000;
const lastActivityOf = (workspace) => (workspace.id === state.workspaceId ? Math.max(workspace.lastActivity ?? 0, ...state.sessions.map((session) => session.lastModified ?? 0)) : workspace.lastActivity ?? 0);
const categoryOf = (workspace) => {
  const group = !workspace.group || workspace.group === "Trabajo" ? "En curso" : workspace.group;
  if (group !== "En curso" || workspace.neverPause || workspace.id === state.workspaceId || runsOfWorkspace(workspace.id).length) return group;
  return Date.now() - lastActivityOf(workspace) > AUTO_PAUSE_MS ? "En pausa" : group;
};
// Categories: collapsible sections ("Trabajo (3)") remembered per name.
let collapsedGroups = new Set();
try {
  collapsedGroups = new Set(JSON.parse(localStorage.getItem("lens-ws-collapsed-groups") ?? "[]"));
} catch {}
// Category order you set by dragging their headers (Fijados always leads); unknown categories keep their place after.
let groupOrder = [];
try {
  groupOrder = JSON.parse(localStorage.getItem("lens-ws-group-order") ?? "[]");
} catch {}
const byGroupOrder = (entries) =>
  entries
    .map((entry, index) => [entry, entry[0] === "Fijados" ? -1e6 : groupOrder.includes(entry[0]) ? groupOrder.indexOf(entry[0]) : 1000 + index])
    .sort((a, b) => a[1] - b[1])
    .map(([entry]) => entry);
const groupHeader = (group, count) =>
  `<button type="button" class="group-header" data-group-toggle="${escapeHtml(group)}" aria-expanded="${!collapsedGroups.has(group)}"${group === "Fijados" ? "" : ` data-group-drag="${escapeHtml(group)}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"`}>
    <span>${escapeHtml(group)} <em>(${count})</em></span><i></i>${group === "Fijados" ? "" : '<b class="group-grip" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><circle cx="9" cy="6" r="1.4"></circle><circle cx="15" cy="6" r="1.4"></circle><circle cx="9" cy="12" r="1.4"></circle><circle cx="15" cy="12" r="1.4"></circle><circle cx="9" cy="18" r="1.4"></circle><circle cx="15" cy="18" r="1.4"></circle></svg></b>'}
    <svg viewBox="0 0 24 24" width="12" height="12"><path d="m6 9 6 6 6-6"></path></svg>
  </button>`;

// Reorder categories by dragging their header: the whole category (header and its workspaces) lifts and follows the
// pointer, the others slide out of the way, and on release it settles into place. Esc cancels; Alt+↑/↓ moves the
// focused category with the keyboard. Moves stay within the top list or within the bottom one.
let groupSort = null;
let groupDragEndedAt = 0;
let sidebarHeldBack = false;
const saveGroupOrder = (shown) => {
  groupOrder = [...shown, ...groupOrder.filter((group) => !shown.includes(group))];
  try {
    localStorage.setItem("lens-ws-group-order", JSON.stringify(groupOrder));
  } catch {}
};
// A category's block: its header plus the rows after it, up to the next header.
const groupBlocks = (zone) =>
  [...zone.children]
    .filter((element) => element.matches(".group-header"))
    .map((header) => {
      const elements = [header];
      for (let next = header.nextElementSibling; next && !next.matches(".group-header, .sidebar-bottom-groups"); next = next.nextElementSibling) elements.push(next);
      const last = elements.at(-1);
      const top = header.offsetTop - parseFloat(getComputedStyle(header).marginTop || 0);
      return { name: header.dataset.groupDrag ?? null, header, elements, top, bottom: last.offsetTop + last.offsetHeight };
    });
const settleGroup = (name, fromTop) => {
  const header = byId("workspace-list").querySelector(`[data-group-drag="${CSS.escape(name)}"]`);
  if (!header) return;
  const block = groupBlocks(header.parentElement).find((candidate) => candidate.name === name);
  const delta = fromTop - block.top;
  if (!delta || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const element of block.elements) {
    element.animate([{ transform: `translateY(${delta}px)${element === header ? " scale(1.02)" : ""}` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
  }
  header.animate([{ backgroundColor: "color-mix(in srgb, var(--accent, #c6f432) 14%, transparent)" }, { backgroundColor: "transparent" }], { duration: 700, easing: "ease-out" });
};
const endGroupSort = (commit) => {
  const sort = groupSort;
  groupSort = null;
  if (!sort?.active) return;
  groupDragEndedAt = Date.now();
  byId("workspace-list").classList.remove("is-sorting");
  const visualTop = sort.dragged.top + sort.dy;
  for (const block of sort.blocks) for (const element of block.elements) {
    element.style.transform = "";
    element.style.transition = "";
    element.classList.remove("is-lifted", "is-lifted-row");
  }
  const changed = commit && sort.target !== sort.from;
  if (changed) {
    const names = sort.movable.map((block) => block.name);
    names.splice(sort.from, 1);
    names.splice(sort.target, 0, sort.dragged.name);
    const others = [...byId("workspace-list").querySelectorAll("[data-group-drag]")].map((header) => header.dataset.groupDrag).filter((name) => !names.includes(name));
    saveGroupOrder(sort.zoneIsBottom ? [...others, ...names] : [...names, ...others]);
  }
  sidebarHeldBack = false;
  lastSidebarKey = "";
  renderSidebar();
  settleGroup(sort.dragged.name, visualTop);
};
byId("workspace-list").addEventListener("pointerdown", (event) => {
  const header = event.button === 0 && event.target.closest?.(".group-header[data-group-drag]");
  if (!header) return;
  groupSort = { header, startY: event.clientY, pointerId: event.pointerId, active: false };
});
window.addEventListener("pointermove", (event) => {
  const sort = groupSort;
  if (!sort || event.pointerId !== sort.pointerId) return;
  const dy = event.clientY - sort.startY;
  if (!sort.active) {
    if (Math.abs(dy) < 5) return;
    const zone = sort.header.parentElement;
    const blocks = groupBlocks(zone);
    const movable = blocks.filter((block) => block.name);
    const from = movable.findIndex((block) => block.header === sort.header);
    if (from < 0) return void (groupSort = null);
    Object.assign(sort, { active: true, zoneIsBottom: zone.classList.contains("sidebar-bottom-groups"), blocks, movable, from, target: from, dragged: movable[from], scroller: byId("workspace-list") });
    sort.span = (movable[from + 1]?.top ?? sort.dragged.bottom + 8) - sort.dragged.top;
    sidebarHeldBack = true;
    byId("workspace-list").classList.add("is-sorting");
    sort.header.setPointerCapture?.(event.pointerId);
    for (const element of sort.dragged.elements) element.classList.add(element === sort.header ? "is-lifted" : "is-lifted-row");
  }
  // Nudge the list when the pointer reaches its top or bottom edge.
  const box = sort.scroller.getBoundingClientRect();
  if (event.clientY < box.top + 36) sort.scroller.scrollTop -= 10;
  else if (event.clientY > box.bottom - 36) sort.scroller.scrollTop += 10;
  sort.dy = dy;
  for (const element of sort.dragged.elements) element.style.transform = `translateY(${dy}px)${element === sort.header ? " scale(1.02)" : ""}`;
  // Where it would land: the dragged block's middle against the others' middles.
  const middle = sort.dragged.top + dy + (sort.dragged.bottom - sort.dragged.top) / 2;
  let target = sort.from;
  sort.movable.forEach((block, index) => {
    const blockMiddle = (block.top + block.bottom) / 2;
    if (index < sort.from && middle < blockMiddle) target = Math.min(target, index);
    if (index > sort.from && middle > blockMiddle) target = Math.max(target, index);
  });
  sort.target = target;
  sort.movable.forEach((block, index) => {
    if (block === sort.dragged) return;
    const shift = index >= target && index < sort.from ? sort.span : index <= target && index > sort.from ? -sort.span : 0;
    for (const element of block.elements) element.style.transform = shift ? `translateY(${shift}px)` : "";
  });
});
window.addEventListener("pointerup", (event) => {
  if (groupSort && event.pointerId === groupSort.pointerId) endGroupSort(true);
});
window.addEventListener("pointercancel", () => groupSort && endGroupSort(false));
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && groupSort?.active) {
    event.preventDefault();
    groupSort.target = groupSort.from;
    endGroupSort(false);
  }
});
byId("workspace-list").addEventListener("keydown", (event) => {
  const header = event.altKey && ["ArrowUp", "ArrowDown"].includes(event.key) && event.target.closest?.(".group-header[data-group-drag]");
  if (!header) return;
  event.preventDefault();
  const zone = header.parentElement;
  const names = groupBlocks(zone).filter((block) => block.name).map((block) => block.name);
  const from = names.indexOf(header.dataset.groupDrag);
  const to = from + (event.key === "ArrowUp" ? -1 : 1);
  if (to < 0 || to >= names.length) return;
  const before = groupBlocks(zone).find((block) => block.name === names[from]).top;
  names.splice(to, 0, names.splice(from, 1)[0]);
  const others = [...byId("workspace-list").querySelectorAll("[data-group-drag]")].map((candidate) => candidate.dataset.groupDrag).filter((name) => !names.includes(name));
  saveGroupOrder(zone.classList.contains("sidebar-bottom-groups") ? [...others, ...names] : [...names, ...others]);
  lastSidebarKey = "";
  renderSidebar();
  settleGroup(header.dataset.groupDrag, before);
  byId("workspace-list").querySelector(`[data-group-drag="${CSS.escape(header.dataset.groupDrag)}"]`)?.focus();
});

// ── Workspace context menu ──
const contextMenu = document.createElement("div");
contextMenu.className = "ctx-menu";
contextMenu.setAttribute("role", "menu");
contextMenu.hidden = true;
document.body.append(contextMenu);
const closeContextMenu = () => (contextMenu.hidden = true);
const openContextMenu = (workspace, x, y) => {
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...state.workspaces.map(categoryOf)])];
  contextMenu.innerHTML = `
    <div class="ctx-title">${escapeHtml(workspace.name)}</div>
    <div class="ctx-sub">
      <button type="button" role="menuitem" class="ctx-item has-sub">Mover a <svg viewBox="0 0 24 24" width="12" height="12"><path d="m9 6 6 6-6 6"></path></svg></button>
      <div class="ctx-submenu" role="menu">
        ${categories.map((category) => `<button type="button" role="menuitemradio" class="ctx-item" data-ctx-move="${escapeHtml(category)}" aria-checked="${categoryOf(workspace) === category}">${escapeHtml(category)}${categoryOf(workspace) === category ? '<span class="ctx-check">✓</span>' : ""}</button>`).join("")}
        <i class="ctx-sep"></i>
        <button type="button" role="menuitem" class="ctx-item" data-ctx-new>Nueva categoría…</button>
      </div>
    </div>
    <button type="button" role="menuitem" class="ctx-item" data-ctx-pin>${workspace.pinned ? "Desfijar" : "Fijar arriba"}</button>
    <button type="button" role="menuitem" class="ctx-item" data-ctx-settings>Configurar…</button>
    <i class="ctx-sep"></i>
    <button type="button" role="menuitem" class="ctx-item is-danger" data-ctx-remove>Quitar de Lens</button>`;
  contextMenu.dataset.workspace = workspace.id;
  contextMenu.hidden = false;
  const width = contextMenu.offsetWidth;
  const height = contextMenu.offsetHeight;
  contextMenu.style.left = `${Math.min(x, window.innerWidth - width - 8)}px`;
  contextMenu.style.top = `${Math.min(y, window.innerHeight - height - 8)}px`;
  contextMenu.classList.toggle("opens-left", x + width + 200 > window.innerWidth);
};
contextMenu.addEventListener("click", async (event) => {
  const workspace = state.workspaces.find((candidate) => candidate.id === contextMenu.dataset.workspace);
  if (!workspace) return closeContextMenu();
  const move = event.target.closest("[data-ctx-move]");
  if (move) {
    closeContextMenu();
    await saveWorkspaceField(workspace, { group: move.dataset.ctxMove });
    return;
  }
  if (event.target.closest("[data-ctx-new]")) {
    closeContextMenu();
    const name = prompt("Nombre de la nueva categoría", "En pausa");
    if (name?.trim()) await saveWorkspaceField(workspace, { group: name.trim() });
    return;
  }
  if (event.target.closest("[data-ctx-pin]")) {
    closeContextMenu();
    await saveWorkspaceField(workspace, { pinned: !workspace.pinned });
    return;
  }
  if (event.target.closest("[data-ctx-settings]")) {
    closeContextMenu();
    openWorkspaceSettings(workspace.id);
    return;
  }
  if (event.target.closest("[data-ctx-remove]")) {
    closeContextMenu();
    if (!confirm(`¿Quitar "${workspace.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
    await api(`/workspaces/${workspace.id}`, { method: "DELETE" }).catch(() => {});
    state.workspaces = state.workspaces.filter((candidate) => candidate !== workspace);
    if (state.workspaceId === workspace.id) state.workspaceId = null;
    renderAll();
  }
});
document.addEventListener("pointerdown", (event) => {
  if (!contextMenu.hidden && !contextMenu.contains(event.target)) closeContextMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeContextMenu();
});

const pendingAnnotations = (workspaceId) => state.agentation.pending?.[workspaceId] ?? 0;

// ── Composer ─────────────────────────────────────────────────────────────────

// Grows with the text from 2 to 7 lines, then scrolls.
const PROMPT_MIN_HEIGHT = 64;
const PROMPT_MAX_HEIGHT = 220;
const autosizePrompt = () => {
  const prompt = byId("prompt");
  prompt.style.height = "auto";
  prompt.style.height = `${Math.min(PROMPT_MAX_HEIGHT, Math.max(PROMPT_MIN_HEIGHT, prompt.scrollHeight))}px`;
};

// The composer menu (beUI Prompt Bar): "/" lists commands and skills, "@" lists apps (MCP servers), project
// files and "attach an image". One highlight glides to the active row; ↑↓ move, Enter/Tab pick, Esc closes.
const MENU_TRIGGER = /(?:^|\s)(?:(@)([^\s@]*)|\/([^\s/]*))$/;
const MENU_LIMIT = 9;
const menu = { kind: null, rows: [], active: 0, engaged: false, commands: null, commandsFor: null, requestId: 0 };
const MENU_ICONS = {
  attach: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>',
  app: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z"></path></svg>',
  file: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg>',
  command: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M7 21 17 3"></path></svg>',
  skill: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>',
};

const loadCommands = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return [];
  if (menu.commandsFor !== workspace.id || !menu.commands) {
    menu.commandsFor = workspace.id;
    menu.commands = await api(`/workspaces/${workspace.id}/commands`).catch(() => []);
  }
  return menu.commands;
};

const menuToken = () => {
  const prompt = byId("prompt");
  const match = MENU_TRIGGER.exec(prompt.value.slice(0, prompt.selectionStart));
  if (!match) return null;
  return match[1] ? { kind: "at", query: match[2] } : { kind: "slash", query: match[3] };
};

const closeComposerMenu = () => {
  menu.kind = null;
  menu.rows = [];
  byId("slash-menu").hidden = true;
};

const renderComposerMenu = () => {
  const element = byId("slash-menu");
  element.hidden = !menu.kind;
  if (!menu.kind) return;
  element.innerHTML =
    '<span class="menu-glide" aria-hidden="true"></span>' +
    (menu.rows.length
      ? menu.rows
          .map(
            (row, index) => `<button type="button" class="slash-option" role="option" data-menu-row="${index}" aria-selected="${index === menu.active}">
              <span class="menu-icon">${row.avatar ? `<canvas data-agent-avatar='${escapeHtml(JSON.stringify(row.avatar))}' width="40" height="40" style="width: 20px; height: 20px"></canvas>` : MENU_ICONS[row.icon]}</span>
              <span class="slash-name">${escapeHtml(row.name)}</span>
              <span class="slash-description">${escapeHtml(row.description ?? "")}</span>
              ${row.tag ? `<span class="slash-source">${escapeHtml(row.tag)}</span>` : ""}
            </button>`,
          )
          .join("")
      : `<div class="menu-empty">Nada coincide con “${escapeHtml(menu.query ?? "")}”</div>`) +
    `<div class="menu-hint">${menu.kind === "at" ? "Escribe para buscar agentes, archivos y apps" : "Escribe para buscar comandos y skills"}</div>`;
  paintAgentAvatars(element);
  glideComposerMenu();
};

// One highlight floats to the active row instead of each row lighting up on its own.
const glideComposerMenu = () => {
  const element = byId("slash-menu");
  const glide = element.querySelector(".menu-glide");
  const row = element.querySelector(`[data-menu-row="${menu.active}"]`);
  for (const option of element.querySelectorAll("[data-menu-row]")) {
    option.setAttribute("aria-selected", String(Number(option.dataset.menuRow) === menu.active));
  }
  if (!glide || !row) return;
  glide.style.top = `${row.offsetTop}px`;
  glide.style.height = `${row.offsetHeight}px`;
  glide.style.opacity = menu.engaged ? "1" : "0";
  row.scrollIntoView({ block: "nearest" });
};

const updateComposerMenu = async () => {
  const token = menuToken();
  if (!token) return closeComposerMenu();
  const requestId = ++menu.requestId;
  const needle = token.query.toLowerCase();
  let rows = [];
  if (token.kind === "slash") {
    const commands = await loadCommands();
    const startsWith = commands.filter((command) => command.name.toLowerCase().startsWith(needle));
    const contains = commands.filter((command) => !startsWith.includes(command) && command.name.toLowerCase().includes(needle));
    rows = [...startsWith, ...contains].map((command) => ({
      kind: "command",
      icon: command.source.startsWith("Skill") ? "skill" : "command",
      name: `/${command.name}`,
      insert: `/${command.name} `,
      description: command.description,
      tag: command.source,
    }));
  } else {
    const workspace = currentWorkspace();
    const found = workspace
      ? await api(`/workspaces/${workspace.id}/mentions?q=${encodeURIComponent(token.query)}`).catch(() => ({ apps: [], files: [] }))
      : { apps: [], files: [] };
    const agents = (await loadAgentLibrary({ quiet: true })).filter((agent) => agentAppliesHere(agent) && `${agent.id} ${agent.name} ${agent.label}`.toLowerCase().includes(needle));
    rows = [
      ...agents.map((agent) => ({ kind: "agent", avatar: agent.avatar, name: agent.name, insert: `@${agent.id} `, description: agent.label || agent.description, tag: "Agente" })),
      ...("adjuntar imagen".includes(needle) ? [{ kind: "attach", icon: "attach", name: "Adjuntar imagen", description: "Desde tu computador" }] : []),
      ...found.apps.map((app) => ({ kind: "app", icon: "app", name: app.name, insert: `@${app.name} `, description: "App conectada (MCP)", tag: app.scope })),
      ...found.files.map((file) => ({
        kind: "file",
        icon: "file",
        name: file.split("/").pop(),
        insert: `@${file} `,
        description: file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "",
      })),
    ];
  }
  if (requestId !== menu.requestId) return;
  const isSameMenu = menu.kind === token.kind && menu.query === token.query;
  menu.kind = token.kind;
  menu.query = token.query;
  menu.rows = rows.slice(0, MENU_LIMIT);
  if (!isSameMenu) {
    menu.active = 0;
    menu.engaged = false;
  }
  renderComposerMenu();
};

const pickComposerRow = (row) => {
  const prompt = byId("prompt");
  const before = prompt.value.slice(0, prompt.selectionStart).replace(/(^|\s)[@/][^\s]*$/, "$1");
  const after = prompt.value.slice(prompt.selectionStart);
  const inserted = row.kind === "attach" ? before : before + row.insert;
  prompt.value = inserted + after;
  prompt.setSelectionRange(inserted.length, inserted.length);
  prompt.focus();
  closeComposerMenu();
  autosizePrompt();
  if (row.kind === "attach") byId("file-input").click();
};

const handleSlashKey = (event) => {
  if (!menu.kind) return false;
  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && menu.rows.length) {
    const step = event.key === "ArrowDown" ? 1 : -1;
    menu.active = (menu.active + step + menu.rows.length) % menu.rows.length;
    menu.engaged = true;
    glideComposerMenu();
  } else if (((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") && menu.rows.length) {
    pickComposerRow(menu.rows[menu.active]);
  } else if (event.key === "Escape") {
    closeComposerMenu();
  } else {
    return false;
  }
  event.preventDefault();
  return true;
};

byId("slash-menu").addEventListener("mousedown", (event) => {
  const option = event.target.closest("[data-menu-row]");
  if (!option) return;
  event.preventDefault();
  pickComposerRow(menu.rows[Number(option.dataset.menuRow)]);
});
byId("slash-menu").addEventListener("mouseover", (event) => {
  const option = event.target.closest("[data-menu-row]");
  if (!option) return;
  menu.active = Number(option.dataset.menuRow);
  menu.engaged = true;
  glideComposerMenu();
});
byId("slash-menu").addEventListener("mouseleave", () => {
  menu.engaged = false;
  glideComposerMenu();
});

// ── Thread ──────────────────────────────────────────────────────────────────

// Beautiful UI's stream tail: the last few characters arrive blurred and fade in as more text lands.
const STREAM_TAIL_CHARS = 18;
const renderStreaming = (text) => {
  if (appearance.streamMotion !== "classic") return `<div class="message-assistant streaming is-live">${chipifySources(renderMarkdown(text))}</div>`;
  const cut = Math.max(0, text.length - STREAM_TAIL_CHARS);
  const settled = text.slice(0, cut);
  const tail = text.slice(cut);
  return `<div class="message-assistant streaming">${renderMarkdown(settled)}<span class="stream-tail">${escapeHtml(tail)}</span></div>`;
};

// Long answers: the finished paragraphs of the live answer stay as they are and only the rest is rebuilt each frame.
// A part freezes only once all its words finished animating, and only at a safe break (outside code, and not where
// a list, table, quote, heading or indented block continues), so the result matches rebuilding everything.
const liveFreeze = new Map();
const SAFE_BREAK = /\n\n(?=[^\s>|*+\-\d#`])/g;
const freezablePrefix = (text) => {
  let best = "";
  for (const match of text.matchAll(SAFE_BREAK)) {
    const prefix = text.slice(0, match.index);
    if ((prefix.match(/```/g) ?? []).length % 2 === 0) best = prefix;
  }
  return best;
};
// Counts words exactly as wrapLiveWords numbers them, so the tail keeps its place on the clock.
const countLiveWords = (html) => {
  const box = document.createElement("div");
  box.innerHTML = html;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (node.nodeType === Node.ELEMENT_NODE) return isInlineCode(node) && !node.closest(".source-chip, .url-pill, .source-icon, .file-chip, .local-file") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      return node.parentElement.closest("pre, code, .source-chip, .url-pill, .source-icon, .file-chip, .local-file") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  let count = 0;
  while (walker.nextNode()) {
    if (walker.currentNode.nodeType === Node.ELEMENT_NODE) {
      count += 1;
      continue;
    }
    for (const part of walker.currentNode.textContent.split(/(\s+)/)) {
      if (!part.trim()) continue;
      count += appearance.streamUnit === "char" ? [...part].length : 1;
    }
  }
  return count;
};
// Returns true when it patched the live answer in place; false means "do the full rebuild as before".
const patchLiveAnswer = (live, text, run, workspaceColor) => {
  if (["classic", "bloques"].includes(appearance.streamMotion) || !live.classList.contains("is-live")) return false;
  const clock = clockFor(run.runId);
  let frozen = liveFreeze.get(run.runId);
  if (frozen && !text.startsWith(frozen.source)) frozen = null;
  const candidate = freezablePrefix(text);
  if (candidate.length > (frozen?.source.length ?? 0)) {
    const html = chipifySources(renderMarkdown(candidate));
    const words = countLiveWords(html);
    const lastBorn = clock.born[words - 1];
    if (words && lastBorn !== undefined && performance.now() - lastBorn > Number(appearance.streamSettle) + 150) {
      frozen = { source: candidate, words, html };
      liveFreeze.set(run.runId, frozen);
    }
  }
  if (!frozen) return false;
  if (live.dataset.frozenLength !== String(frozen.source.length)) {
    live.innerHTML = frozen.html;
    for (const child of live.children) child.dataset.frozen = "";
    live.dataset.frozenLength = String(frozen.source.length);
  }
  for (const child of [...live.childNodes]) if (!(child.nodeType === 1 && "frozen" in child.dataset)) child.remove();
  live.insertAdjacentHTML("beforeend", chipifySources(renderMarkdown(text.slice(frozen.source.length))));
  if (!live.dataset.styled) {
    streamStyle(live, workspaceColor);
    live.dataset.styled = "1";
  }
  const now = performance.now();
  const slot = 1000 / Number(appearance.streamSpeed);
  wrapLiveWords(
    live,
    (index) => {
      if (clock.born[index] === undefined) {
        const backlog = clock.last - now;
        const next = Math.max(now, clock.last + (backlog > STREAM_BACKLOG_MS ? slot / 3 : slot));
        clock.born[index] = next;
        clock.last = next;
      }
      return clock.born[index];
    },
    now,
    { offset: frozen.words },
  );
  return true;
};
if (location.search.includes("streamtest")) window.__streamTest = { patchLiveAnswer, renderStreaming, freezablePrefix, countLiveWords, clockFor, renderMarkdown, chipifySources, animateStreaming };

// Only items the user hasn't seen yet animate in; every render rebuilds the list, so remember what was shown.
const shownItemIds = new Set();
// The raw text of each answer, for its copy button.
const messageTexts = new Map();
document.addEventListener("click", async (event) => {
  const copy = event.target.closest?.("[data-copy-message]");
  if (!copy) return;
  try {
    await navigator.clipboard.writeText(messageTexts.get(copy.dataset.copyMessage) ?? "");
    copy.classList.add("is-copied");
    setTimeout(() => copy.classList.remove("is-copied"), 1400);
  } catch {}
});
const enterClass = (id) => {
  if (shownItemIds.has(id)) return "";
  shownItemIds.add(id);
  return " enter";
};

// ── Checkpoints: each request a Workspaces run made has a point to go back to; its message shows the button ──
const REWIND_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg>';
const checkpointsByWorkspace = new Map();
const checkpointTextKey = (text) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
const loadCheckpoints = async (workspaceId) => {
  checkpointsByWorkspace.set(workspaceId, await api(`/workspaces/${workspaceId}/checkpoints`).catch(() => []));
};
const checkpointForText = (text) => {
  const key = checkpointTextKey(text);
  if (!key) return null;
  const list = checkpointsByWorkspace.get(state.workspaceId) ?? [];
  return [...list].reverse().find((checkpoint) => (!checkpoint.sessionId || !state.sessionId || checkpoint.sessionId === state.sessionId) && checkpoint.text && key.startsWith(checkpoint.text)) ?? null;
};
// The full text of each of your messages, so "Editar desde acá" can put it back in the composer.
const userTexts = new Map();
// Puts one of your messages back in the composer, ready to fix and send again.
const putPromptBack = (textId) => {
  const original = userTexts.get(textId);
  if (!original) return false;
  const prompt = byId("prompt");
  prompt.value = original;
  autosizePrompt();
  prompt.focus();
  prompt.setSelectionRange(prompt.value.length, prompt.value.length);
  return true;
};
const rewindTo = async (checkpointId, textId) => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  const preview = await api(`/workspaces/${workspace.id}/checkpoints/${checkpointId}/preview`).catch((error) => ({ error: error.message }));
  if (preview.error) return notify({ kind: "error", title: "No se pudo volver atrás", body: preview.error });
  if (!preview.changes.length) {
    const isBack = putPromptBack(textId);
    return notify({ kind: "info", title: "No había archivos que deshacer", body: `Los archivos ya estaban como antes de ese pedido.${isBack ? " Tu pedido volvió al composer para corregirlo." : ""}` });
  }
  const labels = { M: "vuelve como estaba", D: "se recupera", A: "se borra (lo creó después)" };
  const rows = preview.changes.slice(0, 40).map((change) => `<li><i>${escapeHtml(change.status)}</i> ${escapeHtml(change.path)} <span>${labels[change.status] ?? "cambia"}</span></li>`).join("");
  const isConfirmed = await confirmAction({
    title: `¿Vuelvo los archivos a antes de este pedido?`,
    detail: `<blockquote>${escapeHtml(preview.checkpoint.text)}</blockquote><ul class="confirm-files">${rows}${preview.changes.length > 40 ? `<li>y ${preview.changes.length - 40} más</li>` : ""}</ul><p>Los commits que se hayan hecho después no se tocan.</p>`,
    confirmLabel: "Volver y editar",
  });
  if (!isConfirmed) return;
  const result = await api(`/workspaces/${workspace.id}/checkpoints/${checkpointId}/restore`, { method: "POST" }).catch((error) => ({ error: error.message }));
  if (result.error) return notify({ kind: "error", title: "No se pudo volver atrás", body: result.error });
  const original = putPromptBack(textId);
  notify({ kind: "finished", title: "Listo, volviste atrás", body: `${result.restored} ${result.restored === 1 ? "archivo restaurado" : "archivos restaurados"}${result.deleted ? ` y ${result.deleted} ${result.deleted === 1 ? "borrado" : "borrados"}` : ""}.${original ? " Tu pedido volvió al composer para corregirlo." : ""}` });
  refreshGit(workspace.id);
};
document.addEventListener("click", (event) => {
  const rewind = event.target.closest("[data-rewind]");
  if (rewind) void rewindTo(rewind.dataset.rewind, rewind.dataset.rewindText);
});

const LONG_MESSAGE_CHARS = 420;
const LONG_MESSAGE_LINES = 6;
const expandedMessages = new Set();
document.addEventListener("click", (event) => {
  const toggle = event.target.closest("[data-expand-message]");
  if (!toggle) return;
  const messageId = toggle.dataset.expandMessage;
  if (expandedMessages.has(messageId)) expandedMessages.delete(messageId);
  else expandedMessages.add(messageId);
  const message = toggle.closest(".message-user");
  message.classList.toggle("is-open", expandedMessages.has(messageId));
  toggle.textContent = expandedMessages.has(messageId) ? "Ver menos" : "Ver todo";
});


// Your message as you meant it: the typed text, with what Workspaces appended for Claude (quotes, files, design
// references, terminal snippets, agent hand-offs) shown as cards and chips instead of raw text.
const CHIP_FILE_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path><path d="M14 3v5h5"></path></svg>';
const CHIP_REF_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg>';
const CHIP_TERMINAL_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="m5 8 4 4-4 4M12 17h7"></path></svg>';
const parseUserMessage = (raw) => {
  let text = String(raw ?? "");
  const result = { text: "", quotes: [], files: [], references: [], snippets: [], imageCount: 0, fromBoard: false };
  // A run started from the board ("Mandar a Claude"): shown as the pedido itself, with a "Desde el tablero" chip.
  const boardMatch = text.match(/^Pedido del tablero #[\w-]+: ([\s\S]*?)\n\nYa está anotado:[^\n]*$/);
  if (boardMatch) {
    result.fromBoard = true;
    text = boardMatch[1];
  }
  // Code-fenced snippets from the terminal or a diff.
  text = text.replace(/(?:^|\n\n)De (la terminal|el Diff[^:\n]*):\n```\w*\n([\s\S]*?)\n```/g, (_, label, body) => {
    result.snippets.push({ label: label === "la terminal" ? "Terminal" : label.replace(/^el /, ""), text: body });
    return "";
  });
  const blocks = text.split(/\n{2,}/);
  const kept = [];
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^Delega lo que pido con @/.test(trimmed) || /^Imágenes adjuntas \(también en disco\)/.test(trimmed) || /^Agentes para este pedido:/.test(trimmed)) continue;
    if (/^📎 \d+ imagen/.test(trimmed)) {
      result.imageCount = Number(trimmed.match(/\d+/)[0]);
      continue;
    }
    if (trimmed.startsWith("De dónde vienen los adjuntos:")) continue;
    if (trimmed.startsWith("Archivos adjuntos (ábrelos con Read):")) {
      result.files.push(...trimmed.split("\n").slice(1).map((line) => line.replace(/^-\s*/, "").trim()).filter(Boolean));
      continue;
    }
    if (trimmed.startsWith("Referencias de diseño elegidas")) {
      result.references.push(...trimmed.split("\n").slice(1).map((line) => line.replace(/^-\s*/, "").trim()).filter(Boolean));
      continue;
    }
    if (trimmed.split("\n").every((line) => line.startsWith(">")) && !kept.length) {
      result.quotes.push(trimmed.split("\n").map((line) => line.replace(/^>\s?/, "")).join("\n"));
      continue;
    }
    kept.push(block);
  }
  result.text = kept.join("\n\n").trim();
  return result;
};
// Thumbnails: the images you just sent (kept in this tab), or the ones in the transcript for older messages.
const sentImages = new Map();
const userImagesFor = (item, parsed) => {
  if (sentImages.has(item.id)) return sentImages.get(item.id);
  const count = item.images || parsed.imageCount;
  if (!count || !item.imageMessage || !state.sessionId) return [];
  return Array.from({ length: count }, (_, index) => `/api/workspaces/${state.workspaceId}/sessions/${state.sessionId}/image?msg=${encodeURIComponent(item.imageMessage)}&i=${index}`);
};
// Agent triggers that depend on your message (attached images or PDFs, words in it, "always"): the message carries
// the instruction to hand that part to each matching agent, so the thread shows them working. Agents you already
// called with @ aren't repeated. Triggers that depend on what Claude does (files changed) live in the session rules.
const foldText = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const agentTriggerNote = (typedText) => {
  const folded = foldText(typedText);
  const images = state.attachments.filter((attachment) => attachment.isImage && attachment.path).map((attachment) => attachment.path);
  const pdfs = state.attachments.filter((attachment) => !attachment.isImage && /\.pdf$/i.test(attachment.name ?? "") && attachment.path).map((attachment) => attachment.path);
  const lines = [];
  const byWord = [];
  for (const agent of agentLibrary.list.filter(agentAppliesHere)) {
    if (new RegExp(`(^|\\s)@${agent.id}(?![\\w-])`).test(typedText)) continue;
    const triggers = agent.triggers ?? {};
    const call = `pásale esto al subagente "${agent.id}" (${agent.name}) con la herramienta Agent y subagent_type "${agent.id}"`;
    if (triggers.images && images.length) lines.push(`- Imágenes adjuntas (también en disco):\n${images.map((path) => `  - ${path}`).join("\n")}\n  Antes de responder, ${call}, dándole estas rutas, y usa lo que te devuelva.`);
    else if (triggers.pdfs && pdfs.length) lines.push(`- PDFs adjuntos: ${pdfs.join(", ")}. Antes de responder, ${call} con esas rutas.`);
    else if (triggers.always) lines.push(`- Siempre: ${call} para lo que le corresponde.`);
    else {
      const word = (triggers.keywords ?? []).find((keyword) => new RegExp(`(^|[^\\p{L}])${foldText(keyword).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "u").test(folded));
      if (word) byWord.push({ agent, word });
    }
  }
  // A word is a guess, not an order: Claude asks which of the matching agents to use (or none) before starting.
  // AskUserQuestion takes up to 4 options: the 3 best matches plus "Sin agente".
  byWord.splice(3);
  if (byWord.length) {
    const options = byWord.map(({ agent, word }) => `  - label "${agent.name}", description "${agent.description.replace(/"/g, "'")} (por «${word}»)"`).join("\n");
    lines.push(`- Tu pedido podría ir a ${byWord.length === 1 ? "un agente" : "varios agentes"}. Antes de empezar, pregúntame con la herramienta AskUserQuestion (header "Agente", multiSelect ${byWord.length > 1 ? "true" : "false"}) cuál usar, con estas opciones:\n${options}\n  - label "Sin agente", description "Lo haces tú directamente"\n  Luego pásale el pedido a cada agente que elija con la herramienta Agent y su subagent_type (${byWord.map(({ agent }) => `"${agent.name}" → "${agent.id}"`).join(", ")}); si elijo "Sin agente", hazlo tú.`);
  }
  return lines.length ? `Agentes para este pedido:\n${lines.join("\n")}` : "";
};
const renderItem = (item) => {
  if (item.kind === "text" && item.role === "user") {
    const parsed = parseUserMessage(item.text);
    userTexts.set(item.id, parsed.text);
    const checkpoint = checkpointForText(item.text);
    // Long messages show their first lines; "Ver todo" opens the rest (kept open across re-renders).
    const isLong = parsed.text.length > LONG_MESSAGE_CHARS || parsed.text.split("\n").length > LONG_MESSAGE_LINES;
    const isOpen = expandedMessages.has(item.id);
    const images = userImagesFor(item, parsed);
    const thumbs = images.length
      ? `<div class="message-user-images">${images.slice(0, 4).map((src, index) => `<button type="button" class="message-user-image" data-feature-zoom="${escapeHtml(src)}" aria-label="Ver imagen ${index + 1}"><img src="${escapeHtml(src)}" alt="" loading="lazy">${index === 3 && images.length > 4 ? `<span>+${images.length - 4}</span>` : ""}</button>`).join("")}</div>`
      : "";
    const quotes = parsed.quotes.map((quote) => `<div class="message-user-quote">${escapeHtml(quote)}</div>`).join("");
    // A request that came from a Lens annotation says so, with the page it was made on.
    const annotationPage = parsed.text.match(/## Page Feedback:\s*(\S+)/)?.[1];
    const chips = [
      ...(annotationPage ? [`<span class="message-user-chip is-annotation" data-tip="Viene de una anotación de Lens en ${escapeHtml(annotationPage)}"><svg viewBox="0 0 24 24" class="ichip-icon" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"></path><path d="M12 8v5M9.5 10.5h5"></path></svg>Anotación · ${escapeHtml(annotationPage)}</span>`] : []),
      ...(parsed.fromBoard ? ['<span class="message-user-chip is-board" data-board-in data-tip="Desde el tablero · clic para abrirlo" aria-label="Desde el tablero"><svg viewBox="0 0 24 24" class="ichip-icon" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.5"></rect><rect x="10" y="4" width="5" height="10" rx="1.5"></rect><rect x="17" y="4" width="4" height="6" rx="1.5"></rect></svg></span>'] : []),
      ...parsed.files.map((path) => `<span class="message-user-chip" title="${escapeHtml(path)}">${CHIP_FILE_ICON}${escapeHtml(path.split("/").pop())}</span>`),
      ...parsed.references.map((reference) => `<span class="message-user-chip" title="${escapeHtml(reference)}">${CHIP_REF_ICON}${escapeHtml(reference.split(":")[0].replace(/^#\d+\s*/, ""))}</span>`),
      ...parsed.snippets.map((snippet) => `<span class="message-user-chip" title="${escapeHtml(snippet.text.slice(0, 300))}">${CHIP_TERMINAL_ICON}${escapeHtml(snippet.label)}</span>`),
    ].join("");
    const bubble = parsed.text || quotes || chips
      ? `<div class="message-user${enterClass(item.id)}${isLong ? " is-long" : ""}${isOpen ? " is-open" : ""}" data-user-id="${escapeHtml(item.id)}">${quotes}${parsed.text ? `<div class="message-user-text">${escapeHtml(parsed.text)}</div>` : ""}${chips ? `<div class="message-user-chips">${chips}</div>` : ""}${isLong ? `<button type="button" class="message-more" data-expand-message="${escapeHtml(item.id)}">${isOpen ? "Ver menos" : "Ver todo"}</button>` : ""}</div>`
      : `<div class="message-user is-empty" data-user-id="${escapeHtml(item.id)}"></div>`;
    const message = thumbs ? `<div class="message-user-stack">${thumbs}${bubble}</div>` : bubble;
    return checkpoint
      ? `<div class="message-user-row">${message}<button type="button" class="message-rewind" data-rewind="${checkpoint.id}" data-rewind-text="${escapeHtml(item.id)}" title="Deja los archivos como estaban antes de este pedido y te devuelve el pedido al composer para corregirlo">${REWIND_ICON}Editar desde acá</button></div>`
      : message;
  }
  if (item.kind === "text") {
    messageTexts.set(item.id, item.text);
    const meta = `<div class="message-meta">${item.at ? `<time title="${escapeHtml(new Date(item.at).toLocaleString("es"))}">${formatWhen(item.at)}</time>` : ""}<button type="button" class="message-copy" data-copy-message="${escapeHtml(item.id)}" aria-label="Copiar respuesta" title="Copiar"><svg viewBox="0 0 24 24" width="13" height="13"><rect x="9" y="9" width="12" height="12" rx="2.5"></rect><path d="M5 15V5a2 2 0 0 1 2-2h10"></path></svg></button></div>`;
    return `<div class="message-assistant${enterClass(item.id)}" data-text-id="${escapeHtml(item.id)}">${chipifySources(renderMarkdown(item.text))}${meta}</div>`;
  }
  if (item.kind === "tool") {
    const output = item.output ? `<pre>${escapeHtml(item.output)}</pre>` : "";
    return `<details class="tool${enterClass(item.id)}" data-status="${item.status}" data-tool="${escapeHtml(item.id)}">
      <summary><span class="tool-dot"></span><span class="tool-name">${escapeHtml(item.name)}</span><span class="tool-summary">${escapeHtml(item.summary ?? "")}</span></summary>${output}</details>`;
  }
  // A pedido that reached Claude from the board in the middle of its work.
  // Variant 2: a divider across the thread (like "Retomaste la sesión") with the pedido in the middle.
  if (item.kind === "pedido-in") return `<div class="board-in${enterClass(item.id)}"><button type="button" class="board-in-mid" data-board-in title="Abrir el tablero">${avatarCanvas(KEEPER.avatar, 16)}<span class="board-in-label">Pedido del tablero${item.number ? ` #${item.number}` : ""} ·</span><b class="board-in-title">${escapeHtml(item.title)}</b><span class="board-in-mode">${item.mode === "queue" ? "de la cola" : "ahora"}</span></button></div>`;
  if (item.kind === "note") return `<div class="result-note${item.isError ? " error" : ""}${enterClass(item.id)}">${escapeHtml(item.text)}</div>`;
  return "";
};

// ── Agent trace (after beUI's Thinking "Coding" variant) ──────────────────────
// Consecutive tool calls fold into one trace: open while Claude works, settled into one line when it's done,
// expandable any time. Each row opens its own output.

const TOOL_VERBS = {
  Bash: "Ejecutar",
  Read: "Leer",
  Write: "Escribir",
  Edit: "Editar",
  MultiEdit: "Editar",
  NotebookEdit: "Editar",
  Grep: "Buscar",
  Glob: "Buscar archivos",
  WebFetch: "Abrir",
  WebSearch: "Buscar en la web",
  Task: "Delegar",
  Agent: "Delegar",
  Skill: "Skill",
  TodoWrite: "Tareas",
};
const ACTIVE_VERBS = {
  Bash: "Ejecutando",
  Read: "Leyendo",
  Write: "Escribiendo",
  Edit: "Editando",
  MultiEdit: "Editando",
  Grep: "Buscando",
  Glob: "Buscando archivos",
  WebFetch: "Abriendo",
  WebSearch: "Buscando en la web",
  Task: "Delegando",
  Agent: "Delegando",
};
const MONO_TOOLS = new Set(["Bash", "Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "Glob", "Grep"]);
const SPARKLE = '<svg class="trace-sparkle" viewBox="0 0 24 24" width="15" height="15"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>';
const TRACE_CHEVRON = '<svg class="trace-chevron" viewBox="0 0 24 24" width="13" height="13"><path d="M6 9l6 6 6-6"></path></svg>';
const ROW_CHECK = '<svg class="trace-check" viewBox="0 0 24 24" width="13" height="13"><path d="M20 6L9 17l-5-5"></path></svg>';
const ROW_ERROR = '<svg class="trace-error" viewBox="0 0 24 24" width="13" height="13"><path d="M18 6 6 18M6 6l12 12"></path></svg>';

const traceExpanded = new Map();
const openTraceRows = new Set();

const countLines = (text) => (text ? String(text).split("\n").length : 0);
const diffStat = (tool) => {
  const input = tool.input ?? {};
  if (tool.name === "Write") return { add: countLines(input.content), del: 0 };
  if (tool.name === "Edit") return { add: countLines(input.new_string), del: countLines(input.old_string) };
  if (tool.name === "MultiEdit" && Array.isArray(input.edits)) {
    return input.edits.reduce(
      (total, edit) => ({ add: total.add + countLines(edit.new_string), del: total.del + countLines(edit.old_string) }),
      { add: 0, del: 0 },
    );
  }
  return null;
};
const shortSummary = (tool) => {
  // For commands show what actually runs, not Claude's description of it.
  if (tool.name === "Bash" && tool.input?.command) return String(tool.input.command).split("\n")[0];
  const summary = tool.summary ?? "";
  return ["Read", "Write", "Edit", "MultiEdit", "NotebookEdit"].includes(tool.name) ? summary.split("/").slice(-2).join("/") : summary;
};

const groupTraces = (items) => {
  const entries = [];
  for (const item of items) {
    const last = entries.at(-1);
    if (item.kind === "tool") {
      if (last?.type === "trace") last.tools.push(item);
      else entries.push({ type: "trace", id: item.id, tools: [item] });
    } else {
      entries.push({ type: "item", item });
    }
  }
  return entries;
};

// Tool Chips (beUI): each call is a compact row — icon (a chevron on hover), what it did, and a chip with the
// file or command. Rows expand to show what the tool actually did; edited files end the run as diff chips.
const CHIP_ICONS = {
  think: '<svg viewBox="0 0 24 24" width="13" height="13" class="chip-icon-think"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>',
  write: '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"></path></svg>',
  run: '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M4 17l6-5-6-5M12 19h8"></path></svg>',
  read: '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg>',
  search: '<svg viewBox="0 0 24 24" width="13" height="13"><circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.3-4.3"></path></svg>',
};
const ROW_CHEVRON = '<svg viewBox="0 0 24 24" width="12" height="12" class="chip-chevron"><path d="M6 9l6 6 6-6"></path></svg>';
const iconKind = (toolName) => {
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(toolName)) return "write";
  if (toolName === "Bash") return "run";
  if (toolName === "Read") return "read";
  if (["Grep", "Glob", "WebSearch", "WebFetch"].includes(toolName)) return "search";
  return "think";
};
// What the pending row says while Claude writes a long input, instead of a bare verb.
const WRITING_LABELS = { Bash: "Escribiendo el comando…", Write: "Escribiendo el archivo…", Edit: "Escribiendo la edición…", MultiEdit: "Escribiendo la edición…" };
const chipLabel = (tool) => {
  const input = tool.input ?? {};
  // Still being written: what is being written, until its input lands ("Escribir 0 líneas" would be wrong).
  if (tool.pending) return WRITING_LABELS[tool.name] ?? TOOL_VERBS[tool.name] ?? tool.name.replace(/^mcp__/, "").replaceAll("__", " · ");
  if (tool.name === "Bash" && input.description) return input.description;
  if (tool.name === "Write") return `Escribir ${countLines(input.content)} líneas`;
  // The board keeper's tools read as what happened to the pedido.
  if (tool.name === "mcp__pedidos__anotar_pedido") return "Gestor de pedidos · anotó";
  if (tool.name === "mcp__pedidos__actualizar_pedido") return `Gestor de pedidos · ${{ trabajando: "en curso", revisar: "para revisar", listo: "listo", pendiente: "pendiente" }[input.state] ?? "actualizó"}`;
  if (tool.name === "mcp__pedidos__ver_pedidos") return "Gestor de pedidos · revisó la lista";
  return TOOL_VERBS[tool.name] ?? tool.name.replace(/^mcp__/, "").replaceAll("__", " · ");
};
const chipText = (tool) => {
  // The pending row shows its preview growing below, not in the chip.
  if (tool.pending) return "";
  if (tool.name === "Bash") return String(tool.input?.command ?? "").split("\n")[0];
  if (tool.name.startsWith("mcp__pedidos__")) return tool.input?.title ?? tool.input?.note ?? (tool.input?.id ? `#${String(tool.input.id).replace(/^#/, "")}` : "");
  return shortSummary(tool);
};

// Diff lines for a file edit: removed lines in red, added in green (capped so a big Write stays a preview).
const DIFF_PREVIEW_LINES = 14;
const diffLines = (tool) => {
  const input = tool.input ?? {};
  const lines = (text, tone) => (text ? String(text).split("\n").map((line) => ({ text: line, tone })) : []);
  if (tool.name === "Write") return lines(input.content, "add");
  if (tool.name === "Edit") return [...lines(input.old_string, "del"), ...lines(input.new_string, "add")];
  if (tool.name === "MultiEdit" && Array.isArray(input.edits)) {
    return input.edits.flatMap((edit) => [...lines(edit.old_string, "del"), ...lines(edit.new_string, "add")]);
  }
  return [];
};

const fileDiffs = (tools) => {
  const byFile = new Map();
  for (const tool of tools) {
    const diff = diffStat(tool);
    if (!diff || tool.status === "error") continue;
    const file = tool.summary || "archivo";
    const entry = byFile.get(file) ?? { file, name: file.split("/").pop(), add: 0, del: 0, lines: [] };
    entry.add += diff.add;
    entry.del += diff.del;
    entry.lines.push(...diffLines(tool));
    byFile.set(file, entry);
  }
  return [...byFile.values()];
};
const diffPreviews = new Map();
const diffToolsByTrace = new Map();
const openChangeBars = new Set();

// "› 2 archivos cambiados +29 −12 · Ver archivos ……… Abrir diff": the run's edits in one line.
const renderChangesBar = (trace, files) => {
  diffToolsByTrace.set(trace.id, trace.tools.filter((tool) => diffStat(tool) && tool.status !== "error"));
  const added = files.reduce((total, file) => total + file.add, 0);
  const removed = files.reduce((total, file) => total + file.del, 0);
  const isOpen = openChangeBars.has(trace.id);
  return `<div class="changes-bar" data-changes="${escapeHtml(trace.id)}" data-open="${isOpen}">
    <div class="changes-head">
      <button type="button" class="changes-toggle" data-changes-toggle="${escapeHtml(trace.id)}" aria-expanded="${isOpen}">
        <svg viewBox="0 0 24 24" width="13" height="13" class="changes-chevron"><path d="m9 6 6 6-6 6"></path></svg>
        <span class="changes-count">${files.length} archivo${files.length === 1 ? "" : "s"} cambiado${files.length === 1 ? "" : "s"}</span>
        <span class="add">+${added}</span><span class="del">−${removed}</span>
        <span class="changes-show">${isOpen ? "Ocultar" : "Ver archivos"}</span>
      </button>
      <button type="button" class="changes-open" data-open-diff="${escapeHtml(trace.id)}">
        <svg viewBox="0 0 24 24" width="13" height="13"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6M10 13h4M12 11v4M10 18h4"></path></svg>
        Abrir diff
      </button>
    </div>
    <div class="changes-files"><div class="changes-files-clip">${files
      .map(
        (file) => `<button type="button" class="changes-file" data-open-diff="${escapeHtml(trace.id)}" data-diff-file="${escapeHtml(file.file)}" title="${escapeHtml(file.file)}">
          <span class="changes-file-name">${escapeHtml(file.name)}</span>
          <span class="changes-file-dir">${escapeHtml(file.file.split("/").slice(-3, -1).join("/"))}</span>
          <span class="add">+${file.add}</span>${file.del ? `<span class="del">−${file.del}</span>` : ""}
        </button>`,
      )
      .join("")}</div></div>
  </div>`;
};

// "Abrir diff": every edit of the run as a diff card, in a sheet over the thread.
const openDiffSheet = (traceId, file) => {
  const tools = (diffToolsByTrace.get(traceId) ?? []).filter((tool) => !file || tool.summary === file);
  if (!tools.length) return;
  const dialog = byId("diff-dialog");
  const files = fileDiffs(tools);
  byId("diff-dialog-title").textContent = file ? files[0]?.name ?? "Cambios" : `${files.length} archivo${files.length === 1 ? "" : "s"} cambiado${files.length === 1 ? "" : "s"}`;
  byId("diff-dialog-body").innerHTML = tools.map(renderDiffCard).join("");
  dialog.showModal();
};

// ── Diff card: a real code diff for Edit/Write, with old/new line numbers and light syntax colors ──
const DIFF_MAX_ROWS = 40;
const CODE_KEYWORDS = new Set(
  "export import from default function return const let var if else for while do switch case break continue new throw try catch finally class extends await async yield typeof instanceof in of this null undefined true false public private protected static use namespace echo fn def elif pass lambda None True False and or not interface type enum".split(" "),
);
const highlightCode = (line) => {
  const tokens = /(\/\/.*$|\/\*.*?\*\/|#(?!\w).*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;
  let html = "";
  let last = 0;
  for (const match of line.matchAll(tokens)) {
    html += escapeHtml(line.slice(last, match.index));
    const [text, comment, string, number, call, word] = match;
    const kind = comment ? "c" : string ? "s" : number ? "n" : call ? (CODE_KEYWORDS.has(call) ? "k" : "f") : CODE_KEYWORDS.has(word) ? "k" : "";
    html += kind ? `<span class="tok-${kind}">${escapeHtml(text)}</span>` : escapeHtml(text);
    last = match.index + text.length;
  }
  return html + escapeHtml(line.slice(last));
};

// Line diff (LCS) between the old and new text: shared lines stay as context.
const lineDiff = (oldText, newText) => {
  const before = oldText ? String(oldText).split("\n") : [];
  const after = newText ? String(newText).split("\n") : [];
  if (before.length * after.length > 40_000) {
    return [...before.map((text) => ({ tone: "del", text })), ...after.map((text) => ({ tone: "add", text }))];
  }
  const table = Array.from({ length: before.length + 1 }, () => new Array(after.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      table[i][j] = before[i] === after[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const rows = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      rows.push({ tone: "ctx", text: before[i++] });
      j++;
    } else if (j < after.length && (i >= before.length || table[i][j + 1] > table[i + 1][j])) {
      rows.push({ tone: "add", text: after[j++] });
    } else {
      rows.push({ tone: "del", text: before[i++] });
    }
  }
  return rows;
};

// Edit's result carries a `cat -n` snippet ("  13→code"): find where the new text starts to number the rows.
const startLineFor = (tool, firstNewLine) => {
  const snippet = [...String(tool.output ?? "").matchAll(/^\s*(\d+)[→\t](.*)$/gm)];
  const needle = (firstNewLine ?? "").trim();
  const hit = needle && snippet.find((match) => match[2].trim() === needle);
  return hit ? Number(hit[1]) : null;
};

const renderDiffCard = (tool) => {
  const input = tool.input ?? {};
  const edits = tool.name === "MultiEdit" && Array.isArray(input.edits) ? input.edits : [input];
  const rows =
    tool.name === "Write"
      ? lineDiff("", input.content)
      : edits.flatMap((edit, index) => [...(index ? [{ tone: "gap" }] : []), ...lineDiff(edit.old_string, edit.new_string)]);
  const firstAdded = rows.find((row) => row.tone !== "del" && row.tone !== "gap")?.text;
  const location = tool.location;
  let start = tool.name === "Write" ? 1 : (location?.startLine ?? startLineFor(tool, firstAdded));
  // One line of context on each side when the server could see the file.
  if (location && edits.length === 1) {
    if (location.before !== undefined && start > 1) {
      rows.unshift({ tone: "ctx", text: location.before });
      start -= 1;
    }
    if (location.after !== undefined) rows.push({ tone: "ctx", text: location.after });
  }
  let oldNumber = start;
  let newNumber = start;
  const diff = diffStat(tool) ?? { add: 0, del: 0 };
  const shown = rows.slice(0, DIFF_MAX_ROWS);
  return `<div class="diff-card">
    <div class="diff-card-head">
      <svg viewBox="0 0 24 24" width="14" height="14"><path d="m8 18-6-6 6-6M16 6l6 6-6 6"></path></svg>
      <span class="diff-card-file">${escapeHtml(shortSummary(tool))}</span>
      <span class="diff-card-stat"><span class="add">+${diff.add}</span> <span class="del">-${diff.del}</span></span>
    </div>
    <div class="diff-card-body">${shown
      .map((row) => {
        if (row.tone === "gap") return '<div class="diff-row is-gap"><span class="diff-no"></span><span class="diff-no"></span><span class="diff-sign"></span><span class="diff-code">⋯</span></div>';
        const showOld = row.tone !== "add" && start !== null;
        const showNew = row.tone !== "del" && start !== null;
        const cells = `<span class="diff-no">${showOld ? oldNumber : ""}</span><span class="diff-no">${showNew ? newNumber : ""}</span>`;
        if (row.tone !== "add") oldNumber++;
        if (row.tone !== "del") newNumber++;
        return `<div class="diff-row is-${row.tone}">${cells}<span class="diff-sign">${row.tone === "add" ? "+" : row.tone === "del" ? "-" : ""}</span><span class="diff-code">${highlightCode(row.text) || " "}</span></div>`;
      })
      .join("")}${rows.length > shown.length ? `<div class="diff-more">… ${rows.length - shown.length} líneas más</div>` : ""}</div>
  </div>`;
};

const renderTraceRow = (tool) => {
  const isOpen = openTraceRows.has(tool.id);
  const isRunning = tool.status === "running";
  const editLines = diffLines(tool).slice(0, 8);
  const outputLines = String(tool.output ?? "").split("\n").filter((line) => line.trim()).slice(0, 8);
  const detail = editLines.length ? editLines : outputLines.map((text) => ({ text }));
  const isMonoDetail = editLines.length > 0 || ["Bash", "Read", "Grep", "Glob"].includes(tool.name);
  const icon = isRunning ? '<span class="trace-spinner"></span>' : `${CHIP_ICONS[iconKind(tool.name)]}${ROW_CHEVRON}`;
  return `<div class="chip-row-wrap${enterClass(tool.id)}">
    <button type="button" class="chip-row" data-trace-row="${escapeHtml(tool.id)}" aria-expanded="${isOpen}" data-status="${tool.status}" ${detail.length ? "" : "data-empty"}>
      <span class="chip-icon">${icon}</span>
      <span class="chip-label">${escapeHtml(chipLabel(tool))}</span>
      ${chipText(tool) ? `<span class="chip${MONO_TOOLS.has(tool.name) ? " mono" : ""}" title="${escapeHtml(tool.summary ?? "")}">${escapeHtml(chipText(tool))}</span>` : ""}
      ${softExit(tool) ? `<span class="chip-exit">código ${softExit(tool)}</span>` : tool.status === "error" ? '<span class="chip-failed">falló</span>' : ""}
    </button>
    ${tool.pending && tool.writing?.preview ? `<div class="chip-writing mono">${escapeHtml(tool.writing.preview)}</div>` : ""}
    <div class="chip-detail"><div class="chip-detail-clip">${
      editLines.length
        ? renderDiffCard(tool)
        : `<div class="chip-detail-lines${isMonoDetail ? " mono" : ""}">${detail.map((line) => `<span>${escapeHtml(line.text)}</span>`).join("")}</div>`
    }</div></div>
  </div>`;
};

// ── Task Rows (beUI): live status for Claude's to-do list and for subagents ──
// Each row is a capsule: a numbered ring (spinning while it runs), a green check or red X badge when it ends,
// a status pill, and a chevron that drops down the row's details.
const RING_SIZE = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * ((RING_SIZE - 2) / 2);
const TASK_CHECK = '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M20 6L9 17l-5-5"></path></svg>';
const TASK_X = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6L6 18M6 6l12 12"></path></svg>';
const TASK_CHEVRON = '<svg viewBox="0 0 24 24" width="15" height="15" class="task-chevron"><path d="M6 9l6 6 6-6"></path></svg>';
const openTaskRows = new Map();

const taskBadge = (status, step) => {
  if (status === "done") return `<span class="task-badge is-done">${TASK_CHECK}</span>`;
  if (status === "failed") return `<span class="task-badge is-failed">${TASK_X}</span>`;
  const isActive = status === "running";
  return `<span class="task-ring${isActive ? " is-active" : ""}">
    <svg width="${RING_SIZE}" height="${RING_SIZE}"><circle class="track" cx="12" cy="12" r="11"></circle>${
      isActive ? `<circle class="arc" cx="12" cy="12" r="11" stroke-dasharray="${RING_CIRCUMFERENCE * 0.28} ${RING_CIRCUMFERENCE * 0.72}"></circle>` : ""
    }</svg><span>${step}</span></span>`;
};
const taskPill = (status) =>
  status === "done"
    ? '<span class="task-pill is-done">Completada</span>'
    : status === "failed"
      ? '<span class="task-pill is-failed">Falló</span>'
      : "";

/** @param {{ key: string, label: string, amount?: string, status: "pending"|"running"|"done"|"failed", step: number, details: { label: string, meta?: string }[] }} row */
const renderTaskRow = (row, index) => {
  const isOpen = openTaskRows.get(row.key) ?? false;
  const hasDetails = row.details.length > 0;
  return `<div class="task-row${enterClass(`task-${row.key}`)}" data-task="${escapeHtml(row.key)}" data-open="${isOpen}" style="--stagger: ${index * 80}ms">
    <button type="button" class="task-head" ${hasDetails ? `data-task-toggle="${escapeHtml(row.key)}" aria-expanded="${isOpen}"` : "disabled"}>
      <span class="task-icon">${row.agent ? `<canvas class="task-agent${row.status === "running" ? " is-working" : ""}" data-agent-avatar='${escapeHtml(JSON.stringify(row.agent.avatar))}' width="44" height="44" title="${escapeHtml(row.agent.name)}"></canvas>` : taskBadge(row.status, row.step)}</span>
      <span class="task-label">${escapeHtml(row.label)}</span>
      ${row.amount ? `<span class="task-amount">${escapeHtml(row.amount)}</span>` : ""}
      ${taskPill(row.status)}
      ${hasDetails ? TASK_CHEVRON : ""}
    </button>
    ${
      hasDetails
        ? `<div class="task-detail"><div class="task-detail-clip"><div class="task-detail-grid"><span class="task-detail-line"></span><div class="task-detail-list">${row.details
            .map(
              (detail, detailIndex) =>
                `<div class="task-detail-item" style="--delay: ${120 + detailIndex * 100}ms"><span>${escapeHtml(detail.label)}</span>${detail.meta ? `<span class="mono">${escapeHtml(detail.meta)}</span>` : ""}</div>`,
            )
            .join("")}</div></div></div></div>`
        : ""
    }
  </div>`;
};

// Claude's task list: TaskCreate adds (ids "1", "2", … in creation order), TaskUpdate changes status or text,
// and the older TodoWrite replaces the whole list. Replaying them in order gives the current state.
const TASK_TOOLS = new Set(["TaskCreate", "TaskUpdate", "TaskList", "TaskGet", "TodoWrite"]);
const TASK_STATUS = { completed: "done", in_progress: "running", pending: "pending" };
const buildTaskList = (items) => {
  let tasks = [];
  let nextId = 1;
  for (const item of items) {
    if (item.kind !== "tool") continue;
    const input = item.input ?? {};
    if (item.name === "TodoWrite" && Array.isArray(input.todos)) {
      tasks = input.todos.map((todo, index) => ({ id: String(index + 1), subject: todo.content, activeForm: todo.activeForm, status: todo.status }));
    } else if (item.name === "TaskCreate") {
      tasks.push({ id: String(nextId++), subject: input.subject, activeForm: input.activeForm, description: input.description, status: "pending" });
    } else if (item.name === "TaskUpdate") {
      const task = tasks.find((candidate) => candidate.id === String(input.taskId));
      if (!task) continue;
      if (input.status === "deleted") {
        tasks = tasks.filter((candidate) => candidate !== task);
        continue;
      }
      for (const field of ["subject", "activeForm", "description", "status"]) if (input[field]) task[field] = input[field];
    }
  }
  return tasks;
};
const taskListRows = (tasks) =>
  tasks.map((task, index) => ({
    key: `task-${task.id}`,
    label: task.status === "in_progress" && task.activeForm ? task.activeForm : task.subject ?? "Tarea",
    status: TASK_STATUS[task.status] ?? "pending",
    step: index + 1,
    details: task.description ? [{ label: task.description }] : [],
  }));
// Set by renderThread: which trace carries the task list (the last one that touched it) and its markup.
let taskCard = { traceId: null, html: "" };
/**
 * Un Bash que termina con codigo distinto de 0 pero devolvio salida no es una falla: `grep` sin coincidencias
 * da 1, y un `ls x; ...` con un glob vacio tambien. Se muestra el codigo en gris y no cuenta como error.
 */
const softExit = (tool) => {
  if (tool.name !== "Bash" || tool.status !== "error") return null;
  const m = /^Exit code (\d+)\n([\s\S]*)/.exec(String(tool.output ?? ""));
  return m && m[2].trim() ? m[1] : null;
};
const isFailure = (tool) => tool.status === "error" && !softExit(tool);
const isPlumbing = (tool) => tool.name === "ToolSearch" && String(tool.input?.query ?? "").startsWith("select:");

const SUBAGENT_TOOLS = new Set(["Task", "Agent"]);
const subagentRow = (tool, index) => {
  const steps = tool.children ?? [];
  const agent = agentLibrary.list.find((candidate) => candidate.id === tool.input?.subagent_type);
  return {
    key: tool.id,
    agent,
    label: agent ? `${agent.name}: ${tool.input?.description || "trabajando"}` : tool.input?.description || tool.summary || "Subagente",
    amount: steps.length ? `${steps.length} paso${steps.length === 1 ? "" : "s"}` : tool.input?.subagent_type ?? "",
    status: tool.status === "running" ? "running" : tool.status === "error" ? "failed" : "done",
    step: index + 1,
    details: steps.slice(-8).map((child) => ({ label: chipLabel(child), meta: chipText(child) })),
  };
};

const renderTaskRows = (rows) => (rows.length ? `<div class="task-rows">${rows.map(renderTaskRow).join("")}</div>` : "");

const renderTrace = (trace) => {
  const running = trace.tools.find((tool) => tool.status === "running");
  const isWorking = Boolean(running);
  const isExpanded = traceExpanded.get(trace.id) ?? isWorking;
  const errors = trace.tools.filter(isFailure).length;
  const count = trace.tools.length;
  const label = isWorking
    ? `<span class="trace-label shimmer">${escapeHtml(`${ACTIVE_VERBS[running.name] ?? "Usando herramientas"}${running.name !== "Bash" && running.summary ? ` ${shortSummary(running)}` : ""}`)}</span>`
    : `<span class="trace-label">${count} herramienta${count === 1 ? "" : "s"}${errors ? ` <span class="trace-errors">· ${errors} con error</span>` : ""}</span>`;
  const files = isWorking ? [] : fileDiffs(trace.tools);
  for (const file of files) diffPreviews.set(`${trace.id}:${file.file}`, file);
  return `<div class="trace${enterClass(`trace-${trace.id}`)}" data-trace="${escapeHtml(trace.id)}" data-working="${isWorking}" data-expanded="${isExpanded}">
    <button type="button" class="trace-header" data-trace-toggle="${escapeHtml(trace.id)}" aria-expanded="${isExpanded}">${TRACE_CHEVRON}${label}</button>
    <div class="trace-body"><div class="trace-clip"><div class="chip-rows">${trace.tools
      .filter((tool) => !TASK_TOOLS.has(tool.name) && !SUBAGENT_TOOLS.has(tool.name) && !isPlumbing(tool))
      .map(renderTraceRow)
      .join("")}</div></div></div>
    ${renderTaskRows(trace.tools.filter((tool) => SUBAGENT_TOOLS.has(tool.name)).map(subagentRow))}
    ${trace.id === taskCard.traceId ? taskCard.html : ""}
    ${files.length ? renderChangesBar(trace, files) : ""}
  </div>`;
};

// Hovering (or focusing) a diff chip shows that file's diff in a floating card.
const diffPopover = document.createElement("div");
diffPopover.className = "diff-popover";
diffPopover.hidden = true;
document.body.append(diffPopover);
const showDiffPreview = (chip) => {
  const file = diffPreviews.get(chip.dataset.diffchip);
  if (!file) return;
  const shown = file.lines.slice(0, DIFF_PREVIEW_LINES);
  diffPopover.innerHTML = `<div class="diff-popover-head"><span>${escapeHtml(file.name)}</span><span><span class="add">+${file.add}</span>${file.del ? ` <span class="del">−${file.del}</span>` : ""}</span></div>
    <div class="diff-popover-lines">${shown
      .map((line) => `<div class="is-${line.tone}"><span class="sign">${line.tone === "add" ? "+" : "−"}</span><span>${escapeHtml(line.text)}</span></div>`)
      .join("")}${file.lines.length > shown.length ? `<div class="more">… ${file.lines.length - shown.length} líneas más</div>` : ""}</div>`;
  diffPopover.hidden = false;
  const rect = chip.getBoundingClientRect();
  const height = diffPopover.offsetHeight;
  // Prefer above: the composer sits right below the thread.
  const fitsAbove = rect.top - 6 - height >= 12;
  const fitsBelow = !fitsAbove;
  diffPopover.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - diffPopover.offsetWidth - 12))}px`;
  diffPopover.style.top = `${fitsBelow ? rect.bottom + 6 : rect.top - 6 - height}px`;
  diffPopover.style.transformOrigin = fitsBelow ? "top left" : "bottom left";
};
const hideDiffPreview = () => (diffPopover.hidden = true);
document.addEventListener("mouseover", (event) => {
  const chip = event.target instanceof Element ? event.target.closest("[data-diffchip]") : null;
  if (chip) showDiffPreview(chip);
});
document.addEventListener("mouseout", (event) => {
  const chip = event.target instanceof Element ? event.target.closest("[data-diffchip]") : null;
  if (chip && !chip.contains(event.relatedTarget)) hideDiffPreview();
});
document.addEventListener("focusin", (event) => {
  const chip = event.target instanceof Element ? event.target.closest("[data-diffchip]") : null;
  if (chip) showDiffPreview(chip);
});
document.addEventListener("focusout", (event) => {
  if (event.target instanceof Element && event.target.closest("[data-diffchip]")) hideDiffPreview();
});

const renderEntry = (entry) => (entry.type === "trace" ? renderTrace(entry) : renderItem(entry.item));

// Picking a session back up: after a long pause the thread gets a divider with how long it was and when it resumed,
// and an old session opened again says how long ago it was last touched.
const RESUME_GAP_MS = 45 * 60 * 1000;
const formatGap = (milliseconds) => {
  const minutes = Math.round(milliseconds / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "día" : "días"}`;
};
const formatWhen = (timestamp) => {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const dayDiff = Math.round((new Date(timestamp).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (dayDiff === 0) return `hoy ${time}`;
  if (dayDiff === -1) return `ayer ${time}`;
  if (dayDiff === 1) return `mañana ${time}`;
  if (dayDiff > 1 && dayDiff < 7) return `el ${date.toLocaleDateString("es", { weekday: "long" })} ${time}`;
  return `${date.toLocaleDateString("es", { day: "numeric", month: "short" })} ${time}`;
};
const resumeDivider = (gap, at, label) =>
  `<div class="resume-divider" role="separator"><span><svg viewBox="0 0 24 24" width="13" height="13"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>${label} · <b>${formatGap(gap)} después</b> · ${formatWhen(at)}</span></div>`;
// Turns (after T3 Code): once a turn is over, its tool calls fold into one "Trabajó 1 m 12 s · 8 herramientas" row
// above the answer, so what's left to read is what Claude said; the files it changed stay visible below the row.
// The turn that's still running is never folded.
const openTurnFolds = new Set();
const FOLD_CHEVRON = '<svg viewBox="0 0 24 24" width="12" height="12" class="turn-fold-chevron"><path d="m9 6 6 6-6 6"></path></svg>';
const formatWorked = (milliseconds) => {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} m ${seconds % 60} s` : `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
};
const splitTurns = (entries) => {
  const turns = [];
  for (const entry of entries) {
    const isUser = entry.type === "item" && entry.item.kind === "text" && entry.item.role === "user";
    if (isUser) turns.push({ key: entry.item.id, user: entry, rest: [] });
    else if (!turns.length) turns.push({ key: "turn-0", user: null, rest: [entry] });
    else turns.at(-1).rest.push(entry);
  }
  return turns;
};
// Windowed thread: only the latest TURN_WINDOW turns are in the DOM; reaching the top adds the previous batch
// (and, for long sessions the server cut, first fetches the rest). Off-screen messages skip layout via
// content-visibility, so even thousands of turns scroll smoothly.
const TURN_WINDOW = 120;
let olderMessagesCount = 0;
const turnWindow = new Map();
let olderObserver = null;
const watchOlderSentinel = () => {
  olderObserver?.disconnect();
  const sentinel = byId("messages").querySelector("[data-load-older]");
  if (!sentinel) return;
  olderObserver = new IntersectionObserver((records) => {
    if (records.some((record) => record.isIntersecting)) {
      olderObserver.disconnect();
      void loadOlderTurns();
    }
  }, { root: byId("messages"), rootMargin: "600px 0px 0px 0px" });
  olderObserver.observe(sentinel);
};
let isLoadingOlder = false;
const loadOlderTurns = async () => {
  if (isLoadingOlder) return;
  isLoadingOlder = true;
  const container = byId("messages");
  const key = state.viewKey;
  const fromBottom = container.scrollHeight - container.scrollTop;
  const items = state.itemsByKey.get(key) ?? [];
  const totalTurns = splitTurns(groupTraces(items)).length;
  const shown = turnWindow.get(key) ?? TURN_WINDOW;
  try {
    if (shown >= totalTurns && items[0]?.kind === "older" && state.sessionId) {
      const all = await api(`/workspaces/${currentWorkspace().id}/sessions/${state.sessionId}?all=1`).catch(() => null);
      if (!all || state.viewKey !== key) return;
      state.itemsByKey.set(key, all);
    }
    turnWindow.set(key, shown + TURN_WINDOW);
    renderThread();
    container.scrollTop = container.scrollHeight - fromBottom;
  } finally {
    isLoadingOlder = false;
    requestAnimationFrame(watchOlderSentinel);
  }
};
const renderEntriesWithPauses = (entries, run) => {
  let lastAt = null;
  const withPause = (entry) => {
    const at = entry.type === "item" ? entry.item.at : null;
    let divider = "";
    if (at && lastAt && at - lastAt >= RESUME_GAP_MS) divider = resumeDivider(at - lastAt, at, entry.item.role === "user" ? "Retomaste la sesión" : "Claude siguió");
    if (at) lastAt = at;
    return divider + renderEntry(entry);
  };
  const allTurns = splitTurns(entries).filter((turn) => !(turn.key === "turn-0" && turn.rest.every((entry) => entry.type === "item" && entry.item.kind === "older")));
  const limit = turnWindow.get(state.viewKey) ?? TURN_WINDOW;
  const turns = allTurns.slice(-limit);
  const hiddenTurns = allTurns.length - turns.length;
  const serverHidden = entries[0]?.type === "item" && entries[0].item.kind === "older" ? entries[0].item.count : 0;
  const olderCount = hiddenTurns + serverHidden;
  olderMessagesCount = olderCount;
  const older = olderCount ? `<div class="older-messages"><button type="button" class="older-button" data-load-older>${olderCount.toLocaleString("es")} mensajes anteriores · Cargar</button></div>` : "";
  return older + turns
    .map((turn, index) => {
      const head = turn.user ? withPause(turn.user) : "";
      const traces = turn.rest.filter((entry) => entry.type === "trace");
      const isLive = Boolean(run) && index === turns.length - 1;
      if (isLive || !traces.length || traces.some((trace) => trace.tools.some((tool) => tool.status === "running"))) return head + turn.rest.map(withPause).join("");
      const isOpen = openTurnFolds.has(turn.key);
      const toolCount = traces.reduce((total, trace) => total + trace.tools.length, 0);
      const errors = traces.reduce((total, trace) => total + trace.tools.filter(isFailure).length, 0);
      const times = turn.rest.map((entry) => (entry.type === "item" ? entry.item.at : null)).filter(Boolean);
      const startedAt = turn.user?.item.at;
      const worked = startedAt && times.length ? `Trabajó ${formatWorked(Math.max(...times) - startedAt)}` : "Trabajó";
      const fold = `<button type="button" class="turn-fold" data-turn-fold="${escapeHtml(turn.key)}" aria-expanded="${isOpen}">${FOLD_CHEVRON}<span>${worked}</span><span class="turn-fold-meta">· ${toolCount} herramienta${toolCount === 1 ? "" : "s"}${errors ? ` · <b>${errors} con error</b>` : ""}</span></button>`;
      if (isOpen) return head + fold + `<div class="turn-fold-body">${turn.rest.map(withPause).join("")}</div>`;
      const changes = traces
        .map((trace) => {
          const files = fileDiffs(trace.tools);
          for (const file of files) diffPreviews.set(`${trace.id}:${file.file}`, file);
          return files.length ? renderChangesBar(trace, files) : "";
        })
        .join("");
      return head + fold + changes + turn.rest.filter((entry) => entry.type === "item").map(withPause).join("");
    })
    .join("");
};
const lastActivityNote = (items, run) => {
  if (run) return "";
  const lastAt = items.reduce((latest, item) => Math.max(latest, item.at ?? 0), 0);
  if (!lastAt || Date.now() - lastAt < RESUME_GAP_MS) return "";
  return `<div class="resume-note"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg><span>Última actividad hace <b>${formatGap(Date.now() - lastAt)}</b> (${formatWhen(lastAt)}). Escribe y retomas donde quedó.</span></div>`;
};

// Claude's questions live in a dock above the composer, outside #messages: the thread re-renders on every
// event, and the card has to keep its own state (current step, picks, typed text) across those renders.
// Permissions of this workspace that the open thread doesn't show (another session, or a run started from the
// board) get the full card above the composer, with the session they belong to, instead of a one-line notice.
// Every permission of the workspace lives in the dock above the composer, the open session's too: inline at the end
// of the thread it could sit below the fold while you were scrolled up, and you'd never see it.
const dockPermissionsFor = (workspaceId) =>
  [...state.permissions.values()].filter((permission) => permission.workspaceId === workspaceId && !["AskUserQuestion", "ExitPlanMode"].includes(permission.toolName));
const renderPermissionDock = (workspace, viewRun) => {
  const dock = byId("permission-dock");
  const permissions = dockPermissionsFor(workspace.id);
  const html = permissions
    .map((permission) => {
      const run = state.runs.get(permission.runId);
      const session = state.sessions.find((candidate) => candidate.sessionId === (run?.sessionId ?? permission.sessionId));
      const where = session?.title ?? run?.title ?? "otra sesión";
      const isHere = viewRun && permission.runId === viewRun.runId;
      return `<div class="permission-dock-item">${isHere ? "" : `<button type="button" class="permission-dock-where" data-dock-open="${escapeHtml(permission.runId)}">En «${escapeHtml(where.slice(0, 60))}» · abrir</button>`}${renderPermission(permission)}</div>`;
    })
    .join("");
  dock.hidden = !permissions.length;
  if (dock.dataset.html !== html) {
    dock.dataset.html = html;
    dock.innerHTML = html;
  }
};
byId("permission-dock").addEventListener("click", (event) => {
  const open = event.target.closest("[data-dock-open]");
  if (!open) return;
  const run = state.runs.get(open.dataset.dockOpen);
  if (run) openRunSession(run);
});
const renderQuestionDock = (questionPermissions) => {
  const dock = byId("question-dock");
  const wanted = new Set(questionPermissions.map((permission) => permission.id));
  for (const card of dock.querySelectorAll("[data-question-card]")) {
    if (!wanted.has(card.dataset.questionCard)) card.remove();
  }
  for (const permission of questionPermissions) {
    if (dock.querySelector(`[data-question-card="${permission.id}"]`)) continue;
    const answer = (body) => api(`/permissions/${permission.id}`, { method: "POST", body }).catch(() => {});
    const card = createQuestionCard(permission, {
      onSubmit: (answers) => answer({ choice: "answer", answers }),
      onDismiss: () => answer({ choice: "deny" }),
    });
    dock.append(card);
    card.mount();
  }
  dock.hidden = !questionPermissions.length;
};

const renderPermission = (permission) => {
  // Plan mode: the plan Claude proposes, readable, with "Implementar" to let it go ahead.
  if (permission.toolName === "ExitPlanMode") {
    return `<div class="permission plan-card${enterClass(permission.id)}" data-permission="${permission.id}">
      <div class="plan-head"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M9 4h6M9 4a2 2 0 0 0-2 2v0H5v15h14V6h-2a2 2 0 0 0-2-2"></path><path d="m9 13 2 2 4-4"></path></svg>Plan propuesto</div>
      <div class="plan-body message-assistant">${renderMarkdown(String(permission.input?.plan ?? ""))}</div>
      <div class="permission-actions">
        <button type="button" class="allow" data-choice="allow">Implementar</button>
        <button type="button" class="deny" data-choice="deny">Seguir planeando</button>
      </div>
    </div>`;
  }
  if (permission.toolName === "Bash" && permission.input?.command) return renderBashPermission(permission);
  const detail = permission.summary || JSON.stringify(permission.input, null, 2);
  return `<div class="permission perm-card${enterClass(permission.id)}" data-permission="${permission.id}">
    <div class="perm-head">
      <canvas class="mochi" data-mochi="approval" width="64" height="64" style="width: 32px; height: 32px"></canvas>
      <div class="perm-what"><b>Mochi quiere usar ${escapeHtml(permission.toolName)}</b><span>Necesita tu permiso para seguir</span></div>
      <span class="perm-chip is-tool">${escapeHtml(permission.toolName)}</span>
    </div>
    <pre class="perm-detail">${escapeHtml(detail ?? "")}</pre>
    ${permissionActions(permission, "")}
  </div>`;
};
// Variant 1 of the permission card: the command split in its steps, numbered and colored, with a "Solo lectura"
// tag when every step only reads, the folder it runs in, and the buttons with their keys (Enter, Esc).
const READ_ONLY_COMMANDS = new Set(["grep", "rg", "ls", "cat", "head", "tail", "less", "find", "wc", "pwd", "echo", "printf", "tr", "sort", "uniq", "cut", "awk", "jq", "groups", "id", "whoami", "which", "type", "file", "stat", "du", "df", "date", "env", "printenv", "uname", "tree", "realpath", "dirname", "basename", "test", "[", "true", "diff", "cmp", "sha256sum", "md5sum", "nproc", "free", "ps", "lsof", "node", "python3"]);
const READ_ONLY_GIT = new Set(["status", "log", "diff", "show", "branch", "remote", "rev-parse", "ls-files", "blame", "describe", "tag", "config"]);
const splitShellSteps = (command) => {
  const steps = [];
  let current = "";
  let quote = "";
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (quote) {
      current += char;
      if (char === quote) quote = "";
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    const two = command.slice(index, index + 2);
    if (char === ";" || char === "\n" || two === "&&" || two === "||") {
      if (current.trim()) steps.push(current.trim());
      current = "";
      if (two === "&&" || two === "||") index += 1;
      continue;
    }
    current += char;
  }
  if (current.trim()) steps.push(current.trim());
  return steps;
};
// Pipes and words, without breaking what is inside quotes.
const SHELL_TOKEN = /'[^']*'|"(?:\\.|[^"])*"|\||\s+|(?:[^\s|'"]|'[^']*'|"(?:\\.|[^"])*")+/g;
const shellPipeParts = (step) => {
  const parts = [[]];
  for (const token of step.match(SHELL_TOKEN) ?? []) {
    if (token === "|") parts.push([]);
    else if (!/^\s+$/.test(token)) parts.at(-1).push(token);
  }
  return parts.filter((words) => words.length);
};
const isReadOnlyStep = (step) => {
  const unquoted = step.replace(/'[^']*'|"(?:\\.|[^"])*"/g, "").replace(/2>\s*\/dev\/null|2>&1|>\s*\/dev\/null/g, "");
  if (/>/.test(unquoted)) return false;
  return shellPipeParts(step).every((words) => {
    const [name, sub] = words;
    if (name === "sed") return !words.some((word) => /^-[a-zA-Z]*i/.test(word));
    if (name === "git") return READ_ONLY_GIT.has(sub);
    if (name === "node" || name === "python3") return words.includes("--version") || words.includes("-v");
    return READ_ONLY_COMMANDS.has(name);
  });
};
const highlightShell = (step) => {
  let expectCommand = true;
  return (step.match(SHELL_TOKEN) ?? [])
    .map((token) => {
      if (/^\s+$/.test(token)) return token;
      if (token === "|") {
        expectCommand = true;
        return '<span class="sh-op">|</span>';
      }
      const safe = escapeHtml(token);
      if (expectCommand) {
        expectCommand = false;
        return `<span class="sh-cmd">${safe}</span>`;
      }
      if (/^['"]/.test(token)) return `<span class="sh-str">${safe}</span>`;
      if (/^-{1,2}[\w-]/.test(token)) return `<span class="sh-flag">${safe}</span>`;
      if (/[/.]/.test(token) && !/^\d+$/.test(token)) return `<span class="sh-path">${safe}</span>`;
      return safe;
    })
    .join("");
};
const permissionActions = (permission, keys = "is-keys") => `<div class="perm-foot">
    <span class="perm-cwd">${permission.cwd ? `${TERMINAL_ICON}<span>${escapeHtml(permission.cwd)}</span>` : ""}</span>
    <button type="button" class="perm-btn is-ghost deny" data-choice="deny">Rechazar${keys ? " <kbd>Esc</kbd>" : ""}</button>
    ${permission.canAlwaysAllow ? '<button type="button" class="perm-btn is-quiet always" data-choice="always">Permitir siempre</button>' : ""}
    <button type="button" class="perm-btn is-primary allow" data-choice="allow">Permitir${keys ? " <kbd>↵</kbd>" : ""}</button>
  </div>`;
const TERMINAL_ICON = '<svg viewBox="0 0 24 24" class="perm-icon" aria-hidden="true"><path d="M9.2 17.19a.74.74 0 0 1-.38-.11.75.75 0 0 1-.26-1.03l5.33-8.89a.75.75 0 0 1 1.29.77l-5.33 8.89a.75.75 0 0 1-.65.37Z"/><path d="M16.87 22.75h-10A5.76 5.76 0 0 1 1.12 17V7a5.76 5.76 0 0 1 5.75-5.75h10A5.76 5.76 0 0 1 22.62 7v10a5.76 5.76 0 0 1-5.75 5.75Zm-10-20A4.26 4.26 0 0 0 2.62 7v10a4.26 4.26 0 0 0 4.25 4.25h10A4.26 4.26 0 0 0 21.12 17V7a4.26 4.26 0 0 0-4.25-4.25h-10Z"/></svg>';
const EYE_ICON = '<svg viewBox="0 0 24 24" class="perm-icon" aria-hidden="true"><path d="M12 16.33a4.33 4.33 0 1 1 0-8.66 4.33 4.33 0 0 1 0 8.66Zm0-7.16a2.83 2.83 0 1 0 0 5.66 2.83 2.83 0 0 0 0-5.66Z"/><path d="M12 21.02c-3.76 0-7.31-2.2-9.75-6.02-1.06-1.65-1.06-4.34 0-6 2.45-3.82 6-6.02 9.75-6.02s7.3 2.2 9.74 6.02c1.06 1.65 1.06 4.34 0 6-2.44 3.82-5.99 6.02-9.74 6.02Zm0-16.54c-3.23 0-6.32 1.94-8.48 5.33-.75 1.17-.75 3.21 0 4.38 2.16 3.39 5.25 5.33 8.48 5.33s6.32-1.94 8.48-5.33c.75-1.17.75-3.21 0-4.38C18.32 6.42 15.23 4.48 12 4.48Z"/></svg>';
const renderBashPermission = (permission) => {
  let steps = splitShellSteps(String(permission.input.command));
  // A leading "cd folder" becomes the folder line at the bottom instead of a step.
  let cwd = "";
  const cd = steps[0]?.match(/^cd\s+(.+)$/);
  if (cd && steps.length > 1) {
    cwd = cd[1].replace(/^["']|["']$/g, "").replace(/^\/home\/[^/]+/, "~");
    steps = steps.slice(1);
  }
  const readOnly = steps.every(isReadOnlyStep);
  const description = permission.input.description;
  return `<div class="permission perm-card${enterClass(permission.id)}" data-permission="${permission.id}">
    <div class="perm-head">
      <canvas class="mochi" data-mochi="approval" width="64" height="64" style="width: 32px; height: 32px"></canvas>
      <div class="perm-what"><b>${escapeHtml(description || "Mochi quiere ejecutar un comando")}</b><span>${steps.length === 1 ? "1 paso" : `${steps.length} pasos`}${cwd ? ` en ${escapeHtml(cwd.split("/").pop())}` : ""}</span></div>
      ${readOnly ? `<span class="perm-chip is-read">${EYE_ICON}Solo lectura</span>` : '<span class="perm-chip is-write">Puede cambiar archivos</span>'}
      <span class="perm-chip is-tool">Bash</span>
    </div>
    <div class="perm-steps">${steps.map((step, index) => `<div class="perm-step"><span class="perm-n">${index + 1}</span><code>${highlightShell(step)}</code></div>`).join("")}</div>
    ${permissionActions({ ...permission, cwd })}
  </div>`;
};

// The empty screen has the shape of a session: Mochi asleep as the first message, offering the projects
// you already use with Claude as one-click workspaces.
const formatAgo = (timestamp) => {
  if (!timestamp) return "sin sesiones";
  const minutes = Math.round((Date.now() - timestamp) / 60000);
  if (minutes < 60) return `hace ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "ayer" : `hace ${days} días`;
};
let emptySuggestionsLoaded = false;
const renderEmptyState = async () => {
  if (emptySuggestionsLoaded) return;
  emptySuggestionsLoaded = true;
  let suggestions = [];
  try {
    suggestions = await api("/suggestions");
  } catch {}
  byId("empty-projects").innerHTML = suggestions
    .slice(0, 3)
    .map(
      (suggestion, index) => `<button type="button" class="empty-project${index === 0 ? " is-first" : ""}" data-suggestion-path="${escapeHtml(suggestion.path)}" data-suggestion-name="${escapeHtml(suggestion.name)}" style="--delay: ${index * 70}ms">
        <span class="empty-project-name"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path></svg>${escapeHtml(suggestion.name)}</span>
        <span class="empty-project-path mono">${escapeHtml(suggestion.displayPath)}</span>
        <span class="empty-project-meta">${suggestion.sessions} ${suggestion.sessions === 1 ? "sesión" : "sesiones"} · ${formatAgo(suggestion.lastActivity)}</span>
      </button>`,
    )
    .join("");
};
const setEmptyMochi = (mochiState, mood) => {
  byId("empty-mochi").dataset.mochi = mochiState;
  byId("empty-mood").textContent = mood;
};
byId("empty-projects").addEventListener("pointerover", (event) => {
  if (event.target.closest(".empty-project")) setEmptyMochi("idle", "¿ese?");
});
byId("empty-projects").addEventListener("pointerleave", () => setEmptyMochi("sleeping", "esperando un proyecto"));
byId("empty-projects").addEventListener("click", async (event) => {
  const card = event.target.closest(".empty-project");
  if (!card || card.disabled) return;
  card.disabled = true;
  setEmptyMochi("working", "armando el workspace…");
  try {
    const workspace = await api("/workspaces", {
      method: "POST",
      body: { path: card.dataset.suggestionPath, name: card.dataset.suggestionName },
    });
    state.workspaces.push(workspace);
    emptySuggestionsLoaded = false;
    renderSidebar();
    openWorkspace(workspace.id);
  } catch (error) {
    card.disabled = false;
    setEmptyMochi("error", error.message);
  }
});
byId("empty-other").addEventListener("click", () => openWorkspaceDialog());
byId("empty-new").addEventListener("click", () => openWorkspaceDialog());

// Following the thread (after T3 Code): it sticks to the end while you're there. Only your intent lets go — wheel
// up on a thread that can scroll, PageUp/Home/ArrowUp, grabbing the scrollbar, or a touch drag away from the end —
// and coming back within 40 px of the end picks it up again. Scroll events themselves never let go, so the app's own
// jumps can't be mistaken for you scrolling away.
const threadFollow = { isStuck: true, anchorRunId: null };
// Set only for the frame that draws text chunks, so renderThread can patch just the live answer.
let liveOnlyRender = false;
// Sending (after T3 Code): your message rises to the top of the view and the answer is written below it; once the
// answer fills the screen, the thread goes back to following the end.
const ANCHOR_OFFSET_PX = 24;
const offsetInThread = (container, element) => element.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
// The room below your message is bottom padding on the thread itself: it survives every re-render, so the scroll
// position is never clamped while the answer grows. The view glides to your message once, then stays put.
let anchorBasePad = null;
const clearAnchorPad = () => {
  const container = byId("messages");
  if (anchorBasePad !== null) container.style.paddingBottom = "";
  anchorBasePad = null;
};
const applyAnchor = (container) => {
  const runId = threadFollow.anchorRunId;
  const message = runId && container.querySelector(`[data-user-id="${CSS.escape(`${runId}-prompt`)}"]`);
  if (!message) return false;
  const isFirst = anchorBasePad === null;
  if (isFirst) anchorBasePad = parseFloat(getComputedStyle(container).paddingBottom) || 0;
  const currentPad = parseFloat(container.style.paddingBottom) || anchorBasePad;
  const top = offsetInThread(container, message);
  const below = container.scrollHeight - (currentPad - anchorBasePad) - top;
  const room = container.clientHeight - ANCHOR_OFFSET_PX;
  if (below >= room) {
    threadFollow.anchorRunId = null;
    threadFollow.isStuck = true;
    clearAnchorPad();
    return false;
  }
  container.style.paddingBottom = `${anchorBasePad + Math.ceil(room - below)}px`;
  const target = top - ANCHOR_OFFSET_PX;
  if (Math.abs(container.scrollTop - target) > 2) {
    container.style.scrollBehavior = isFirst ? "smooth" : "auto";
    container.scrollTop = target;
  }
  return true;
};
const THREAD_END_PX = 40;
const JUMP_SHOW_DELAY_MS = 150;
let jumpTimer = 0;
const isThreadAtEnd = (container) => container.scrollHeight - container.scrollTop - container.clientHeight <= THREAD_END_PX;
const hideJumpLatest = () => {
  clearTimeout(jumpTimer);
  jumpTimer = 0;
  byId("jump-latest").hidden = true;
};
// Shown a beat late so it doesn't flash while switching threads; hidden at once. A pending show isn't restarted by
// every new frame of text, or it would never appear while Claude keeps writing.
const showJumpLatest = () => {
  if (jumpTimer || !byId("jump-latest").hidden) return;
  jumpTimer = setTimeout(() => {
    jumpTimer = 0;
    if (!threadFollow.isStuck && !byId("thread").classList.contains("is-empty")) byId("jump-latest").hidden = false;
  }, JUMP_SHOW_DELAY_MS);
};
const scrollThreadToEnd = () => {
  const container = byId("messages");
  container.style.scrollBehavior = "auto";
  container.scrollTop = container.scrollHeight;
  hideJumpLatest();
};
// While the thread grows, it glides to the end instead of jumping: each frame covers a third of what's left, so a
// burst of text or a new tool block slides in. Opening a chat and reduced motion still land instantly.
let followFrame = 0;
const followThreadEnd = () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollThreadToEnd();
  hideJumpLatest();
  if (followFrame) return;
  const container = byId("messages");
  container.style.scrollBehavior = "auto";
  const step = () => {
    const target = container.scrollHeight - container.clientHeight;
    const gap = target - container.scrollTop;
    if (!threadFollow.isStuck || gap <= 1) {
      if (threadFollow.isStuck) container.scrollTop = target;
      followFrame = 0;
      return;
    }
    container.scrollTop += Math.max(1, gap / 3);
    followFrame = requestAnimationFrame(step);
  };
  followFrame = requestAnimationFrame(step);
};
const releaseFollow = () => {
  if (threadFollow.anchorRunId) {
    threadFollow.anchorRunId = null;
    clearAnchorPad();
  }
  threadFollow.isStuck = false;
};
{
  const container = byId("messages");
  const canScroll = () => container.scrollHeight > container.clientHeight + 1;
  container.addEventListener("wheel", (event) => {
    if (event.deltaY >= 0 || !canScroll()) return;
    // A code block or other inner scroller that can still go up takes the wheel itself.
    const inner = event.target.closest?.("pre, .diff-card-body, [data-scrolls]");
    if (inner && inner !== container && inner.scrollTop > 0) return;
    releaseFollow();
  }, { passive: true });
  container.addEventListener("pointerdown", (event) => {
    if (event.target === container && canScroll()) releaseFollow();
  });
  container.addEventListener("touchmove", () => {
    if (!isThreadAtEnd(container)) releaseFollow();
  }, { passive: true });
  // The thread never holds keyboard focus (clicking text leaves it on the body), so its keys are handled here.
  document.addEventListener("keydown", (event) => {
    const steps = { PageUp: -0.9, PageDown: 0.9, Home: -Infinity, End: Infinity, ArrowUp: -40, ArrowDown: 40 };
    if (!(event.key in steps) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.("input, textarea, select, button, [contenteditable], dialog")) return;
    if (byId("thread").hidden || !canScroll()) return;
    event.preventDefault();
    const step = steps[event.key];
    if (step < 0) releaseFollow();
    if (Math.abs(step) === Infinity) container.scrollTop = step < 0 ? 0 : container.scrollHeight;
    else container.scrollBy(0, Math.abs(step) < 1 ? step * container.clientHeight : step);
  });
  container.addEventListener("scroll", () => {
    scheduleMinimap();
    if (threadFollow.anchorRunId) return;
    if (isThreadAtEnd(container)) {
      threadFollow.isStuck = true;
      hideJumpLatest();
    }
  }, { passive: true });
  const jump = Object.assign(document.createElement("button"), { type: "button", id: "jump-latest", className: "jump-latest", hidden: true });
  jump.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 5v14M6 13l6 6 6-6"></path></svg>Ir al final`;
  jump.addEventListener("click", () => {
    threadFollow.isStuck = true;
    scrollThreadToEnd();
  });
  container.after(jump);
}

// Minimap (after T3 Code): a thin rail beside the thread with a tick per message of yours and the visible window;
// clicking a tick jumps to that message.
const minimap = Object.assign(document.createElement("nav"), { className: "thread-minimap", hidden: true });
minimap.setAttribute("aria-label", "Tus mensajes en esta sesión");
byId("messages").after(minimap);
let minimapFrame = 0;
const minimapCache = { height: 0, count: 0, first: null, offsets: [], labels: [] };
const scheduleMinimap = () => {
  if (minimapFrame) return;
  minimapFrame = requestAnimationFrame(() => {
    minimapFrame = 0;
    const container = byId("messages");
    const messages = [...container.querySelectorAll(".message-user")];
    const height = container.scrollHeight;
    if (messages.length < 2 || height <= container.clientHeight + 1 || byId("thread").classList.contains("is-empty")) {
      minimap.hidden = true;
      return;
    }
    minimap.hidden = false;
    // Ticks sit together in one short column; the one you are reading (and those on screen) light up.
    const top = container.scrollTop;
    // Measured once per thread shape (height and message count), not on every scroll frame.
    if (minimapCache.height !== height || minimapCache.count !== messages.length || minimapCache.first !== messages[0]) {
      const base = container.getBoundingClientRect().top - container.scrollTop;
      minimapCache.offsets = messages.map((message) => message.getBoundingClientRect().top - base);
      minimapCache.labels = messages.map((message) => message.querySelector(".message-user-text")?.textContent.trim().slice(0, 80) ?? "");
      Object.assign(minimapCache, { height, count: messages.length, first: messages[0] });
    }
    const offsets = minimapCache.offsets;
    let current = 0;
    offsets.forEach((offset, index) => {
      if (offset <= top + container.clientHeight / 2) current = index;
    });
    // At the bottom you are on the last thread, even if its message starts above the middle line.
    if (top + container.clientHeight >= container.scrollHeight - 48) current = messages.length - 1;
    // Same colors as the live text (Ajustes → Apariencia → Texto en vivo).
    const [c1, c2, c3] = streamStops(currentWorkspace()?.color);
    const colors = `--stream-c1: ${c1}; --stream-c2: ${c2}; --stream-c3: ${c3}`;
    if (minimap.style.cssText !== colors) minimap.style.cssText = colors;
    const html = messages
      .map((message, index) => {
        const text = minimapCache.labels[index];
        const onScreen = offsets[index] >= top && offsets[index] <= top + container.clientHeight;
        return `<button type="button" class="minimap-tick${index === current ? " is-current" : onScreen ? " is-visible" : ""}" data-minimap-index="${index}" aria-label="${escapeHtml(text)}"></button>`;
      })
      .join("");
    if (html !== minimap.dataset.html) {
      minimap.dataset.html = html;
      minimap.innerHTML = html;
      if (magnetY !== null) applyMagnet();
    }
  });
};
// Magnetic, like the macOS dock: while the pointer is over the timeline each tick grows by how close it is.
const MAGNET_RANGE_PX = 72;
const magnetReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let magnetFrame = 0;
let magnetY = null;
let pointedIndex = -1;
// The hover card: which message, when, what you asked (long) and how Claude answered (short).
const minimapCard = Object.assign(document.createElement("div"), { className: "minimap-card", hidden: true });
minimapCard.setAttribute("role", "tooltip");
minimap.after(minimapCard);
const replyAfter = (message) => {
  for (let node = message.nextElementSibling; node; node = node.nextElementSibling) {
    if (node.classList.contains("message-user")) return "";
    if (node.classList.contains("message-assistant")) {
      const copy = node.cloneNode(true);
      copy.querySelectorAll(".message-meta, button").forEach((extra) => extra.remove());
      return copy.textContent.replace(/\s+/g, " ").trim();
    }
  }
  return "";
};
const showMinimapCard = (tick) => {
  if (!tick) {
    minimapCard.classList.remove("is-on");
    pointedIndex = -1;
    return;
  }
  const index = Number(tick.dataset.minimapIndex);
  const container = byId("messages");
  const message = container.querySelectorAll(".message-user")[index];
  if (!message) return;
  if (index !== pointedIndex) {
    pointedIndex = index;
    const total = container.querySelectorAll(".message-user").length;
    const item = (state.itemsByKey.get(state.viewKey) ?? []).find((candidate) => candidate.id === message.dataset.userId);
    const text = message.querySelector(".message-user-text")?.textContent.trim() ?? "";
    const reply = replyAfter(message);
    const clock = item?.at ? new Date(item.at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) : "";
    minimapCard.innerHTML = `
      <div class="minimap-card-head"><span class="minimap-card-num">${(olderMessagesCount + index + 1).toLocaleString("es")} de ${(olderMessagesCount + total).toLocaleString("es")}</span>${clock ? `<span>${clock} · ${relativeTime(item.at)}</span>` : ""}</div>
      <p class="minimap-card-text">${escapeHtml(text.slice(0, 420)) || "<i>Imagen o adjunto</i>"}</p>
      ${reply ? `<p class="minimap-card-reply"><b>Claude</b> ${escapeHtml(reply.slice(0, 260))}</p>` : ""}
      <div class="minimap-card-foot">Clic para ir</div>`;
  }
  minimapCard.hidden = false;
  const thread = byId("thread").getBoundingClientRect();
  const rect = tick.getBoundingClientRect();
  const cardHeight = minimapCard.offsetHeight;
  const top = Math.max(thread.top + 64, Math.min(thread.bottom - cardHeight - 16, rect.top + rect.height / 2 - cardHeight / 2));
  minimapCard.style.top = `${top - thread.top}px`;
  requestAnimationFrame(() => minimapCard.classList.add("is-on"));
};
// Dock in steps: the tick you point at is the longest and each one away is a step shorter, until they are back
// to their normal size. Only while the pointer is on a tick.
const TICK_BASE_PX = 12;
const TICK_PEAK_PX = 36;
const TICK_STEP_PX = 7;
const applyMagnet = () => {
  magnetFrame = 0;
  const ticks = [...minimap.querySelectorAll(".minimap-tick")];
  let pointed = -1;
  let nearestDistance = Infinity;
  if (magnetY !== null) {
    ticks.forEach((tick, index) => {
      const rect = tick.getBoundingClientRect();
      const distance = Math.abs(rect.top + rect.height / 2 - magnetY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        pointed = index;
      }
    });
    if (nearestDistance >= 14) pointed = -1;
  }
  ticks.forEach((tick, index) => {
    const steps = pointed === -1 ? Infinity : Math.abs(index - pointed);
    const width = Math.max(TICK_BASE_PX, TICK_PEAK_PX - TICK_STEP_PX * steps);
    const grown = width > TICK_BASE_PX;
    tick.classList.toggle("is-pointed", steps === 0);
    tick.style.transform = grown && !magnetReducedMotion.matches ? `scaleX(${width / TICK_BASE_PX})` : "";
    // The pointed one carries the gradient; the steps around it just get a little brighter.
    const lift = grown ? (width - TICK_BASE_PX) / (TICK_PEAK_PX - TICK_BASE_PX) : 0;
    tick.style.opacity = steps === 0 ? "" : grown ? String(0.35 + lift * 0.35) : "";
    tick.style.background = steps === 0 || !grown ? "" : `color-mix(in oklch, var(--stream-c3) ${Math.round(lift * 30)}%, var(--dim))`;
  });
  showMinimapCard(pointed === -1 ? null : ticks[pointed]);
  minimap.classList.toggle("is-magnet", magnetY !== null);
};
const scheduleMagnet = (y) => {
  magnetY = y;
  if (!magnetFrame) magnetFrame = requestAnimationFrame(applyMagnet);
};
minimap.addEventListener("pointermove", (event) => scheduleMagnet(event.clientY));
minimap.addEventListener("pointerleave", () => scheduleMagnet(null));
minimap.addEventListener("click", (event) => {
  const tick = event.target.closest("[data-minimap-index]");
  if (!tick) return;
  const container = byId("messages");
  const message = container.querySelectorAll(".message-user")[Number(tick.dataset.minimapIndex)];
  if (!message) return;
  releaseFollow();
  container.style.scrollBehavior = "smooth";
  container.scrollTop = offsetInThread(container, message) - ANCHOR_OFFSET_PX;
});

// Quoting (after T3 Code): select part of an answer and "Citar" drops it into the composer as a quote.
const citeButton = Object.assign(document.createElement("button"), { type: "button", className: "cite-button", hidden: true });
citeButton.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13"><path d="M7 7h4v4H8a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1ZM15 7h4v4h-3a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1Z"></path></svg>Citar`;
document.body.append(citeButton);
let citedText = "";
let citedSource = null;
document.addEventListener("selectionchange", () => {
  const selection = document.getSelection();
  const text = selection?.toString().trim() ?? "";
  const node = selection?.anchorNode?.parentElement;
  const source = node?.closest("#messages .message-assistant, #messages .message-user, #terminal-output, .diff-card, .diff-dialog-body");
  if (!text || !source) {
    citeButton.hidden = true;
    return;
  }
  citedText = text;
  // From the terminal or a diff the chip says where it came from, and goes to Claude as a code block.
  citedSource = source.matches("#terminal-output") ? { label: "Terminal", fence: "" } : source.closest(".diff-card, .diff-dialog-body") ? { label: `Diff${source.closest(".diff-card")?.querySelector(".diff-card-file")?.textContent ? ` · ${source.closest(".diff-card").querySelector(".diff-card-file").textContent.trim()}` : ""}`, fence: "diff" } : null;
  citeButton.lastChild.textContent = citedSource ? "Mandar a Claude" : "Citar";
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  citeButton.hidden = false;
  citeButton.style.left = `${Math.min(window.innerWidth - 90, Math.max(8, rect.right - 40))}px`;
  citeButton.style.top = `${Math.max(8, rect.top - 38)}px`;
});
citeButton.addEventListener("mousedown", (event) => event.preventDefault());
citeButton.addEventListener("click", () => {
  state.attachments.push({ id: crypto.randomUUID(), isQuote: true, text: citedText, source: citedSource, status: "ready" });
  renderAttachments();
  byId("prompt").focus();
  document.getSelection()?.removeAllRanges();
  citeButton.hidden = true;
});
byId("messages").addEventListener("scroll", () => {
  citeButton.hidden = true;
}, { passive: true });
byId("terminal-output")?.addEventListener("scroll", () => {
  citeButton.hidden = true;
}, { passive: true });

// Rebuilding the thread with innerHTML threw away every node on each tool, result or status change: shimmers and
// entry animations restarted, avatars repainted and the scroll moved, which read as flicker. Morphing keeps the
// nodes that didn't change and only touches the ones that did.
const morphThread = (container, html) => {
  if (!window.Idiomorph || !container.firstElementChild || container.querySelector(".hero-empty")) {
    container.innerHTML = html;
    return;
  }
  window.Idiomorph.morph(container, html, {
    morphStyle: "innerHTML",
    callbacks: {
      // A block still playing its entry animation keeps its classes until it lands, or it would snap into place.
      beforeAttributeUpdated: (name, node) =>
        !(name === "class" && node.classList?.contains("enter") && node.getAnimations?.().some((animation) => animation.playState === "running")),
    },
  });
};
const renderThread = () => {
  // While the app boots or a workspace's session is still loading, nothing is drawn: no flash of the empty
  // screen or of the welcome before the real conversation arrives.
  if (state.isBooting || state.isLoadingSession) return;
  const workspace = currentWorkspace();
  byId("empty-state").hidden = Boolean(workspace);
  byId("thread").hidden = !workspace;
  if (!workspace) {
    void renderEmptyState();
    return;
  }
  byId("thread-workspace").textContent = workspace.name;
  byId("thread-branch").hidden = !workspace.git;
  renderGithubPill(workspace);
  if (workspace.git) byId("thread-branch").textContent = `⎇ ${workspace.git.branch}`;
  renderBranch(workspace);
  const session = state.sessions.find((candidate) => candidate.sessionId === state.sessionId);
  const run = runForView();
  const threadTitle = session?.title ?? run?.title ?? "Nueva sesión";
  byId("thread-title").textContent = threadTitle;
  byId("thread-title").dataset.tip = threadTitle;
  renderSessionTabs(session?.title ?? run?.title ?? "Nueva sesión");
  renderPedidosChip();

  const items = state.itemsByKey.get(state.viewKey) ?? [];
  const runPermissions = [...state.permissions.values()].filter((permission) => run && permission.runId === run.runId);
  const permissions = runPermissions.filter((permission) => permission.toolName === "ExitPlanMode");
  renderQuestionDock(runPermissions.filter((permission) => permission.toolName === "AskUserQuestion"));
  renderPermissionDock(workspace, run);
  const streaming = run ? state.streamingByRun.get(run.runId) : "";
  const container = byId("messages");
  const entries = groupTraces(items);
  const lastTaskTrace = entries.filter((entry) => entry.type === "trace" && entry.tools.some((tool) => TASK_TOOLS.has(tool.name))).at(-1);
  taskCard = lastTaskTrace ? { traceId: lastTaskTrace.id, html: renderTaskRows(taskListRows(buildTaskList(items))) } : { traceId: null, html: "" };
  // A fresh session gets the welcome: big Mochi, a question, the composer in the middle.
  const isEmpty = !items.some((item) => item.kind !== "usage") && !run && !streaming;
  const thread = byId("thread");
  const wasEmpty = thread.classList.contains("is-empty");
  thread.classList.toggle("is-empty", isEmpty);
  if (isEmpty) {
    hideJumpLatest();
    const heroKey = `${workspace.id}:${workspace.mochiColor ?? ""}:${workspace.mochiEmote ?? ""}:${workspace.name}`;
    if (container.dataset.hero !== heroKey) {
      container.dataset.hero = heroKey;
      container.innerHTML = `<div class="hero-empty" style="--ws: ${workspace.color}">
        <div class="hero-stage">
          <span class="hero-glow" aria-hidden="true"></span>
          <canvas class="mochi hero-mochi" data-mochi="idle"${mochiAttrs(workspace)} width="320" height="320" aria-label="Mochi"></canvas>
          <div class="hero-bubble" id="hero-bubble" role="status" aria-live="polite" hidden></div>
        </div>
        <h2>¿Qué hacemos en <em>${escapeHtml(workspace.name)}</em>?</h2>
        <p>Pídele algo, adjunta una captura o escribe / para tus comandos.</p>
      </div>`;
    }
  } else {
    // A text chunk only touches the answer being written: rebuilding the whole thread every frame is what made
    // the scroll jump and the cost grow with the session.
    const live = liveOnlyRender && streaming && container.dataset.view === state.viewKey && container.querySelector(".message-assistant.is-live, .message-assistant.streaming");
    if (live) {
      if (!(run && patchLiveAnswer(live, streaming, run, workspace.color))) {
        live.outerHTML = renderStreaming(streaming);
        const patched = container.querySelector(".message-assistant.is-live");
        if (patched && run) animateStreaming(patched, clockFor(run.runId), workspace.color);
      }
      if (applyAnchor(container)) hideJumpLatest();
      else if (threadFollow.isStuck) followThreadEnd();
      else showJumpLatest();
      updateThinking(run, streaming);
      placeThinking();
      return;
    }
    if (wasEmpty) container.classList.add("is-arriving");
    delete container.dataset.hero;
    morphThread(
      container,
      renderEntriesWithPauses(entries, run) +
        lastActivityNote(items, run) +
        (streaming ? renderStreaming(streaming) : "") +
        permissions.map(renderPermission).join(""),
    );
    watchOlderSentinel();
    requestAnimationFrame(placeThinking);
    const liveMessage = container.querySelector(".message-assistant.is-live");
    if (liveMessage && run) animateStreaming(liveMessage, clockFor(run.runId), workspace.color);
    for (const [itemId, clock] of finishingClocks) {
      const finished = container.querySelector(`[data-text-id="${CSS.escape(itemId)}"]`);
      if (!finished || isClockDone(clock)) finishingClocks.delete(itemId);
      else animateStreaming(finished, clock, workspace.color);
    }
    // Opening a chat lands on its last message; after that the thread follows new text only while you're at the end.
    const isNewView = container.dataset.view !== state.viewKey;
    container.dataset.view = state.viewKey;
    if (isNewView) {
      Object.assign(threadFollow, { isStuck: true, anchorRunId: null });
      clearAnchorPad();
    }
    if (applyAnchor(container)) hideJumpLatest();
    else if (isNewView || wasEmpty) scrollThreadToEnd();
    else if (threadFollow.isStuck) followThreadEnd();
    else showJumpLatest();
    scheduleMinimap();
    paintAgentAvatars(container);
    if (wasEmpty) setTimeout(() => container.classList.remove("is-arriving"), 500);
  }

  updateThinking(run, streaming);
  byId("quick-actions").hidden = Boolean(run);
  renderQueue();
  renderContext();
  renderNotices();
  byId("prompt").placeholder = run
    ? "Claude está trabajando · Enter encola tu mensaje"
    : dev.open
      ? `Pídele algo en ${workspace.name}…`
      : `Pídele algo a Mochi en ${workspace.name}…  ( / comandos · @ archivos y apps )`;
  const send = byId("send");
  send.dataset.mode = run ? "stop" : "send";
  send.setAttribute("aria-label", run ? "Detener" : "Enviar");
};

const LONG_THINK_MS = 20000;
const activitySince = { activity: "", at: 0 };
// Pixel loader + shimmer label from Beautiful UI's Loading State; kept outside #messages so its animation never restarts.
const updateThinking = (run, streaming) => {
  const thinking = byId("thinking");
  // The status stays on the whole time Claude works, tools included: it never disappears mid-run.
  const isVisible = Boolean(run) && run.state !== "approval";
  const wasHidden = thinking.hidden;
  thinking.hidden = !isVisible;
  if (!isVisible) return;
  // Placing it measures the thread, so only when it shows up (renders and scrolling place it otherwise).
  if (wasHidden) requestAnimationFrame(placeThinking);
  const activity = run.activity || "Pensando";
  if (activitySince.activity !== activity) Object.assign(activitySince, { activity, at: Date.now() });
  // A long think gets its own words, so a quiet minute doesn't look stuck.
  const isLongThink = ["Razonando", "Pensando"].includes(activity) && Date.now() - activitySince.at > LONG_THINK_MS;
  // While the answer streams, the status says so and counts the words as they land.
  const wordCount = streaming ? streaming.trim().split(/\s+/).filter(Boolean).length : 0;
  const label = byId("thinking-label");
  const phase = streaming ? "Escribiendo" : isLongThink ? `${activity} a fondo` : activity;
  label.textContent = streaming ? `Escribiendo · ${wordCount} ${wordCount === 1 ? "palabra" : "palabras"}` : phase;
  // A new activity fades in instead of cutting; the word counter ticking up does not.
  if (label.dataset.phase !== phase) {
    if (label.dataset.phase && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      label.animate([{ opacity: 0.2, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    label.dataset.phase = phase;
  }
  byId("thinking-timer").textContent = formatElapsed(Date.now() - run.startedAt);
  const trail = byId("thinking-trail");
  const thought = streaming ? "" : (thinkingByRun.get(run.runId) ?? "").replace(/\s+/g, " ").trim();
  trail.hidden = !thought;
  if (thought) trail.textContent = thought.length > 120 ? `…${thought.slice(-120)}` : thought;
};
// The status rides right under the last thing in the thread (your message, a tool, the text so far), not at the
// bottom of an empty screen; it only falls back to the bottom once the thread fills the view.
const placeThinking = () => {
  const thinking = byId("thinking");
  if (thinking.hidden) return;
  const container = byId("messages");
  const last = [...container.children].reverse().find((child) => child.offsetHeight && !child.classList.contains("older-messages"));
  const thread = byId("thread").getBoundingClientRect();
  const view = container.getBoundingClientRect();
  if (!last) return thinking.style.removeProperty("--thinking-top");
  const below = last.getBoundingClientRect().bottom + 18;
  // Once the thread reaches the bottom, the status goes back into the flow: its own row between the thread
  // and the composer, with room on both sides, instead of floating over the last message.
  const fits = below + thinking.offsetHeight + 12 <= view.bottom;
  thinking.classList.toggle("is-inline", fits);
  if (fits) thinking.style.setProperty("--thinking-top", `${Math.round(below - thread.top)}px`);
  else thinking.style.removeProperty("--thinking-top");
};
byId("messages").addEventListener("scroll", placeThinking, { passive: true });
// Tenths under a minute ("3.4s"), then "1m 12.0s", like beUI's LoadingState.
const formatElapsed = (milliseconds) => {
  const seconds = Math.max(0, milliseconds) / 1000;
  return seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;
};
setInterval(() => {
  // Nobody sees the timer in a hidden tab.
  if (document.hidden) return;
  const run = runForView();
  if (run) updateThinking(run, state.streamingByRun.get(run.runId));
}, 100);


// ── Island ──────────────────────────────────────────────────────────────────

const islandMotion = createIslandMotion(byId("island"), byId("island-inner"), byId("island-panel"));
let islandFeatured = null;
const celebratedRuns = new Set();
const islandSeenRuns = new Set();
// Set by Ocio → Agua when it's time to drink; the island shows it.
let waterDue = null;
// Ocio → Música: what's playing, for the island's controls.
const musicState = { active: false, playing: false, label: "" };
const PAGE_OPENED_AT = Date.now();

const renderIsland = () => {
  // The corner's globe copies what the island ends up saying, whichever of the returns below this render takes.
  queueMicrotask(renderIslandGlobe);
  // Runs of a workspace you already removed don't belong in the island.
  const live = [...state.runs.values()].filter((run) => state.workspaces.some((workspace) => workspace.id === run.workspaceId));
  const recent = [...state.finishedRuns.values()];
  const island = byId("island");
  // A run that just started makes the island jump (you sent something and Mochi woke up).
  // (The runs already going when the page opens don't count.)
  const fresh = live.find((run) => !islandSeenRuns.has(run.runId) && (run.startedAt ?? 0) > PAGE_OPENED_AT);
  for (const run of live) islandSeenRuns.add(run.runId);
  // A run with a question or permission waiting goes first, even if its last state still says "working".
  const waiting = live.find(runAttention);
  const waitingRun = waiting && waiting.state !== "approval" ? { ...waiting, state: "approval", activity: runAttention(waiting) === "question" ? "Te hizo una pregunta" : "Necesita tu permiso" } : waiting;
  let featured = waitingRun ?? live[0] ?? recent[recent.length - 1];
  // Music controls: shown once you played something; with nothing else going on, the island is the player.
  byId("island-music").hidden = !musicState.active;
  byId("island-music-toggle").innerHTML = musicState.playing ? '<svg viewBox="0 0 24 24"><path d="M8 5h3v14H8zM13 5h3v14h-3z" class="fill"></path></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" class="fill"></path></svg>';
  // Time to drink: the island turns water-blue with "Listo" / "10 min" (a waiting permission still goes first).
  const showWater = Boolean(waterDue) && featured?.state !== "approval";
  byId("island-water").hidden = !showWater;
  island.classList.toggle("is-water", showWater);
  if (showWater) {
    const current = currentWorkspace();
    byId("island-mochi").dataset.mochi = "question";
    island.dataset.state = "water";
    byId("island-title").textContent = "¡Hora de tomar agua!";
    byId("island-activity").textContent = waterDue.message;
    island.dataset.tip = `¡Hora de tomar agua! · ${waterDue.message}`;
    byId("island-dots").innerHTML = "";
    islandFeatured = featured ?? { runId: "", workspaceId: current?.id, state: "rest" };
    islandMotion.show();
    return;
  }
  // Always there: with nothing going on it rests on the open workspace, Mochi asleep.
  if (!featured) {
    const current = currentWorkspace();
    if (!current) {
      islandMotion.hide();
      return;
    }
    featured = { runId: "", workspaceId: current.id, state: "rest", title: "", activity: "Escribe abajo y despierta" };
  }
  if (musicState.active && featured.state === "rest") featured = { ...featured, state: "music" };
  const workspace = state.workspaces.find((candidate) => candidate.id === featured.workspaceId);
  const attention = waiting && featured === waitingRun ? runAttention(waiting) : null;
  island.dataset.attention = attention ?? "";
  island.dataset.sub = String(isSubagentRun(featured));
  byId("island-mochi").dataset.mochi = mochiStateFor(featured.state, featured, attention);
  for (const id of ["island-mochi", "island-panel-mochi"]) {
    byId(id).dataset.mochiColor = mochiColorFor(workspace);
    byId(id).dataset.mochiEmote = workspace?.mochiEmote ?? "";
  }
  island.dataset.state = featured.state;
  if (featured.state === "music") {
    byId("island-mochi").dataset.mochi = musicState.playing ? "idle" : "sleeping";
    byId("island-title").textContent = musicState.label;
    byId("island-activity").textContent = musicState.playing ? "Sonando" : "En pausa";
    byId("island-dots").innerHTML = "";
    islandMotion.show();
    return;
  }
  if (featured.state === "rest") island.dataset.tip = `${workspace?.name ?? ""} · en calma`;
  else delete island.dataset.tip;
  byId("island-title").textContent = `${workspace?.name ?? "Workspace"} · ${STATE_LABELS[featured.state] ?? featured.state}`;
  // Only the file name: full paths make the slim header pill heavy.
  byId("island-activity").textContent = (featured.activity ?? "").replace(/(?:~|\/)[^\s]*\/([^\s/]+)/g, "$1");
  byId("island-dots").innerHTML = [...live, ...recent]
    .filter((run) => run !== featured)
    .slice(0, 5)
    .map((run) => `<span style="background: ${stateColor(run.state)}" title="${escapeHtml(run.title)}"></span>`)
    .join("");
  // The expanded panel (Coucou's open island): big Mochi, what it's doing, and a way into that session.
  islandFeatured = featured;
  byId("island-panel-mochi").dataset.mochi = mochiStateFor(featured.state, featured, attention);
  byId("island-panel-dot").style.background = stateColor(featured.state) ?? "var(--dim)";
  island.style.setProperty("--panel-glow", stateColor(featured.state) ?? "#a78bfa");
  byId("island-panel-ws").textContent = workspace?.name ?? "Workspace";
  byId("island-panel-what").textContent = featured.state === "rest" ? "Nada en marcha ahora" : `${(STATE_LABELS[featured.state] ?? featured.state).toLowerCase()} en “${featured.title ?? ""}”`;
  byId("island-panel-activity").textContent = featured.activity ? `› ${byId("island-activity").textContent}` : "";
  byId("island-panel-stop").hidden = !live.includes(featured);
  byId("island-panel-others").innerHTML = live
    .filter((run) => run !== featured && (appearance.islandOthers !== "off" || run.workspaceId === state.workspaceId))
    .slice(0, 3)
    .map((run) => {
      const other = state.workspaces.find((candidate) => candidate.id === run.workspaceId);
      return `<button type="button" class="island-panel-other" data-island-run="${run.runId}"><i style="background: ${stateColor(run.state)}"></i><strong>${escapeHtml(other?.name ?? "")}</strong><span>${escapeHtml(run.activity ?? "")}</span></button>`;
    })
    .join("");
  islandMotion.show();
  if (fresh && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    byId("island-inner").animate(
      [
        { transform: "translateY(0) scale(1)" },
        { transform: "translateY(-5px) scale(1.07)", offset: 0.35 },
        { transform: "translateY(1px) scale(0.98)", offset: 0.7 },
        { transform: "translateY(0) scale(1)" },
      ],
      { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    island.classList.remove("is-waking");
    void island.offsetWidth;
    island.classList.add("is-waking");
  }
  if (featured.state === "finished" && !celebratedRuns.has(featured.runId)) {
    celebratedRuns.add(featured.runId);
    islandMotion.celebrate();
  }
};

// Mochi in the corner is only a bubble: what the header pill says (and a waiting permission's buttons) goes in a
// globe above it, its tail pointing down at Mochi. Hidden at rest and while the island is open into its panel.
const renderIslandGlobe = () => {
  const globe = byId("island-globe");
  if (!globe) return;
  const island = byId("island");
  const islandState = island.dataset.state;
  const isShown = island.parentElement?.classList.contains("island-dock") && island.classList.contains("is-open") && islandState !== "rest";
  globe.classList.toggle("is-shown", Boolean(isShown));
  globe.inert = !isShown;
  if (!isShown) return;
  let activity = byId("island-activity").textContent;
  let isCommand = false;
  let actions = "";
  if (islandState === "approval" && islandFeatured) {
    const pending = [...state.permissions.values()].filter((permission) => permission.runId === islandFeatured.runId);
    const permission = pending.find((candidate) => !["AskUserQuestion", "ExitPlanMode"].includes(candidate.toolName)) ?? pending[0];
    if (permission?.toolName === "AskUserQuestion") {
      activity = permission.input?.questions?.[0]?.question || activity;
      actions = `<button type="button" class="toast-action is-primary" data-globe-open-run="${escapeHtml(permission.id)}">Responder</button>`;
    } else if (permission?.toolName === "ExitPlanMode") {
      activity = "Propuso un plan para que lo revises";
      actions = `<button type="button" class="toast-action is-primary" data-globe-open-run="${escapeHtml(permission.id)}">Ver plan</button>`;
    } else if (permission) {
      isCommand = permission.toolName === "Bash" && Boolean(permission.input?.command);
      activity = isCommand ? String(permission.input.command) : `Quiere usar ${permission.toolName} ${permission.summary ?? ""}`.trim();
      actions = ["allow", "deny"]
        .map((choice) => `<button type="button" class="toast-action${choice === "allow" ? " is-primary" : ""}" data-globe-permission="${escapeHtml(permission.id)}" data-choice="${choice}">${choice === "allow" ? "Permitir" : "Rechazar"}</button>`)
        .join("");
    }
  } else if (islandState === "water") {
    actions = `<button type="button" class="toast-action is-primary" data-globe-water="drank">Listo</button><button type="button" class="toast-action" data-globe-water="snooze">10 min</button>`;
  } else if (islandState === "music") {
    actions = `<button type="button" class="toast-action" data-globe-music="toggle">${musicState.playing ? "Pausar" : "Seguir"}</button>`;
  }
  globe.style.setProperty("--globe-dot", islandState === "water" ? "var(--cyan)" : (stateColor(islandState) ?? "var(--dim)"));
  byId("island-globe-title").textContent = byId("island-title").textContent;
  const activityLine = byId("island-globe-activity");
  activityLine.textContent = activity;
  activityLine.hidden = !activity;
  activityLine.classList.toggle("mono", isCommand);
  const actionsRow = byId("island-globe-actions");
  actionsRow.hidden = !actions;
  if (actionsRow.dataset.html !== actions) {
    actionsRow.dataset.html = actions;
    actionsRow.innerHTML = actions;
  }
};

const openRunSession = async (run) => {
  islandMotion.setExpanded(false);
  if (run.workspaceId !== state.workspaceId) await openWorkspace(run.workspaceId);
  if (run.sessionId) await openSession(run.sessionId);
};
byId("island").addEventListener("click", (event) => {
  const musicButton = event.target.closest("[data-island-music]");
  if (musicButton) {
    event.stopPropagation();
    return ocio[musicButton.dataset.islandMusic]();
  }
  const water = event.target.closest("[data-island-water]");
  if (water) {
    event.stopPropagation();
    return water.dataset.islandWater === "drank" ? ocio.drank() : ocio.snooze();
  }
  if (event.target.closest("#island-panel-open")) return islandFeatured && openRunSession(islandFeatured);
  if (event.target.closest("#island-panel-stop")) {
    if (islandFeatured) api(`/runs/${islandFeatured.runId}/stop`, { method: "POST" }).catch(() => {});
    return;
  }
  const other = event.target.closest("[data-island-run]");
  if (other) {
    const run = state.runs.get(other.dataset.islandRun);
    return run && openRunSession(run);
  }
  islandMotion.setExpanded(!islandMotion.expanded);
});
document.addEventListener("pointerdown", (event) => {
  if (islandMotion.expanded && !byId("island").contains(event.target)) islandMotion.setExpanded(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && islandMotion.expanded) islandMotion.setExpanded(false);
});

// A small morph: makes `container` match `html` touching only what differs. Children pair up by their key
// (workspace, session or group id) or by position; attributes are synced except the ones painters and the
// tooltip add on their own.
const MORPH_KEY_ATTRS = ["data-workspace", "data-session", "data-group-toggle", "data-board-id", "data-board-drop"];
const morphKey = (node) => (node.nodeType === 1 ? MORPH_KEY_ATTRS.map((name) => node.getAttribute(name)).find(Boolean) ?? "" : "");
const keepAttribute = (element, name, fresh) => name.startsWith("data-painted") || (name === "data-tip" && fresh.hasAttribute("title"));
const morphNode = (current, fresh) => {
  if (current.nodeType !== fresh.nodeType || current.nodeName !== fresh.nodeName || morphKey(current) !== morphKey(fresh)) {
    current.replaceWith(fresh);
    return;
  }
  if (current.nodeType === 3 || current.nodeType === 8) {
    if (current.data !== fresh.data) current.data = fresh.data;
    return;
  }
  if (current.nodeType !== 1) return;
  for (const { name } of [...current.attributes]) if (!fresh.hasAttribute(name) && !keepAttribute(current, name, fresh)) current.removeAttribute(name);
  for (const { name, value } of [...fresh.attributes]) {
    if (name === "title" && current.dataset.tip === value) continue;
    if (current.getAttribute(name) !== value) current.setAttribute(name, value);
  }
  // A canvas keeps its pixels; its attributes alone decide what painters draw.
  if (current.nodeName === "CANVAS") return;
  morphChildren(current, fresh);
};
const morphChildren = (current, fresh) => {
  const freshChildren = [...fresh.childNodes];
  let cursor = current.firstChild;
  for (const freshChild of freshChildren) {
    if (!cursor) {
      current.append(freshChild);
      continue;
    }
    const key = morphKey(freshChild);
    // A keyed row that moved: bring the existing one here instead of rebuilding it.
    if (key && morphKey(cursor) !== key) {
      const match = [...current.children].find((child) => morphKey(child) === key);
      if (match) current.insertBefore(match, cursor);
      cursor = match ?? cursor;
    }
    const next = cursor.nextSibling;
    if (key && morphKey(cursor) !== key) current.insertBefore(freshChild, cursor);
    else {
      morphNode(cursor, freshChild);
      cursor = next;
    }
  }
  while (cursor) {
    const next = cursor.nextSibling;
    cursor.remove();
    cursor = next;
  }
};
const morphInto = (container, html) => {
  const template = document.createElement("template");
  template.innerHTML = html;
  morphChildren(container, template.content);
};

// The board's open pedidos, next to the session title: how many are waiting and how many are ready to review.
const pedidosByWorkspace = new Map();
const loadPedidosCount = async (workspaceId) => {
  if (!workspaceId) return;
  const pedidos = await api(`/workspaces/${workspaceId}/pedidos`).catch(() => null);
  if (!pedidos) return;
  pedidosByWorkspace.set(workspaceId, pedidos);
  if (workspaceId === state.workspaceId) renderPedidosChip();
};
const renderPedidosChip = () => {
  const chip = byId("thread-pedidos");
  const pedidos = pedidosByWorkspace.get(state.workspaceId);
  if (pedidos === undefined) {
    chip.hidden = true;
    void loadPedidosCount(state.workspaceId);
    return;
  }
  const count = (stateName) => pedidos.filter((pedido) => pedido.state === stateName).length;
  const [pending, working, review] = [count("pendiente"), count("trabajando"), count("revisar")];
  const open = pending + working + review;
  chip.hidden = !open;
  if (!open) return;
  const parts = [pending && `${pending} pendiente${pending === 1 ? "" : "s"}`, working && `${working} en curso`, review && `${review} para revisar`].filter(Boolean);
  // Icon chip: the board mark and the count; the dot says what needs you (review, working, or just waiting).
  chip.dataset.status = review ? "review" : working ? "working" : "pending";
  chip.dataset.tone = open >= 8 ? "hot" : open >= 4 ? "warm" : "calm";
  const html = `<svg viewBox="0 0 24 24" class="ichip-icon" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.5"></rect><rect x="10" y="4" width="5" height="10" rx="1.5"></rect><rect x="17" y="4" width="4" height="6" rx="1.5"></rect></svg><span>${open}</span><span class="ichip-badge"></span>`;
  if (chip.innerHTML !== html) chip.innerHTML = html;
  const tip = `${open} ${open === 1 ? "pedido" : "pedidos"} en el tablero · ${parts.join(" · ")}`;
  chip.dataset.tip = tip;
  chip.setAttribute("aria-label", `${tip}. Abrir el tablero`);
  chip.removeAttribute("title");
};
byId("thread-pedidos").addEventListener("click", () => setView("board"));

// ── Session tabs: the sessions you opened, from any workspace, as tabs in the thread header ──
const SESSION_TABS_KEY = "lens-ws-session-tabs";
const MAX_SESSION_TABS = 10;
let sessionTabs = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_TABS_KEY));
    return Array.isArray(saved) ? saved.filter((tab) => tab?.workspaceId && tab?.sessionId) : [];
  } catch {
    return [];
  }
})();
const saveSessionTabs = () => {
  try {
    localStorage.setItem(SESSION_TABS_KEY, JSON.stringify(sessionTabs));
  } catch {}
};
// The open session becomes a tab (next to the one you came from); the oldest inactive tab goes when there are too many.
let lastActiveTab = null;
const rememberSessionTab = (title) => {
  if (!state.workspaceId || !state.sessionId) return;
  const existing = sessionTabs.find((tab) => tab.sessionId === state.sessionId);
  if (existing) {
    if (existing.title !== title) {
      existing.title = title;
      saveSessionTabs();
    }
    return;
  }
  const from = sessionTabs.findIndex((tab) => tab.sessionId === lastActiveTab);
  sessionTabs.splice(from < 0 ? sessionTabs.length : from + 1, 0, { workspaceId: state.workspaceId, sessionId: state.sessionId, title });
  while (sessionTabs.length > MAX_SESSION_TABS) {
    const drop = sessionTabs.findIndex((tab) => tab.sessionId !== state.sessionId);
    sessionTabs.splice(drop, 1);
  }
  saveSessionTabs();
};
const sessionTabState = (tab) => {
  const run = [...state.runs.values()].find((candidate) => candidate.sessionId === tab.sessionId);
  if (!run) return "";
  return runAttention(run) ? "approval" : "working";
};
let lastSessionTabsHtml = "";
const renderSessionTabs = (title) => {
  rememberSessionTab(title);
  if (state.sessionId) lastActiveTab = state.sessionId;
  sessionTabs = sessionTabs.filter((tab) => state.workspaces.some((workspace) => workspace.id === tab.workspaceId));
  const tabs = sessionTabs.map((tab) => ({ ...tab, isActive: tab.sessionId === state.sessionId && tab.workspaceId === state.workspaceId }));
  // A view that is not a saved session yet (a new one, or a run still without id) shows as a temporary active tab.
  if (!tabs.some((tab) => tab.isActive)) tabs.push({ workspaceId: state.workspaceId, sessionId: "", title, isActive: true, isDraft: true });
  const html = tabs
    .map((tab) => {
      const workspace = state.workspaces.find((candidate) => candidate.id === tab.workspaceId);
      const status = tab.isDraft ? (runForView() ? "working" : "") : sessionTabState(tab);
      return `<div class="session-tab${tab.isDraft ? " is-draft" : ""}" role="tab" tabindex="0" aria-selected="${tab.isActive}" data-tab-session="${tab.sessionId}" data-tab-workspace="${tab.workspaceId}" title="${escapeHtml(`${workspace?.name ?? ""} · ${tab.title}`)}">
        <span class="session-tab-icon" style="background: color-mix(in srgb, ${workspace?.color ?? "#6b6b6b"} 24%, #262626); color: ${workspace?.color ?? "var(--dim)"}">${escapeHtml(workspace?.name[0]?.toUpperCase() ?? "?")}${workspace && workspace.icon !== "letter" && faviconFor(workspace.id) ? `<img src="${faviconFor(workspace.id)}" alt="">` : ""}</span>
        <span class="session-tab-title">${escapeHtml(tab.title)}</span>
        ${status === "working" ? `<span class="pixels session-tab-pixels" aria-label="Trabajando">${"<i></i>".repeat(9)}</span>` : status === "approval" ? `<span class="session-tab-approval" aria-label="Esperando tu permiso"></span>` : ""}
        ${tab.isDraft ? "" : `<button type="button" class="session-tab-close" data-tab-close aria-label="Cerrar pestaña" title="Cerrar pestaña"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>`}
      </div>`;
    })
    .join("");
  if (html === lastSessionTabsHtml) return;
  lastSessionTabsHtml = html;
  const strip = byId("session-tabs");
  strip.innerHTML = html;
  const active = strip.querySelector('[aria-selected="true"]');
  if (active) {
    const left = active.offsetLeft - strip.offsetLeft;
    if (left < strip.scrollLeft || left + active.offsetWidth > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = left - 24;
  }
};
const openSessionTab = async (tab) => {
  if (tab.workspaceId !== state.workspaceId) return openWorkspace(tab.workspaceId, tab.sessionId);
  if (tab.sessionId !== state.sessionId) return openSession(tab.sessionId);
};
const closeSessionTab = async (sessionId) => {
  const index = sessionTabs.findIndex((tab) => tab.sessionId === sessionId);
  if (index < 0) return;
  const [closed] = sessionTabs.splice(index, 1);
  saveSessionTabs();
  if (closed.sessionId !== state.sessionId) return renderThread();
  const next = sessionTabs[index] ?? sessionTabs[index - 1];
  if (next) return openSessionTab(next);
  await openSession(null);
};
byId("session-tabs").addEventListener("click", (event) => {
  const tab = event.target.closest(".session-tab");
  if (!tab || tab.classList.contains("is-draft")) return;
  if (event.target.closest("[data-tab-close]")) return void closeSessionTab(tab.dataset.tabSession);
  void openSessionTab({ workspaceId: tab.dataset.tabWorkspace, sessionId: tab.dataset.tabSession });
});
byId("session-tabs").addEventListener("auxclick", (event) => {
  const tab = event.target.closest(".session-tab");
  if (event.button !== 1 || !tab || tab.classList.contains("is-draft")) return;
  event.preventDefault();
  void closeSessionTab(tab.dataset.tabSession);
});
byId("session-tabs").addEventListener("keydown", (event) => {
  const tab = event.target.closest(".session-tab");
  if (!tab || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  tab.click();
});
// Vertical wheel scrolls the strip sideways.
byId("session-tabs").addEventListener("wheel", (event) => {
  const strip = event.currentTarget;
  if (strip.scrollWidth <= strip.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  strip.scrollLeft += event.deltaY;
  event.preventDefault();
}, { passive: false });

// Pages with the Lens toolbar open, per workspace (from the server's "lens" events).
let lensConnections = [];
// Set once office.js is wired (further down); renderAll can run before that.
let officeView = null;
const renderAll = () => {
  renderSidebar();
  renderThread();
  renderIsland();
  renderLensButton();
  if (officeView?.isOpen()) officeView.render();
};

// ── Navigation ──────────────────────────────────────────────────────────────

const loadSessions = async () => {
  const workspace = currentWorkspace();
  state.sessions = workspace ? await api(`/workspaces/${workspace.id}/sessions`).catch(() => []) : [];
  // Sessions seen for the first time start as read, so only what changes from now on is marked new.
  let isBaselineChanged = false;
  for (const session of state.sessions) {
    if (seenSessions[session.sessionId] === undefined) {
      seenSessions[session.sessionId] = session.lastModified ?? Date.now();
      isBaselineChanged = true;
    }
  }
  if (isBaselineChanged) {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seenSessions));
    } catch {}
  }
  if (state.sessionId) markSessionSeen(state.sessions.find((session) => session.sessionId === state.sessionId));
  if (workspace) autoArchiveIdle(workspace);
};
// Sessions archive themselves (Ajustes → General): untouched for N days, or once the PR of their branch is merged or
// closed. Pinned ones, the open one and the ones on the main branches never do.
const MAIN_BRANCHES = new Set(["main", "master", "dev", "develop", "HEAD"]);
const autoArchiveIdle = async (workspace) => {
  const days = Number(appearance.autoArchiveDays) || 0;
  const onMerge = appearance.archiveOnMerge !== "off";
  if (!days && !onMerge) return;
  const archived = new Set(workspace.archivedSessions ?? []);
  const pinned = new Set(workspace.pinnedSessions ?? []);
  const candidates = state.sessions.filter((session) => !archived.has(session.sessionId) && !pinned.has(session.sessionId) && session.sessionId !== state.sessionId);
  const cutoff = Date.now() - days * 86400000;
  const idle = days ? candidates.filter((session) => session.lastModified && session.lastModified < cutoff) : [];
  let merged = [];
  if (onMerge && workspace.git) {
    const { branches = [] } = await api(`/workspaces/${workspace.id}/github/done-branches`).catch(() => ({}));
    const done = new Set(branches.filter((branch) => !MAIN_BRANCHES.has(branch)));
    merged = candidates.filter((session) => session.gitBranch && done.has(session.gitBranch));
  }
  const toArchive = [...new Set([...idle, ...merged].map((session) => session.sessionId))];
  if (!toArchive.length || workspace.id !== state.workspaceId) return;
  await saveWorkspaceField(workspace, { archivedSessions: [...archived, ...toArchive] });
  renderSidebar();
  if (merged.length) notify({ kind: "info", title: `${merged.length} sesión${merged.length === 1 ? "" : "es"} archivada${merged.length === 1 ? "" : "s"}`, body: "Su PR ya se mergeó o se cerró." });
};

const openSession = async (sessionId) => {
  markSessionSeen(state.sessions.find((session) => session.sessionId === sessionId));
  state.sessionId = sessionId;
  state.viewKey = sessionId;
  if (sessionId && !state.itemsByKey.has(sessionId)) {
    const workspace = currentWorkspace();
    state.isLoadingSession = true;
    const items = await api(`/workspaces/${workspace.id}/sessions/${sessionId}`).catch(() => []);
    state.itemsByKey.set(sessionId, items);
  }
  state.isLoadingSession = false;
  renderSidebar();
  renderThread();
  // The resting island follows the open workspace.
  renderIsland();
};

// The rail dot sums up every workspace's repo: green when all are committed and in step with their remotes, amber
// when any has changes to commit or commits to push or pull, gray without repos. Hovering it lists the ones waiting.
const syncRemoteOf = (workspaceId) => {
  try {
    return remoteByWorkspace.get(workspaceId) ?? null;
  } catch {
    return null; // the remote map is declared further down; the first sidebar paint can come before it
  }
};
const syncPendingOf = (workspace) => {
  const remote = syncRemoteOf(workspace.id);
  return { dirty: workspace.git?.dirtyFiles ?? 0, ahead: remote?.ahead ?? 0, behind: remote?.behind ?? 0, noUpstream: Boolean(remote && !remote.upstream) };
};
const syncSummary = () => {
  const repos = profileWorkspaces().filter((workspace) => workspace.git);
  const waiting = repos.filter((workspace) => {
    const pending = syncPendingOf(workspace);
    return pending.dirty || pending.ahead || pending.behind;
  });
  return { repos, waiting };
};
const renderSyncDot = () => {
  const dot = byId("rail-status");
  const { repos, waiting } = syncSummary();
  dot.dataset.sync = !repos.length ? "none" : waiting.length ? "pending" : "synced";
  const label = !repos.length ? "Ningún workspace es un repositorio git" : waiting.length ? `${waiting.length} ${waiting.length === 1 ? "workspace tiene" : "workspaces tienen"} cambios por sincronizar` : "Todos los repositorios están al día";
  dot.setAttribute("aria-label", label);
  dot.removeAttribute("title");
  try {
    if (!syncPanel.hidden) paintSyncPanel();
  } catch {} // the panel is created right below; the first sidebar paint can come before it
};
const syncPanel = Object.assign(document.createElement("div"), { className: "sync-panel", hidden: true });
syncPanel.setAttribute("role", "dialog");
syncPanel.setAttribute("aria-label", "Sincronización de los repositorios");
document.body.append(syncPanel);
// Iconsax outline icons, painted with currentColor.
const SYNC_ICONS = {
  down: '<path d="M12 21.25c-.19 0-.38-.07-.53-.22L5.4 14.96a.75.75 0 0 1 1.06-1.06L12 19.44l5.54-5.54a.75.75 0 0 1 1.06 1.06l-6.07 6.07c-.15.15-.34.22-.53.22Z"/><path d="M12 21.08a.75.75 0 0 1-.75-.75V3.5a.75.75 0 0 1 1.5 0v16.83c0 .41-.34.75-.75.75Z"/>',
  doc: '<path d="M15 22.75H9c-5.43 0-7.75-2.32-7.75-7.75V9C1.25 3.57 3.57 1.25 9 1.25h5a.75.75 0 0 1 0 1.5H9C4.39 2.75 2.75 4.39 2.75 9v6c0 4.61 1.64 6.25 6.25 6.25h6c4.61 0 6.25-1.64 6.25-6.25v-5a.75.75 0 0 1 1.5 0v5c0 5.43-2.32 7.75-7.75 7.75Z"/><path d="M22 10.75h-4c-3.42 0-4.75-1.33-4.75-4.75V2a.75.75 0 0 1 1.28-.53l8 8A.75.75 0 0 1 22 10.75ZM14.75 3.81V6c0 2.58.67 3.25 3.25 3.25h2.19l-5.44-5.44Z"/>',
  git: '<path d="M5.96 8.36a3.49 3.49 0 1 1 0-6.98 3.49 3.49 0 0 1 0 6.98Zm0-5.49a1.99 1.99 0 1 0 0 3.98 1.99 1.99 0 0 0 0-3.98ZM5.96 22.63a3.49 3.49 0 1 1 0-6.98 3.49 3.49 0 0 1 0 6.98Zm0-5.49a1.99 1.99 0 1 0 0 3.98 1.99 1.99 0 0 0 0-3.98Z"/><path d="M5.96 17.14a.75.75 0 0 1-.75-.75V7.61a.75.75 0 0 1 1.5 0v8.78c0 .41-.34.75-.75.75ZM18.04 16.59a3.49 3.49 0 1 1 0-6.98 3.49 3.49 0 0 1 0 6.98Zm0-5.49a1.99 1.99 0 1 0 0 3.98 1.99 1.99 0 0 0 0-3.98Z"/><path d="M15.29 13.85h-3.84a6.25 6.25 0 0 1-6.24-6.24.75.75 0 0 1 1.5 0 4.75 4.75 0 0 0 4.74 4.74h3.84a.75.75 0 0 1 0 1.5Z"/>',
  tick: '<path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12S6.07 1.25 12 1.25 22.75 6.07 22.75 12 17.93 22.75 12 22.75Zm0-20C6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25 21.25 17.1 21.25 12 17.1 2.75 12 2.75Z"/><path d="M10.58 15.58a.75.75 0 0 1-.53-.22l-2.83-2.83a.75.75 0 0 1 1.06-1.06l2.3 2.3 5.14-5.14a.75.75 0 0 1 1.06 1.06l-5.67 5.67a.75.75 0 0 1-.53.22Z"/>',
  refresh: '<path d="M15.89 17.19h-2.22a.75.75 0 0 1-.53-1.28l2.21-2.22a3.29 3.29 0 0 0-.01-4.54 3.03 3.03 0 0 0-1.75-.85.75.75 0 0 1 .15-1.49 4.53 4.53 0 0 1 2.67 1.3 4.8 4.8 0 0 1 0 6.63l-.95.95h.42a.75.75 0 0 1 0 1.5Z"/><path d="M10.33 17.19h-.08a4.53 4.53 0 0 1-2.67-1.3 4.8 4.8 0 0 1 0-6.63l.95-.95h-.42a.75.75 0 0 1 0-1.5h2.22a.75.75 0 0 1 .53 1.28l-2.21 2.22a3.29 3.29 0 0 0 .01 4.54c.46.48 1.08.78 1.75.85a.75.75 0 0 1-.08 1.49Z"/><path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12S6.07 1.25 12 1.25 22.75 6.07 22.75 12 17.93 22.75 12 22.75Zm0-20C6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25 21.25 17.1 21.25 12 17.1 2.75 12 2.75Z"/>',
};
const syncIcon = (name, extra = "") => `<svg class="sync-icon ${extra}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SYNC_ICONS[name]}</svg>`;
const syncCell = (count, tone) => (count ? `<span class="sync-cell is-${tone}">${count}</span>` : '<span class="sync-cell is-zero">—</span>');
const syncBadge = (workspace) =>
  `<span class="workspace-badge" style="background: color-mix(in srgb, ${workspace.color} 22%, var(--raised-2, var(--tab-on))); color: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}</span>`;
const syncBusy = new Map(); // workspaceId → label of the action running there
const paintSyncPanel = () => {
  const { repos, waiting } = syncSummary();
  const checking = repos.filter((workspace) => !syncRemoteOf(workspace.id));
  const synced = repos.filter((workspace) => syncRemoteOf(workspace.id) && !waiting.includes(workspace));
  const isAllSynced = repos.length > 0 && !waiting.length && !checking.length;
  // Waiting repos first, then the ones whose remote is still being read; when all is in step, every repo.
  const listed = isAllSynced ? repos : [...waiting, ...checking.filter((workspace) => !waiting.includes(workspace))];
  const row = (workspace) => {
    const pending = syncPendingOf(workspace);
    const isChecking = !syncRemoteOf(workspace.id);
    const busy = syncBusy.get(workspace.id);
    const isCalm = !pending.dirty && !pending.ahead && !pending.behind;
    const skel = (width) => `<span class="sync-cell"><span class="sync-skel" style="width: ${width}px"></span></span>`;
    const actions = [
      pending.behind && `<button type="button" class="sync-btn is-primary" data-sync-action="pull" data-workspace="${workspace.id}">${syncIcon("down")}Bajar <span class="sync-btn-count">${pending.behind}</span></button>`,
      pending.dirty && `<button type="button" class="sync-btn${pending.behind ? "" : " is-primary"}" data-sync-action="commit" data-workspace="${workspace.id}">${syncIcon("doc")}Commit…</button>`,
      (pending.ahead || pending.noUpstream) && `<button type="button" class="sync-btn${pending.behind || pending.dirty ? "" : " is-primary"}" data-sync-action="push" data-workspace="${workspace.id}">${syncIcon("down", "is-up")}Subir${pending.ahead ? ` <span class="sync-btn-count">${pending.ahead}</span>` : ""}</button>`,
    ].filter(Boolean);
    return `<div class="sync-row${isCalm ? " is-calm" : ""}">
      <button type="button" class="sync-repo" data-sync-open="${workspace.id}" title="Abrir ${escapeHtml(workspace.name)}">
        ${syncBadge(workspace)}
        <span class="sync-repo-text"><b>${escapeHtml(workspace.name)}</b><small>${syncIcon("git")}<span>${escapeHtml(workspace.git.branch)}</span></small></span>
      </button>
      ${syncCell(pending.dirty, "local")}
      ${isChecking ? skel(26) + skel(18) : syncCell(pending.behind, "remote") + syncCell(pending.ahead, "push")}
      ${busy ? `<div class="sync-row-actions is-busy">${syncIcon("refresh", "is-spinning")}${escapeHtml(busy)}</div>` : actions.length && !isChecking ? `<div class="sync-row-actions">${actions.join("")}</div>` : ""}
    </div>`;
  };
  const meta = checking.length
    ? `<span class="sync-meta">${syncIcon("refresh", "is-spinning")}Revisando el remoto…</span>`
    : `<span class="sync-meta">${isAllSynced ? `${repos.length} ${repos.length === 1 ? "repositorio" : "repositorios"}` : `${waiting.length} de ${repos.length} ${repos.length === 1 ? "repositorio" : "repositorios"}`}</span>`;
  const footer = checking.length
    ? `<span>Revisando ${checking.length} en el remoto…</span><span>Las acciones aparecen al terminar</span>`
    : isAllSynced
      ? `<span>Todo commiteado y en línea con el remoto</span><button type="button" class="sync-btn is-icon" data-sync-action="refresh" aria-label="Volver a revisar el remoto" title="Volver a revisar el remoto">${syncIcon("refresh")}</button>`
      : synced.length
        ? `<span class="sync-ok"><i></i><span>${synced.length} al día</span><span class="sync-ok-names">${synced.map((workspace) => escapeHtml(workspace.name)).join(" · ")}</span></span><button type="button" class="sync-btn is-icon" data-sync-action="refresh" aria-label="Volver a revisar el remoto" title="Volver a revisar el remoto">${syncIcon("refresh")}</button>`
        : "";
  syncPanel.innerHTML = !repos.length
    ? `<header><strong>Sincronización</strong></header><p class="sync-empty">Ningún workspace de este perfil es un repositorio git.</p>`
    : `<header><strong>${isAllSynced ? `${syncIcon("tick", "is-ok")}Todo al día` : "Por sincronizar"}</strong>${meta}</header>
    <div class="sync-grid sync-colhead"><span>Repositorio</span><span>Sin commit</span><span>Por bajar</span><span>Por subir</span></div>
    <div class="sync-list">${listed.map(row).join("")}</div>
    ${footer ? `<footer>${footer}</footer>` : ""}`;
};
let syncHideTimer = 0;
let syncRemoteCheckedAt = 0;
const recheckSyncRemotes = ({ fresh = false } = {}) => {
  syncRemoteCheckedAt = Date.now();
  for (const workspace of syncSummary().repos) {
    if (fresh) remoteByWorkspace.delete(workspace.id); // back to "revisando" while the remote answers
    void loadRemote(workspace.id, { fresh }).then(() => renderSyncDot());
  }
  paintSyncPanel();
};
const openSyncPanel = () => {
  clearTimeout(syncHideTimer);
  const box = byId("rail-status").getBoundingClientRect();
  syncPanel.style.left = `${box.right + 10}px`;
  syncPanel.style.bottom = `${Math.max(12, innerHeight - box.bottom - 8)}px`;
  syncPanel.hidden = false;
  paintSyncPanel();
  // Every repo's remote, at most once a minute while you look (the server fetches each at most every 2 minutes).
  if (Date.now() - syncRemoteCheckedAt > 60000) recheckSyncRemotes();
};
const closeSyncPanelSoon = () => {
  clearTimeout(syncHideTimer);
  syncHideTimer = setTimeout(() => (syncPanel.hidden = true), 180);
};
byId("rail-status").addEventListener("mouseenter", openSyncPanel);
byId("rail-status").addEventListener("mouseleave", closeSyncPanelSoon);
byId("rail-status").addEventListener("focus", openSyncPanel);
byId("rail-status").addEventListener("blur", closeSyncPanelSoon);
syncPanel.addEventListener("mouseenter", () => clearTimeout(syncHideTimer));
syncPanel.addEventListener("mouseleave", () => {
  if (!syncPanel.contains(document.activeElement)) closeSyncPanelSoon();
});
syncPanel.addEventListener("focusin", () => clearTimeout(syncHideTimer));
syncPanel.addEventListener("focusout", (event) => {
  if (!syncPanel.contains(event.relatedTarget)) closeSyncPanelSoon();
});
// After any action: the repo's files and remote again, then the dot and the panel.
const refreshSyncOf = async (workspaceId) => {
  await refreshGit(workspaceId);
  await loadRemote(workspaceId, { fresh: true });
  if (workspaceId === state.workspaceId) {
    renderBranch(currentWorkspace());
    void loadPublish();
  }
  renderSyncDot();
  if (!syncPanel.hidden) paintSyncPanel();
};
const runSyncAction = async (workspaceId, label, request) => {
  syncBusy.set(workspaceId, label);
  if (!syncPanel.hidden) paintSyncPanel();
  try {
    return await request();
  } finally {
    syncBusy.delete(workspaceId);
    await refreshSyncOf(workspaceId);
  }
};
syncPanel.addEventListener("click", async (event) => {
  const open = event.target.closest("[data-sync-open]");
  if (open) {
    syncPanel.hidden = true;
    return void openWorkspace(open.dataset.syncOpen);
  }
  const button = event.target.closest("[data-sync-action]");
  if (!button) return;
  const action = button.dataset.syncAction;
  if (action === "refresh") return recheckSyncRemotes({ fresh: true });
  const workspace = state.workspaces.find((candidate) => candidate.id === button.dataset.workspace);
  if (!workspace?.git || syncBusy.has(workspace.id)) return;
  const remote = syncRemoteOf(workspace.id);
  if (action === "commit") {
    // The app's own publish flow: the GitHub surface lists the files, suggests the message and confirms.
    syncPanel.hidden = true;
    await openWorkspace(workspace.id);
    return openSurfaceFromPalette("github");
  }
  if (action === "pull") {
    const isConfirmed = await confirmAction({
      title: `¿Traigo ${remote.behind} cambio${remote.behind === 1 ? "" : "s"} de ${remote.upstream} a ${workspace.name}?`,
      detail: `<p>Es un <code>git pull --ff-only</code>: solo avanza tu rama, no mezcla ni pisa nada. Si tienes cambios que chocan o las ramas se separaron, git no hace nada y te dice por qué.</p>`,
      confirmLabel: "Traer cambios",
    });
    if (!isConfirmed) return;
    // fetch, not api(): a refused pull answers 409 with git's own output, which is what the toast shows.
    const result = await runSyncAction(workspace.id, `Bajando ${remote.behind}…`, () => fetch(`/api/workspaces/${workspace.id}/remote/pull`, { method: "POST" }).then((response) => response.json()).catch((error) => ({ ok: false, output: error.message })));
    notify(result.ok ? { kind: "finished", title: `${workspace.name} quedó al día`, body: `Tu rama avanzó hasta ${escapeHtml(remote.upstream)}.` } : { kind: "error", title: `Git no pudo traer los cambios a ${workspace.name}`, body: `<code>${escapeHtml(result.output ?? "")}</code>` });
    return;
  }
  if (action === "push") {
    const target = remote?.upstream ?? `origin/${workspace.git.branch}`;
    const isConfirmed = await confirmAction({
      title: `¿Subo ${workspace.git.branch} de ${workspace.name} a GitHub?`,
      detail: `<p>${remote?.ahead ? `${remote.ahead} ${remote.ahead === 1 ? "commit" : "commits"}` : "La rama"} a <b class="mono">${escapeHtml(target)}</b>.</p>`,
      confirmLabel: "Push",
    });
    if (!isConfirmed) return;
    const result = await runSyncAction(workspace.id, "Subiendo…", () => api(`/workspaces/${workspace.id}/publish/push`, { method: "POST", body: {} }).then(() => ({ ok: true })).catch((error) => ({ ok: false, output: error.message })));
    notify(result.ok ? { kind: "finished", title: `${workspace.name} subido`, body: `Tus commits ya están en ${escapeHtml(target)}.` } : { kind: "error", title: `Git no pudo subir ${workspace.name}`, body: `<code>${escapeHtml(result.output ?? "")}</code>` });
  }
});

// The branch chip in the composer: branch name plus how many files have uncommitted changes.
const renderBranch = (workspace) => {
  renderSyncDot();
  const chip = byId("branch-chip");
  chip.hidden = !workspace.git;
  if (!workspace.git) return;
  byId("branch-name").textContent = workspace.git.branch;
  const dirty = byId("branch-dirty");
  dirty.hidden = !workspace.git.dirtyFiles;
  dirty.textContent = `${workspace.git.dirtyFiles} sin commit`;
  const remote = remoteByWorkspace.get(workspace.id);
  const behind = byId("branch-behind");
  behind.hidden = !remote?.behind;
  if (remote?.behind) behind.textContent = `↓ ${remote.behind}`;
  chip.title = remote?.behind ? `${remote.upstream} tiene ${remote.behind} commit${remote.behind === 1 ? "" : "s"} que no tienes · clic para verlos` : "Rama actual del proyecto";
};

const refreshGit = async (workspaceId) => {
  const fresh = await api(`/workspaces/${workspaceId}`).catch(() => null);
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (!fresh || !workspace) return;
  workspace.git = fresh.git;
  if (workspaceId === state.workspaceId) renderThread();
};

const openWorkspace = async (workspaceId, preferSession = null) => {
  if (workspaceId !== state.workspaceId) animateSublist = true;
  state.workspaceId = workspaceId;
  localStorage.setItem("lens-ws-current", workspaceId);
  const workspace = currentWorkspace();
  if (!workspace) return renderAll();
  byId("model").value = workspace.model;
  byId("effort").value = workspace.effort;
  byId("access").value = workspace.access;
  refreshGit(workspaceId);
  void loadRemote(workspaceId);
  if (dev.workspaceId !== workspaceId) {
    files.path = "";
    files.open = null;
    dev.previewUrl = "";
    byId("preview-iframe").removeAttribute("src");
    byId("preview-empty").hidden = false;
    byId("preview-dot").dataset.live = "false";
    if (dev.open) loadTerminals();
  }
  // Held until the session to show is loaded (openSession clears it), so nothing draws a half state meanwhile.
  state.isLoadingSession = true;
  await loadSessions().catch(() => {});
  await loadCheckpoints(workspaceId);
  void loadGithub();
  renderSidebar();
  const liveRun = runsOfWorkspace(workspaceId)[0];
  if (preferSession && state.sessions.some((session) => session.sessionId === preferSession)) return openSession(preferSession);
  if (liveRun && !liveRun.sessionId) {
    state.isLoadingSession = false;
    state.sessionId = null;
    state.viewKey = keyForRun(liveRun);
    renderThread();
    return;
  }
  await openSession(liveRun?.sessionId ?? state.sessions[0]?.sessionId ?? null);
};

const startNewSession = () => {
  state.sessionId = null;
  state.viewKey = null;
  renderThread();
  byId("prompt").focus();
};

// ── Dictation (only where the browser has speech recognition) ───────────────
const SpeechRecognitionApi = window.SpeechRecognition ?? window.webkitSpeechRecognition;
let recognition = null;
if (SpeechRecognitionApi) {
  const button = byId("dictate");
  button.hidden = false;
  button.addEventListener("click", () => {
    if (recognition) {
      recognition.stop();
      return;
    }
    recognition = new SpeechRecognitionApi();
    recognition.lang = navigator.language || "es-CL";
    recognition.interimResults = false;
    recognition.addEventListener("result", (event) => {
      const transcript = [...event.results].map((result) => result[0].transcript).join(" ").trim();
      const prompt = byId("prompt");
      prompt.value = prompt.value ? `${prompt.value.trimEnd()} ${transcript}` : transcript;
      autosizePrompt();
      prompt.focus();
    });
    recognition.addEventListener("end", () => {
      recognition = null;
      button.setAttribute("aria-pressed", "false");
    });
    button.setAttribute("aria-pressed", "true");
    recognition.start();
  });
}

// Picking the most capable model sweeps a rainbow across the composer (beUI Prompt Bar's glimm sweep, in CSS).
const FLAGSHIP_MODEL = "claude-opus-5-5";
byId("model").addEventListener("change", () => {
  if (byId("model").value !== FLAGSHIP_MODEL) return;
  const box = document.querySelector(".composer-box");
  box.classList.remove("is-sweeping");
  void box.offsetWidth;
  box.classList.add("is-sweeping");
  setTimeout(() => box.classList.remove("is-sweeping"), 900);
});

// ── Queue ───────────────────────────────────────────────────────────────────
// While Claude works, Enter queues the message for this same session; each one goes out when the
// previous run ends. "Enviar ya" stops the current run so the queued message goes right away.

const QUEUE_SEND_DELAY_MS = 350;
const queueFor = (key) => state.queues.get(key) ?? [];

const enqueuePrompt = () => {
  if (holdForUploads()) return;
  rememberPrompt(byId("prompt").value);
  const text = withAttachedFiles(byId("prompt").value).trim();
  if (!text && !state.attachments.length) return;
  const key = state.viewKey;
  state.queues.set(key, [
    ...queueFor(key),
    {
      id: crypto.randomUUID(),
      workspaceId: state.workspaceId,
      text,
      images: attachedImages(),
      model: byId("model").value,
      effort: byId("effort").value,
      access: byId("access").value,
    },
  ]);
  byId("prompt").value = "";
  autosizePrompt();
  state.attachments = [];
  renderAttachments();
  renderQueue();
};

const sendNextQueued = async (key) => {
  const [next, ...rest] = queueFor(key);
  if (!next) return;
  state.queues.set(key, rest);
  renderQueue();
  try {
    const run = await api(`/workspaces/${next.workspaceId}/messages`, {
      method: "POST",
      body: {
        text: next.text,
        images: next.images,
        sessionId: key.startsWith("run:") ? null : key,
        model: next.model,
        effort: next.effort,
        access: next.access,
      },
    });
    state.runs.set(run.runId, run);
    if (next.images?.length) sentImages.set(`${run.runId}-prompt`, next.images.map((image) => `data:${image.mediaType};base64,${image.data}`));
    renderAll();
  } catch (error) {
    state.queues.set(key, [next, ...queueFor(key)]);
    renderQueue();
  }
};

const renderQueue = () => {
  const queue = queueFor(state.viewKey);
  const element = byId("queue");
  element.hidden = !queue.length;
  element.innerHTML = queue
    .map(
      (item, index) => `<div class="queue-row" data-queue="${item.id}" style="--stagger: ${index * 60}ms">
        <svg viewBox="0 0 24 24" width="13" height="13" class="queue-icon"><path d="M9 10l-5 5 5 5"></path><path d="M20 4v7a4 4 0 0 1-4 4H4"></path></svg>
        <span class="queue-text">${escapeHtml(item.text || "(imagen)")}${item.images.length ? ` <span class="queue-images">📎 ${item.images.length}</span>` : ""}</span>
        <button type="button" class="queue-action" data-queue-now="${item.id}">Enviar ya</button>
        <button type="button" class="queue-action" data-queue-edit="${item.id}">Editar</button>
        <button type="button" class="queue-remove" data-queue-remove="${item.id}" aria-label="Quitar de la cola"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>
      </div>`,
    )
    .join("");
};

byId("queue").addEventListener("click", (event) => {
  const key = state.viewKey;
  const queue = queueFor(key);
  const now = event.target.closest("[data-queue-now]");
  const edit = event.target.closest("[data-queue-edit]");
  const remove = event.target.closest("[data-queue-remove]");
  const target = now ?? edit ?? remove;
  const id = target?.dataset.queueNow ?? target?.dataset.queueEdit ?? target?.dataset.queueRemove;
  const item = queue.find((candidate) => candidate.id === id);
  if (!item) return;
  if (now) {
    state.queues.set(key, [item, ...queue.filter((candidate) => candidate !== item)]);
    const run = runForView();
    if (run) api(`/runs/${run.runId}/stop`, { method: "POST" }).catch(() => {});
    else sendNextQueued(key);
  } else {
    state.queues.set(key, queue.filter((candidate) => candidate !== item));
    if (edit) {
      byId("prompt").value = item.text;
      autosizePrompt();
      byId("prompt").focus();
    }
  }
  renderQueue();
});

const sendPrompt = async (rawText) => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  if (holdForUploads()) return;
  const text = withAttachedFiles(rawText);
  if (!text.trim() && !attachedImages().length) return;
  unarchiveCurrent();
  try {
    playCue("send");
    const run = await api(`/workspaces/${workspace.id}/messages`, {
      method: "POST",
      body: {
        text: text.trim() || "Mira lo que adjunto.",
        images: attachedImages(),
        sessionId: state.sessionId,
        model: byId("model").value,
        effort: byId("effort").value,
        access: byId("access").value,
      },
    });
    state.runs.set(run.runId, run);
    const imageUrls = state.attachments.filter((attachment) => attachment.isImage && attachment.url).map((attachment) => attachment.url);
    if (imageUrls.length) sentImages.set(`${run.runId}-prompt`, imageUrls);
    if (!state.sessionId) state.viewKey = keyForRun(run);
    byId("prompt").value = "";
    autosizePrompt();
    state.attachments = [];
    renderAttachments();
    rememberPrompt(rawText);
    Object.assign(threadFollow, { isStuck: false, anchorRunId: run.runId });
    renderAll();
  } catch (error) {
    alert(error.message);
  }
};

// ── Live events ─────────────────────────────────────────────────────────────

const appendItems = (key, items) => {
  const list = state.itemsByKey.get(key) ?? [];
  for (const item of items) {
    if (item.kind === "tool-result") {
      const tool =
        list.find((candidate) => candidate.kind === "tool" && candidate.id === item.id) ??
        list.flatMap((candidate) => candidate.children ?? []).find((child) => child.id === item.id);
      if (tool) {
        tool.status = item.isError ? "error" : item.background ? "running" : "done";
        tool.output = item.output;
      }
      continue;
    }
    if (item.kind === "tool-done") {
      const tool =
        list.find((candidate) => candidate.kind === "tool" && candidate.id === item.id) ??
        list.flatMap((candidate) => candidate.children ?? []).find((child) => child.id === item.id);
      if (tool) tool.status = item.isError ? "error" : "done";
      continue;
    }
    if (item.kind === "tool" && item.parent) {
      const parent = list.find((candidate) => candidate.kind === "tool" && candidate.id === item.parent);
      if (parent && !(parent.children ??= []).some((child) => child.id === item.id)) parent.children.push(item);
      continue;
    }
    const existing = list.find((candidate) => candidate.id === item.id);
    // The provisional row from tool-start becomes the real tool in place, so nothing jumps.
    if (existing?.pending && item.kind === "tool") {
      Object.assign(existing, item);
      delete existing.pending;
      delete existing.writing;
    } else if (!existing) list.push(item);
  }
  state.itemsByKey.set(key, list);
};

// ── Notifications ───────────────────────────────────────────────────────────

const workspaceName = (workspaceId) => state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? "Workspace";

// What the last turn of a session changed: the edit tools after the last message you sent.
const lastTurnChanges = (key) => {
  const items = state.itemsByKey.get(key) ?? [];
  const lastPrompt = items.map((item) => item.kind === "text" && item.role === "user").lastIndexOf(true);
  const files = fileDiffs(items.slice(lastPrompt + 1).filter((item) => item.kind === "tool"));
  return {
    count: files.length,
    add: files.reduce((total, file) => total + file.add, 0),
    del: files.reduce((total, file) => total + file.del, 0),
  };
};

const openRunAndDiff = async (run) => {
  await openRunSession(run);
  setTimeout(() => [...document.querySelectorAll("#messages .changes-open")].at(-1)?.click(), 150);
};

// Desktop notifications (Ajustes → Avisos del sistema): only when you aren't looking at the app.
const desktopNotify = (title, body, onClick) => {
  if (appearance.desktopNotify !== "on" || !("Notification" in window) || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    const notification = new Notification(title, { body, tag: title });
    notification.onclick = () => {
      window.focus();
      onClick?.();
      notification.close();
    };
  } catch {}
};
const notifyRunEnded = (run) => {
  const name = workspaceName(run.workspaceId);
  const agentWorkspace = state.workspaces.find((workspace) => workspace.id === run.workspaceId);
  const agentProfile = agentWorkspace ? agentProfileOf(agentWorkspace) : null;
  if (run.state === "finished" && agentProfile?.voice && agentProfile.voice !== "off") {
    const items = state.itemsByKey.get(keyForRun(run)) ?? [];
    const lastAnswer = [...items].reverse().find((item) => item.kind === "text" && item.role === "assistant");
    if (lastAnswer) speakText(lastAnswer.text, agentProfile);
  }
  if (agentProfile?.notify === false) return;
  playCue(run.state === "error" ? "error" : run.state === "finished" ? "finished" : "");
  if (run.state === "error") {
    notify({ id: `run-${run.runId}`, kind: "error", title: `${name} se detuvo con un error`, body: escapeHtml(run.title ?? ""), actions: [{ label: "Abrir", run: () => openRunSession(run) }], onOpen: () => openRunSession(run) });
    return;
  }
  if (run.state !== "finished") return;
  const changes = lastTurnChanges(keyForRun(run));
  const seconds = Math.max(1, Math.round((Date.now() - run.startedAt) / 1000));
  const body = changes.count
    ? `Listo en ${seconds} s · ${changes.count} archivo${changes.count === 1 ? "" : "s"} <span class="add">+${changes.add}</span> <span class="del">−${changes.del}</span>`
    : `Listo en ${seconds} s · ${escapeHtml(run.title ?? "")}`;
  notify({
    id: `run-${run.runId}`,
    kind: "finished",
    title: `${name} terminó`,
    body,
    actions: [...(changes.count ? [{ label: "Ver diff", tone: "primary", run: () => openRunAndDiff(run) }] : []), { label: "Abrir", run: () => openRunSession(run) }],
    onOpen: () => openRunSession(run),
  });
};

const notifyPermission = (permission) => {
  const agentWorkspace = state.workspaces.find((workspace) => workspace.id === permission.workspaceId);
  // In the open workspace the full card shows (in the thread or above the composer): no one-line notice too.
  if (permission.workspaceId === state.workspaceId && document.body.dataset.view === "workspaces" && !["AskUserQuestion", "ExitPlanMode"].includes(permission.toolName)) {
    playCue("attention");
    desktopNotify(`${workspaceName(permission.workspaceId)} necesita permiso`, permission.toolName === "Bash" ? String(permission.input?.command ?? "").slice(0, 120) : permission.toolName, () => window.focus());
    return;
  }
  if (agentWorkspace && agentProfileOf(agentWorkspace).notify === false) return;
  playCue("attention");
  const run = state.runs.get(permission.runId) ?? { runId: permission.runId, workspaceId: permission.workspaceId, sessionId: permission.sessionId };
  const name = workspaceName(permission.workspaceId);
  const answer = (choice) => api(`/permissions/${permission.id}`, { method: "POST", body: { choice } }).catch(() => {});
  if (permission.toolName === "ExitPlanMode") {
    notify({ id: `permission-${permission.id}`, kind: "question", title: `${name} propuso un plan`, body: "Revísalo y elige si lo implementa.", persistent: true, actions: [{ label: "Ver plan", tone: "primary", run: () => openRunSession(run) }], onOpen: () => openRunSession(run) });
    return;
  }
  if (permission.toolName === "AskUserQuestion") {
    const question = permission.input?.questions?.[0]?.question ?? "";
    notify({ id: `permission-${permission.id}`, kind: "question", title: `${name} te hizo una pregunta`, body: escapeHtml(question), persistent: true, actions: [{ label: "Responder", tone: "primary", run: () => openRunSession(run) }], onOpen: () => openRunSession(run) });
    return;
  }
  const detail = permission.toolName === "Bash" ? `Quiere correr <code>${escapeHtml(permission.input?.command ?? "")}</code>` : `Quiere usar ${escapeHtml(permission.toolName)} ${escapeHtml(permission.summary ?? "")}`;
  notify({
    id: `permission-${permission.id}`,
    kind: "approval",
    title: `${name} necesita permiso`,
    body: detail,
    persistent: true,
    actions: [
      { label: "Permitir", tone: "warn", run: () => answer("allow") },
      { label: "Rechazar", run: () => answer("deny") },
      { label: "Abrir", run: () => openRunSession(run) },
    ],
    keys: true,
    onOpen: () => openRunSession(run),
  });
};

let pendingRenderFrame = 0;
const scheduleRender = () => {
  if (pendingRenderFrame) return;
  pendingRenderFrame = requestAnimationFrame(() => {
    pendingRenderFrame = 0;
    liveOnlyRender = true;
    try {
      renderThread();
    } finally {
      liveOnlyRender = false;
    }
  });
};
// Events that only touch one session's thread; the rest (permissions, pedidos, workspaces…) redraw everything.
const THREAD_EVENTS = new Set(["items", "usage", "checkpoint", "result", "run", "tool-start", "tool-input"]);
const isEventInView = (event) => {
  const runId = event.runId ?? event.run?.runId;
  const sessionId = event.sessionId ?? event.run?.sessionId;
  if (sessionId && sessionId === state.sessionId) return true;
  if (runId && (state.viewKey === `run:${runId}` || runForView()?.runId === runId)) return true;
  // A run that just got its session id, or anything unclear, is drawn to be safe.
  return !sessionId && !runId;
};
const handleEvent = (event) => {
  if (event.type.startsWith("terminal")) return handleTerminalEvent(event);
  if (event.type === "hello") {
    for (const run of event.runs) state.runs.set(run.runId, run);
    // Pending permissions come back on every (re)connect, so a reload never leaves a run waiting with no card.
    if (Array.isArray(event.permissions)) {
      state.permissions.clear();
      for (const permission of event.permissions) state.permissions.set(permission.id, permission);
    }
    if (event.agentation) state.agentation = event.agentation;
    if (Array.isArray(event.lens)) lensConnections = event.lens;
  } else if (event.type === "pedidos") {
    void loadPedidosCount(event.workspaceId);
    if (event.workspaceId === state.workspaceId && document.body.dataset.view === "board") scheduleBoardReload();
  } else if (event.type === "run") {
    if (document.body.dataset.view === "board") scheduleBoardReload();
    const run = event.run;
    const previous = state.runs.get(run.runId) ?? state.finishedRuns.get(run.runId);
    if (previous && !previous.sessionId && run.sessionId) {
      const oldKey = `run:${run.runId}`;
      state.itemsByKey.set(run.sessionId, [...(state.itemsByKey.get(run.sessionId) ?? []), ...(state.itemsByKey.get(oldKey) ?? [])]);
      state.itemsByKey.delete(oldKey);
      if (state.usageByKey.has(oldKey)) {
        state.usageByKey.set(run.sessionId, state.usageByKey.get(oldKey));
        state.usageByKey.delete(oldKey);
      }
      if (state.queues.has(oldKey)) {
        state.queues.set(run.sessionId, state.queues.get(oldKey));
        state.queues.delete(oldKey);
      }
      if (state.viewKey === oldKey) {
        state.viewKey = run.sessionId;
        state.sessionId = run.sessionId;
      }
    }
    const runWorkspace = state.workspaces.find((workspace) => workspace.id === run.workspaceId);
    if (runWorkspace) runWorkspace.lastActivity = Date.now();
    if (["working", "approval"].includes(run.state)) {
      state.runs.set(run.runId, run);
    } else {
      if (state.runs.has(run.runId)) {
        notifyRunEnded(run);
        if (document.body.dataset.view === "panel") setTimeout(loadWorkPanel, 300);
      }
      state.runs.delete(run.runId);
      state.streamingByRun.delete(run.runId);
      thinkingByRun.delete(run.runId);
      streamClocks.delete(run.runId);
      liveFreeze.delete(run.runId);
      state.finishedRuns.set(run.runId, run);
      setTimeout(() => {
        state.finishedRuns.delete(run.runId);
        renderSidebar();
        renderIsland();
      }, FINISHED_VISIBLE_MS);
      refreshGit(run.workspaceId);
      // Next queued message for this session goes out once the run ends (an error holds the queue).
      if (run.state !== "error" && queueFor(keyForRun(run)).length) {
        setTimeout(() => sendNextQueued(keyForRun(run)), QUEUE_SEND_DELAY_MS);
      }
      if (run.workspaceId === state.workspaceId) loadSessions().then(() => {
        renderSidebar();
        renderThread();
      });
    }
  } else if (event.type === "delta") {
    state.streamingByRun.set(event.runId, (state.streamingByRun.get(event.runId) ?? "") + event.text);
    thinkingByRun.delete(event.runId);
  } else if (event.type === "thinking") {
    thinkingByRun.set(event.runId, ((thinkingByRun.get(event.runId) ?? "") + event.text).slice(-2000));
  } else if (event.type === "tool-start") {
    thinkingByRun.delete(event.runId);
    appendItems(event.sessionId ?? `run:${event.runId}`, [{ kind: "tool", id: event.id, name: event.name, summary: "", input: {}, status: "running", pending: true }]);
  } else if (event.type === "tool-input") {
    // A long input growing: only the provisional row gets it; once the real tool landed, a late chunk is ignored.
    const tool = (state.itemsByKey.get(event.sessionId ?? `run:${event.runId}`) ?? []).find((item) => item.kind === "tool" && item.id === event.id);
    if (tool?.pending) tool.writing = { chars: event.chars, preview: event.preview ?? "" };
  } else if (event.type === "checkpoint") {
    const list = checkpointsByWorkspace.get(event.checkpoint.workspaceId) ?? [];
    checkpointsByWorkspace.set(event.checkpoint.workspaceId, [...list, event.checkpoint]);
  } else if (event.type === "items") {
    if (event.items.some((item) => item.kind === "pedido-in")) playCue("pedido");
    const key = event.sessionId ?? `run:${event.runId}`;
    const finalText = event.items.filter((item) => item.kind === "text" && item.role === "assistant").at(-1);
    if (finalText) {
      state.streamingByRun.delete(event.runId);
      // The streamed words carry over to the final text (no entrance animation on top); the next text block of
      // this run starts a fresh clock.
      const clock = streamClocks.get(event.runId);
      if (clock && !isClockDone(clock)) {
        finishingClocks.set(finalText.id, clock);
        shownItemIds.add(finalText.id);
      }
      streamClocks.delete(event.runId);
      liveFreeze.delete(event.runId);
    }
    appendItems(key, event.items);
  } else if (event.type === "result") {
    const key = event.sessionId ?? `run:${event.runId}`;
    const seconds = event.durationMs ? `${(event.durationMs / 1000).toFixed(1)} s` : "";
    const cost = event.costUsd ? ` · US$${event.costUsd.toFixed(3)}` : "";
    appendItems(key, [
      {
        kind: "note",
        id: `result-${event.runId}`,
        isError: event.isError,
        text: event.isError ? `Se detuvo: ${event.text ?? "error"}` : `Listo en ${seconds}${cost}`,
      },
    ]);
  } else if (event.type === "usage") {
    const key = event.sessionId ?? `run:${event.runId}`;
    state.usageByKey.set(key, { ...state.usageByKey.get(key), ...event.usage });
    if (event.usage.contextWindow && event.usage.model) state.windowByModel[event.usage.model] = event.usage.contextWindow;
  } else if (event.type === "agentation") {
    state.agentation = { connected: event.connected, pending: event.pending };
    renderNotices();
  } else if (event.type === "sync" || event.type === "sync-prefs" || event.type === "sync-applied") {
    onSyncEvent(event);
  } else if (event.type === "transfer") {
    onTransferEvent(event);
  } else if (event.type === "tabs") {
    if (tabsView.isOpen()) void tabsView.load();
  } else if (event.type === "lens") {
    lensConnections = event.connections ?? [];
    renderLensButton();
  } else if (event.type === "permission") {
    state.permissions.set(event.permission.id, event.permission);
    notifyPermission(event.permission);
  } else if (event.type === "permission-resolved") {
    state.permissions.delete(event.permissionId);
    dismissNotification(`permission-${event.permissionId}`);
  }
  // Text chunks arriving together are drawn once per frame; everything else draws right away.
  if (event.type === "delta") scheduleRender();
  else if (event.type === "tool-input") {
    // Four times a second: the preview is patched in place, the thread isn't rebuilt.
    const row = isEventInView(event) && document.querySelector(`[data-trace-row="${CSS.escape(event.id)}"]`);
    const isPending = (state.itemsByKey.get(event.sessionId ?? `run:${event.runId}`) ?? []).some((item) => item.id === event.id && item.pending);
    if (row && isPending && event.preview) {
      const preview = row.parentElement.querySelector(":scope > .chip-writing") ?? row.insertAdjacentElement("afterend", Object.assign(document.createElement("div"), { className: "chip-writing mono" }));
      preview.textContent = event.preview;
    }
  }
  else if (event.type === "thinking") {
    // Only the status line changes: no need to touch the thread.
    const run = runForView();
    if (run?.runId === event.runId) updateThinking(run, state.streamingByRun.get(run.runId) ?? "");
  }
  else if (THREAD_EVENTS.has(event.type) && !isEventInView(event)) {
    // Another session's step: its row and the island may change, the open thread doesn't.
    renderSidebar();
    renderIsland();
  } else {
    cancelAnimationFrame(pendingRenderFrame);
    pendingRenderFrame = 0;
    renderAll();
  }
  if (document.body.dataset.view === "panel" && ["run", "permission", "permission-resolved"].includes(event.type)) renderWorkPanel();
  if (dev.open && dev.surface === "agents" && ["run", "items"].includes(event.type)) renderAgentsSurface();
  if (event.type === "mentor") agentDoc?.onMentor(event.state);
  if (event.type === "mentor-offer") void showTrainOffer(event.offer);
  if (event.type === "mentor-train") finishTrainJob(event.job);
};

const connectEvents = () => {
  const source = new EventSource("/api/events");
  source.onopen = () => {
    eventsConnected = true;
    renderNotices();
  };
  source.onmessage = (message) => handleEvent(JSON.parse(message.data));
  source.onerror = () => {
    source.close();
    eventsConnected = false;
    renderNotices();
    setTimeout(connectEvents, 2000);
  };
};

// ── New workspace dialog ────────────────────────────────────────────────────

const fillSelect = (select, options, selected) => {
  select.innerHTML = options
    .map((option) => `<option value="${option.id}" ${option.id === selected ? "selected" : ""}>${escapeHtml(option.label)}</option>`)
    .join("");
};

let inspectTimer = 0;
const inspectPath = () => {
  clearTimeout(inspectTimer);
  inspectTimer = setTimeout(async () => {
    const path = byId("ws-path").value.trim();
    if (!path) return;
    try {
      const info = await api(`/inspect?path=${encodeURIComponent(path)}`);
      byId("ws-name").placeholder = info.name;
      byId("ws-detected").innerHTML = [
        `<span class="wsd-tag${info.git ? " is-ok" : ""}">${info.git ? `Git · ${escapeHtml(info.git.branch)}` : "Sin git"}</span>`,
        ...info.stack.map((item) => `<span class="wsd-tag">${escapeHtml(item)}</span>`),
      ].join("");
      byId("ws-detected").style.color = "";
    } catch {
      byId("ws-detected").textContent = "Esa carpeta no existe";
      byId("ws-detected").style.color = "var(--red-text)";
    }
  }, 250);
};

// Folder picker: your Claude projects on top, a clickable path, a filter, and each folder with its icon and what
// it is (Git, Node, Laravel…, or already a workspace). Click enters it (and picks it); arrows and Enter work too.
const FOLDER_ICON = '<svg viewBox="0 0 24 24" class="fb-icon" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.4l2 2h7.6A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"></path></svg>';
const browserState = { listing: null, filter: "", active: 0, suggestions: null };
const renderBrowser = async (path) => {
  const listing = await api(`/browse?path=${encodeURIComponent(path)}`).catch(() => null);
  if (!listing) return;
  Object.assign(browserState, { listing, filter: "", active: 0 });
  byId("ws-path").value = listing.display;
  inspectPath();
  browserState.suggestions ??= await api("/suggestions").catch(() => []);
  paintBrowser();
  byId("ws-browser").querySelector(".fb-filter")?.focus();
};
const paintBrowser = () => {
  const { listing, filter, suggestions } = browserState;
  if (!listing) return;
  const shown = listing.folders.filter((folder) => !filter || folder.name.toLowerCase().includes(filter.toLowerCase()));
  browserState.active = Math.min(browserState.active, Math.max(0, shown.length - 1));
  // Breadcrumb from the home folder (~) down to here.
  const relative = listing.path.startsWith(listing.home) ? listing.path.slice(listing.home.length) : listing.path;
  const parts = relative.split("/").filter(Boolean);
  const base = listing.path.startsWith(listing.home) ? listing.home : "";
  const crumbs = [`<button type="button" class="fb-crumb" data-browse="${escapeHtml(base || "/")}">${base ? "~" : "/"}</button>`, ...parts.map((part, index) => `<span class="fb-sep">/</span><button type="button" class="fb-crumb${index === parts.length - 1 ? " is-here" : ""}" data-browse="${escapeHtml(`${base}/${parts.slice(0, index + 1).join("/")}`)}">${escapeHtml(part)}</button>`)].join("");
  const picks = (suggestions ?? []).filter((project) => !state.workspaces.some((workspace) => workspace.path === project.path)).slice(0, 6);
  byId("ws-browser").innerHTML = `
    ${picks.length ? `<div class="fb-picks"><span class="fb-picks-title">Tus proyectos con Claude</span><div class="fb-picks-row">${picks.map((project) => `<button type="button" class="fb-pick" data-browse="${escapeHtml(project.path)}" title="${escapeHtml(project.displayPath)}">${FOLDER_ICON}<span>${escapeHtml(project.name)}</span>${project.sessions ? `<small>${project.sessions} ${project.sessions === 1 ? "sesión" : "sesiones"}</small>` : ""}</button>`).join("")}</div></div>` : ""}
    <div class="fb-bar"><button type="button" class="fb-up" data-browse="${escapeHtml(listing.parent)}" aria-label="Subir una carpeta" title="Subir"><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"></path></svg></button><div class="fb-crumbs">${crumbs}</div>${listing.isProject ? '<span class="fb-here-tag">Proyecto</span>' : ""}</div>
    <input class="fb-filter" type="text" placeholder="Filtrar carpetas…" value="${escapeHtml(filter)}" aria-label="Filtrar carpetas" autocomplete="off">
    <div class="fb-list" role="listbox">${shown.length ? shown.map((folder, index) => `<button type="button" role="option" class="fb-row${folder.tags.length ? " is-project" : ""}" aria-selected="${index === browserState.active}" data-browse="${escapeHtml(`${listing.path}/${folder.name}`)}">${FOLDER_ICON}<span class="fb-name">${escapeHtml(folder.name)}</span><span class="fb-tags">${folder.isWorkspace ? '<i class="is-ws">Ya es workspace</i>' : ""}${folder.tags.slice(0, 3).map((tag) => `<i>${escapeHtml(tag)}</i>`).join("")}</span><svg viewBox="0 0 24 24" class="fb-chevron" aria-hidden="true"><path d="m9 6 6 6-6 6"></path></svg></button>`).join("") : `<p class="fb-empty">${filter ? "Ninguna carpeta con ese nombre." : "Esta carpeta no tiene subcarpetas."}</p>`}</div>`;
  byId("ws-browser").querySelector('.fb-row[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
};
byId("ws-browser").addEventListener("input", (event) => {
  if (!event.target.matches(".fb-filter")) return;
  browserState.filter = event.target.value;
  browserState.active = 0;
  const caret = event.target.selectionStart;
  paintBrowser();
  const input = byId("ws-browser").querySelector(".fb-filter");
  input.focus();
  input.setSelectionRange(caret, caret);
});
byId("ws-browser").addEventListener("keydown", (event) => {
  if (!event.target.matches(".fb-filter")) return;
  const rows = [...byId("ws-browser").querySelectorAll(".fb-row")];
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!rows.length) return;
    browserState.active = (browserState.active + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
    for (const [index, row] of rows.entries()) row.setAttribute("aria-selected", String(index === browserState.active));
    rows[browserState.active].scrollIntoView({ block: "nearest" });
  } else if (event.key === "Enter") {
    event.preventDefault();
    rows[browserState.active]?.click();
  } else if (event.key === "Backspace" && !event.target.value && browserState.listing) {
    event.preventDefault();
    void renderBrowser(browserState.listing.parent);
  }
});

// Workspace rules: one tap for the usual ones, plus free lines of your own. They go to Claude with every request.
const RULE_PRESETS = [
  { label: "Español neutro", rule: "Responde en español neutro, con tú." },
  { label: "Respuestas cortas", rule: "Respuestas cortas y directas, sin secciones ni títulos." },
  { label: "Sin commits solos", rule: "No hagas commit ni push sin que te lo pida." },
  { label: "Nada de producción", rule: "Nunca toques la base de datos ni los servidores de producción." },
  { label: "Sin builds", rule: "No corras builds de producción; para probar, levanta el servidor de desarrollo." },
  { label: "Cambio mínimo", rule: "Haz solo el cambio pedido; no reescribas, muevas ni renombres lo demás." },
  { label: "Tokens semánticos", rule: "Usa los tokens de color del proyecto (bg-primary, bg-danger…), nunca colores de Tailwind sueltos." },
  { label: "Pregunta antes de borrar", rule: "Pregunta antes de borrar archivos o carpetas." },
  { label: "Prueba antes de cerrar", rule: "Antes de decir que terminaste, prueba el cambio y dime cómo lo verificaste." },
  { label: "Sigue el estilo", rule: "Escribe el código como el que ya hay alrededor: mismos nombres, comentarios e idioms." },
];
const presetRules = new Set(RULE_PRESETS.map((preset) => preset.rule));
const RULE_CHECK = `<svg viewBox="0 0 24 24" width="12" height="12"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>`;
const RULE_PLUS = `<svg viewBox="0 0 24 24" width="12" height="12"><path d="M12 5v14M5 12h14"></path></svg>`;
const rulesEditorMarkup = (rules = []) => {
  const custom = rules.filter((rule) => !presetRules.has(rule));
  return `<div class="rules-presets">${RULE_PRESETS.map((preset) => {
    const isOn = rules.includes(preset.rule);
    return `<button type="button" class="rule-chip" data-rule="${escapeHtml(preset.rule)}" aria-pressed="${isOn}" title="${escapeHtml(preset.rule)}">${isOn ? RULE_CHECK : RULE_PLUS}${escapeHtml(preset.label)}</button>`;
  }).join("")}</div>
    <textarea class="rules-custom" rows="3" placeholder="Tus reglas, una por línea: usa pnpm, los textos sin voseo, el backend está en /api…">${escapeHtml(custom.join("\n"))}</textarea>`;
};
const readRules = (container) => [
  ...[...container.querySelectorAll('.rule-chip[aria-pressed="true"]')].map((chip) => chip.dataset.rule),
  ...container.querySelector(".rules-custom").value.split("\n").map((line) => line.trim()).filter(Boolean),
];
const wireRulesEditor = (container, onChange) => {
  container.addEventListener("click", (event) => {
    const chip = event.target.closest(".rule-chip");
    if (!chip) return;
    const isOn = chip.getAttribute("aria-pressed") !== "true";
    chip.setAttribute("aria-pressed", String(isOn));
    chip.querySelector("svg").outerHTML = isOn ? RULE_CHECK : RULE_PLUS;
    onChange?.();
  });
  container.querySelector(".rules-custom").addEventListener("change", () => onChange?.());
};

// Model and access as cards that explain themselves; the hidden select keeps the value the form sends.
const OPTION_SHORT = { "claude-opus-5-5": "El más capaz", "claude-sonnet-5-5": "Equilibrado", "claude-haiku-4-5": "El más rápido" };
const renderOptionCards = (selectId, kind) => {
  const select = byId(selectId);
  byId(`${selectId}-cards`).innerHTML = [...select.options]
    .map((option) => {
      const detail = PICKER_DETAILS[kind][option.value] ?? {};
      const hint = kind === "model" ? OPTION_SHORT[option.value] : detail.description;
      const icon = kind === "access" && detail.icon ? `<span class="wsd-option-icon">${detail.icon}</span>` : "";
      return `<button type="button" class="wsd-option" role="radio" aria-checked="${option.value === select.value}" data-value="${escapeHtml(option.value)}">${icon}<span class="wsd-option-text"><b>${escapeHtml(option.label)}</b>${hint ? `<small>${escapeHtml(hint)}</small>` : ""}</span></button>`;
    })
    .join("");
};
for (const selectId of ["ws-model", "ws-access"]) {
  byId(`${selectId}-cards`).addEventListener("click", (event) => {
    const card = event.target.closest(".wsd-option");
    if (!card) return;
    byId(selectId).value = card.dataset.value;
    for (const other of event.currentTarget.querySelectorAll(".wsd-option")) other.setAttribute("aria-checked", String(other === card));
  });
}

const openWorkspaceDialog = () => {
  byId("workspace-form").reset();
  byId("ws-detected").textContent = "";
  byId("ws-browser").hidden = true;
  fillSelect(byId("ws-model"), state.config.models, state.settings?.defaults?.model ?? state.config.models[0].id);
  fillSelect(byId("ws-access"), state.config.access, state.settings?.defaults?.access ?? "ask");
  renderOptionCards("ws-model", "model");
  renderOptionCards("ws-access", "access");
  byId("ws-groups").innerHTML = [...new Set(state.workspaces.map((workspace) => workspace.group))]
    .map((group) => `<option value="${escapeHtml(group)}"></option>`)
    .join("");
  byId("ws-rules").innerHTML = rulesEditorMarkup(state.settings?.defaults?.rules ?? []);
  wireRulesEditor(byId("ws-rules"));
  byId("workspace-dialog").showModal();
  byId("ws-path").focus();
};

// ── Wiring ──────────────────────────────────────────────────────────────────

// Trace header and rows toggle in place (with their CSS transition) and remember the choice for re-renders.
byId("messages").addEventListener("click", (event) => {
  const toggle = event.target.closest("[data-trace-toggle]");
  if (toggle) {
    const trace = toggle.closest(".trace");
    const isExpanded = trace.dataset.expanded !== "true";
    traceExpanded.set(toggle.dataset.traceToggle, isExpanded);
    trace.dataset.expanded = String(isExpanded);
    toggle.setAttribute("aria-expanded", String(isExpanded));
    return;
  }
  const changesToggle = event.target.closest("[data-changes-toggle]");
  if (changesToggle) {
    const traceId = changesToggle.dataset.changesToggle;
    const isOpen = !openChangeBars.has(traceId);
    if (isOpen) openChangeBars.add(traceId);
    else openChangeBars.delete(traceId);
    const bar = changesToggle.closest(".changes-bar");
    bar.dataset.open = String(isOpen);
    changesToggle.setAttribute("aria-expanded", String(isOpen));
    bar.querySelector(".changes-show").textContent = isOpen ? "Ocultar" : "Ver archivos";
    return;
  }
  const openDiff = event.target.closest("[data-open-diff]");
  if (openDiff) return openDiffSheet(openDiff.dataset.openDiff, openDiff.dataset.diffFile);
  const turnFold = event.target.closest("[data-turn-fold]");
  if (turnFold) {
    const key = turnFold.dataset.turnFold;
    if (openTurnFolds.has(key)) openTurnFolds.delete(key);
    else openTurnFolds.add(key);
    return renderThread();
  }
  const taskToggle = event.target.closest("[data-task-toggle]");
  if (taskToggle) {
    const key = taskToggle.dataset.taskToggle;
    const isOpen = !(openTaskRows.get(key) ?? false);
    openTaskRows.set(key, isOpen);
    taskToggle.closest(".task-row").dataset.open = String(isOpen);
    taskToggle.setAttribute("aria-expanded", String(isOpen));
    return;
  }
  const row = event.target.closest("[data-trace-row]");
  if (row && !row.hasAttribute("data-empty")) {
    const toolId = row.dataset.traceRow;
    if (openTraceRows.has(toolId)) openTraceRows.delete(toolId);
    else openTraceRows.add(toolId);
    row.setAttribute("aria-expanded", String(openTraceRows.has(toolId)));
  }
});

document.addEventListener("click", async (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const pinWorkspace = target.closest("[data-pin-workspace]");
  if (pinWorkspace) {
    event.preventDefault();
    const workspace = state.workspaces.find((candidate) => candidate.id === pinWorkspace.dataset.pinWorkspace);
    justPinned = workspace?.pinned ? null : workspace?.id;
    if (workspace) await saveWorkspaceField(workspace, { pinned: !workspace.pinned });
    justPinned = null;
    return;
  }
  const renameSessionButton = target.closest("[data-rename-session]");
  if (renameSessionButton) {
    event.preventDefault();
    const workspace = currentWorkspace();
    const id = renameSessionButton.dataset.renameSession;
    const session = state.sessions.find((candidate) => candidate.sessionId === id);
    const title = prompt("Nuevo nombre de la sesión", session?.title ?? "");
    if (!workspace || !title?.trim()) return;
    await api(`/workspaces/${workspace.id}/sessions/${id}`, { method: "PATCH", body: { title: title.trim() } }).catch((error) => alert(error.message));
    await loadSessions();
    renderSidebar();
    renderThread();
    return;
  }
  const deleteSessionButton = target.closest("[data-delete-session]");
  if (deleteSessionButton) {
    event.preventDefault();
    const workspace = currentWorkspace();
    const id = deleteSessionButton.dataset.deleteSession;
    const session = state.sessions.find((candidate) => candidate.sessionId === id);
    if (!workspace || !confirm(`¿Borrar la sesión "${session?.title ?? ""}"? Se borra su historial y ya no se puede retomar, tampoco con claude --resume.`)) return;
    // Optimistic: the card leaves right away and the delete runs behind it; if it fails, it comes back.
    const row = deleteSessionButton.closest(".session-row");
    row?.classList.add("is-removing");
    const previous = state.sessions;
    setTimeout(() => {
      state.sessions = state.sessions.filter((candidate) => candidate.sessionId !== id);
      if (state.sessionId === id) startNewSession();
      renderSidebar();
    }, 230);
    api(`/workspaces/${workspace.id}/sessions/${id}`, { method: "DELETE" })
      .then(() => {
        workspace.pinnedSessions = (workspace.pinnedSessions ?? []).filter((sessionId) => sessionId !== id);
        workspace.archivedSessions = (workspace.archivedSessions ?? []).filter((sessionId) => sessionId !== id);
        state.itemsByKey.delete(id);
      })
      .catch((error) => {
        state.sessions = previous;
        renderSidebar();
        alert(error.message);
      });
    return;
  }
  const archiveSession = target.closest("[data-archive-session]");
  if (archiveSession) {
    event.preventDefault();
    const workspace = currentWorkspace();
    if (!workspace) return;
    const current = new Set(workspace.archivedSessions ?? []);
    const id = archiveSession.dataset.archiveSession;
    const row = archiveSession.closest(".session-row");
    if (row) {
      row.classList.add("is-removing");
      await new Promise((resolve) => setTimeout(resolve, 240));
    }
    if (current.has(id)) current.delete(id);
    else current.add(id);
    await saveWorkspaceField(workspace, { archivedSessions: [...current] });
    return;
  }
  if (target.closest("[data-sessions-older]")) {
    showOlderSessions = !showOlderSessions;
    renderSidebar();
    return;
  }
  if (target.closest("[data-sessions-unread]")) {
    showUnreadSessions = !showUnreadSessions;
    animateSublist = true;
    return renderSidebar();
  }
  if (target.closest("[data-sessions-snoozed]")) {
    showSnoozedSessions = !showSnoozedSessions;
    animateSublist = true;
    return renderSidebar();
  }
  const snoozeSession = target.closest("[data-snooze-session]");
  if (snoozeSession) {
    event.preventDefault();
    event.stopPropagation();
    const workspace = currentWorkspace();
    const sessionId = snoozeSession.dataset.snoozeSession;
    if ((workspace?.snoozedSessions?.[sessionId] ?? 0) > Date.now()) {
      const { [sessionId]: _woken, ...rest } = workspace.snoozedSessions;
      await saveWorkspaceField(workspace, { snoozedSessions: rest });
      return renderSidebar();
    }
    return openSnoozeMenu(snoozeSession, sessionId);
  }
  if (target.closest("[data-sessions-archived]")) {
    showArchivedSessions = !showArchivedSessions;
    animateSublist = true;
    return renderSidebar();
  }
  const pinSession = target.closest("[data-pin-session]");
  if (pinSession) {
    event.preventDefault();
    const workspace = currentWorkspace();
    if (!workspace) return;
    const current = new Set(workspace.pinnedSessions ?? []);
    const id = pinSession.dataset.pinSession;
    if (current.has(id)) current.delete(id);
    else {
      current.add(id);
      justPinned = id;
    }
    await saveWorkspaceField(workspace, { pinnedSessions: [...current] });
    justPinned = null;
    return;
  }
  const groupToggle = target.closest("[data-group-toggle]");
  if (groupToggle && groupDragEndedAt && Date.now() - groupDragEndedAt < 250) return;
  if (groupToggle) {
    const group = groupToggle.dataset.groupToggle;
    if (collapsedGroups.has(group)) collapsedGroups.delete(group);
    else collapsedGroups.add(group);
    try {
      localStorage.setItem("lens-ws-collapsed-groups", JSON.stringify([...collapsedGroups]));
    } catch {}
    return renderSidebar();
  }
  if (target.closest("[data-sessions-toggle]")) {
    event.preventDefault();
    const sublist = document.querySelector(".session-sublist");
    if (!sessionsCollapsed && sublist) {
      sublist.classList.add("is-leaving");
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    sessionsCollapsed = !sessionsCollapsed;
    animateSublist = !sessionsCollapsed;
    try {
      localStorage.setItem("lens-ws-sessions-collapsed", String(sessionsCollapsed));
    } catch {}
    return renderSidebar();
  }
  if (target.closest("[data-sessions-more]")) {
    showAllSessions = !showAllSessions;
    animateSublist = true;
    return renderSidebar();
  }
  const gear = target.closest("[data-workspace-settings]");
  if (gear) {
    event.preventDefault();
    return openWorkspaceSettings(gear.dataset.workspaceSettings);
  }
  const workspaceButton = target.closest("[data-workspace]");
  if (workspaceButton) return openWorkspace(workspaceButton.dataset.workspace);
  if (target.closest("[data-board-in]")) return setView("board");
  if (target.closest("[data-load-older]")) return loadOlderTurns();
  const sessionButton = target.closest("[data-session]");
  if (sessionButton) return openSession(sessionButton.dataset.session);
  const choiceButton = target.closest("[data-choice]");
  if (choiceButton) {
    const permissionId = choiceButton.closest("[data-permission]").dataset.permission;
    await api(`/permissions/${permissionId}`, { method: "POST", body: { choice: choiceButton.dataset.choice } }).catch(() => {});
    return;
  }
  const quickAction = target.closest("[data-quick]");
  if (quickAction) return sendPrompt(QUICK_ACTIONS[Number(quickAction.dataset.quick)].prompt);
  const removeAttachment = target.closest("[data-remove-attachment]");
  if (removeAttachment) {
    state.attachments = state.attachments.filter((attachment) => attachment.id !== removeAttachment.dataset.removeAttachment);
    return renderAttachments();
  }
  const browseButton = target.closest("[data-browse]");
  if (browseButton) return renderBrowser(browseButton.dataset.browse);
});

byId("new-workspace").addEventListener("click", openWorkspaceDialog);
// The split button: the big part creates a workspace; the arrow opens the other ways to start.
const splitMenu = byId("ws-split-menu");
const setSplitMenu = (open) => {
  splitMenu.hidden = !open;
  byId("ws-split-more").setAttribute("aria-expanded", String(open));
};
byId("ws-split-more").addEventListener("click", (event) => {
  event.stopPropagation();
  setSplitMenu(splitMenu.hidden);
});
splitMenu.addEventListener("click", (event) => {
  if (event.target.closest("[data-split-workspace]")) openWorkspaceDialog();
  setSplitMenu(false);
});
document.addEventListener("click", (event) => {
  if (!splitMenu.hidden && !event.target.closest("#ws-split")) setSplitMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !splitMenu.hidden) setSplitMenu(false);
});
// Consulta: opens (creating it the first time) the "Consultas" workspace on a fresh session, ready to type.
byId("quick-session").addEventListener("click", async () => {
  const workspace = await api("/consultas", { method: "POST" }).catch((error) => ({ error: error.message }));
  if (workspace.error) return notify({ kind: "error", title: "No pude abrir la consulta", body: workspace.error });
  if (!state.workspaces.some((candidate) => candidate.id === workspace.id)) state.workspaces.push(workspace);
  setView("workspaces");
  await openWorkspace(workspace.id);
  startNewSession();
});
byId("workspace-list").addEventListener("contextmenu", (event) => {
  const row = event.target.closest("[data-workspace]");
  if (!row) return;
  event.preventDefault();
  const workspace = state.workspaces.find((candidate) => candidate.id === row.dataset.workspace);
  if (workspace) openContextMenu(workspace, event.clientX, event.clientY);
});
byId("diff-dialog-close").addEventListener("click", () => byId("diff-dialog").close());
byId("diff-dialog").addEventListener("click", (event) => {
  if (event.target === byId("diff-dialog")) byId("diff-dialog").close();
});
byId("ws-cancel").addEventListener("click", () => byId("workspace-dialog").close());
byId("ws-path").addEventListener("input", inspectPath);
byId("ws-browse-toggle").addEventListener("click", () => {
  const browser = byId("ws-browser");
  browser.hidden = !browser.hidden;
  if (!browser.hidden) renderBrowser(byId("ws-path").value.trim() || "~");
});
byId("workspace-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const workspace = await api("/workspaces", {
      method: "POST",
      body: {
        path: byId("ws-path").value,
        name: byId("ws-name").value || byId("ws-name").placeholder,
        group: byId("ws-group").value,
        model: byId("ws-model").value,
        access: byId("ws-access").value,
        rules: readRules(byId("ws-rules")),
      },
    });
    state.workspaces.push(workspace);
    byId("workspace-dialog").close();
    openWorkspace(workspace.id);
  } catch (error) {
    byId("ws-detected").textContent = error.message;
    byId("ws-detected").style.color = "var(--red-text)";
  }
});

// One action button: it sends while idle and stops the run while Claude works.
byId("composer").addEventListener("submit", (event) => {
  event.preventDefault();
  const run = runForView();
  if (run) {
    api(`/runs/${run.runId}/stop`, { method: "POST" }).catch(() => {});
    return;
  }
  sendPrompt(byId("prompt").value);
});
byId("prompt").addEventListener("keydown", (event) => {
  if (handleSlashKey(event)) return;
  if (handleHistoryKey(event)) return;
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (runForView()) enqueuePrompt();
    else sendPrompt(byId("prompt").value);
  }
});
byId("prompt").addEventListener("input", () => {
  if (promptHistory.index >= 0 && byId("prompt").value !== promptHistory.shown) promptHistory.index = -1;
  autosizePrompt();
  updateComposerMenu();
});
byId("prompt").addEventListener("blur", () => setTimeout(closeComposerMenu, 120));
byId("new-session").addEventListener("click", startNewSession);
byId("attach").addEventListener("click", () => byId("file-input").click());
byId("file-input").addEventListener("change", (event) => {
  addFiles(event.target.files);
  event.target.value = "";
});
byId("prompt").addEventListener("paste", (event) => {
  const files = [...(event.clipboardData?.files ?? [])];
  if (files.length) {
    event.preventDefault();
    addFiles(files);
    return;
  }
  const pastedText = event.clipboardData?.getData("text/plain") ?? "";
  const lineCount = pastedText.split("\n").length;
  if (lineCount <= PASTE_CARD_MIN_LINES && pastedText.length <= PASTE_CARD_MIN_CHARS) return;
  event.preventDefault();
  state.attachments.push({ id: crypto.randomUUID(), isPaste: true, text: pastedText, lines: lineCount, status: "ready" });
  renderAttachments();
});
// Dropzone: dragging files anywhere over the chat shows one drop target over the whole thread. A depth counter
// keeps it from flickering as the drag crosses the thread's children; only file drags trigger it.
{
  const thread = byId("thread");
  const dropzone = byId("dropzone");
  let depth = 0;
  const hasFiles = (event) => ["Files", "text/uri-list"].some((type) => [...(event.dataTransfer?.types ?? [])].includes(type));
  // What the drop says about where its files came from: file:// paths from the file manager, the page URL for an
  // image dragged out of a site. Matched to each File by name; a lone file with a lone link pairs up directly.
  const dropSources = (transfer) => {
    const links = (transfer.getData("text/uri-list") || "").split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
    const asOrigin = (link) => (link.startsWith("file://") ? decodeURIComponent(new URL(link).pathname) : link);
    const files = [...transfer.files];
    const sources = new Map();
    for (const file of files) {
      const byName = links.find((link) => decodeURIComponent(link.split(/[?#]/)[0]).split("/").pop() === file.name);
      const link = byName ?? (files.length === 1 && links.length === 1 ? links[0] : null);
      if (link) sources.set(file, asOrigin(link));
    }
    return { files, sources, links };
  };
  const close = () => {
    depth = 0;
    dropzone.classList.remove("is-on");
    setTimeout(() => {
      if (!depth) dropzone.hidden = true;
    }, 180);
  };
  thread.addEventListener("dragenter", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth += 1;
    if (depth === 1) {
      dropzone.hidden = false;
      requestAnimationFrame(() => dropzone.classList.add("is-on"));
    }
  });
  thread.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  thread.addEventListener("dragleave", (event) => {
    if (!hasFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) close();
  });
  thread.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    close();
    const { files, sources, links } = dropSources(event.dataTransfer);
    if (files.length) addFiles(files, sources);
    else if (links.length) {
      // Just a link (no file): it goes into the message, where Claude can open it.
      const prompt = byId("prompt");
      prompt.value = `${prompt.value.trimEnd()}${prompt.value.trim() ? "\n" : ""}${links.map((link) => (link.startsWith("file://") ? decodeURIComponent(new URL(link).pathname) : link)).join("\n")}`;
      prompt.dispatchEvent(new Event("input", { bubbles: true }));
    }
    byId("prompt").focus();
  });
  // A file dropped just outside the chat must not make the browser navigate away to it.
  window.addEventListener("dragover", (event) => hasFiles(event) && event.preventDefault());
  window.addEventListener("drop", (event) => {
    if (hasFiles(event)) event.preventDefault();
    close();
  });
}
for (const id of ["model", "effort", "access"]) {
  byId(id).addEventListener("change", () => {
    const workspace = currentWorkspace();
    if (!workspace) return;
    workspace[id] = byId(id).value;
    api(`/workspaces/${workspace.id}`, { method: "PATCH", body: { [id]: byId(id).value } }).catch(() => {});
  });
}

const THEME_PALETTES = ["medianoche", "tinta", "bosque", "ciruela", "oled"];
// Palettes are Grafito with other greys: the theme stays "grafito" and data-palette swaps the tokens.
const applyTheme = (value) => {
  const root = document.documentElement;
  const isPalette = THEME_PALETTES.includes(value);
  root.dataset.theme = isPalette ? "grafito" : value;
  if (isPalette) root.dataset.palette = value;
  else delete root.dataset.palette;
};
const currentThemeChoice = () => document.documentElement.dataset.palette || document.documentElement.dataset.theme;
const THEME_DETAILS = {
  grafito: { description: "Gris neutro, sin sombras" },
  medianoche: { description: "Azul muy oscuro, frío" },
  tinta: { description: "Negro cálido" },
  bosque: { description: "Verde apagado" },
  ciruela: { description: "Morado oscuro y suave" },
  oled: { description: "Negro puro" },
  vidrio: { description: "Vidrio translúcido con reflejos de color" },
};
const ACCENT_COLORS = { lima: "#c6f432", azul: "#4da3ff", violeta: "#a78bfa", naranja: "#ff9f43", rosa: "#f472b6", cian: "#22d3ee", menta: "#34d399", rojo: "#ff6b6b", ambar: "#fbbf24", blanco: "#f1f1f1" };
const setupAccentPicker = () => {
  const select = byId("accent");
  select.value = document.documentElement.dataset.accent;
  enhanceSelect(select, {
    title: "Color",
    align: "end",
    describe: (value) => ({ icon: `<span class="accent-swatch" style="background: ${ACCENT_COLORS[value]}"></span>` }),
  });
  select.addEventListener("change", () => {
    document.documentElement.dataset.accent = select.value;
    try {
      localStorage.setItem("lens-ws-accent", select.value);
    } catch {}
  });
};

const setupNoticeStylePicker = () => {
  const select = byId("notice-style");
  try {
    select.value = localStorage.getItem("lens-ws-notice-style") === "corner" ? "corner" : "composer";
  } catch {}
  enhanceSelect(select, {
    title: "Avisos",
    describe: (value) => ({ description: value === "corner" ? "Tarjetas arriba a la derecha" : "Barritas apiladas sobre el cuadro de mensaje" }),
  });
  select.addEventListener("change", () => {
    try {
      localStorage.setItem("lens-ws-notice-style", select.value);
    } catch {}
  });
};

const setupSessionStylePicker = () => {
  const select = byId("session-style");
  select.value = sessionStyle();
  enhanceSelect(select, {
    title: "Sesiones",
    describe: (value) => ({ description: value === "cards" ? "Tarjeta con proyecto, hora, rama y “Lista” para archivar" : "Una línea por sesión, lo más compacto" }),
  });
  select.addEventListener("change", () => {
    try {
      localStorage.setItem("lens-ws-session-style", select.value);
    } catch {}
    renderSidebar();
  });
};

const setupThemePicker = () => {
  const select = byId("theme");
  select.value = currentThemeChoice();
  enhanceSelect(select, { title: "Tema", align: "end", describe: (value) => THEME_DETAILS[value] ?? {} });
  select.addEventListener("change", () => {
    applyTheme(select.value);
    try {
      localStorage.setItem("lens-ws-theme", select.value);
    } catch {}
  });
};

const setupAppearance = () => {
  const markTheme = () => {
    for (const card of document.querySelectorAll("[data-theme-pick]")) card.classList.toggle("is-on", card.dataset.themePick === currentThemeChoice());
    for (const orb of document.querySelectorAll("[data-accent-pick]")) orb.classList.toggle("is-on", orb.dataset.accentPick === document.documentElement.dataset.accent);
  };
  byId("theme-cards").addEventListener("click", (event) => {
    const card = event.target.closest("[data-theme-pick]");
    if (!card) return;
    byId("theme").value = card.dataset.themePick;
    byId("theme").dispatchEvent(new Event("change"));
    markTheme();
  });
  byId("accent-orbs").addEventListener("click", (event) => {
    const orb = event.target.closest("[data-accent-pick]");
    if (!orb) return;
    byId("accent").value = orb.dataset.accentPick;
    byId("accent").dispatchEvent(new Event("change"));
    markTheme();
  });
  markTheme();

  const markScheme = () => {
    for (const card of document.querySelectorAll("[data-scheme-pick]")) card.classList.toggle("is-on", card.dataset.schemePick === appearance.scheme);
  };
  byId("scheme-cards").addEventListener("click", (event) => {
    const card = event.target.closest("[data-scheme-pick]");
    if (!card) return;
    setAppearance("scheme", card.dataset.schemePick);
    markScheme();
  });
  markScheme();

  // Every slider's filled part follows its thumb, whether the user drags it or the code sets its value.
  const paintRangeFill = (input) => input.style.setProperty("--fill", `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
  window.paintRangeFills = () => document.querySelectorAll(".range-field input[type=range]").forEach(paintRangeFill);
  document.addEventListener("input", (event) => {
    if (event.target.matches?.(".range-field input[type=range]")) paintRangeFill(event.target);
  });

  for (const [key, suffix] of [["contrast", "%"], ["glass", "%"], ["panel", " ms"]]) {
    const input = byId(`pref-${key}`);
    const output = byId(`out-${key}`);
    const paint = () => {
      output.textContent = `${input.value}${suffix}`;
      input.style.setProperty("--fill", `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
    };
    input.value = appearance[key];
    paint();
    input.addEventListener("input", () => {
      paint();
      setAppearance(key, Number(input.value));
    });
  }

  const pickers = {
    "pref-diff": ["diff", "Colores del diff", (value) => ({ description: value === "colorblind" ? "Para daltonismo rojo-verde" : "El clásico de GitHub" })],
    "pref-font": ["font", "Fuente", () => ({})],
    "pref-size": ["size", "Tamaño", () => ({})],
    "pref-mono": ["mono", "Fuente mono", () => ({})],
    "pref-leading": ["leading", "Interlineado", () => ({})],
    "pref-monoSize": ["monoSize", "Tamaño mono", () => ({})],
    "pref-readingFont": ["readingFont", "Fuente de las respuestas", () => ({})],
    "pref-readingSize": ["readingSize", "Tamaño de las respuestas", () => ({})],
    "pref-compact": ["compact", "Barra lateral compacta", (value) => ({ description: { off: "Nombres, categorías y sesiones completas", rail: "La barra queda en iconos; el nombre sale al pasar el mouse", threads: "Filas de sesión más bajas, sin hora", both: "Iconos y sesiones apretadas" }[value] })],
  };
  for (const [id, [key, title, describe]] of Object.entries(pickers)) {
    const select = byId(id);
    select.value = String(appearance[key]);
    enhanceSelect(select, { title, align: "end", describe });
    select.addEventListener("change", () => {
      setAppearance(key, ["size", "monoSize", "readingSize"].includes(key) ? Number(select.value) : select.value);
      if (key === "compact") renderSidebar();
      markTypeResets();
    });
  }

  // Typography: a reset next to each font once it differs from the default, and the advanced knobs on demand.
  const markTypeResets = () => {
    for (const reset of document.querySelectorAll("[data-type-reset]")) {
      reset.hidden = reset.dataset.typeReset.split(",").every((key) => appearance[key] === APPEARANCE_DEFAULTS[key]);
    }
  };
  document.addEventListener("click", (event) => {
    const reset = event.target.closest("[data-type-reset]");
    if (!reset) return;
    for (const key of reset.dataset.typeReset.split(",")) {
      setAppearance(key, APPEARANCE_DEFAULTS[key]);
      const select = byId(`pref-${key}`);
      if (select) {
        select.value = String(APPEARANCE_DEFAULTS[key]);
        select.dispatchEvent(new Event("change"));
      }
    }
    markTypeResets();
  });
  markTypeResets();
  const advancedToggle = byId("pref-type-advanced");
  const paintAdvanced = () => {
    const isOn = appearance.typeAdvanced === "on";
    advancedToggle.setAttribute("aria-checked", String(isOn));
    for (const element of document.querySelectorAll(".type-advanced")) element.hidden = !isOn;
  };
  advancedToggle.addEventListener("click", () => {
    setAppearance("typeAdvanced", appearance.typeAdvanced === "on" ? "off" : "on");
    paintAdvanced();
  });
  paintAdvanced();

  // Loader: every dot-matrix loader of the lens (vendor/dot-matrix.js) plus the original CSS pixels, by family.
  const renderLoaderPicker = () => {
    const family = LOADER_FAMILIES.find((candidate) => appearance.loader.startsWith(candidate.prefix)) ?? LOADER_FAMILIES[0];
    const shownFamily = loaderPickerFamily ?? family.prefix;
    byId("loader-families").innerHTML = LOADER_FAMILIES.map(
      (candidate) => `<button type="button" role="tab" class="loader-family" data-loader-family="${candidate.prefix}" aria-selected="${candidate.prefix === shownFamily}">${candidate.label}</button>`,
    ).join("");
    const picks = byId("loader-picks");
    for (const host of picks.querySelectorAll("[data-dmx-host]")) window.LensDotMatrix?.unmount(host);
    picks.innerHTML = loaderOptions()
      .filter((option) => option.id.startsWith(shownFamily))
      .map(
        (option) => `<button type="button" class="loader-pick${option.id === appearance.loader ? " is-on" : ""}" data-loader-pick="${option.id}" title="${escapeHtml(option.title)}">
          ${isCssLoader(option.id) ? `<span class="pixels" data-pattern="${option.id}">${"<i></i>".repeat(9)}</span>` : `<span class="loader-pick-dmx" data-dmx-host="${option.id}"></span>`}
          <span class="loader-pick-name">${escapeHtml(option.title)}</span>
        </button>`,
      )
      .join("");
    for (const host of picks.querySelectorAll("[data-dmx-host]")) {
      window.LensDotMatrix?.mount(host, host.dataset.dmxHost, { size: 26, dotSize: 4, ...loaderColorProps() });
    }
    byId("loader-colors").innerHTML = LOADER_COLORS.map(
      (color) => `<button type="button" class="loader-color${color.id === appearance.loaderColor ? " is-on" : ""}" data-loader-color="${color.id}" style="--swatch: ${color.swatch}" aria-label="${color.label}" title="${color.label}"></button>`,
    ).join("");
  };
  let loaderPickerFamily = null;
  byId("loader-families").addEventListener("click", (event) => {
    const tab = event.target.closest("[data-loader-family]");
    if (!tab) return;
    loaderPickerFamily = tab.dataset.loaderFamily;
    renderLoaderPicker();
  });
  byId("loader-picks").addEventListener("click", (event) => {
    const pick = event.target.closest("[data-loader-pick]");
    if (!pick) return;
    setAppearance("loader", pick.dataset.loaderPick);
    renderLoaderPicker();
    refreshLoaders();
  });
  byId("loader-colors").addEventListener("click", (event) => {
    const swatch = event.target.closest("[data-loader-color]");
    if (!swatch) return;
    setAppearance("loaderColor", swatch.dataset.loaderColor);
    renderLoaderPicker();
    refreshLoaders();
  });
  renderLoaderPicker();
  document.addEventListener("lens-states-applied", renderLoaderPicker);

  // Texto en vivo: motion, color, pace and how long the color takes to settle; every change replays the preview.
  const renderStreamSettings = () => {
    byId("stream-motions").innerHTML = STREAM_MOTIONS.map(
      (motion) => `<button type="button" role="radio" class="loader-family" data-stream-motion="${motion.id}" aria-checked="${motion.id === appearance.streamMotion}" aria-selected="${motion.id === appearance.streamMotion}">${motion.label}</button>`,
    ).join("");
    const workspaceColor = currentWorkspace()?.color ?? "#3b9eff";
    byId("stream-colors").innerHTML = STREAM_COLORS.map((color) => {
      const stops = color.stops ?? stopsFromColor(color.base ?? workspaceColor);
      return `<button type="button" class="loader-color${color.id === appearance.streamColor ? " is-on" : ""}" data-stream-color="${color.id}" style="--swatch: linear-gradient(135deg, ${stops.join(", ")})" aria-label="${color.label}" title="${color.label}"></button>`;
    }).join("");
    byId("stream-custom-color").value = appearance.streamCustom;
    byId("stream-samples").innerHTML = STREAM_SAMPLES.map(
      (sample, index) => `<button type="button" class="loader-family" data-stream-sample="${index}" aria-selected="${!streamPreview.custom.trim() && index === streamPreview.sample}">${sample.label}</button>`,
    ).join("");
    byId("stream-units").innerHTML = [["word", "Por palabra"], ["char", "Por letra"]]
      .map(([value, label]) => `<button type="button" class="loader-family" data-stream-unit="${value}" aria-selected="${appearance.streamUnit === value}">${label}</button>`)
      .join("");
    byId("pref-stream-intensity").value = appearance.streamIntensity;
    byId("out-stream-intensity").textContent = `${appearance.streamIntensity}×`;
    byId("pref-stream-dot").setAttribute("aria-checked", String(appearance.streamDot === "on"));
    byId("pref-stream-speed").value = appearance.streamSpeed;
    byId("out-stream-speed").textContent = `${appearance.streamSpeed} ${appearance.streamUnit === "char" ? "letras/s" : "pal/s"}`;
    byId("pref-stream-settle").value = appearance.streamSettle;
    byId("out-stream-settle").textContent = `${appearance.streamSettle} ms`;
    byId("pref-stream-blur").value = Number(appearance.streamBlurPx) || (appearance.streamBlur === "on" ? 5 : 0);
    byId("out-stream-blur").textContent = `${byId("pref-stream-blur").value} px`;
    for (const control of document.querySelectorAll("[data-stream-tuning]")) control.hidden = appearance.streamMotion === "classic";
    window.paintRangeFills?.();
    playStreamPreview();
  };
  byId("stream-motions").addEventListener("click", (event) => {
    const option = event.target.closest("[data-stream-motion]");
    if (!option) return;
    setAppearance("streamMotion", option.dataset.streamMotion);
    renderStreamSettings();
  });
  byId("stream-colors").addEventListener("click", (event) => {
    const option = event.target.closest("[data-stream-color]");
    if (!option) return;
    setAppearance("streamColor", option.dataset.streamColor);
    renderStreamSettings();
  });
  for (const [id, key] of [["pref-stream-speed", "streamSpeed"], ["pref-stream-settle", "streamSettle"]]) {
    byId(id).addEventListener("input", () => {
      setAppearance(key, Number(byId(id).value));
      byId(key === "streamSpeed" ? "out-stream-speed" : "out-stream-settle").textContent = key === "streamSpeed" ? `${appearance.streamSpeed} ${appearance.streamUnit === "char" ? "letras/s" : "pal/s"}` : `${appearance.streamSettle} ms`;
    });
    byId(id).addEventListener("change", playStreamPreview);
  }
  document.addEventListener("click", (event) => {
    const step = event.target.closest("[data-stream-step]");
    if (!step) return;
    setAppearance("streamSettle", Math.min(3000, Math.max(120, Number(appearance.streamSettle) + Number(step.dataset.streamStep))));
    renderStreamSettings();
  });
  byId("pref-stream-blur").addEventListener("input", () => {
    setAppearance("streamBlurPx", Number(byId("pref-stream-blur").value));
    setAppearance("streamBlur", "off");
    byId("out-stream-blur").textContent = `${appearance.streamBlurPx} px`;
  });
  byId("pref-stream-blur").addEventListener("change", playStreamPreview);
  byId("stream-replay").addEventListener("click", playStreamPreview);
  byId("pref-stream-intensity").addEventListener("input", () => {
    setAppearance("streamIntensity", Math.round(Number(byId("pref-stream-intensity").value) * 10) / 10);
    byId("out-stream-intensity").textContent = `${appearance.streamIntensity}×`;
  });
  byId("pref-stream-intensity").addEventListener("change", playStreamPreview);
  byId("pref-stream-dot").addEventListener("click", () => {
    setAppearance("streamDot", appearance.streamDot === "on" ? "off" : "on");
    renderStreamSettings();
  });
  byId("stream-custom-color").addEventListener("input", () => {
    setAppearance("streamCustom", byId("stream-custom-color").value);
    setAppearance("streamColor", "custom");
  });
  byId("stream-custom-color").addEventListener("change", renderStreamSettings);
  byId("stream-samples").addEventListener("click", (event) => {
    const sample = event.target.closest("[data-stream-sample]");
    if (!sample) return;
    streamPreview.sample = Number(sample.dataset.streamSample);
    streamPreview.custom = "";
    byId("stream-custom-text").value = "";
    renderStreamSettings();
  });
  byId("stream-custom-text").addEventListener("input", () => {
    streamPreview.custom = byId("stream-custom-text").value;
  });
  byId("stream-custom-text").addEventListener("change", renderStreamSettings);
  byId("stream-units").addEventListener("click", (event) => {
    const unit = event.target.closest("[data-stream-unit]");
    if (!unit) return;
    setAppearance("streamUnit", unit.dataset.streamUnit);
    renderStreamSettings();
  });
  // Kobra's exact numbers, read off their page: 20 words/s, 180 ms, opacity and hue only.
  byId("stream-kobra").addEventListener("click", () => {
    for (const [key, value] of Object.entries({ streamMotion: "kobra", streamColor: "aurora", streamSpeed: 20, streamSettle: 180, streamBlur: "off", streamBlurPx: 0, streamUnit: "word", streamDot: "off", streamIntensity: 1 })) setAppearance(key, value);
    renderStreamSettings();
  });
  renderStreamSettings();

  for (const key of ["motion", "grouping", "wrap"]) {
    const toggle = byId(`pref-${key}`);
    toggle.setAttribute("aria-checked", String(appearance[key] === "on"));
    toggle.addEventListener("click", () => {
      const on = toggle.getAttribute("aria-checked") !== "true";
      toggle.setAttribute("aria-checked", String(on));
      setAppearance(key, on ? "on" : "off");
      if (key === "grouping") renderSidebar();
    });
  }
};

// ── Context gauge (ai-elements "Context"): how full the session's context window is ──
const CONTEXT_RING = 2 * Math.PI * 7.5;
const compactTokens = (value) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${Math.round(value / 1000)}K` : String(value));

const COMPACT_SUGGEST_PERCENT = 50;
const COMPACT_SUGGEST_TOKENS = 150_000;
const dismissedCompact = new Set();
let compactSuggestion = null;
let eventsConnected = true;

// ── Composer notices: a small stack of heads-ups docked on top of the composer ──
const NOTICE_ICONS = {
  mentor: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M3.5 20.5l11-11M12.5 7.5l2-2 4 4-2 2"></path><path d="M9 2.5l.6 1.6 1.6.6-1.6.6L9 6.9l-.6-1.6-1.6-.6 1.6-.6z"></path></svg>',
  archived: '<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9"></circle><path d="m8.5 12 2.5 2.5 4.5-5"></path></svg>',
  compact: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="m4 14 6 0 0 6M20 10l-6 0 0-6M14 10l7-7M3 21l7-7"></path></svg>',
  agentation: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>',
  finished: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M20 6 9 17l-5-5"></path></svg>',
  approval: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path></svg>',
  question: '<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9"></circle><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"></path></svg>',
  error: '<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path></svg>',
  offline: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 4.17-2.65M10.66 5c4.01-.36 8.14.9 11.34 3.76M16.85 11.25a10 10 0 0 1 2.22 1.68M5 13a10 10 0 0 1 5.24-2.76M12 20h.01"></path></svg>',
};
let demoNotices = false;
const DEMO_NOTICES = [
  { id: "demo-offline", icon: "offline", title: "Sin conexión con Lens", text: "reintentando…" },
  { id: "demo-agentation", icon: "agentation", title: "2 anotaciones de Agentation", text: "Claude las toma en cuanto esté libre", dismiss: true },
  { id: "demo-archived", icon: "archived", title: "Esta sesión está archivada", text: "Manda un mensaje para reabrirla", action: "Reabrir" },
  { id: "demo-compact", icon: "compact", title: "Retomar con menos contexto", text: "457K tokens de antes", action: "Compactar", dismiss: true },
];
// "Ver ejemplos" in Ajustes: every notice and one toast of each kind, for a few seconds.
const showNoticeExamples = () => {
  demoNotices = true;
  setView("workspaces");
  renderNotices();
  const name = currentWorkspace()?.name ?? "erp";
  notify({ id: "demo-finished", kind: "finished", title: `${name} terminó`, body: 'Listo en 42 s · 3 archivos <span class="add">+29</span> <span class="del">−12</span>', actions: [{ label: "Ver diff", tone: "primary", run: () => {} }, { label: "Abrir", run: () => {} }] });
  setTimeout(() => notify({ id: "demo-approval", kind: "approval", title: `${name} necesita permiso`, body: "Quiere correr <code>npm run build</code>", actions: [{ label: "Permitir", tone: "warn", run: () => {} }, { label: "Rechazar", run: () => {} }] }), 500);
  setTimeout(() => notify({ id: "demo-question", kind: "question", title: `${name} te hizo una pregunta`, body: "¿Guardo la sesión en una cookie o en localStorage?", actions: [{ label: "Responder", tone: "primary", run: () => {} }] }), 1000);
  setTimeout(() => {
    demoNotices = false;
    byId("composer-notices").dataset.signature = "";
    renderNotices();
  }, 12_000);
};

// Notifications land here (above the composer) by default: finished, approval, question, error.
const liveNotices = new Map();
const LIVE_ICONS = { finished: "finished", approval: "approval", question: "question", error: "error", mentor: "mentor" };
setNoticeSink({
  add: (notice) => {
    clearTimeout(liveNotices.get(notice.id)?.timer);
    const timer = notice.persistent ? 0 : setTimeout(() => {
      liveNotices.delete(notice.id);
      renderNotices();
    }, notice.lifetime);
    liveNotices.set(notice.id, { ...notice, timer });
    renderNotices();
  },
  remove: (id) => {
    if (!liveNotices.has(id)) return;
    clearTimeout(liveNotices.get(id).timer);
    liveNotices.delete(id);
    renderNotices();
  },
});

const renderNotices = () => {
  const workspace = currentWorkspace();
  const notices = [
    ...[...liveNotices.values()].map((notice) => ({
      id: notice.id,
      icon: LIVE_ICONS[notice.kind],
      title: notice.title,
      html: notice.body,
      live: notice,
      dismiss: true,
    })),
    ...(demoNotices ? DEMO_NOTICES : []),
  ];
  if (!eventsConnected) notices.push({ id: "offline", icon: "offline", title: "Sin conexión con Lens", text: "reintentando…" });
  const pending = workspace ? pendingAnnotations(workspace.id) : 0;
  if (pending) notices.push({ id: "agentation", icon: "agentation", title: `${pending} anotación${pending === 1 ? "" : "es"} de Agentation`, text: "Claude las toma en cuanto esté libre" });
  if (workspace && state.sessionId && (workspace.archivedSessions ?? []).includes(state.sessionId)) {
    notices.push({ id: "archived", icon: "archived", title: "Esta sesión está archivada", text: "Manda un mensaje para reabrirla", action: "Reabrir" });
  }
  if (compactSuggestion) {
    notices.push({ id: "compact", icon: "compact", title: "Retomar con menos contexto", text: `${compactTokens(compactSuggestion.used)} tokens de antes`, action: "Compactar", dismiss: true });
  }
  const container = byId("composer-notices");
  // Up to three at a time; the rest fold into a "+N avisos más" row.
  const MAX_VISIBLE = 3;
  const overflow = !noticesExpanded && notices.length > MAX_VISIBLE ? notices.length - (MAX_VISIBLE - 1) : 0;
  const shown = overflow ? notices.slice(0, MAX_VISIBLE - 1) : notices;
  // The notice that answers to 1/2/3 shows them on its buttons (see keyedNoticeId in notify.js).
  const keyedId = keyedNoticeId();
  const signature = `${noticesExpanded}|${keyedId}|` + notices.map((notice) => `${notice.id}:${notice.title}:${notice.text ?? notice.html}`).join("|");
  if (container.dataset.signature === signature) return;
  container.dataset.signature = signature;
  container.innerHTML = shown
    .map(
      (notice) => `<div class="notice" data-notice="${notice.id}">
        <span class="notice-icon">${NOTICE_ICONS[notice.icon]}</span>
        <strong>${escapeHtml(notice.title)}</strong>
        <span class="notice-text">${notice.html ?? escapeHtml(notice.text)}</span>
        <span class="spacer"></span>
        ${notice.action ? `<button type="button" class="notice-action" data-notice-action="${notice.id}">${escapeHtml(notice.action)}</button>` : ""}
        ${(notice.live?.actions ?? []).map((action, index) => `<button type="button" class="notice-action${action.tone ? ` is-${action.tone}` : ""}" data-live-notice="${notice.id}" data-live-action="${index}">${escapeHtml(action.label)}${notice.id === keyedId && index < 9 ? ` <kbd>${index + 1}</kbd>` : ""}</button>`).join("")}
        ${notice.dismiss ? `<button type="button" class="notice-dismiss" data-notice-dismiss="${notice.id}" aria-label="Descartar">✕</button>` : ""}
      </div>`,
    )
    .join("") +
    (overflow
      ? `<button type="button" class="notice notice-more" data-notices-more>+${overflow} aviso${overflow === 1 ? "" : "s"} más</button>`
      : noticesExpanded && notices.length > MAX_VISIBLE
        ? '<button type="button" class="notice notice-more" data-notices-more>Mostrar menos</button>'
        : "");
};
let noticesExpanded = false;
const unarchiveCurrent = async () => {
  const workspace = currentWorkspace();
  if (!workspace || !(workspace.archivedSessions ?? []).includes(state.sessionId)) return;
  await saveWorkspaceField(workspace, { archivedSessions: workspace.archivedSessions.filter((id) => id !== state.sessionId) });
};
byId("composer-notices").addEventListener("click", (event) => {
  if (event.target.closest("[data-notices-more]")) {
    noticesExpanded = !noticesExpanded;
    return renderNotices();
  }
  const live = event.target.closest("[data-live-action]");
  if (live) {
    const notice = liveNotices.get(live.dataset.liveNotice);
    notice?.actions?.[Number(live.dataset.liveAction)]?.run();
    dismissNotification(live.dataset.liveNotice);
    return;
  }
  const liveDismiss = event.target.closest("[data-notice-dismiss]")?.dataset.noticeDismiss;
  if (liveDismiss && liveNotices.has(liveDismiss)) return dismissNotification(liveDismiss);
  const action = event.target.closest("[data-notice-action]")?.dataset.noticeAction;
  const dismiss = event.target.closest("[data-notice-dismiss]")?.dataset.noticeDismiss;
  if (action === "archived") unarchiveCurrent().then(renderNotices);
  if (action === "compact") {
    dismissedCompact.add(state.viewKey);
    sendPrompt("/compact");
  }
  if (dismiss === "compact") {
    dismissedCompact.add(state.viewKey);
    compactSuggestion = null;
    renderNotices();
  }
});

const renderContext = () => {
  const items = state.itemsByKey.get(state.viewKey) ?? [];
  const usage = state.usageByKey.get(state.viewKey) ?? items.find((item) => item.kind === "usage")?.usage;
  byId("context-wrap").hidden = !usage;
  compactSuggestion = null;
  if (!usage) return;
  const contextWindow = usage.contextWindow ?? state.windowByModel[usage.model] ?? 200_000;
  const prompt = usage.input + usage.cacheRead + usage.cacheWrite;
  const used = prompt + usage.output;
  const ratio = Math.min(1, used / contextWindow);
  const percent = Math.round(ratio * 100);
  const level = percent >= 85 ? "high" : percent >= 60 ? "mid" : "low";
  const arc = byId("context-arc");
  arc.style.strokeDasharray = `${CONTEXT_RING * ratio} ${CONTEXT_RING}`;
  byId("context-meter").dataset.level = level;
  // A long conversation offers to continue with a summary instead of the whole history.
  const isHeavy = percent >= COMPACT_SUGGEST_PERCENT || used >= COMPACT_SUGGEST_TOKENS;
  compactSuggestion = isHeavy && !runForView() && !dismissedCompact.has(state.viewKey) ? { used } : null;
  byId("context-percent").textContent = `${percent}%`;
  const row = (label, value) => `<div class="context-row"><span>${label}</span><span>${compactTokens(value)}</span></div>`;
  byId("context-card").innerHTML = `
    <div class="context-head"><span>${percent}%</span><span>${compactTokens(used)} / ${compactTokens(contextWindow)} tokens</span></div>
    <div class="context-bar" data-level="${level}"><i style="width: ${percent}%"></i></div>
    <div class="context-rows">
      ${row("Entrada", usage.input)}
      ${row("Caché leída", usage.cacheRead)}
      ${row("Caché escrita", usage.cacheWrite)}
      ${row("Salida", usage.output)}
    </div>
    <div class="context-foot">${
      usage.costUsd !== undefined
        ? `<span>Costo estimado del pedido</span><span>US$${usage.costUsd.toFixed(3)}</span>`
        : `<span>Modelo</span><span>${escapeHtml(modelLabel(usage.model))}</span>`
    }</div>
    <div class="context-note">${percent >= 85 ? "Casi lleno: usa /compact para resumir la conversación." : "Con tu plan no se cobra aparte; el costo es una estimación."}</div>`;
};

// ── Terminal + preview ──────────────────────────────────────────────────────

const ANSI_PATTERN = /\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g;
const dev = { open: false, workspaceId: null, terminals: new Map(), activeId: null, previewUrl: "", suggestions: [] };
const cleanOutput = (text) => text.replace(ANSI_PATTERN, "").replace(/\r(?!\n)/g, "\n");

// ── Surfaces: the side pane shows one at a time; with none picked, the "Abrir una superficie" menu ──
const SURFACE_TITLES = { menu: "Superficies", browser: "Navegador", terminal: "Terminal", files: "Archivos", diff: "Diff", agents: "Agentes", device: "Dispositivo", github: "GitHub", mockups: "Mockups", references: "Referencias", history: "Historial", music: "Música", water: "Agua", video: "Video" };
const SURFACE_KEYS = { b: "browser", t: "terminal", f: "files", d: "diff", a: "agents", m: "device", g: "github", k: "mockups", r: "references", h: "history", u: "music", w: "water", v: "video" };
// Editable shortcuts (Ajustes → Atajos, after T3 Code). "Mod" is Ctrl, or Cmd on a Mac. Surface keys work while the
// side panel is open and you're not typing.
const SURFACE_LABELS = { browser: "Navegador", terminal: "Terminal", files: "Archivos", diff: "Diff", agents: "Agentes", device: "Dispositivo", github: "GitHub", mockups: "Mockups", references: "Referencias", history: "Historial", music: "Música", water: "Agua", video: "Video" };
const KEY_ACTIONS = [
  { id: "palette", label: "Paleta de comandos", key: "Mod+K" },
  { id: "stash", label: "Guardar o traer un borrador", key: "Mod+S" },
  { id: "newSession", label: "Nueva sesión", key: "Mod+Shift+O" },
  { id: "toggleDev", label: "Abrir o cerrar el panel lateral", key: "Mod+J" },
  ...Object.entries(SURFACE_KEYS).map(([key, surface]) => ({ id: `surface:${surface}`, label: `Panel: ${SURFACE_LABELS[surface]}`, key: key.toUpperCase() })),
];
const KEYS_STORAGE = "lens-ws-keys";
const readKeyOverrides = () => {
  try {
    return JSON.parse(localStorage.getItem(KEYS_STORAGE) || "{}");
  } catch {
    return {};
  }
};
let keyOverrides = readKeyOverrides();
const bindingFor = (actionId) => keyOverrides[actionId] ?? KEY_ACTIONS.find((action) => action.id === actionId)?.key ?? "";
const bindingOfEvent = (event) => {
  if (["Control", "Meta", "Shift", "Alt"].includes(event.key)) return "";
  const parts = [];
  if (event.ctrlKey || event.metaKey) parts.push("Mod");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
  return parts.join("+");
};
const actionForEvent = (event, prefix = "") => {
  const binding = bindingOfEvent(event);
  return binding ? KEY_ACTIONS.find((action) => action.id.startsWith(prefix) && bindingFor(action.id) === binding) : null;
};
const showBinding = (binding) =>
  binding
    .split("+")
    .map((part) => `<kbd>${escapeHtml(part === "Mod" ? (navigator.platform.includes("Mac") ? "⌘" : "Ctrl") : part)}</kbd>`)
    .join("<em>+</em>");
// One tab per surface in the pane's header (built from the surface menu, so both always list the same ones).
// Surface tabs work like browser tabs: what you open from the grid gets a tab, and each tab closes with its X.
const OPEN_SURFACES_KEY = "lens-ws-open-surfaces";
let openSurfaces = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN_SURFACES_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {}
  return [];
})();
const saveOpenSurfaces = () => {
  try {
    localStorage.setItem(OPEN_SURFACES_KEY, JSON.stringify(openSurfaces));
  } catch {}
};
const surfaceOption = (surface) => document.querySelector(`#surface-menu [data-surface-open="${surface}"]`);
const renderSurfaceTabs = () => {
  const tabs = byId("surface-tabs");
  openSurfaces = openSurfaces.filter((surface) => surfaceOption(surface) && !surfaceOption(surface).disabled);
  tabs.innerHTML = openSurfaces
    .map((surface) => {
      const option = surfaceOption(surface);
      const label = option.querySelector("span")?.textContent ?? "";
      return `<div role="tab" tabindex="0" class="surface-tab" data-surface-tab="${surface}" aria-selected="${surface === dev.surface}" title="${escapeHtml(label)} (${escapeHtml(option.querySelector("kbd")?.textContent ?? "")})">${option.querySelector("svg")?.outerHTML ?? ""}<span>${escapeHtml(label)}</span><button type="button" class="surface-tab-close" data-surface-close="${surface}" aria-label="Cerrar ${escapeHtml(label)}" title="Cerrar"><svg viewBox="0 0 24 24" width="11" height="11"><path d="M18 6 6 18M6 6l12 12"></path></svg></button></div>`;
    })
    .join("") + `<button type="button" class="surface-tab-add" data-surface-add aria-label="Abrir otra superficie" title="Abrir otra superficie"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 5v14M5 12h14"></path></svg></button>`;
  const selected = tabs.querySelector('[aria-selected="true"]');
  // Positions relative to the strip itself (offsetLeft counts from the pane), so the selected tab is never half cut.
  if (selected) {
    const left = selected.getBoundingClientRect().left - tabs.getBoundingClientRect().left + tabs.scrollLeft;
    if (left < tabs.scrollLeft || left + selected.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = Math.max(0, left - 8);
  }
};
const closeSurface = (surface) => {
  const index = openSurfaces.indexOf(surface);
  if (index < 0) return;
  openSurfaces.splice(index, 1);
  saveOpenSurfaces();
  if (surface !== dev.surface) return renderSurfaceTabs();
  setSurface(openSurfaces[index] ?? openSurfaces[index - 1] ?? "menu");
};
const setSurface = (surface) => {
  dev.surface = surface;
  if (surface !== "menu" && !openSurfaces.includes(surface) && surfaceOption(surface)) {
    openSurfaces.push(surface);
    saveOpenSurfaces();
  }
  byId("dev-pane").dataset.surface = surface;
  byId("surface-title").textContent = SURFACE_TITLES[surface] ?? "";
  renderSurfaceTabs();
  try {
    localStorage.setItem("lens-ws-surface", surface);
  } catch {}
  if (surface === "files") loadFolder(files.path ?? "");
  if (surface === "diff") loadDiff();
  if (surface === "agents") renderAgentsSurface();
  if (surface === "mockups") void loadMockups();
  if (surface === "references") renderReferences();
  if (surface === "history") void loadHistory();
  if (surface === "github") {
    void loadGithub({ fresh: true });
    void loadPublish();
  }
  if (surface === "device") renderDevice();
  if (surface === "terminal" || surface === "browser") loadTerminals();
};
byId("surface-back").addEventListener("click", () => setSurface("menu"));
byId("surface-tabs").addEventListener("click", (event) => {
  if (event.target.closest("[data-surface-add]")) return setSurface("menu");
  const close = event.target.closest("[data-surface-close]");
  if (close) return closeSurface(close.dataset.surfaceClose);
  const tab = event.target.closest("[data-surface-tab]");
  if (tab) setSurface(tab.dataset.surfaceTab);
});
byId("surface-tabs").addEventListener("auxclick", (event) => {
  const tab = event.target.closest("[data-surface-tab]");
  if (event.button !== 1 || !tab) return;
  event.preventDefault();
  closeSurface(tab.dataset.surfaceTab);
});
byId("surface-tabs").addEventListener("keydown", (event) => {
  const tab = event.target.closest("[data-surface-tab]");
  if (tab && (event.key === "Enter" || event.key === " ") && event.target === tab) {
    event.preventDefault();
    setSurface(tab.dataset.surfaceTab);
  }
});
byId("surface-menu").addEventListener("click", (event) => {
  const option = event.target.closest("[data-surface-open]");
  if (option) setSurface(option.dataset.surfaceOpen);
});
document.addEventListener("keydown", (event) => {
  if (!dev.open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
  if (event.key === "Escape" && dev.surface !== "menu") return setSurface("menu");
  const action = actionForEvent(event, "surface:");
  if (action) {
    event.preventDefault();
    setSurface(action.id.slice("surface:".length));
  }
});

// ── GitHub (through the user's gh): the branch's PR and checks in the header, and a surface with runs, PRs and
// issues; a failed run or an issue opens a new session already loaded with it ("Arreglar con Claude"). ──
const githubByWorkspace = new Map();
const GH_STATE_LABELS = { OPEN: "Abierto", DRAFT: "Borrador", MERGED: "Mergeado", CLOSED: "Cerrado" };
const GH_CHECK_LABELS = { success: "checks ✓", failure: "checks ✗", pending: "checks en curso" };
const runLook = (run) =>
  run.status !== "completed"
    ? { tone: "pending", label: "En curso" }
    : run.conclusion === "success"
      ? { tone: "success", label: "OK" }
      : run.conclusion === "failure" || run.conclusion === "timed_out"
        ? { tone: "failure", label: "Falló" }
        : { tone: "neutral", label: run.conclusion ?? "—" };
const loadGithub = async ({ fresh = false } = {}) => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  if (dev.surface === "github" && !githubByWorkspace.has(workspace.id)) byId("surface-github").innerHTML = '<div class="gh-empty">Leyendo GitHub…</div>';
  const data = await api(`/workspaces/${workspace.id}/github${fresh ? "?fresh=1" : ""}`).catch(() => ({ available: false }));
  githubByWorkspace.set(workspace.id, data);
  if (workspace.id !== state.workspaceId) return;
  renderGithubPill(workspace);
  if (dev.surface === "github") renderGithubSurface();
};
const renderGithubPill = (workspace) => {
  const pill = byId("thread-github");
  const data = githubByWorkspace.get(workspace.id);
  if (!data?.available) {
    pill.hidden = true;
    return;
  }
  pill.hidden = false;
  // Variant 3 of the header: an icon chip (GitHub mark + "#123" or "CI") with a status dot; the detail is the tooltip.
  let label;
  let tip;
  if (data.pr) {
    pill.href = data.pr.url;
    pill.dataset.tone = data.pr.checks ?? "neutral";
    const commentCount = data.pr.reviewComments ? ` · ${data.pr.reviewComments} ${data.pr.reviewComments === 1 ? "comentario" : "comentarios"}` : "";
    label = `#${data.pr.number}`;
    tip = `${data.pr.title} · ${GH_STATE_LABELS[data.pr.state] ?? data.pr.state}${data.pr.checks ? ` · ${GH_CHECK_LABELS[data.pr.checks]}` : ""}${commentCount}`;
  } else {
    const lastRun = data.runs[0];
    pill.href = lastRun?.url ?? data.repo.url;
    pill.dataset.tone = lastRun ? runLook(lastRun).tone : "neutral";
    label = lastRun ? "CI" : data.repo.name;
    tip = lastRun ? `${data.repo.name} · CI ${runLook(lastRun).label.toLowerCase()} · ${lastRun.name}: ${lastRun.title}` : data.repo.url;
  }
  const html = `${HEADER_GIT_ICON}<span>${escapeHtml(label)}</span><span class="ichip-badge"></span>`;
  if (pill.innerHTML !== html) pill.innerHTML = html;
  pill.dataset.tip = tip;
  pill.removeAttribute("title");
  pill.setAttribute("aria-label", tip);
};
const HEADER_GIT_ICON = '<svg viewBox="0 0 24 24" class="ichip-icon" aria-hidden="true"><circle cx="6" cy="5" r="2.5"></circle><circle cx="6" cy="19" r="2.5"></circle><circle cx="18" cy="12" r="2.5"></circle><path d="M6 7.5v9M15.5 12H11a5 5 0 0 1-5-5"></path></svg>';
const renderGithubSurface = () => {
  const workspace = currentWorkspace();
  const container = byId("surface-github");
  const data = workspace && githubByWorkspace.get(workspace.id);
  if (!data) return;
  if (!data.available) {
    container.innerHTML = '<div class="gh-empty">Este workspace no es un repo de GitHub, o <code>gh</code> no tiene acceso.</div>';
    return;
  }
  const time = (iso) => relativeTime(Date.parse(iso));
  const fixButton = (kind, id, label = "Arreglar con Claude", isQuiet = false) =>
    `<button type="button" class="gh-fix${isQuiet ? " is-quiet" : ""}" data-gh-fix="${kind}" data-gh-id="${id}">${label}</button>`;
  const section = (title, rows, empty) => `<section class="gh-section"><h3>${title}</h3>${rows.length ? rows.join("") : `<p class="gh-none">${empty}</p>`}</section>`;
  container.innerHTML = `${renderPublishSection(data)}
    <div class="gh-head"><a href="${data.repo.url}" target="_blank" rel="noopener">${escapeHtml(data.repo.name)}</a><button type="button" class="gh-refresh" data-gh-refresh aria-label="Actualizar" title="Actualizar"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path></svg></button></div>
    ${data.pr ? `<div class="gh-pr-card" data-tone="${data.pr.checks ?? "neutral"}">
      <a href="${data.pr.url}" target="_blank" rel="noopener"><span class="gh-pr-number">Tu rama · #${data.pr.number} · ${GH_STATE_LABELS[data.pr.state] ?? data.pr.state}</span><strong>${escapeHtml(data.pr.title)}</strong><span class="gh-meta">${escapeHtml(data.pr.branch)}${data.pr.checks ? ` · ${GH_CHECK_LABELS[data.pr.checks]}` : ""}</span></a>
      <div class="gh-pr-actions">
        ${data.pr.reviewComments ? fixButton("pr-comments", data.pr.number, `Atender ${data.pr.reviewComments} ${data.pr.reviewComments === 1 ? "comentario" : "comentarios"}`) : ""}
        ${fixButton("review-pr", data.pr.number, "Revisar este PR", Boolean(data.pr.reviewComments))}
        ${data.pr.reviewComments ? `<button type="button" class="gh-fix is-quiet" data-pub-comments="${data.pr.number}">${publishUi.commentsOpen ? "Ocultar comentarios" : "Responder comentarios"}</button>` : ""}
      </div>
      ${publishUi.commentsOpen ? `<div class="pub-comments">${(publishUi.comments ?? []).map((comment) => `<div class="pub-comment">
        <span class="gh-meta">${escapeHtml(comment.path)}${comment.line ? `:${comment.line}` : ""} · ${escapeHtml(comment.author)}</span>
        <p>${escapeHtml(comment.body)}</p>
        <div class="pub-reply"><input type="text" placeholder="Responder…" data-reply-input="${comment.id}"><button type="button" class="gh-fix is-quiet" data-pub-reply="${comment.id}" data-pr="${data.pr.number}">Responder</button></div>
      </div>`).join("") || '<p class="gh-none">Cargando comentarios…</p>'}</div>` : ""}
    </div>` : ""}
    ${section("Actions", data.runs.map((run) => {
      const look = runLook(run);
      return `<div class="gh-row"><i class="gh-dot" data-tone="${look.tone}"></i><a class="gh-row-main" href="${run.url}" target="_blank" rel="noopener"><span class="gh-title">${escapeHtml(run.title)}</span><span class="gh-meta">${escapeHtml(run.name)} · ${escapeHtml(run.branch)} · ${time(run.createdAt)}</span></a>${look.tone === "failure" ? fixButton("run", run.id) : `<span class="gh-tag" data-tone="${look.tone}">${look.label}</span>`}</div>`;
    }), "Sin corridas recientes.")}
    ${section("Issues asignados a ti", data.issues.map((issue) => `<div class="gh-row"><i class="gh-dot" data-tone="neutral"></i><a class="gh-row-main" href="${issue.url}" target="_blank" rel="noopener"><span class="gh-title">#${issue.number} ${escapeHtml(issue.title)}</span><span class="gh-meta">${issue.labels.map(escapeHtml).join(" · ") || "sin etiquetas"} · ${time(issue.updatedAt)}</span></a>${fixButton("issue", issue.number)}</div>`), "No tienes issues abiertos en este repo.")}
    ${section("Pull requests abiertos", data.prs.map((pr) => `<div class="gh-row"><i class="gh-dot" data-tone="${pr.isDraft ? "neutral" : "pending"}"></i><a class="gh-row-main" href="${pr.url}" target="_blank" rel="noopener"><span class="gh-title">#${pr.number} ${escapeHtml(pr.title)}</span><span class="gh-meta">${escapeHtml(pr.author)} · ${escapeHtml(pr.branch)} · ${time(pr.updatedAt)}</span></a>${fixButton("review-pr", pr.number, "Revisar", true)}</div>`), "No hay PRs abiertos.")}`;
};
byId("surface-github").addEventListener("click", async (event) => {
  if (event.target.closest("[data-gh-refresh]")) {
    void loadPublish();
    return void loadGithub({ fresh: true });
  }
  if (await handlePublishClick(event)) return;
  const fix = event.target.closest("[data-gh-fix]");
  if (!fix) return;
  const workspace = currentWorkspace();
  if (!workspace) return;
  fix.disabled = true;
  fix.textContent = "Abriendo sesión…";
  try {
    const run = await api(`/workspaces/${workspace.id}/github/fix`, {
      method: "POST",
      body: { kind: fix.dataset.ghFix, id: fix.dataset.ghId, model: byId("model").value, effort: byId("effort").value, access: byId("access").value },
    });
    state.runs.set(run.runId, run);
    state.sessionId = null;
    state.viewKey = keyForRun(run);
    renderAll();
  } catch (error) {
    fix.disabled = false;
    fix.textContent = "Reintentar";
    fix.title = error.message;
  }
});

// ── Publish (GitHub phase 3): commit, push, open a PR and reply to review comments. Claude suggests the texts;
// every action waits for a confirmation dialog that says exactly what will happen. ──
const publishByWorkspace = new Map();
const publishUi = { commitMessage: "", prTitle: "", prBody: "", prDraft: false, busy: "", error: "", commentsOpen: false, comments: null };
const loadPublish = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  const data = await api(`/workspaces/${workspace.id}/publish`).catch(() => null);
  publishByWorkspace.set(workspace.id, data);
  if (dev.surface === "github") renderGithubSurface();
};
const confirmAction = ({ title, detail, confirmLabel }) =>
  new Promise((resolveConfirm) => {
    const dialog = document.createElement("dialog");
    dialog.className = "confirm-dialog";
    dialog.innerHTML = `<h2>${escapeHtml(title)}</h2><div class="confirm-detail">${detail}</div><div class="confirm-actions"><button type="button" class="confirm-cancel">Cancelar</button><button type="button" class="confirm-ok">${escapeHtml(confirmLabel)}</button></div>`;
    document.body.appendChild(dialog);
    const finish = (isConfirmed) => {
      dialog.close();
      dialog.remove();
      resolveConfirm(isConfirmed);
    };
    dialog.querySelector(".confirm-cancel").addEventListener("click", () => finish(false));
    dialog.querySelector(".confirm-ok").addEventListener("click", () => finish(true));
    dialog.addEventListener("cancel", () => finish(false));
    dialog.showModal();
    dialog.querySelector(".confirm-ok").focus();
  });
const renderPublishSection = (github) => {
  const workspace = currentWorkspace();
  const publish = workspace && publishByWorkspace.get(workspace.id);
  if (!publish) return "";
  const busy = (key, label, idle) => (publishUi.busy === key ? label : idle);
  const fileCount = publish.files.length;
  const canOpenPr = !publish.isDefaultBranch && !github.pr && (publish.ahead > 0 || publish.upstream);
  return `<section class="gh-section gh-publish">
    <h3>Publicar</h3>
    <div class="pub-branch"><b class="mono">${escapeHtml(publish.branch)}</b>${publish.upstream ? ` → <span class="mono">${escapeHtml(publish.upstream)}</span>` : " · sin subir"}<span>${fileCount} ${fileCount === 1 ? "archivo" : "archivos"} sin commit · ${publish.ahead} por subir${publish.behind ? ` · ${publish.behind} por bajar` : ""}</span></div>
    ${publishUi.error ? `<p class="pub-error">${escapeHtml(publishUi.error)}</p>` : ""}
    ${fileCount ? `<div class="pub-files">${publish.files.slice(0, 8).map((file) => `<span><i data-status="${escapeHtml(file.status)}">${escapeHtml(file.status)}</i>${escapeHtml(file.path)}</span>`).join("")}${fileCount > 8 ? `<span class="gh-meta">y ${fileCount - 8} más</span>` : ""}</div>
      <textarea class="pub-input" id="pub-message" rows="3" placeholder="Mensaje del commit">${escapeHtml(publishUi.commitMessage)}</textarea>
      <div class="pub-actions">
        <button type="button" class="gh-fix is-quiet" data-pub="suggest-commit">${busy("suggest-commit", "Pensando…", "Sugerir con Claude")}</button>
        <button type="button" class="gh-fix" data-pub="commit">${busy("commit", "Commiteando…", "Commit")}</button>
      </div>` : ""}
    ${publish.ahead > 0 || (!publish.upstream && !publish.isDefaultBranch) ? `<div class="pub-actions"><button type="button" class="gh-fix" data-pub="push">${busy("push", "Subiendo…", publish.ahead ? `Push · ${publish.ahead} ${publish.ahead === 1 ? "commit" : "commits"}` : "Push de la rama")}</button></div>` : ""}
    ${publish.isDefaultBranch ? `<p class="gh-none">Estás en ${escapeHtml(publish.branch)}: lo que subas va directo, sin PR.</p>` : ""}
    ${canOpenPr ? `<div class="pub-pr">
      <input class="pub-input" id="pub-pr-title" type="text" placeholder="Título del PR" value="${escapeHtml(publishUi.prTitle)}">
      <textarea class="pub-input" id="pub-pr-body" rows="4" placeholder="Descripción">${escapeHtml(publishUi.prBody)}</textarea>
      <label class="pub-draft"><input type="checkbox" id="pub-pr-draft"${publishUi.prDraft ? " checked" : ""}> Como borrador</label>
      <div class="pub-actions">
        <button type="button" class="gh-fix is-quiet" data-pub="suggest-pr">${busy("suggest-pr", "Pensando…", "Sugerir con Claude")}</button>
        <button type="button" class="gh-fix" data-pub="pr">${busy("pr", "Creando…", `Crear PR → ${escapeHtml(github.repo.defaultBranch)}`)}</button>
      </div>
    </div>` : ""}
  </section>`;
};
const readPublishInputs = () => {
  publishUi.commitMessage = byId("pub-message")?.value ?? publishUi.commitMessage;
  publishUi.prTitle = byId("pub-pr-title")?.value ?? publishUi.prTitle;
  publishUi.prBody = byId("pub-pr-body")?.value ?? publishUi.prBody;
  publishUi.prDraft = byId("pub-pr-draft")?.checked ?? publishUi.prDraft;
};
const runPublish = async (key, request) => {
  publishUi.busy = key;
  publishUi.error = "";
  renderGithubSurface();
  try {
    return await request();
  } catch (error) {
    publishUi.error = error.message;
    return null;
  } finally {
    publishUi.busy = "";
    renderGithubSurface();
  }
};
const handlePublishClick = async (event) => {
  const workspace = currentWorkspace();
  if (!workspace) return false;
  const base = `/workspaces/${workspace.id}/publish`;
  const publish = publishByWorkspace.get(workspace.id);
  const github = githubByWorkspace.get(workspace.id);
  const commentsToggle = event.target.closest("[data-pub-comments]");
  if (commentsToggle) {
    publishUi.commentsOpen = !publishUi.commentsOpen;
    renderGithubSurface();
    if (publishUi.commentsOpen) {
      publishUi.comments = await api(`${base}/comments?pr=${commentsToggle.dataset.pubComments}`).catch(() => []);
      renderGithubSurface();
    }
    return true;
  }
  const reply = event.target.closest("[data-pub-reply]");
  if (reply) {
    const text = byId("surface-github").querySelector(`[data-reply-input="${reply.dataset.pubReply}"]`)?.value.trim();
    if (!text) return true;
    const isConfirmed = await confirmAction({ title: "¿Respondo este comentario en GitHub?", detail: `<p>Se publica con tu cuenta en el PR #${reply.dataset.pr}:</p><blockquote>${escapeHtml(text)}</blockquote>`, confirmLabel: "Responder" });
    if (!isConfirmed) return true;
    const sent = await runPublish("reply", () => api(`${base}/reply`, { method: "POST", body: { pr: reply.dataset.pr, commentId: reply.dataset.pubReply, body: text } }));
    if (sent) {
      publishUi.comments = await api(`${base}/comments?pr=${reply.dataset.pr}`).catch(() => publishUi.comments);
      renderGithubSurface();
    }
    return true;
  }
  const action = event.target.closest("[data-pub]")?.dataset.pub;
  if (!action || publishUi.busy) return Boolean(action);
  readPublishInputs();
  if (action === "suggest-commit") {
    const suggestion = await runPublish(action, () => api(`${base}/suggest-commit`, { method: "POST", body: {} }));
    if (suggestion) publishUi.commitMessage = suggestion.message;
  } else if (action === "suggest-pr") {
    const suggestion = await runPublish(action, () => api(`${base}/suggest-pr`, { method: "POST", body: {} }));
    if (suggestion) Object.assign(publishUi, { prTitle: suggestion.title, prBody: suggestion.body });
  } else if (action === "commit") {
    if (!publishUi.commitMessage.trim()) {
      publishUi.error = "Escribe el mensaje o pídeselo a Claude.";
    } else {
      const files = publish.files.map((file) => `<li><i>${escapeHtml(file.status)}</i> ${escapeHtml(file.path)}</li>`).join("");
      const isConfirmed = await confirmAction({ title: `¿Commiteo ${publish.files.length} ${publish.files.length === 1 ? "archivo" : "archivos"} en ${publish.branch}?`, detail: `<blockquote>${escapeHtml(publishUi.commitMessage)}</blockquote><ul class="confirm-files">${files}</ul><p>Entran todos los cambios (git add -A). No se sube nada todavía.</p>`, confirmLabel: "Commit" });
      if (isConfirmed && (await runPublish(action, () => api(`${base}/commit`, { method: "POST", body: { message: publishUi.commitMessage } })))) publishUi.commitMessage = "";
    }
  } else if (action === "push") {
    const target = publish.upstream ?? `origin/${publish.branch}`;
    const isConfirmed = await confirmAction({ title: `¿Subo ${publish.branch} a GitHub?`, detail: `<p>${publish.ahead ? `${publish.ahead} ${publish.ahead === 1 ? "commit" : "commits"}` : "La rama"} a <b class="mono">${escapeHtml(target)}</b>${publish.isDefaultBranch ? `, la rama principal: queda publicado directo` : ""}.</p>`, confirmLabel: "Push" });
    if (isConfirmed) await runPublish(action, () => api(`${base}/push`, { method: "POST", body: {} }));
  } else if (action === "pr") {
    if (!publishUi.prTitle.trim()) {
      publishUi.error = "Escribe el título del PR o pídeselo a Claude.";
    } else {
      const isConfirmed = await confirmAction({ title: `¿Creo el PR ${publish.branch} → ${github.repo.defaultBranch}?`, detail: `<blockquote><b>${escapeHtml(publishUi.prTitle)}</b>${publishUi.prDraft ? " (borrador)" : ""}</blockquote><p>Se abre en ${escapeHtml(github.repo.name)} con tu cuenta.${publish.upstream ? "" : " La rama todavía no está en GitHub: súbela primero con Push."}</p>`, confirmLabel: "Crear PR" });
      const created = isConfirmed && (await runPublish(action, () => api(`${base}/pr`, { method: "POST", body: { title: publishUi.prTitle, body: publishUi.prBody, draft: publishUi.prDraft } })));
      if (created) {
        Object.assign(publishUi, { prTitle: "", prBody: "", prDraft: false });
        window.open(created.url, "_blank", "noopener");
      }
    }
  }
  await loadPublish();
  if (["commit", "push", "pr"].includes(action)) void loadGithub({ fresh: true });
  return true;
};

// ── Memory: Claude reads the open session and proposes durable rules; the ticked ones go into CLAUDE.md ──
const openMemoryDialog = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  if (!state.sessionId) return notify({ kind: "info", title: "Abre una sesión primero", body: "Las ideas salen de lo que pasó en una sesión." });
  const dialog = document.createElement("dialog");
  dialog.className = "confirm-dialog memory-dialog";
  dialog.innerHTML = `<h2>¿Qué guardo de esta sesión?</h2><div class="confirm-detail"><p class="memory-loading"><span class="pixels" aria-hidden="true">${"<i></i>".repeat(9)}</span> Claude está leyendo la sesión…</p></div><div class="confirm-actions"><button type="button" class="confirm-cancel">Ahora no</button><button type="button" class="confirm-ok" disabled>Guardar en CLAUDE.md</button></div>`;
  document.body.appendChild(dialog);
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.querySelector(".confirm-cancel").addEventListener("click", close);
  dialog.addEventListener("cancel", close);
  dialog.showModal();
  const result = await api(`/workspaces/${workspace.id}/memory/suggest`, { method: "POST", body: { sessionId: state.sessionId } }).catch((error) => ({ error: error.message }));
  if (!dialog.isConnected) return;
  const detail = dialog.querySelector(".confirm-detail");
  if (result.error || !result.items?.length) {
    detail.innerHTML = `<p>${result.error ? escapeHtml(result.error) : "No encontré nada nuevo que valga la pena guardar: el CLAUDE.md ya lo cubre o la sesión fue corta."}</p>`;
    return;
  }
  detail.innerHTML = `<p>Se agregan al final de <span class="mono">CLAUDE.md</span> del proyecto, en "Aprendido en Workspaces". Desmarca lo que no quieras.</p>
    <ul class="memory-list">${result.items.map((item, index) => `<li><label><input type="checkbox" data-memory-line="${index}" checked><span><textarea rows="2" data-memory-text="${index}">${escapeHtml(item.text)}</textarea>${item.why ? `<small>${escapeHtml(item.why)}</small>` : ""}</span></label></li>`).join("")}</ul>`;
  // Each rule's box grows to its whole text, so nothing is saved unread.
  const fitBox = (box) => {
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + 2}px`;
  };
  for (const box of dialog.querySelectorAll("[data-memory-text]")) {
    fitBox(box);
    box.addEventListener("input", () => fitBox(box));
  }
  const saveButton = dialog.querySelector(".confirm-ok");
  saveButton.disabled = false;
  saveButton.addEventListener("click", async () => {
    const lines = [...dialog.querySelectorAll("[data-memory-line]:checked")].map((checkbox) => dialog.querySelector(`[data-memory-text="${checkbox.dataset.memoryLine}"]`).value);
    if (!lines.length) return close();
    saveButton.disabled = true;
    const saved = await api(`/workspaces/${workspace.id}/memory/apply`, { method: "POST", body: { lines } }).catch((error) => ({ error: error.message }));
    close();
    notify(saved.error ? { kind: "error", title: "No se pudo guardar", body: saved.error } : { kind: "finished", title: "Guardado en CLAUDE.md", body: `${saved.saved} ${saved.saved === 1 ? "regla nueva" : "reglas nuevas"} para las próximas sesiones.` });
  });
};
byId("learn-session").addEventListener("click", () => void openMemoryDialog());

// What's typed in the publish fields survives the panel re-rendering (GitHub refreshes, busy states).
byId("surface-github").addEventListener("input", (event) => {
  if (event.target.closest(".gh-publish")) readPublishInputs();
});

// ── Referencias: screens from the user's library (mobbin-pro) to search, pin to the workspace and send along.
// "Sugerir" reads what's in the composer and lets Claude pick the searches. ──
const referencesUi = { text: "", platform: "", results: [], queries: [], busy: "", error: "" };
// The library has iOS apps and marketing sites (no web apps yet), so those are the filters.
const REFERENCE_PLATFORMS = [["", "Todas"], ["ios", "Apps iOS"], ["sites", "Sitios"]];
const REFERENCE_PIN_ICON = `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z"></path></svg>`;
const pinnedReferences = () => currentWorkspace()?.references ?? [];
const isAttachedReference = (id) => state.attachments.some((attachment) => attachment.isReference && attachment.reference.id === id);
const referenceCardMarkup = (reference) => {
  const isPinned = pinnedReferences().some((pinned) => pinned.id === reference.id);
  const isUsed = isAttachedReference(reference.id);
  return `<article class="reference-card" data-reference="${reference.id}">
    <a class="reference-thumb is-${escapeHtml(reference.platform)}" href="${escapeHtml(reference.imageUrl)}" target="_blank" rel="noopener" title="Abrir la pantalla"><img src="${escapeHtml(reference.thumbUrl)}" alt="" loading="lazy"></a>
    <div class="reference-meta"><b>${escapeHtml(reference.app)}</b><span>${escapeHtml(reference.title)}</span></div>
    <div class="reference-actions">
      <button type="button" class="gh-fix${isUsed ? " is-quiet" : ""}" data-reference-use ${isUsed ? "disabled" : ""}>${isUsed ? "En el mensaje" : "Usar"}</button>
      <button type="button" class="reference-pin" data-reference-pin aria-pressed="${isPinned}" aria-label="${isPinned ? "Desfijar" : "Fijar en el workspace"}" title="${isPinned ? "Desfijar" : "Fijar en este workspace"}">${REFERENCE_PIN_ICON}</button>
    </div>
  </article>`;
};
const renderReferences = () => {
  const container = byId("surface-references");
  if (!container) return;
  const pinned = pinnedReferences();
  const resultsBody = referencesUi.busy
    ? `<div class="reference-grid">${Array.from({ length: 6 }, () => `<div class="reference-card is-ghost"><div class="reference-thumb"></div><div class="reference-meta"><i></i><i></i></div></div>`).join("")}</div>`
    : referencesUi.error
      ? `<p class="gh-none is-error">${escapeHtml(referencesUi.error)}</p>`
      : referencesUi.results.length
        ? `<div class="reference-grid">${referencesUi.results.map(referenceCardMarkup).join("")}</div>`
        : `<p class="gh-none">${referencesUi.queries.length ? "No encontré pantallas para eso. Prueba con otras palabras en inglés." : "Busca pantallas reales (checkout, empty state, settings…) o pide sugerencias a partir de lo que escribes en el composer."}</p>`;
  const focused = document.activeElement?.matches?.("[data-reference-query]");
  container.innerHTML = `
    <form class="mockup-new" data-reference-search><input type="search" placeholder="Buscar pantallas: checkout, onboarding, invoice list…" value="${escapeHtml(referencesUi.text)}" data-reference-query><button type="submit" class="gh-fix">Buscar</button></form>
    <div class="reference-bar">
      <div class="mockup-scope" role="tablist">${REFERENCE_PLATFORMS.map(([value, label]) => `<button type="button" role="tab" data-reference-platform="${value}" aria-selected="${referencesUi.platform === value}">${label}</button>`).join("")}</div>
      <button type="button" class="gh-fix is-quiet reference-suggest" data-reference-suggest ${referencesUi.busy ? "disabled" : ""}><svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"></path></svg>${referencesUi.busy === "suggest" ? "Buscando…" : "Sugerir desde el composer"}</button>
    </div>
    ${referencesUi.queries.length && !referencesUi.busy ? `<p class="gh-meta reference-queries">Busqué: ${referencesUi.queries.map((text) => `<code>${escapeHtml(text)}</code>`).join(" ")}</p>` : ""}
    ${pinned.length ? `<section class="mockup-group"><h3 class="mockup-group-head"><span>Fijadas en este workspace</span><b>${pinned.length}</b></h3><div class="reference-grid">${pinned.map(referenceCardMarkup).join("")}</div></section>` : ""}
    <section class="mockup-group">${pinned.length ? `<h3 class="mockup-group-head"><span>Resultados</span>${referencesUi.results.length ? `<b>${referencesUi.results.length}</b>` : ""}</h3>` : ""}${resultsBody}</section>`;
  if (focused) {
    const input = container.querySelector("[data-reference-query]");
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
};
const findReference = (id) => [...referencesUi.results, ...pinnedReferences()].find((reference) => reference.id === id);
const runReferenceSearch = async (kind) => {
  Object.assign(referencesUi, { busy: kind, error: "" });
  renderReferences();
  try {
    if (kind === "suggest") {
      const result = await api("/references/suggest", { method: "POST", body: { text: byId("prompt").value } });
      Object.assign(referencesUi, { results: result.references, queries: result.queries });
    } else {
      const params = new URLSearchParams({ q: referencesUi.text, ...(referencesUi.platform ? { platform: referencesUi.platform } : {}) });
      const result = await api(`/references?${params}`);
      Object.assign(referencesUi, { results: result.references, queries: [referencesUi.text] });
    }
  } catch (error) {
    referencesUi.error = error.message;
  }
  referencesUi.busy = "";
  renderReferences();
};
byId("surface-references").addEventListener("submit", (event) => {
  event.preventDefault();
  referencesUi.text = event.target.querySelector("[data-reference-query]").value.trim();
  if (referencesUi.text) void runReferenceSearch("search");
});
byId("surface-references").addEventListener("click", (event) => {
  const platform = event.target.closest("[data-reference-platform]");
  if (platform) {
    referencesUi.platform = platform.dataset.referencePlatform;
    referencesUi.text = byId("surface-references").querySelector("[data-reference-query]").value.trim();
    return referencesUi.text ? void runReferenceSearch("search") : renderReferences();
  }
  if (event.target.closest("[data-reference-suggest]")) {
    if (!byId("prompt").value.trim()) {
      referencesUi.error = "Escribe primero en el composer qué quieres diseñar y te sugiero pantallas para eso.";
      return renderReferences();
    }
    return void runReferenceSearch("suggest");
  }
  const card = event.target.closest("[data-reference]");
  if (!card) return;
  const reference = findReference(Number(card.dataset.reference));
  if (!reference) return;
  if (event.target.closest("[data-reference-use]")) {
    state.attachments.push({ id: crypto.randomUUID(), isReference: true, reference, status: "ready" });
    renderAttachments();
    return renderReferences();
  }
  if (event.target.closest("[data-reference-pin]")) {
    const workspace = currentWorkspace();
    if (!workspace) return;
    const pinned = pinnedReferences();
    const next = pinned.some((candidate) => candidate.id === reference.id) ? pinned.filter((candidate) => candidate.id !== reference.id) : [reference, ...pinned];
    workspace.references = next;
    renderReferences();
    api(`/workspaces/${workspace.id}`, { method: "PATCH", body: { references: next } }).catch(() => {});
  }
});

// ── Mockups: the lens's mockups for this project (or all), with their live preview, turned into requests:
// pass to code (picking a variant when there are three), a new version with a change, or a new mockup. ──
const mockupsUi = { list: [], scope: null, varyId: null, variantId: null, busy: false };
const loadMockups = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  mockupsUi.list = await api(`/workspaces/${workspace.id}/mockups`).catch(() => []);
  if (!mockupsUi.scope) mockupsUi.scope = mockupsUi.list.some((mockup) => mockup.isThisProject) ? "project" : "all";
  renderMockups();
};
const MOCKUP_MODE_LABELS = { rediseno: "Rediseño", variantes: "3 variantes", estados: "Estados", tamanos: "Tamaños" };
const mockupCardMarkup = (mockup) => `<article class="mockup-card" data-mockup="${mockup.id}">
      <a class="mockup-thumb" href="/api/mockups/${mockup.id}" target="_blank" rel="noopener" title="Abrir el mockup"><iframe src="/api/mockups/${mockup.id}" loading="lazy" tabindex="-1" title="${escapeHtml(mockup.request)}"></iframe></a>
      <p class="mockup-title">${escapeHtml(mockup.request)}</p>
      <span class="gh-meta">${MOCKUP_MODE_LABELS[mockup.mode] ?? mockup.mode} · ${relativeTime(mockup.createdAt)}${mockup.madeBy ? ` · ${escapeHtml(mockup.madeBy)}` : ""}</span>
      <div class="mockup-actions">
        <button type="button" class="gh-fix" data-mockup-implement>Pasar al código</button>
        <button type="button" class="gh-fix is-quiet" data-mockup-vary>Variar</button>
      </div>
      ${mockupsUi.variantId === mockup.id ? `<div class="mockup-variants"><span class="gh-meta">¿Cuál paso al código?</span>${["Variante 1", "Variante 2", "Variante 3"].map((variant) => `<button type="button" class="gh-fix is-quiet" data-mockup-variant="${variant}">${variant}</button>`).join("")}</div>` : ""}
      ${mockupsUi.varyId === mockup.id ? `<form class="mockup-vary" data-mockup-vary-form><input type="text" placeholder="Qué cambio: más compacto, el botón a la derecha…" data-mockup-change autofocus><button type="submit" class="gh-fix">Pedir</button></form>` : ""}
    </article>`;
// "Todos" goes by workspace: the one you're in first, then the rest by their latest mockup, the unfiled ones last.
const mockupGroups = (mockups) => {
  const groups = new Map();
  for (const mockup of mockups) {
    const key = mockup.workspaceId ?? "";
    if (!groups.has(key)) groups.set(key, { id: key, name: mockup.workspaceName ?? "Sin workspace", isCurrent: mockup.isThisProject, items: [] });
    groups.get(key).items.push(mockup);
  }
  const rank = (group) => (group.isCurrent ? 0 : group.id ? 1 : 2);
  return [...groups.values()].sort((first, second) => rank(first) - rank(second) || second.items[0].createdAt - first.items[0].createdAt);
};
// Tabs: this workspace, all of them (grouped), and one per workspace or project with its count.
const renderMockups = () => {
  const ownCount = mockupsUi.list.filter((mockup) => mockup.isThisProject).length;
  const groups = mockupGroups(mockupsUi.list);
  const scope = mockupsUi.scope ?? "all";
  const groupScope = scope.startsWith("group:") ? groups.find((group) => `group:${group.id}` === scope) : null;
  const isProject = scope === "project";
  const shown = isProject ? mockupsUi.list.filter((mockup) => mockup.isThisProject) : groupScope ? groupScope.items : mockupsUi.list;
  const body = !shown.length
    ? `<p class="gh-none">${isProject ? "Este workspace todavía no tiene mockups. Pide uno arriba." : "Todavía no hay mockups."}</p>`
    : isProject || groupScope
      ? `<div class="mockup-grid">${shown.map(mockupCardMarkup).join("")}</div>`
      : groups
          .map((group) => `<section class="mockup-group${group.id ? "" : " is-unfiled"}">
      <h3 class="mockup-group-head"><span>${escapeHtml(group.name)}</span>${group.isCurrent ? `<em>Este</em>` : ""}<b>${group.items.length}</b></h3>
      <div class="mockup-grid">${group.items.map(mockupCardMarkup).join("")}</div>
    </section>`)
          .join("");
  const tab = (value, label, count) => `<button type="button" role="tab" data-mockup-scope="${escapeHtml(value)}" aria-selected="${scope === value}">${escapeHtml(label)}<span class="tab-count">${count}</span></button>`;
  byId("surface-mockups").innerHTML = `
    <form class="mockup-new" data-mockup-new><input type="text" placeholder="Pídele un mockup: el vacío de Facturas, otra tarjeta de precios…" data-mockup-request><button type="submit" class="gh-fix">${mockupsUi.busy ? "Abriendo…" : "Armar"}</button></form>
    <div class="mockup-scope tabs-strip" role="tablist">
      ${tab("project", "Este workspace", ownCount)}${tab("all", "Todos", mockupsUi.list.length)}${groups.map((group) => tab(`group:${group.id}`, group.name, group.items.length)).join("")}
    </div>
    ${body}`;
  // Bring the selected tab into view by sliding the strip only (scrollIntoView would move the whole pane).
  const strip = byId("surface-mockups").querySelector(".tabs-strip");
  const selected = strip?.querySelector('[aria-selected="true"]');
  if (selected && (selected.offsetLeft < strip.scrollLeft || selected.offsetLeft + selected.offsetWidth > strip.scrollLeft + strip.clientWidth)) strip.scrollLeft = selected.offsetLeft - 12;
  fitMockupPreviews();
};
// The preview is the mockup at desktop width, scaled to fill its card exactly.
const MOCKUP_PREVIEW_WIDTH = 1280;
const fitMockupPreviews = () => {
  for (const thumb of byId("surface-mockups").querySelectorAll(".mockup-thumb")) {
    thumb.querySelector("iframe")?.style.setProperty("transform", `scale(${thumb.clientWidth / MOCKUP_PREVIEW_WIDTH})`);
  }
};
new ResizeObserver(fitMockupPreviews).observe(byId("surface-mockups"));
const runMockup = async (body) => {
  const workspace = currentWorkspace();
  if (!workspace || mockupsUi.busy) return;
  mockupsUi.busy = true;
  renderMockups();
  const run = await api(`/workspaces/${workspace.id}/mockups/run`, { method: "POST", body: { ...body, model: byId("model").value } }).catch((error) => ({ error: error.message }));
  mockupsUi.busy = false;
  Object.assign(mockupsUi, { varyId: null, variantId: null });
  renderMockups();
  if (run.error) return notify({ kind: "error", title: "No se pudo abrir la sesión", body: run.error });
  state.runs.set(run.runId, run);
  state.sessionId = null;
  state.viewKey = keyForRun(run);
  renderAll();
};
byId("surface-mockups").addEventListener("click", (event) => {
  const scope = event.target.closest("[data-mockup-scope]");
  if (scope) {
    mockupsUi.scope = scope.dataset.mockupScope;
    return renderMockups();
  }
  const card = event.target.closest("[data-mockup]");
  if (!card) return;
  const mockup = mockupsUi.list.find((candidate) => candidate.id === card.dataset.mockup);
  if (event.target.closest("[data-mockup-implement]")) {
    if (mockup?.mode === "variantes") {
      mockupsUi.variantId = mockupsUi.variantId === mockup.id ? null : mockup.id;
      return renderMockups();
    }
    return void runMockup({ action: "implement", mockupId: card.dataset.mockup });
  }
  const variant = event.target.closest("[data-mockup-variant]");
  if (variant) return void runMockup({ action: "implement", mockupId: card.dataset.mockup, variant: variant.dataset.mockupVariant });
  if (event.target.closest("[data-mockup-vary]")) {
    mockupsUi.varyId = mockupsUi.varyId === card.dataset.mockup ? null : card.dataset.mockup;
    renderMockups();
    card.ownerDocument.querySelector("[data-mockup-change]")?.focus();
  }
});
byId("surface-mockups").addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.closest("[data-mockup-new]")) {
    const request = event.target.querySelector("[data-mockup-request]").value.trim();
    if (request) void runMockup({ action: "new", request });
    return;
  }
  const varyForm = event.target.closest("[data-mockup-vary-form]");
  if (varyForm) {
    const change = varyForm.querySelector("[data-mockup-change]").value.trim();
    if (change) void runMockup({ action: "vary", mockupId: varyForm.closest("[data-mockup]").dataset.mockup, change });
  }
});

// Files: a folder list with breadcrumbs, and the picked file with line numbers.
const files = { path: "", open: null };
const loadFolder = async (relativePath) => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  const data = await api(`/workspaces/${workspace.id}/files?path=${encodeURIComponent(relativePath)}`).catch(() => null);
  if (!data) return;
  files.path = data.path;
  const parts = data.path ? data.path.split("/") : [];
  byId("files-crumbs").innerHTML = [`<button type="button" data-folder="">${escapeHtml(workspace.name)}</button>`, ...parts.map((part, index) => `<span>/</span><button type="button" data-folder="${escapeHtml(parts.slice(0, index + 1).join("/"))}">${escapeHtml(part)}</button>`)].join("");
  byId("files-list").innerHTML = data.entries
    .map((entry) => {
      const full = data.path ? `${data.path}/${entry.name}` : entry.name;
      return `<button type="button" class="files-entry is-${entry.type}" ${entry.type === "dir" ? `data-folder="${escapeHtml(full)}"` : `data-file="${escapeHtml(full)}"`} aria-current="${files.open === full}">
        <svg viewBox="0 0 24 24" width="14" height="14">${entry.type === "dir" ? '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>' : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path>'}</svg>
        <span>${escapeHtml(entry.name)}</span></button>`;
    })
    .join("");
};
// From a chip in an answer: the file in the side panel, with its diff and what Claude changed in it.
const relativeToWorkspace = (path) => {
  const workspace = currentWorkspace();
  const clean = path.replace(/^file:\/\//, "").replace(/^~(?=\/)/, workspace?.path?.startsWith("/home/") ? workspace.path.split("/").slice(0, 3).join("/") : "~");
  if (!workspace) return null;
  if (clean.startsWith(`${workspace.path}/`)) return clean.slice(workspace.path.length + 1);
  if (!clean.startsWith("/")) return clean.replace(/^\.\//, "");
  return null;
};
const claudeEditsFor = (relativePath) =>
  [...diffToolsByTrace.values()].flat().filter((tool) => {
    const target = String(tool.input?.file_path ?? tool.input?.path ?? tool.summary ?? "");
    return target === relativePath || target.endsWith(`/${relativePath}`);
  });
const openFileChip = async (path) => {
  const relativePath = relativeToWorkspace(path);
  if (!relativePath) {
    if (/^\/home\//.test(path)) return window.open(`/api/local${path.split("/").map(encodeURIComponent).join("/")}`, "_blank", "noreferrer");
    return notify({ kind: "info", title: "Ese archivo está fuera del workspace", body: path });
  }
  if (document.body.dataset.view !== "workspaces") setView("workspaces");
  if (!dev.open) setDevOpen(true);
  setSurface("files");
  const folder = relativePath.includes("/") ? relativePath.slice(0, relativePath.lastIndexOf("/")) : "";
  await loadFolder(folder);
  await openFile(relativePath);
};
const showClaudeEdits = (relativePath) => {
  const tools = claudeEditsFor(relativePath);
  if (!tools.length) return notify({ kind: "info", title: "Claude no tocó este archivo en esta sesión" });
  byId("diff-dialog-title").textContent = `Lo que Claude cambió en ${relativePath.split("/").pop()}`;
  byId("diff-dialog-body").innerHTML = tools.map(renderDiffCard).join("");
  byId("diff-dialog").showModal();
};
const showFileDiff = async (relativePath) => {
  setSurface("diff");
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const card = [...byId("surface-diff").querySelectorAll(".surface-diff-file")].find((element) => element.querySelector(".diff-card-file")?.textContent === relativePath);
    if (card) {
      card.open = true;
      card.scrollIntoView({ block: "start", behavior: "smooth" });
      card.classList.add("is-flash");
      setTimeout(() => card.classList.remove("is-flash"), 1200);
      return;
    }
    if (byId("surface-diff").querySelector(".surface-empty:not(:empty)") && attempt > 5) break;
  }
  notify({ kind: "info", title: "Ese archivo no tiene cambios sin commit" });
};
document.addEventListener("click", (event) => {
  const chip = event.target.closest?.("[data-file-chip]");
  if (chip) {
    event.preventDefault();
    return void openFileChip(chip.dataset.fileChip);
  }
  const action = event.target.closest?.("[data-file-action]");
  if (!action || !files.open) return;
  if (action.dataset.fileAction === "diff") void showFileDiff(files.open);
  if (action.dataset.fileAction === "claude") showClaudeEdits(files.open);
});
const openFile = async (relativePath) => {
  const workspace = currentWorkspace();
  const data = await api(`/workspaces/${workspace.id}/files?read=1&path=${encodeURIComponent(relativePath)}`).catch((error) => ({ text: error.message }));
  files.open = relativePath;
  const edits = claudeEditsFor(relativePath).length;
  byId("files-view-head").innerHTML = `<span class="files-view-path" data-tip="${escapeHtml(relativePath)}">${escapeHtml(relativePath)}</span><span class="files-view-actions"><button type="button" class="files-view-action" data-file-action="diff">Diff sin commit</button><button type="button" class="files-view-action${edits ? " is-claude" : ""}" data-file-action="claude">Cambios de Claude${edits ? ` · ${edits}` : ""}</button></span>`;
  byId("files-code").innerHTML = data.binary
    ? `<div class="files-binary">Archivo binario (${Math.round(data.size / 1024)} KB)</div>`
    : String(data.text ?? "")
        .split("\n")
        .map((line, index) => `<div class="code-line"><span class="code-no">${index + 1}</span><span class="code-text">${highlightCode(line) || " "}</span></div>`)
        .join("");
  for (const entry of byId("files-list").querySelectorAll("[data-file]")) entry.setAttribute("aria-current", String(entry.dataset.file === relativePath));
};
byId("surface-files").addEventListener("click", (event) => {
  const folder = event.target.closest("[data-folder]");
  if (folder) return loadFolder(folder.dataset.folder);
  const file = event.target.closest("[data-file]");
  if (file) openFile(file.dataset.file);
});

// Diff: every uncommitted file as a collapsible diff with old/new line numbers.
const loadDiff = async () => {
  const workspace = currentWorkspace();
  const box = byId("surface-diff");
  box.innerHTML = '<div class="surface-empty">Cargando cambios…</div>';
  const data = await api(`/workspaces/${workspace.id}/diff`).catch(() => ({ files: [], error: "No se pudo leer el diff" }));
  if (!data.files.length) {
    box.innerHTML = `<div class="surface-empty">${escapeHtml(data.error ?? "No hay cambios sin commit.")}</div>`;
    return;
  }
  const total = data.files.reduce((sum, file) => ({ add: sum.add + file.add, del: sum.del + file.del }), { add: 0, del: 0 });
  box.innerHTML =
    `<div class="surface-diff-head">${data.files.length} archivo${data.files.length === 1 ? "" : "s"} <span class="add">+${total.add}</span> <span class="del">−${total.del}</span></div>` +
    data.files
      .map((file) => {
        let oldNumber = 0;
        let newNumber = 0;
        const rows = file.lines
          .map((line) => {
            const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
            if (hunk) {
              oldNumber = Number(hunk[1]);
              newNumber = Number(hunk[2]);
              return `<div class="diff-row is-gap"><span class="diff-no"></span><span class="diff-no"></span><span class="diff-sign"></span><span class="diff-code">${escapeHtml(line)}</span></div>`;
            }
            if (line.startsWith("\\")) return "";
            const tone = line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : "ctx";
            const cells = `<span class="diff-no">${tone !== "add" ? oldNumber : ""}</span><span class="diff-no">${tone !== "del" ? newNumber : ""}</span>`;
            if (tone !== "add") oldNumber++;
            if (tone !== "del") newNumber++;
            return `<div class="diff-row is-${tone}">${cells}<span class="diff-sign">${tone === "add" ? "+" : tone === "del" ? "-" : ""}</span><span class="diff-code">${highlightCode(line.slice(1)) || " "}</span></div>`;
          })
          .join("");
        return `<details class="diff-card surface-diff-file" open><summary class="diff-card-head"><svg viewBox="0 0 24 24" width="14" height="14"><path d="m8 18-6-6 6-6M16 6l6 6-6 6"></path></svg><span class="diff-card-file">${escapeHtml(file.file)}</span><span class="diff-card-stat">${file.untracked ? '<span class="add">nuevo</span>' : `<span class="add">+${file.add}</span> <span class="del">-${file.del}</span>`}</span></summary><div class="diff-card-body">${rows}</div></details>`;
      })
      .join("");
};

// Agents: what is running in this workspace right now, with its subagents.
const renderAgentsSurface = () => {
  const workspace = currentWorkspace();
  const live = [...state.runs.values()].filter((run) => run.workspaceId === workspace?.id);
  const box = byId("surface-agents");
  if (!live.length) {
    box.innerHTML = '<div class="surface-empty">Nada corriendo en este workspace.</div>';
    return;
  }
  box.innerHTML = live
    .map((run) => {
      const items = state.itemsByKey.get(keyForRun(run)) ?? [];
      const subagents = items.filter((item) => item.kind === "tool" && SUBAGENT_TOOLS.has(item.name));
      return `<div class="agent-card">
        <div class="agent-card-head"><canvas class="mochi" data-mochi="${RUN_STATE_TO_MOCHI[run.state] ?? "working"}" width="64" height="64" style="width: 32px; height: 32px"></canvas>
          <div><strong>${escapeHtml(run.title ?? "Pedido")}</strong><span>${escapeHtml(run.activity ?? "")}</span></div></div>
        ${subagents.length ? renderTaskRows(subagents.map(subagentRow)) : ""}
      </div>`;
    })
    .join("");
};

// Device: the running app in a phone frame.
const renderDevice = () => {
  const url = dev.previewUrl;
  byId("device-empty").hidden = Boolean(url);
  const iframe = byId("device-iframe");
  if (url && iframe.getAttribute("src") !== url) iframe.src = url;
};

const setDevOpen = (open) => {
  dev.open = open;
  byId("dev-pane").hidden = !open;
  byId("main").classList.toggle("has-dev", open);
  byId("dev-resizer").hidden = !open;
  byId("toggle-dev").setAttribute("aria-pressed", String(open));
  document.body.classList.toggle("dev-open", open);
  renderThread();
  if (open) {
    let saved = "menu";
    try {
      saved = localStorage.getItem("lens-ws-surface") || "menu";
    } catch {}
    setSurface(saved);
  }
};

const loadTerminals = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  const data = await api(`/workspaces/${workspace.id}/terminals`).catch(() => ({ terminals: [], suggestions: [] }));
  dev.workspaceId = workspace.id;
  dev.terminals = new Map(data.terminals.map((terminal) => [terminal.id, terminal]));
  dev.suggestions = data.suggestions;
  if (!dev.terminals.has(dev.activeId)) dev.activeId = data.terminals.at(-1)?.id ?? null;
  byId("terminal-suggestions").innerHTML = data.suggestions.map((command) => `<option value="${escapeHtml(command)}"></option>`).join("");
  byId("terminal-command").placeholder = data.suggestions.find((command) => /\bdev\b/.test(command)) ?? data.suggestions[0] ?? "npm run dev";
  if (!dev.previewUrl) autoPreview();
  renderTerminals();
};

// The preview follows the first local URL a terminal prints (Vite's 5173 last: Laravel serves the real app).
const autoPreview = () => {
  const urls = [...dev.terminals.values()].flatMap((terminal) => terminal.urls ?? []);
  const url = urls.find((candidate) => !candidate.includes(":5173")) ?? urls[0];
  if (url) setPreview(url);
};

const setPreview = (url) => {
  const normalized = /^https?:\/\//.test(url) ? url : `http://${url}`;
  dev.previewUrl = normalized;
  byId("preview-url").value = normalized.replace(/^https?:\/\//, "");
  byId("preview-iframe").src = normalized;
  byId("preview-empty").hidden = true;
  byId("preview-dot").dataset.live = "true";
};

const renderTerminals = () => {
  const list = [...dev.terminals.values()];
  byId("terminal-tabs").innerHTML = list
    .map(
      (terminal) => `<button type="button" role="tab" class="terminal-tab" data-terminal="${terminal.id}" aria-selected="${terminal.id === dev.activeId}" title="${escapeHtml(terminal.command)}">
        <i data-status="${terminal.status}"></i><span>${escapeHtml(terminal.command)}</span>
        <span class="terminal-tab-close" data-terminal-close="${terminal.id}" aria-label="Cerrar terminal">✕</span>
      </button>`,
    )
    .join("") + `<button type="button" class="terminal-tab is-new" id="terminal-add">+ Terminal</button>`;
  const active = dev.terminals.get(dev.activeId);
  byId("terminal-stop").hidden = !active || active.status !== "running";
  byId("terminal-restart").hidden = !active;
  byId("terminal-ask").hidden = !active;
  const output = byId("terminal-output");
  output.textContent = active ? cleanOutput(active.output ?? "") : "";
  output.dataset.empty = String(!active);
  output.scrollTop = output.scrollHeight;
  byId("terminal-new").hidden = Boolean(active) && !dev.addingTerminal;
};

byId("toggle-dev").addEventListener("click", () => setDevOpen(!dev.open));
byId("dev-close-pane").addEventListener("click", () => setDevOpen(false));
byId("preview-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (byId("preview-url").value.trim()) setPreview(byId("preview-url").value.trim());
});
byId("preview-reload").addEventListener("click", () => {
  if (dev.previewUrl) byId("preview-iframe").src = dev.previewUrl;
});
byId("preview-open").addEventListener("click", () => dev.previewUrl && window.open(dev.previewUrl, "_blank"));
byId("terminal-new").addEventListener("submit", async (event) => {
  event.preventDefault();
  const command = byId("terminal-command").value.trim() || byId("terminal-command").placeholder;
  const workspace = currentWorkspace();
  if (!command || !workspace) return;
  const terminal = await api(`/workspaces/${workspace.id}/terminals`, { method: "POST", body: { command } }).catch((error) => {
    alert(error.message);
    return null;
  });
  if (!terminal) return;
  dev.terminals.set(terminal.id, { ...terminal, output: "" });
  dev.activeId = terminal.id;
  dev.addingTerminal = false;
  byId("terminal-command").value = "";
  renderTerminals();
});
byId("terminal-tabs").addEventListener("click", async (event) => {
  const close = event.target.closest("[data-terminal-close]");
  if (close) {
    await api(`/terminals/${close.dataset.terminalClose}`, { method: "DELETE" }).catch(() => {});
    return;
  }
  if (event.target.closest("#terminal-add")) {
    dev.addingTerminal = true;
    renderTerminals();
    byId("terminal-command").focus();
    return;
  }
  const tab = event.target.closest("[data-terminal]");
  if (tab) {
    dev.activeId = tab.dataset.terminal;
    dev.addingTerminal = false;
    renderTerminals();
  }
});
byId("terminal-stop").addEventListener("click", () => dev.activeId && api(`/terminals/${dev.activeId}/stop`, { method: "POST" }).catch(() => {}));
byId("terminal-restart").addEventListener("click", () => {
  const active = dev.terminals.get(dev.activeId);
  if (!active) return;
  active.output = "";
  renderTerminals();
  api(`/terminals/${active.id}/restart`, { method: "POST" }).catch(() => {});
});
// Hands the last lines of the terminal to Claude in the composer, ready to send.
byId("terminal-ask").addEventListener("click", () => {
  const active = dev.terminals.get(dev.activeId);
  if (!active) return;
  const lines = cleanOutput(active.output ?? "").trimEnd().split("\n").slice(-40).join("\n");
  const prompt = byId("prompt");
  prompt.value = `Mira la salida de \`${active.command}\` y arregla lo que esté mal:\n\n\`\`\`\n${lines}\n\`\`\``;
  autosizePrompt();
  prompt.focus();
});

const handleTerminalEvent = (event) => {
  if (event.type === "terminal") {
    if (event.terminal.workspaceId !== dev.workspaceId) return;
    const previous = dev.terminals.get(event.terminal.id);
    dev.terminals.set(event.terminal.id, { ...previous, ...event.terminal, output: previous?.output ?? "" });
    if (!dev.previewUrl) autoPreview();
    if (dev.open) renderTerminals();
  } else if (event.type === "terminal-output") {
    const terminal = dev.terminals.get(event.id);
    if (!terminal) return;
    terminal.output = ((terminal.output ?? "") + event.chunk).slice(-120_000);
    if (dev.open && event.id === dev.activeId) {
      const output = byId("terminal-output");
      const isAtBottom = output.scrollHeight - output.scrollTop - output.clientHeight < 40;
      output.textContent += cleanOutput(event.chunk);
      if (isAtBottom) output.scrollTop = output.scrollHeight;
    }
  } else if (event.type === "terminal-removed") {
    dev.terminals.delete(event.id);
    if (dev.activeId === event.id) dev.activeId = [...dev.terminals.keys()].at(-1) ?? null;
    if (dev.open) renderTerminals();
  }
};

// ── Contexto (knowledge canvas) ─────────────────────────────────────────────

const knowledgeCanvas = createKnowledgeCanvas({ root: byId("knowledge"), api, escapeHtml, renderMarkdown });
let knowledgePickerReady = false;
const showKnowledge = () => {
  const select = byId("knowledge-workspace");
  fillSelect(select, state.workspaces.map((workspace) => ({ id: workspace.id, label: workspace.name })), state.workspaceId ?? state.workspaces[0]?.id);
  if (!knowledgePickerReady) {
    knowledgePickerReady = true;
    enhanceSelect(select, { title: "Workspace" });
    select.addEventListener("change", () => knowledgeCanvas.show(select.value));
  }
  if (select.value) knowledgeCanvas.show(select.value);
};

// ── Panel de trabajo ────────────────────────────────────────────────────────

const workPanel = { periodDays: 1, recent: [] };
const PANEL_STATES = {
  approval: { label: "Permiso", color: "#f5a524", mochi: "approval" },
  question: { label: "Pregunta", color: "#22d3ee", mochi: "question" },
  working: { label: "Trabajando", color: "#3b9eff", mochi: "working" },
  finished: { label: "Listo", color: "#34d399", mochi: "finished" },
  error: { label: "Error", color: "#f4505e", mochi: "error" },
  idle: { label: "Detenido", color: "#8a8f98", mochi: "idle" },
};
const modelLabel = (modelId) => state.config?.models.find((model) => model.id === modelId)?.label ?? modelId ?? "—";
const formatDuration = (milliseconds) => {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  return seconds < 60 ? `0:${String(seconds).padStart(2, "0")}` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const loadWorkPanel = async () => {
  const since = Date.now() - workPanel.periodDays * 24 * 60 * 60 * 1000;
  const data = await api(`/runs?since=${workPanel.periodDays === 1 ? new Date().setHours(0, 0, 0, 0) : since}`).catch(() => ({ recent: [] }));
  workPanel.recent = data.recent ?? [];
  renderWorkPanel();
};

const panelRows = () => {
  const live = [...state.runs.values()].map((run) => {
    const permission = [...state.permissions.values()].find((candidate) => candidate.runId === run.runId);
    const status = permission ? (permission.toolName === "AskUserQuestion" ? "question" : "approval") : "working";
    return { ...run, status, permission, live: true, duration: Date.now() - run.startedAt };
  });
  const order = { approval: 0, question: 1, working: 2 };
  live.sort((first, second) => order[first.status] - order[second.status]);
  const liveIds = new Set(live.map((run) => run.runId));
  const recent = workPanel.recent
    .filter((entry) => !liveIds.has(entry.runId))
    .map((entry) => ({ ...entry, status: entry.state in PANEL_STATES ? entry.state : "idle", duration: entry.endedAt - entry.startedAt }));
  return [...live, ...recent];
};

const renderWorkPanel = () => {
  if (byId("work-panel").hidden) return;
  const rows = panelRows();
  const count = (status) => rows.filter((row) => row.status === status).length;
  const working = rows.filter((row) => row.status === "working");
  const stats = [
    ["En curso", working.length, "#3b9eff", [...new Set(working.map((row) => workspaceName(row.workspaceId)))].join(" · ") || "nada corriendo"],
    ["Esperándote", count("approval") + count("question"), "#f5a524", `${count("approval")} permiso · ${count("question")} pregunta`],
    ["Terminados", count("finished"), "#34d399", workPanel.periodDays === 1 ? "hoy" : `últimos ${workPanel.periodDays} días`],
    ["Con error", count("error"), "#f4505e", count("error") ? "revísalos" : "ninguno"],
  ];
  byId("work-stats").innerHTML = stats
    .map(([label, value, color, sub]) => `<div class="work-stat"><div class="work-stat-label"><i style="background: ${color}"></i>${label}</div><div class="work-stat-value">${value}</div><div class="work-stat-sub">${escapeHtml(sub)}</div></div>`)
    .join("");
  byId("work-table").innerHTML =
    `<div class="work-row work-head"><span></span><span>Workspace</span><span>Pedido</span><span>Estado</span><span>Modelo</span><span>Tiempo</span><span>Cambios</span><span></span></div>` +
    (rows.length
      ? rows
          .map((row) => {
            const look = PANEL_STATES[row.status];
            const action =
              row.status === "approval" ? ["Permitir", "allow"] : row.status === "question" ? ["Responder", "open"] : row.status === "working" ? ["Ver", "open"] : row.files ? ["Diff", "diff"] : ["Abrir", "open"];
            return `<div class="work-row" data-run="${row.runId}">
              <canvas class="mochi" data-mochi="${look.mochi}"${mochiAttrs(state.workspaces.find((workspace) => workspace.id === row.workspaceId))} width="64" height="64" style="width: 32px; height: 32px"></canvas>
              <strong>${escapeHtml(workspaceName(row.workspaceId))}</strong>
              <span class="work-title">${escapeHtml(row.title ?? "")}</span>
              <span><span class="work-pill" style="--pill: ${look.color}">${look.label}</span></span>
              <span class="work-muted">${escapeHtml(modelLabel(row.model))}</span>
              <span class="work-mono"${row.live ? ` data-started="${row.startedAt}"` : ""}>${formatDuration(row.duration)}</span>
              <span class="work-mono">${row.files ? `<span class="add">+${row.add}</span> <span class="del">−${row.del}</span>` : "—"}</span>
              <span class="work-actions">${row.live ? '<button type="button" class="work-action is-quiet" data-work-action="stop" title="Detener esta corrida">Detener</button>' : ""}<button type="button" class="work-action${row.status === "approval" ? " is-warn" : ""}" data-work-action="${action[1]}">${action[0]}</button></span>
            </div>`;
          })
          .join("")
      : '<div class="work-empty">Todavía no hay pedidos en este periodo.</div>');
};

byId("period-tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-period]");
  if (!tab) return;
  workPanel.periodDays = Number(tab.dataset.period);
  for (const other of byId("period-tabs").children) other.setAttribute("aria-selected", String(other === tab));
  loadWorkPanel();
});

byId("work-table").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-work-action]");
  if (!button) return;
  const row = panelRows().find((candidate) => candidate.runId === button.closest("[data-run]").dataset.run);
  if (!row) return;
  if (button.dataset.workAction === "stop") {
    await api(`/runs/${row.runId}/stop`, { method: "POST" }).catch(() => {});
    return;
  }
  if (button.dataset.workAction === "allow" && row.permission) {
    await api(`/permissions/${row.permission.id}`, { method: "POST", body: { choice: "allow" } }).catch(() => {});
    return;
  }
  setView("workspaces");
  if (button.dataset.workAction === "diff") await openRunAndDiff(row);
  else await openRunSession(row);
});

// Live: durations tick while the panel is open.
setInterval(() => {
  if (document.body.dataset.view !== "panel") return;
  for (const cell of document.querySelectorAll("#work-table [data-started]")) {
    cell.textContent = formatDuration(Date.now() - Number(cell.dataset.started));
  }
}, 1000);

// ── Workspace settings modal ────────────────────────────────────────────────

const MOCHI_COLORS = [
  ["classic", "Clásico", "linear-gradient(135deg, #ededef, #c4c5ca)"],
  ["workspace", "Del color del workspace", "workspace"],
  ["#bfe3ff", "Celeste", "#bfe3ff"],
  ["#d9c8ff", "Lavanda", "#d9c8ff"],
  ["#ffc9de", "Rosa", "#ffc9de"],
  ["#ffe2b0", "Durazno", "#ffe2b0"],
  ["#c9f2d9", "Menta", "#c9f2d9"],
];
const MOCHI_MOODS = [
  ["", "Normal"],
  ["happy", "Feliz"],
  ["love", "Enamorado"],
  ["wink", "Guiñador"],
  ["annoyed", "Gruñón"],
];
const WORKSPACE_PALETTE = ["#22d3ee", "#3b9eff", "#a78bfa", "#f472b6", "#ff8d97", "#f5a524", "#c6f432", "#34d399"];

const openWorkspaceSettings = (workspaceId) => {
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (!workspace) return;
  const dialog = byId("ws-settings-dialog");
  const groups = [...new Set(state.workspaces.map((candidate) => candidate.group).filter(Boolean))];
  const favicon = faviconFor(workspace.id);
  const useFavicon = workspace.icon !== "letter" && favicon;
  // Variante 3: Mochi big in a header tinted with the workspace color, then cards in a grid — Apariencia and
  // Claude side by side, Lens and Reglas full width.
  dialog.innerHTML = `
    <div class="wss-hero" style="--ws: ${workspace.color}">
      <canvas class="mochi wss-mochi-preview" id="wss-mochi-preview" data-mochi="idle"${mochiAttrs(workspace)} width="220" height="220"></canvas>
      <div class="wss-hero-text">
        <div class="wss-hero-title">
          <span class="wss-badge" id="wss-badge" style="--ws: ${workspace.color}">${useFavicon ? `<img src="${favicon}" alt="">` : escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}</span>
          <label class="visually-hidden" for="wss-name">Nombre</label>
          <input id="wss-name" class="wss-name" value="${escapeHtml(workspace.name)}" autocomplete="off">
        </div>
        <code>${escapeHtml(workspace.displayPath ?? workspace.path)}</code>
        <div class="wss-mochi-moods" role="radiogroup" aria-label="Personalidad">
          ${MOCHI_MOODS.map(([value, label]) => `<button type="button" role="radio" data-wss-mochi-emote="${value}" aria-checked="${(workspace.mochiEmote ?? "") === value}">${label}</button>`).join("")}
        </div>
        <div class="wss-hero-row">
          <div class="wss-mochi-colors" role="radiogroup" aria-label="Color de Mochi">
            ${MOCHI_COLORS.map(([value, label, swatch]) => `<button type="button" role="radio" class="wss-mochi-color" data-wss-mochi-color="${value}" aria-checked="${(workspace.mochiColor ?? "classic") === value}" title="${label}" style="background: ${swatch === "workspace" ? mixWithWhite(workspace.color, 0.45) : swatch}"></button>`).join("")}
          </div>
          <button type="button" class="wss-agent-open" data-open-agent-editor="${workspace.id}">Editar agente</button>
        </div>
      </div>
      <button type="button" class="wss-close" id="wss-close" aria-label="Cerrar"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>
    </div>
    <div class="wss-cards">
      <section class="wss-card">
        <span class="wss-card-title">Apariencia</span>
        <div class="wss-colors">
          ${WORKSPACE_PALETTE.map((color) => `<button type="button" class="wss-swatch" data-wss-color="${color}" style="background: ${color}" aria-pressed="${color === workspace.color}" aria-label="Color ${color}"></button>`).join("")}
          <label class="wss-custom" title="Otro color"><input type="color" id="wss-color" value="${workspace.color}"><span>+</span></label>
        </div>
        <div class="wss-segment" role="radiogroup" aria-label="Ícono">
          <button type="button" role="radio" data-wss-icon="favicon" aria-checked="${workspace.icon !== "letter" && workspace.icon !== "crown"}" ${favicon ? "" : "disabled"}>${favicon ? `<img src="${favicon}" alt="">` : ""}Favicon</button>
          <button type="button" role="radio" data-wss-icon="letter" aria-checked="${workspace.icon === "letter" || (!favicon && workspace.icon !== "crown")}"><span class="wss-letter" style="--ws: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}</span>Letra</button>
          <button type="button" role="radio" data-wss-icon="crown" aria-checked="${workspace.icon === "crown"}"><span class="wss-crown">${CROWN_ICON}</span>Corona</button>
        </div>
        <div class="wss-section">
          <label class="wss-label" for="wss-group">Grupo</label>
          <input id="wss-group" class="wss-input" value="${escapeHtml(workspace.group ?? "")}" list="wss-groups" autocomplete="off">
          <datalist id="wss-groups">${groups.map((group) => `<option value="${escapeHtml(group)}"></option>`).join("")}</datalist>
        </div>
      </section>
      <section class="wss-card">
        <span class="wss-card-title">Claude</span>
        <div class="wss-grid">
          <label class="wss-section select wss-wide"><span class="wss-label">Modelo</span><select data-wss-field="model"></select></label>
          <label class="wss-section select"><span class="wss-label">Esfuerzo</span><select data-wss-field="effort"></select></label>
          <label class="wss-section select"><span class="wss-label">Acceso</span><select data-wss-field="access"></select></label>
        </div>
        <div class="wss-toggle">
          <span><b>Nunca en pausa</b><small>Se queda en «En curso» aunque pase más de una hora sin actividad.</small></span>
          <button type="button" class="switch" role="switch" data-wss-never-pause aria-checked="${workspace.neverPause === true}" aria-label="Nunca en pausa"><i></i></button>
        </div>
      </section>
      <section class="wss-card wss-span">
        <span class="wss-card-title">Lens</span>
        <div class="wss-lens-row">
          <label class="wss-lens-url"><span class="visually-hidden">URL del proyecto</span><svg viewBox="0 0 24 24" width="15" height="15"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg><input id="wss-devurl" value="${escapeHtml(workspace.devUrl ?? "")}" placeholder="http://localhost:3000" autocomplete="off" spellcheck="false"></label>
          <button type="button" class="wss-lens-open" id="wss-open-lens"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>Abrir con Lens</button>
        </div>
        <span class="wss-lens-status" id="wss-lens-status"></span>
      </section>
      <section class="wss-card wss-span wss-creds" id="wss-creds">
        <div class="creds-head">
          <span class="mochi-guard" aria-hidden="true"><canvas class="mochi" data-mochi="idle"${mochiAttrs(workspace)} width="96" height="96"></canvas><i class="guard-cap"></i><i class="guard-badge"></i></span>
          <div><span class="wss-card-title">Credenciales</span><p class="creds-sub">Mochi las cuida cifradas en esta PC, locales y de producción. Lens las ofrece en los logins de la página.</p></div>
        </div>
        <div class="creds-list" id="wss-creds-list"><p class="creds-empty">Cargando…</p></div>
        <form class="creds-add" id="wss-creds-form" autocomplete="off">
          <input name="label" placeholder="Para qué (Panel, Admin…)" maxlength="60">
          <input name="url" placeholder="${escapeHtml(workspace.devUrl || "http://localhost:3000")}/login" spellcheck="false">
          <input name="username" placeholder="usuario o email" required spellcheck="false">
          <input name="password" type="password" placeholder="contraseña" required autocomplete="new-password">
          <select name="env" aria-label="Entorno"><option value="">Auto</option><option value="local">Local</option><option value="prod">Producción</option></select>
          <button type="submit" class="wss-lens-open">Guardar</button>
        </form>
        <p class="creds-note">Las de producción quedan marcadas y Claude no ve su contraseña: si la necesita, te la pide.</p>
      </section>
      <section class="wss-card wss-span">
        <span class="wss-card-title">Reglas <span class="label-hint">Claude las cumple en cada sesión de este workspace</span></span>
        <div class="rules-editor" id="wss-rules">${rulesEditorMarkup(workspace.rules ?? [])}</div>
      </section>
    </div>
    <div class="wss-foot">
      <button type="button" class="wss-remove" id="wss-remove">Quitar de Lens</button>
      <span class="wss-saved" id="wss-saved">Los cambios se guardan solos</span>
    </div>`;
  const options = {
    model: [state.config.models, "Modelo"],
    effort: [state.config.efforts.map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort })), "Esfuerzo"],
    access: [state.config.access, "Acceso"],
  };
  for (const select of dialog.querySelectorAll("select[data-wss-field]")) {
    const field = select.dataset.wssField;
    fillSelect(select, options[field][0], workspace[field]);
    enhanceSelect(select, pickerFor(field, options[field][1]));
    select.addEventListener("change", () => saveWorkspaceField(workspace, { [field]: select.value }));
  }
  const refreshBadge = () => {
    const preview = byId("wss-mochi-preview");
    if (preview) preview.dataset.mochiColor = mochiColorFor(workspace);
    const tinted = dialog.querySelector('[data-wss-mochi-color="workspace"]');
    if (tinted) tinted.style.background = mixWithWhite(workspace.color, 0.45);
    const badge = byId("wss-badge");
    badge.style.setProperty("--ws", workspace.color);
    const letter = escapeHtml(workspace.name[0]?.toUpperCase() ?? "?");
    badge.innerHTML = workspace.icon === "crown" ? CROWN_ICON : workspace.icon !== "letter" && favicon ? `<img src="${favicon}" alt="">` : letter;
    for (const element of dialog.querySelectorAll(".wss-letter")) {
      element.style.setProperty("--ws", workspace.color);
      element.textContent = workspace.name[0]?.toUpperCase() ?? "?";
    }
  };
  byId("wss-name").addEventListener("input", () => {
    const value = byId("wss-name").value.trim();
    if (!value) return;
    workspace.name = value;
    refreshBadge();
  });
  byId("wss-name").addEventListener("change", () => {
    const value = byId("wss-name").value.trim();
    if (value) saveWorkspaceField(workspace, { name: value });
  });
  wireRulesEditor(byId("wss-rules"), () => saveWorkspaceField(workspace, { rules: readRules(byId("wss-rules")) }));
  // Lens card: the URL, whether the project answers there, and who the toolbar sends to.
  const refreshLensStatus = async () => {
    const status = byId("wss-lens-status");
    if (!status) return;
    const lens = await api(`/workspaces/${workspace.id}/lens`).catch(() => null);
    if (!byId("wss-devurl").value.trim() && lens?.url) byId("wss-devurl").placeholder = lens.url;
    const url = byId("wss-devurl").value.trim() || lens?.url;
    if (!url) {
      status.dataset.state = "none";
      status.textContent = "Pon dónde corre en dev para abrirlo con la toolbar.";
      return;
    }
    status.dataset.state = "checking";
    status.textContent = "Revisando…";
    // no-cors: any answer means the dev server is up; only a network error means it isn't.
    const up = await fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(2500) }).then(() => true, () => false);
    status.dataset.state = up ? "up" : "down";
    status.textContent = up ? `Respondiendo · lo que anotes llega a «${lens?.agentName ?? workspace.name}»` : "No responde: ¿está levantado el servidor de dev?";
  };
  void refreshLensStatus();
  // Credenciales de dev: list (passwords hidden), reveal or copy on demand, add, delete.
  const credsList = byId("wss-creds-list");
  const loadCreds = async () => {
    const entries = await api(`/workspaces/${workspace.id}/credentials`).catch(() => []);
    credsList.innerHTML = entries.length
      ? entries.map((entry) => `<div class="creds-row" data-cred="${escapeHtml(entry.id)}">
          <span class="creds-key"><svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"></circle><path d="m11 12 9-9M17 6l3 3M15 8l2 2"></path></svg></span>
          <div class="creds-text"><b>${escapeHtml(entry.label)}${entry.env === "prod" ? ' <i class="creds-prod">Producción</i>' : ""}</b><span>${escapeHtml(entry.origin.replace(/^https?:\/\//, "") || "sin URL")} · ${escapeHtml(entry.username)}</span></div>
          <code class="creds-pass" data-cred-pass>••••••••</code>
          <span class="creds-who${entry.source === "claude" ? " is-ai" : ""}">${entry.source === "claude" ? "la guardó Claude" : "tú"} · ${escapeHtml(relativeTime(entry.updatedAt))}</span>
          <span class="creds-acts"><button type="button" data-cred-reveal title="Ver" aria-label="Ver contraseña"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg></button><button type="button" data-cred-copy title="Copiar contraseña" aria-label="Copiar contraseña"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="3"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path></svg></button><button type="button" data-cred-delete title="Borrar" aria-label="Borrar login"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path></svg></button></span>
        </div>`).join("")
      : '<p class="creds-empty">Todavía no hay logins. Agrega uno abajo o pídele a Claude que guarde el que te pase.</p>';
  };
  void loadCreds();
  credsList.addEventListener("click", async (event) => {
    const row = event.target.closest("[data-cred]");
    if (!row) return;
    const credentialId = row.dataset.cred;
    const reveal = () => api(`/workspaces/${workspace.id}/credentials/${credentialId}/reveal`).then((result) => result.password);
    if (event.target.closest("[data-cred-reveal]")) {
      const pass = row.querySelector("[data-cred-pass]");
      if (pass.dataset.shown) {
        pass.textContent = "••••••••";
        delete pass.dataset.shown;
      } else {
        pass.textContent = await reveal().catch(() => "?");
        pass.dataset.shown = "1";
      }
    } else if (event.target.closest("[data-cred-copy]")) {
      await navigator.clipboard.writeText(await reveal()).catch(() => {});
      notify({ kind: "info", title: "Contraseña copiada" });
    } else if (event.target.closest("[data-cred-delete]")) {
      await api(`/workspaces/${workspace.id}/credentials/${credentialId}`, { method: "DELETE" }).catch(() => {});
      void loadCreds();
    }
  });
  byId("wss-creds-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (!body.url) body.url = workspace.devUrl || "";
    const saved = await api(`/workspaces/${workspace.id}/credentials`, { method: "POST", body }).catch((error) => ({ error: error.message }));
    if (saved.error) return notify({ kind: "error", title: "No guardé el login", body: saved.error });
    form.reset();
    getActiveGuard()?.classList.add("is-happy");
    setTimeout(() => getActiveGuard()?.classList.remove("is-happy"), 1200);
    void loadCreds();
  });
  const getActiveGuard = () => dialog.querySelector(".mochi-guard");
  byId("wss-devurl").addEventListener("change", async () => {
    const value = byId("wss-devurl").value.trim();
    const saved = await api(`/workspaces/${workspace.id}`, { method: "PATCH", body: { devUrl: value } }).catch((error) => ({ error: error.message }));
    if (saved.error) return notify({ kind: "error", title: "No guardé la URL", body: saved.error });
    workspace.devUrl = saved.devUrl;
    void refreshLensStatus();
  });
  byId("wss-open-lens").addEventListener("click", async () => {
    if (byId("wss-devurl").value.trim() !== (workspace.devUrl ?? "")) byId("wss-devurl").dispatchEvent(new Event("change"));
    await new Promise((resolve) => setTimeout(resolve, 150));
    openWithLens(workspace);
  });
  byId("wss-group").addEventListener("change", () => {
    const value = byId("wss-group").value.trim();
    if (value) saveWorkspaceField(workspace, { group: value });
  });
  byId("wss-color").addEventListener("input", () => {
    workspace.color = byId("wss-color").value;
    for (const swatch of dialog.querySelectorAll("[data-wss-color]")) swatch.setAttribute("aria-pressed", "false");
    refreshBadge();
    renderSidebar();
  });
  byId("wss-color").addEventListener("change", () => saveWorkspaceField(workspace, { color: byId("wss-color").value }));
  dialog.onclick = async (event) => {
    if (event.target === dialog || event.target.closest("#wss-close")) return dialog.close();
    const neverPause = event.target.closest("[data-wss-never-pause]");
    if (neverPause) {
      const on = neverPause.getAttribute("aria-checked") !== "true";
      neverPause.setAttribute("aria-checked", String(on));
      return void saveWorkspaceField(workspace, { neverPause: on });
    }
    const swatch = event.target.closest("[data-wss-color]");
    if (swatch) {
      for (const other of dialog.querySelectorAll("[data-wss-color]")) other.setAttribute("aria-pressed", String(other === swatch));
      byId("wss-color").value = swatch.dataset.wssColor;
      saveWorkspaceField(workspace, { color: swatch.dataset.wssColor });
      refreshBadge();
      return;
    }
    const mochiColor = event.target.closest("[data-wss-mochi-color]");
    if (mochiColor) {
      for (const other of dialog.querySelectorAll("[data-wss-mochi-color]")) other.setAttribute("aria-checked", String(other === mochiColor));
      await saveWorkspaceField(workspace, { mochiColor: mochiColor.dataset.wssMochiColor });
      byId("wss-mochi-preview").dataset.mochiColor = mochiColorFor(workspace);
      return;
    }
    const mochiEmote = event.target.closest("[data-wss-mochi-emote]");
    if (mochiEmote) {
      for (const other of dialog.querySelectorAll("[data-wss-mochi-emote]")) other.setAttribute("aria-checked", String(other === mochiEmote));
      byId("wss-mochi-preview").dataset.mochiEmote = mochiEmote.dataset.wssMochiEmote;
      await saveWorkspaceField(workspace, { mochiEmote: mochiEmote.dataset.wssMochiEmote });
      return;
    }
    const icon = event.target.closest("[data-wss-icon]");
    if (icon && !icon.disabled) {
      for (const other of dialog.querySelectorAll("[data-wss-icon]")) other.setAttribute("aria-checked", String(other === icon));
      saveWorkspaceField(workspace, { icon: icon.dataset.wssIcon });
      refreshBadge();
      return;
    }
    if (event.target.closest("#wss-remove")) {
      if (!confirm(`¿Quitar "${workspace.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
      await api(`/workspaces/${workspace.id}`, { method: "DELETE" }).catch(() => {});
      state.workspaces = state.workspaces.filter((candidate) => candidate !== workspace);
      if (state.workspaceId === workspace.id) state.workspaceId = null;
      dialog.close();
      renderAll();
    }
  };
  dialog.showModal();
};

// Saves one field and repaints what shows it; a little "Guardado" confirms it.
const saveWorkspaceField = async (workspace, changes) => {
  Object.assign(workspace, changes);
  renderSidebar();
  if (workspace.id === state.workspaceId) {
    for (const [field, value] of Object.entries(changes)) if (["model", "effort", "access"].includes(field)) byId(field).value = value;
    renderThread();
  }
  await api(`/workspaces/${workspace.id}`, { method: "PATCH", body: changes }).catch(() => {});
  const saved = byId("wss-saved");
  if (saved) {
    saved.textContent = "Guardado";
    saved.dataset.flash = "true";
    clearTimeout(saved.timer);
    saved.timer = setTimeout(() => {
      saved.textContent = "Los cambios se guardan solos";
      saved.dataset.flash = "false";
    }, 1400);
  }
};

// ── Rail + settings ─────────────────────────────────────────────────────────

// ── Board: a workspace's requests by stage. Pending → Working sends a card to Claude; To review → Done marks it
// reviewed. Cards drag between columns, and each has its own button for the same move. ──
const BOARD_COLUMNS = [
  { id: "pending", state: "pendiente", label: "Pendiente", hint: "Por hacer" },
  { id: "working", state: "trabajando", label: "Trabajando", hint: "Claude en eso ahora" },
  { id: "review", state: "revisar", label: "Para revisar", hint: "Terminó; míralo y márcalo" },
  { id: "done", state: "listo", label: "Listo", hint: "Revisado" },
];
const STATE_TO_COLUMN = Object.fromEntries(BOARD_COLUMNS.map((column) => [column.state, column.id]));
const BOARD_MOVES = { "annotation:working": true, "issue:working": true };
// The "Gestor de pedidos": the face on the cards Claude wrote and on its tool calls in the thread.
const KEEPER = { name: "Gestor de pedidos", avatar: { shape: "pocket", emotion: "focused", color: "orange" } };
let boardData = null;
let boardPedidos = [];
let boardReloadTimer = 0;
const scheduleBoardReload = () => {
  clearTimeout(boardReloadTimer);
  boardReloadTimer = setTimeout(() => void loadBoard(), 400);
};
const loadBoard = async () => {
  const workspace = currentWorkspace();
  byId("board-title").textContent = workspace ? `Pedidos · ${workspace.name}` : "Pedidos";
  if (!workspace) {
    byId("board-columns").innerHTML = '<p class="gh-none">Elige un workspace en la barra para ver sus pedidos.</p>';
    return;
  }
  const [board, pedidos] = await Promise.all([api(`/workspaces/${workspace.id}/board`).catch(() => null), api(`/workspaces/${workspace.id}/pedidos`).catch(() => [])]);
  boardData = board;
  boardPedidos = pedidos;
  renderBoard();
};
// How a pending pedido of yours reaches Claude: its own choice, or what the board's switches say.
const pedidoDelivery = (pedido) => pedido.delivery ?? (currentWorkspace()?.boardAuto === false ? "hold" : currentWorkspace()?.boardQueue === true ? "queue" : "now");
// While Claude works: "Poner en cola" (after the current one) or "Ahora" (next step). Idle: "Mandar a Claude".
const pendingPedidoActions = (card) => {
  if (card.source !== "tu") return '<button type="button" class="board-action" data-pedido-send>Mandar a Claude</button>';
  if (!runsOfWorkspace(state.workspaceId).length) return '<button type="button" class="board-action" data-pedido-send>Mandar a Claude</button>';
  if (card.deliveredTo?.length) return "";
  const mode = pedidoDelivery(card);
  if (mode === "queue") return '<button type="button" class="board-action is-quiet" data-pedido-deliver="now">Ahora</button><button type="button" class="board-action is-quiet" data-pedido-deliver="hold">Sacar de la cola</button>';
  if (mode === "now") return '<button type="button" class="board-action is-quiet" data-pedido-deliver="queue">Mejor en cola</button>';
  return '<button type="button" class="board-action is-quiet" data-pedido-deliver="now">Ahora</button><button type="button" class="board-action" data-pedido-deliver="queue">Poner en cola</button>';
};
const boardCardMarkup = (card, column) => {
  const isPedido = card.kind === "pedido";
  const dataset = `data-board-kind="${card.kind}" data-board-id="${escapeHtml(String(card.id))}"`;
  const by = isPedido
    ? card.source === "claude"
      ? `<span class="board-by" title="${KEEPER.name}">${avatarCanvas(KEEPER.avatar, 18)}<span>Lo anotó Claude</span></span>`
      : '<span class="board-by"><span class="board-you">Tú</span><span>Lo anotaste tú</span></span>'
    : `<span class="board-by"><span class="board-source" data-kind="${card.kind}">${card.kind === "issue" ? "Issue" : "Anotación"}</span></span>`;
  const actions = isPedido
    ? column === "pending"
      ? pendingPedidoActions(card)
      : column === "review"
        ? `${card.runId ? '<button type="button" class="board-action is-quiet" data-pedido-open>Ver</button>' : ""}<button type="button" class="board-action is-quiet" data-pedido-ship title="Claude hace el commit y, si el repo usa PRs, abre uno; pide permiso antes de subir">Commit y PR</button><button type="button" class="board-action" data-pedido-state="listo">Listo</button>`
        : column === "done"
          ? '<button type="button" class="board-action is-quiet" data-pedido-state="pendiente">Reabrir</button>'
          : card.runId ? '<button type="button" class="board-action is-quiet" data-pedido-open>Ver</button>' : ""
    : column === "pending" ? '<button type="button" class="board-action" data-board-move="working">Mandar a Claude</button>' : "";
  const working = runsOfWorkspace(state.workspaceId).length > 0;
  const queued = isPedido && column === "pending" && card.source === "tu" && !card.deliveredTo?.length
    ? card.queuePosition
      ? `<span class="board-flag is-queue">${card.queuePosition === 1 ? "Sigue en la cola" : `${card.queuePosition}º en la cola`}</span>`
      : working && pedidoDelivery(card) === "now" ? '<span class="board-flag">Le llega en el próximo paso</span>' : ""
    : "";
  const delivered = queued || (isPedido && column === "pending" && card.source === "tu" && card.deliveredTo?.length ? '<span class="board-flag">Claude ya lo vio</span>' : "");
  return `<article class="board-card${column === "working" ? " is-working" : ""}" draggable="${isPedido || column === "pending"}" ${dataset} data-board-column="${column}">
    <div class="board-card-top">${isPedido && card.number ? `<span class="board-num">#${card.number}</span>` : ""}${by}<span class="board-when">${relativeTime(card.updatedAt ?? card.createdAt ?? Date.now())}</span>${isPedido ? `<button type="button" class="board-delete" data-pedido-delete aria-label="Borrar pedido" title="Borrar"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>` : card.kind === "annotation" && column === "pending" ? `<button type="button" class="board-delete" data-board-delete aria-label="Borrar anotación" title="Borrar"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>` : ""}</div>
    <p class="board-card-title">${column === "working" ? `<span class="pixels" aria-hidden="true">${"<i></i>".repeat(9)}</span>` : ""}${escapeHtml(card.title)}</p>
    ${card.detail ? `<p class="board-card-detail">${escapeHtml(card.detail)}</p>` : ""}
    ${card.note ? `<p class="board-card-note"><b>Claude:</b> ${escapeHtml(card.note)}</p>` : ""}
    ${card.meta ? `<span class="board-meta">${escapeHtml(card.meta)}</span>` : ""}
    ${delivered || actions ? `<div class="board-actions">${delivered}<span class="spacer"></span>${actions}</div>` : ""}
  </article>`;
};
// Pilas (variante 1): cards dropped on each other become one stacked card with a count; it opens to show and take
// out each one, and goes to Claude as a single pedido. It can be split again or deleted with everything inside.
const openStacks = new Set();
const stackMarkup = (stack, members) => {
  const isOpen = openStacks.has(stack.id);
  const newest = Math.max(...members.map((card) => card.updatedAt ?? card.createdAt ?? 0));
  const kinds = [...new Set(members.map((card) => (card.kind === "pedido" ? "Pedidos" : card.kind === "issue" ? "Issues" : "Anotaciones")))].join(" y ");
  return `<article class="board-card board-stack${isOpen ? " is-open" : ""}" data-board-kind="stack" data-board-id="${escapeHtml(stack.id)}" data-board-column="pending" draggable="false">
    <div class="board-card-top"><span class="board-by"><span class="board-source" data-kind="stack">Pila · ${escapeHtml(kinds)}</span></span><span class="board-when">${relativeTime(newest || Date.now())}</span><button type="button" class="board-delete" data-stack-delete aria-label="Borrar la pila y sus tarjetas" title="Borrar la pila"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M18 6 6 18M6 6l12 12"></path></svg></button></div>
    <p class="board-card-title">${escapeHtml(members[0].title)}${members.length > 1 ? ` <span class="board-stack-more">+${members.length - 1}</span>` : ""}</p>
    ${isOpen
      ? `<div class="board-stack-items">${members.map((card) => `<div class="board-stack-item" data-stack-item-kind="${card.kind}" data-stack-item-id="${escapeHtml(String(card.id))}"><i></i><span>${escapeHtml(card.title)}</span><button type="button" data-stack-remove title="Sacar de la pila" aria-label="Sacar de la pila"><svg viewBox="0 0 24 24" width="11" height="11"><path d="M18 6 6 18M6 6l12 12"></path></svg></button></div>`).join("")}</div>`
      : `<span class="board-meta">${escapeHtml(members.slice(1, 3).map((card) => card.title).join(" · "))}${members.length > 3 ? " …" : ""}</span>`}
    <div class="board-actions"><span class="board-stack-count">${members.length}</span><button type="button" class="board-action is-quiet" data-stack-toggle>${isOpen ? "Cerrar" : "Ver"}</button><button type="button" class="board-action is-quiet" data-stack-dissolve>Separar</button><span class="spacer"></span><button type="button" class="board-action" data-stack-send>Mandar la pila</button></div>
  </article>`;
};
const groupStacks = (pending) => {
  const stacks = boardData?.stacks ?? [];
  const keyOf = (card) => `${card.kind}:${card.id}`;
  const byKey = new Map(pending.map((card) => [keyOf(card), card]));
  const used = new Set();
  const groups = [];
  for (const stack of stacks) {
    const members = stack.items.map((item) => byKey.get(`${item.kind}:${item.id}`)).filter(Boolean);
    if (members.length < 2) continue;
    for (const member of members) used.add(keyOf(member));
    groups.push({ stack, members, sortAt: Math.max(...members.map((card) => card.updatedAt ?? card.createdAt ?? 0)) });
  }
  return { rest: pending.filter((card) => !used.has(keyOf(card))), groups };
};

const renderBoard = () => {
  const columns = Object.fromEntries(BOARD_COLUMNS.map((column) => [column.id, []]));
  for (const pedido of boardPedidos) columns[STATE_TO_COLUMN[pedido.state] ?? "pending"].push({ ...pedido, kind: "pedido" });
  for (const card of boardData?.pending ?? []) if (card.kind !== "run") columns.pending.push(card);
  for (const list of Object.values(columns)) list.sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0));
  // In queue mode Pendiente reads in the order Claude will take them, each with its place.
  {
    const mine = columns.pending.filter((card) => card.kind === "pedido" && card.source === "tu" && !card.deliveredTo?.length && pedidoDelivery(card) === "queue").sort((a, b) => a.createdAt - b.createdAt);
    mine.forEach((card, index) => (card.queuePosition = index + 1));
    columns.pending = [...mine, ...columns.pending.filter((card) => !mine.includes(card))];
  }
  const working = runsOfWorkspace(state.workspaceId).length;
  const auto = currentWorkspace()?.boardAuto !== false;
  byId("board-auto").setAttribute("aria-checked", String(auto));
  const queue = currentWorkspace()?.boardQueue === true;
  byId("board-queue").setAttribute("aria-checked", String(queue));
  byId("board-queue").closest("label").classList.toggle("is-disabled", !auto);
  byId("board-keeper").classList.toggle("is-off", !auto);
  morphInto(byId("board-keeper"), `${avatarCanvas(KEEPER.avatar, 22, working && auto ? 'class="is-working"' : "")}<span><b>${KEEPER.name}</b>${!auto ? "Apagado: el tablero es manual, tú mandas cada pedido" : queue ? (working ? "En cola: toma el siguiente cuando termina el actual" : "En cola: manda el primero y sigue solo, de a uno") : working ? "Claude está trabajando: lo que anotes le llega en el próximo paso" : "Anota cada pedido y lo mueve de columna"}</span>`);
  // Patched in place: a reload that changes one card leaves the rest (and their animations) alone.
  morphInto(byId("board-columns"), BOARD_COLUMNS.map(
    (column) => `<section class="board-column" data-board-drop="${column.id}" data-column="${column.id}">
      <header><span class="board-dot" data-column="${column.id}"></span><strong>${column.label}</strong><span class="board-count">${columns[column.id].length}</span></header>
      <p class="board-hint">${column.hint}</p>
      <div class="board-cards">${(column.id === "pending" ? pendingWithStacks(columns.pending) : columns[column.id].map((card) => boardCardMarkup(card, column.id)).join("")) || boardEmptyMarkup(column.id)}</div>
    </section>`,
  ).join(""));
  paintAgentAvatars(byId("board"));
};
const pendingWithStacks = (pending) => {
  const { rest, groups } = groupStacks(pending);
  const entries = [...groups.map((group) => ({ at: group.sortAt, html: stackMarkup(group.stack, group.members) })), ...rest.map((card) => ({ at: card.queuePosition ? Infinity - card.queuePosition : card.updatedAt ?? card.createdAt ?? 0, html: boardCardMarkup(card, "pending") }))];
  return entries.sort((first, second) => second.at - first.at).map((entry) => entry.html).join("");
};
// Each empty column keeps its shape: a faded card where the next one will land.
const boardEmptyMarkup = (column) =>
  `<div class="board-empty"><div class="board-ghost"><i></i><i></i></div><span>${{ pending: "Anota arriba lo que haya que hacer.", working: "Nada en marcha.", review: "Nada para revisar.", done: "Todavía nada listo." }[column]}</span></div>`;
const moveBoardCard = async (card, to) => {
  const workspace = currentWorkspace();
  const kind = card.dataset.boardKind;
  if (!workspace) return;
  if (kind === "pedido") {
    const column = BOARD_COLUMNS.find((candidate) => candidate.id === to);
    if (to === "working") return sendPedido(card);
    card.classList.add("is-moving");
    await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}`, { method: "PATCH", body: { state: column.state } }).catch(() => {});
    return loadBoard();
  }
  if (!BOARD_MOVES[`${kind}:${to}`]) return;
  card.classList.add("is-moving");
  const result = await api(`/workspaces/${workspace.id}/board/move`, { method: "POST", body: { kind, id: card.dataset.boardId, to } }).catch((error) => ({ error: error.message }));
  if (result.error) notify({ kind: "error", title: "No se pudo mover", body: result.error });
  else if (result.queued) notify({ kind: "info", title: "Quedó en cola", body: "El workspace está trabajando; lo toma al terminar." });
  else if (result.runId) state.runs.set(result.runId, result);
  await loadBoard();
};
const sendPedido = async (card) => {
  const workspace = currentWorkspace();
  card.classList.add("is-moving");
  const result = await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}/send`, { method: "POST" }).catch((error) => ({ error: error.message }));
  if (result.error) notify({ kind: "error", title: "No se pudo mandar", body: result.error });
  else if (result.queued) notify({ kind: "info", title: "Claude ya está trabajando", body: "Le llega en su próximo paso y te avisa en el hilo." });
  else if (result.busy) notify({ kind: "info", title: "Claude está ocupado", body: "Con el tablero manual, mándalo cuando termine lo que está haciendo." });
  else if (result.runId) state.runs.set(result.runId, result);
  await loadBoard();
};
byId("board-auto").addEventListener("click", async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  workspace.boardAuto = workspace.boardAuto === false;
  renderBoard();
  await api(`/workspaces/${workspace.id}`, { method: "PATCH", body: { boardAuto: workspace.boardAuto } }).catch(() => {});
});
byId("board-queue").addEventListener("click", async () => {
  const workspace = currentWorkspace();
  if (!workspace || workspace.boardAuto === false) return;
  workspace.boardQueue = workspace.boardQueue !== true;
  renderBoard();
  await api(`/workspaces/${workspace.id}`, { method: "PATCH", body: { boardQueue: workspace.boardQueue } }).catch(() => {});
});
byId("board-compose").addEventListener("submit", async (event) => {
  event.preventDefault();
  const workspace = currentWorkspace();
  const title = byId("board-new-title").value.trim();
  if (!workspace || !title) return byId("board-new-title").focus();
  const detail = byId("board-new-detail").value.trim();
  byId("board-new-title").value = "";
  byId("board-new-detail").value = "";
  const pedido = await api(`/workspaces/${workspace.id}/pedidos`, { method: "POST", body: { title, detail } }).catch((error) => ({ error: error.message }));
  if (pedido.error) return notify({ kind: "error", title: "No se pudo anotar", body: pedido.error });
  if (pedido.deliverLive && workspace.boardAuto !== false) notify({ kind: "info", title: "Pedido anotado", body: "Claude está trabajando: le llega en su próximo paso." });
  byId("board-new-title").focus();
  await loadBoard();
});
byId("board-columns").addEventListener("click", async (event) => {
  const card = event.target.closest(".board-card");
  if (!card) return;
  const workspace = currentWorkspace();
  if (card.dataset.boardKind === "stack") {
    const stackId = card.dataset.boardId;
    const base = `/workspaces/${workspace.id}/board/stack/${stackId}`;
    if (event.target.closest("[data-stack-toggle]")) {
      if (openStacks.has(stackId)) openStacks.delete(stackId);
      else openStacks.add(stackId);
      return renderBoard();
    }
    const remove = event.target.closest("[data-stack-remove]");
    if (remove) {
      const item = remove.closest("[data-stack-item-id]");
      await api(`${base}/remove`, { method: "POST", body: { kind: item.dataset.stackItemKind, id: item.dataset.stackItemId } }).catch(() => {});
      return void loadBoard();
    }
    if (event.target.closest("[data-stack-dissolve]")) {
      await api(base, { method: "DELETE" }).catch(() => {});
      return void loadBoard();
    }
    if (event.target.closest("[data-stack-delete]")) {
      const count = card.querySelector(".board-stack-count")?.textContent ?? "";
      if (!confirm(`¿Borrar la pila y sus ${count} tarjetas? Las anotaciones y pedidos de adentro se borran.`)) return;
      card.classList.add("is-leaving");
      await api(`${base}?cards=1`, { method: "DELETE" }).catch(() => {});
      return void loadBoard();
    }
    if (event.target.closest("[data-stack-send]")) {
      card.classList.add("is-moving");
      const result = await api(`${base}/send`, { method: "POST", body: {} }).catch((error) => ({ error: error.message }));
      if (result.error) notify({ kind: "error", title: "No se pudo mandar la pila", body: result.error });
      else if (result.queued) notify({ kind: "info", title: "Pila mandada", body: `Quedó como pedido #${result.pedido?.number}: Claude la toma en su próximo paso.` });
      else if (result.runId) state.runs.set(result.runId, result);
      return void loadBoard();
    }
    return;
  }
  if (event.target.closest("[data-board-delete]")) {
    card.classList.add("is-leaving");
    const result = await api(`/workspaces/${workspace.id}/board/delete`, { method: "POST", body: { kind: card.dataset.boardKind, id: card.dataset.boardId } }).catch((error) => ({ error: error.message }));
    if (result.error) notify({ kind: "error", title: "No se pudo borrar", body: result.error });
    return void loadBoard();
  }
  const move = event.target.closest("[data-board-move]");
  if (move) return void moveBoardCard(card, move.dataset.boardMove);
  if (event.target.closest("[data-pedido-send]")) return void sendPedido(card);
  if (event.target.closest("[data-pedido-ship]")) {
    card.classList.add("is-moving");
    const result = await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}/ship`, { method: "POST" }).catch((error) => ({ error: error.message }));
    if (result.error) notify({ kind: "error", title: "No se pudo mandar", body: result.error });
    else {
      if (result.runId) state.runs.set(result.runId, result);
      notify({ kind: "info", title: "Claude prepara el commit", body: "Te pide permiso antes de subir nada. Lo ves en el hilo." });
    }
    return void loadBoard();
  }
  const deliver = event.target.closest("[data-pedido-deliver]");
  if (deliver) {
    card.classList.add("is-moving");
    await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}`, { method: "PATCH", body: { delivery: deliver.dataset.pedidoDeliver } }).catch(() => {});
    return void loadBoard();
  }
  const nextState = event.target.closest("[data-pedido-state]");
  if (nextState) {
    card.classList.add("is-moving");
    await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}`, { method: "PATCH", body: { state: nextState.dataset.pedidoState } }).catch(() => {});
    return void loadBoard();
  }
  if (event.target.closest("[data-pedido-delete]")) {
    card.classList.add("is-leaving");
    await api(`/workspaces/${workspace.id}/pedidos/${card.dataset.boardId}`, { method: "DELETE" }).catch(() => {});
    return void loadBoard();
  }
  if (event.target.closest("[data-pedido-open]")) {
    const pedido = boardPedidos.find((candidate) => candidate.id === card.dataset.boardId);
    const run = [...state.runs.values(), ...state.finishedRuns.values()].find((candidate) => (candidate.runId ?? candidate.id) === pedido?.runId);
    setView("workspaces");
    if (run?.sessionId) void openSession(run.sessionId);
  }
});
byId("board-columns").addEventListener("dragstart", (event) => {
  const card = event.target.closest(".board-card");
  if (!card) return;
  event.dataTransfer.setData("text/plain", `${card.dataset.boardKind}:${card.dataset.boardId}`);
  event.dataTransfer.effectAllowed = "move";
  card.classList.add("is-dragging");
});
byId("board-columns").addEventListener("dragend", (event) => event.target.closest(".board-card")?.classList.remove("is-dragging"));
// Dropping a pending card on another pending card (or a stack) stacks them.
const stackTargetOf = (event, dragging) => {
  const target = event.target.closest(".board-card");
  if (!target || target === dragging || target.dataset.boardColumn !== "pending" || dragging.dataset.boardColumn !== "pending") return null;
  return target;
};
byId("board-columns").addEventListener("dragover", (event) => {
  const dragging = byId("board-columns").querySelector(".is-dragging");
  const stackTarget = dragging && stackTargetOf(event, dragging);
  for (const element of byId("board-columns").querySelectorAll(".is-stack-target")) if (element !== stackTarget) element.classList.remove("is-stack-target");
  if (stackTarget) {
    event.preventDefault();
    stackTarget.classList.add("is-stack-target");
    return;
  }
  const column = event.target.closest("[data-board-drop]");
  if (!column || !dragging) return;
  if (dragging.dataset.boardKind !== "pedido" && !BOARD_MOVES[`${dragging.dataset.boardKind}:${column.dataset.boardDrop}`]) return;
  event.preventDefault();
  column.classList.add("is-over");
});
byId("board-columns").addEventListener("dragleave", (event) => event.target.closest("[data-board-drop]")?.classList.remove("is-over"));
byId("board-columns").addEventListener("drop", (event) => {
  const dragging = byId("board-columns").querySelector(".is-dragging");
  const stackTarget = dragging && stackTargetOf(event, dragging);
  if (stackTarget) {
    event.preventDefault();
    stackTarget.classList.remove("is-stack-target");
    const workspace = currentWorkspace();
    const stack = (boardData?.stacks ?? []).find((candidate) => candidate.id === stackTarget.dataset.boardId);
    const target = stack ? stack.items[0] : { kind: stackTarget.dataset.boardKind, id: stackTarget.dataset.boardId };
    void api(`/workspaces/${workspace.id}/board/stack`, { method: "POST", body: { target, source: { kind: dragging.dataset.boardKind, id: dragging.dataset.boardId } } }).catch(() => {}).then(() => loadBoard());
    return;
  }
  const column = event.target.closest("[data-board-drop]");
  if (!column || !dragging) return;
  event.preventDefault();
  column.classList.remove("is-over");
  void moveBoardCard(dragging, column.dataset.boardDrop);
});
byId("board-refresh").addEventListener("click", () => void loadBoard());


// ── Composer memory (after T3 Code): ArrowUp in an empty composer brings back what you asked before (this session
// first, then recent ones from anywhere); Ctrl+S stashes the draft with its attachments and, on an empty composer,
// brings a stash back. ──
const HISTORY_KEY = "lens-ws-history";
const HISTORY_MAX = 60;
const STASH_KEY = "lens-ws-stash";
const STASH_MAX = 12;
const STASH_IMAGE_MAX = 800_000;
const readStored = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};
const writeStored = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const rememberPrompt = (text) => {
  const clean = String(text ?? "").trim();
  if (!clean) return;
  writeStored(HISTORY_KEY, [clean, ...readStored(HISTORY_KEY).filter((entry) => entry !== clean)].slice(0, HISTORY_MAX));
};
const promptHistory = { index: -1, shown: "", entries: [] };
const historyEntries = () => {
  const items = state.itemsByKey.get(state.viewKey) ?? [];
  const session = items.filter((item) => item.kind === "text" && item.role === "user").map((item) => item.text.trim()).reverse();
  return [...new Set([...session, ...readStored(HISTORY_KEY)])].filter(Boolean);
};
const handleHistoryKey = (event) => {
  if (!["ArrowUp", "ArrowDown"].includes(event.key) || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return false;
  const prompt = byId("prompt");
  const isBrowsing = promptHistory.index >= 0 && prompt.value === promptHistory.shown;
  if (!isBrowsing && prompt.value !== "") return false;
  // Only when the caret is on the first line (up) or the last line (down), so moving inside a long draft still works.
  if (event.key === "ArrowUp" && prompt.value.slice(0, prompt.selectionStart).includes("\n")) return false;
  if (event.key === "ArrowDown" && prompt.value.slice(prompt.selectionEnd).includes("\n")) return false;
  if (!isBrowsing) promptHistory.entries = historyEntries();
  const next = promptHistory.index + (event.key === "ArrowUp" ? 1 : -1);
  if (next >= promptHistory.entries.length) return true;
  event.preventDefault();
  promptHistory.index = next;
  promptHistory.shown = next < 0 ? "" : promptHistory.entries[next];
  prompt.value = promptHistory.shown;
  autosizePrompt();
  prompt.setSelectionRange(prompt.value.length, prompt.value.length);
  return true;
};

const stashBadge = Object.assign(document.createElement("button"), { type: "button", className: "stash-badge", hidden: true });
stashBadge.title = "Borradores guardados (Ctrl+S)";
document.querySelector("#composer .composer-row .spacer")?.before(stashBadge);
const stashMenu = Object.assign(document.createElement("div"), { className: "stash-menu", hidden: true });
stashMenu.setAttribute("role", "menu");
document.querySelector("#composer .composer-box")?.append(stashMenu);
const paintStashBadge = () => {
  const count = readStored(STASH_KEY).length;
  stashBadge.hidden = !count;
  stashBadge.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13"><path d="M5 4h14v16l-7-4-7 4z"></path></svg>${count} borrador${count === 1 ? "" : "es"}`;
};
const restoreStash = (stashId) => {
  const stashes = readStored(STASH_KEY);
  const stash = stashes.find((entry) => entry.id === stashId);
  if (!stash) return;
  writeStored(STASH_KEY, stashes.filter((entry) => entry.id !== stashId));
  const prompt = byId("prompt");
  prompt.value = stash.text;
  state.attachments = stash.attachments.map((attachment) => ({ ...attachment, id: crypto.randomUUID() }));
  renderAttachments();
  autosizePrompt();
  prompt.focus();
  stashMenu.hidden = true;
  paintStashBadge();
};
const openStashMenu = () => {
  const stashes = readStored(STASH_KEY);
  if (!stashes.length) return;
  stashMenu.innerHTML = `<div class="stash-menu-head">Borradores guardados</div>${stashes
    .map((stash) => {
      const workspace = state.workspaces.find((candidate) => candidate.id === stash.workspaceId);
      const preview = stash.text.replace(/\s+/g, " ").slice(0, 80) || `${stash.attachments.length} adjunto${stash.attachments.length === 1 ? "" : "s"}`;
      return `<div class="stash-row" role="menuitem"><button type="button" class="stash-open" data-stash-open="${stash.id}"><b>${escapeHtml(preview)}</b><small>${escapeHtml(workspace?.name ?? "")} · ${formatWhen(stash.at)}${stash.attachments.length ? ` · ${stash.attachments.length} adjunto${stash.attachments.length === 1 ? "" : "s"}` : ""}</small></button><button type="button" class="stash-delete" data-stash-delete="${stash.id}" aria-label="Borrar borrador">×</button></div>`;
    })
    .join("")}`;
  stashMenu.hidden = false;
};
const stashDraft = () => {
  const prompt = byId("prompt");
  const text = prompt.value;
  const attachments = state.attachments
    .filter((attachment) => attachment.status === "ready" && (!attachment.data || attachment.data.length < STASH_IMAGE_MAX))
    .map(({ url, ...attachment }) => attachment);
  if (!text.trim() && !attachments.length) {
    const stashes = readStored(STASH_KEY);
    if (stashes.length === 1) restoreStash(stashes[0].id);
    else openStashMenu();
    return;
  }
  writeStored(STASH_KEY, [{ id: crypto.randomUUID(), text, attachments, workspaceId: state.workspaceId, at: Date.now() }, ...readStored(STASH_KEY)].slice(0, STASH_MAX));
  prompt.value = "";
  state.attachments = [];
  renderAttachments();
  autosizePrompt();
  paintStashBadge();
  notify({ kind: "info", title: "Borrador guardado", body: "Ctrl+S con el composer vacío lo trae de vuelta." });
};
stashBadge.addEventListener("click", () => (stashMenu.hidden ? openStashMenu() : (stashMenu.hidden = true)));
stashMenu.addEventListener("click", (event) => {
  const open = event.target.closest("[data-stash-open]");
  if (open) return restoreStash(open.dataset.stashOpen);
  const remove = event.target.closest("[data-stash-delete]");
  if (!remove) return;
  writeStored(STASH_KEY, readStored(STASH_KEY).filter((entry) => entry.id !== remove.dataset.stashDelete));
  paintStashBadge();
  if (readStored(STASH_KEY).length) openStashMenu();
  else stashMenu.hidden = true;
});
document.addEventListener("click", (event) => {
  if (!stashMenu.hidden && !event.target.closest(".stash-menu, .stash-badge")) stashMenu.hidden = true;
});
paintStashBadge();
byId("pref-sounds")?.addEventListener("click", () => {
  setAppearance("sounds", appearance.sounds === "off" ? "on" : "off");
  byId("pref-sounds").setAttribute("aria-checked", String(appearance.sounds !== "off"));
  renderSoundSettings();
  playCue("finished", { force: true });
});
for (const option of document.querySelectorAll("[data-unread-mode]")) {
  option.setAttribute("aria-pressed", String(option.dataset.unreadMode === unreadMode()));
  option.addEventListener("click", () => {
    setAppearance("unreadMode", option.dataset.unreadMode);
    for (const other of document.querySelectorAll("[data-unread-mode]")) other.setAttribute("aria-pressed", String(other.dataset.unreadMode === unreadMode()));
    renderSidebar();
  });
}
byId("pref-sessionTabs")?.addEventListener("click", () => {
  setAppearance("sessionTabs", appearance.sessionTabs === "on" ? "off" : "on");
  byId("pref-sessionTabs").setAttribute("aria-checked", String(appearance.sessionTabs === "on"));
});
byId("pref-desktopNotify")?.addEventListener("click", async () => {
  const turningOn = appearance.desktopNotify !== "on";
  if (turningOn && "Notification" in window && Notification.permission !== "granted") {
    const answer = await Notification.requestPermission().catch(() => "denied");
    if (answer !== "granted") return notify({ kind: "error", title: "El navegador no dio permiso", body: "Actívalo en los permisos del sitio para recibir avisos del escritorio." });
  }
  setAppearance("desktopNotify", turningOn ? "on" : "off");
  setNotificationPreferences({ desktop: turningOn });
  byId("pref-desktopNotify").setAttribute("aria-checked", String(turningOn));
  if (turningOn) new Notification("Avisos del sistema activados", { body: "Te aviso cuando algo termine o te necesite y no estés mirando." });
});
// Where Mochi lives: in the middle of the header, or as a bubble in the chat's bottom-right corner, just above the
// composer, growing up and to the left into its card. The island element moves between the two hosts as is.
const islandHome = { parent: byId("island").parentElement, next: byId("island").nextSibling };
const islandDock = Object.assign(document.createElement("div"), { className: "island-dock" });
document.querySelector(".main")?.append(islandDock);
const islandGlobe = Object.assign(document.createElement("div"), { className: "island-globe", id: "island-globe", inert: true });
islandGlobe.innerHTML = `<button type="button" class="island-globe-open"><strong class="island-globe-title"><i aria-hidden="true"></i><span id="island-globe-title"></span></strong><span class="island-globe-activity" id="island-globe-activity"></span><span class="visually-hidden">. Abrir el detalle</span></button><div class="island-globe-actions" id="island-globe-actions" hidden></div>`;
islandDock.append(islandGlobe);
islandGlobe.addEventListener("click", (event) => {
  const permissionButton = event.target.closest("[data-globe-permission]");
  if (permissionButton) {
    for (const button of permissionButton.parentElement.querySelectorAll("button")) button.disabled = true;
    api(`/permissions/${permissionButton.dataset.globePermission}`, { method: "POST", body: { choice: permissionButton.dataset.choice } })
      .catch(() => notify({ kind: "error", title: "No se pudo responder el permiso", body: "Vuelve a intentarlo o ábrelo en su sesión." }))
      .finally(() => {
        for (const button of permissionButton.parentElement?.querySelectorAll("button") ?? []) button.disabled = false;
      });
    return;
  }
  const openButton = event.target.closest("[data-globe-open-run]");
  if (openButton) {
    const permission = state.permissions.get(openButton.dataset.globeOpenRun);
    const run = permission && (state.runs.get(permission.runId) ?? { runId: permission.runId, workspaceId: permission.workspaceId, sessionId: permission.sessionId });
    if (run) openRunSession(run);
    return;
  }
  const water = event.target.closest("[data-globe-water]");
  if (water) return water.dataset.globeWater === "drank" ? ocio.drank() : ocio.snooze();
  const music = event.target.closest("[data-globe-music]");
  if (music) return ocio[music.dataset.globeMusic]();
  islandMotion.setExpanded(true);
});
const placeIsland = () => {
  const island = byId("island");
  const toCorner = appearance.islandPlace === "corner";
  if (toCorner && island.parentElement !== islandDock) islandDock.append(island);
  else if (!toCorner && island.parentElement !== islandHome.parent) islandHome.parent.insertBefore(island, islandHome.next);
  for (const option of document.querySelectorAll("[data-island-place]")) option.setAttribute("aria-checked", String(option.dataset.islandPlace === (toCorner ? "corner" : "header")));
  for (const option of document.querySelectorAll("[data-island-size]")) option.setAttribute("aria-pressed", String(option.dataset.islandSize === (appearance.islandSize || "m")));
  renderIslandGlobe();
};
// The dock sits right above the composer, whatever its height (notices, queue, a long draft).
if (byId("composer")) {
  new ResizeObserver(() => document.querySelector(".main")?.style.setProperty("--composer-h", `${byId("composer").offsetHeight}px`)).observe(byId("composer"));
}
placeIsland();
document.addEventListener("click", (event) => {
  // Size is a zoom on the whole island (Mochi, text and card), set on <html> as data-pref-island-size.
  const size = event.target.closest("[data-island-size]");
  if (size) {
    setAppearance("islandSize", size.dataset.islandSize);
    placeIsland();
    return renderIsland();
  }
  const option = event.target.closest("[data-island-place]");
  if (!option) return;
  setAppearance("islandPlace", option.dataset.islandPlace);
  placeIsland();
  renderIsland();
});
byId("pref-islandOthers")?.addEventListener("click", () => {
  setAppearance("islandOthers", appearance.islandOthers === "off" ? "on" : "off");
  byId("pref-islandOthers").setAttribute("aria-checked", String(appearance.islandOthers !== "off"));
  renderIsland();
});
byId("pref-minimap")?.addEventListener("click", () => {
  setAppearance("minimap", appearance.minimap === "off" ? "on" : "off");
  byId("pref-minimap").setAttribute("aria-checked", String(appearance.minimap !== "off"));
});
byId("pref-archiveOnMerge")?.addEventListener("click", () => {
  setAppearance("archiveOnMerge", appearance.archiveOnMerge === "off" ? "on" : "off");
  byId("pref-archiveOnMerge").setAttribute("aria-checked", String(appearance.archiveOnMerge !== "off"));
});
byId("pref-autoArchiveDays")?.addEventListener("change", () => {
  setAppearance("autoArchiveDays", Number(byId("pref-autoArchiveDays").value));
  const workspace = currentWorkspace();
  if (workspace) autoArchiveIdle(workspace);
});

// ── Command palette (Ctrl+K, after T3 Code): sessions from every workspace, workspaces, actions and, from two
// letters on, matches inside the conversations themselves. ──
const palette = document.createElement("div");
palette.className = "palette-backdrop";
palette.hidden = true;
palette.innerHTML = `<div class="palette" role="dialog" aria-label="Paleta de comandos">
  <div class="palette-search"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><input class="palette-input" placeholder="Busca sesiones, acciones o algo que dijiste…" autocomplete="off" spellcheck="false" aria-label="Buscar"><kbd>Esc</kbd></div>
  <div class="palette-list" role="listbox"></div>
  <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> moverte</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Ctrl</kbd><kbd>K</kbd> cerrar</span></div>
</div>`;
document.body.append(palette);
const paletteInput = palette.querySelector(".palette-input");
const paletteList = palette.querySelector(".palette-list");
const paletteState = { rows: [], active: 0, sessions: [], sessionsAt: 0, matches: [], matchQuery: "", searchTimer: 0 };
const openSurfaceFromPalette = (surface) => {
  setView("workspaces");
  if (!dev.open) setDevOpen(true);
  setSurface(surface);
};
const PALETTE_ACTIONS = [
  { label: "Nueva sesión", hint: "en este workspace", run: () => { setView("workspaces"); byId("new-session").click(); } },
  { label: "Nuevo workspace", run: () => openWorkspaceDialog() },
  { label: "Tablero", run: () => setView("board") },
  { label: "Panel de trabajo", run: () => setView("panel") },
  { label: "Ajustes", run: () => setView("settings") },
  { label: "Apariencia y texto en vivo", run: () => { setView("settings"); document.querySelector('[data-settings-nav="appearance"]')?.click(); } },
  { label: "Guardar lo aprendido en el CLAUDE.md", run: () => byId("learn-session").click() },
  { label: "Borradores guardados", run: () => openStashMenu() },
  { label: "Editar agente de este workspace", run: () => openAgentEditor(state.workspaceId) },
  { label: "Agentes", hint: "biblioteca", run: () => setView("agents") },
  { label: "Nuevo agente", run: () => { setView("agents"); byId("agents-new").click(); } },
  ...[["browser", "Navegador"], ["terminal", "Terminal"], ["files", "Archivos"], ["diff", "Diff"], ["github", "GitHub"], ["mockups", "Mockups"], ["references", "Referencias"], ["agents", "Agentes"]].map(([surface, label]) => ({ label: `Abrir ${label}`, hint: "panel lateral", run: () => openSurfaceFromPalette(surface) })),
];
const fold = (text) => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const matchesQuery = (text, words) => words.every((word) => fold(text).includes(word));
const loadPaletteSessions = async () => {
  if (Date.now() - paletteState.sessionsAt < 30_000) return;
  const lists = await Promise.all(
    state.workspaces.map((workspace) => api(`/workspaces/${workspace.id}/sessions`).then((sessions) => sessions.map((session) => ({ ...session, workspaceId: workspace.id }))).catch(() => [])),
  );
  paletteState.sessions = lists.flat().sort((first, second) => (second.lastModified ?? 0) - (first.lastModified ?? 0));
  paletteState.sessionsAt = Date.now();
};
const goToSession = async (workspaceId, sessionId, messageId = null) => {
  setView("workspaces");
  if (state.workspaceId !== workspaceId) await openWorkspace(workspaceId);
  await openSession(sessionId);
  if (messageId) await revealMessage(messageId);
};
// Jumps to one message of the open thread (a search hit): loads older turns until it's there, centres it, flashes it.
const revealMessage = async (messageId) => {
  const find = () => byId("messages").querySelector(`[data-user-id^="${CSS.escape(messageId)}"], [data-text-id^="${CSS.escape(messageId)}"]`);
  for (let attempt = 0; attempt < 40 && !find(); attempt += 1) {
    if (!byId("messages").querySelector("[data-load-older]")) break;
    await loadOlderTurns();
  }
  const target = find();
  if (!target) return notify({ kind: "info", title: "No encontré ese mensaje", body: "Puede haber cambiado; te dejé en la sesión." });
  releaseFollow();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.classList.remove("is-found");
  void target.offsetWidth;
  target.classList.add("is-found");
};
const buildPaletteRows = () => {
  const query = paletteInput.value.trim();
  const words = fold(query).split(/\s+/).filter(Boolean);
  const workspaceName = (id) => state.workspaces.find((workspace) => workspace.id === id)?.name ?? "";
  const rows = [];
  const sessions = paletteState.sessions.filter((session) => !words.length || matchesQuery(`${session.title} ${workspaceName(session.workspaceId)}`, words)).slice(0, words.length ? 12 : 8);
  if (sessions.length) rows.push({ group: words.length ? "Sesiones" : "Recientes" }, ...sessions.map((session) => ({ icon: "chat", label: session.title || "Sesión sin título", hint: `${workspaceName(session.workspaceId)} · ${relativeTime(session.lastModified)}`, run: () => goToSession(session.workspaceId, session.sessionId) })));
  const workspaces = state.workspaces.filter((workspace) => words.length && matchesQuery(workspace.name, words));
  if (workspaces.length) rows.push({ group: "Workspaces" }, ...workspaces.map((workspace) => ({ icon: "folder", label: workspace.name, hint: workspace.displayPath ?? workspace.path, run: () => { setView("workspaces"); return openWorkspace(workspace.id); } })));
  const actions = PALETTE_ACTIONS.filter((action) => !words.length || matchesQuery(action.label, words));
  if (actions.length) rows.push({ group: "Acciones" }, ...actions.map((action) => ({ icon: "bolt", ...action })));
  if (paletteState.matches.length && paletteState.matchQuery === query) {
    rows.push({ group: "En las conversaciones" }, ...paletteState.matches.map((match) => {
      const session = paletteState.sessions.find((candidate) => candidate.sessionId === match.sessionId);
      return { icon: match.role === "user" ? "you" : "claude", label: match.snippet, hint: `${session?.title ?? "Sesión"} · ${workspaceName(match.workspaceId)} · ${relativeTime(match.at)}`, run: () => goToSession(match.workspaceId, match.sessionId, match.messageId) };
    }));
  } else if (query.length >= 2) rows.push({ group: "En las conversaciones", pending: true });
  return rows;
};
const PALETTE_ICONS = {
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"></path>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>',
  bolt: '<path d="M13 3 4 14h7l-1 7 9-11h-7Z"></path>',
  you: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  claude: '<path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path>',
};
const renderPalette = () => {
  paletteState.rows = buildPaletteRows();
  const selectable = paletteState.rows.filter((row) => row.run);
  paletteState.active = Math.min(paletteState.active, Math.max(0, selectable.length - 1));
  let selectableIndex = -1;
  paletteList.innerHTML = paletteState.rows.length
    ? paletteState.rows
        .map((row) => {
          if (row.group) return `<div class="palette-group">${escapeHtml(row.group)}${row.pending ? ' <span class="palette-pending">buscando…</span>' : ""}</div>`;
          selectableIndex += 1;
          return `<button type="button" class="palette-row" role="option" data-palette-index="${selectableIndex}" aria-selected="${selectableIndex === paletteState.active}"><svg viewBox="0 0 24 24" width="15" height="15">${PALETTE_ICONS[row.icon] ?? ""}</svg><span class="palette-label">${escapeHtml(row.label)}</span>${row.hint ? `<span class="palette-hint">${escapeHtml(row.hint)}</span>` : ""}</button>`;
        })
        .join("")
    : '<div class="palette-empty">Nada con eso. Prueba otras palabras.</div>';
  paletteList.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
};
const runPaletteRow = (index) => {
  const row = paletteState.rows.filter((candidate) => candidate.run)[index];
  if (!row) return;
  closePalette();
  void row.run();
};
const openPalette = async () => {
  palette.hidden = false;
  paletteInput.value = "";
  paletteState.active = 0;
  paletteState.matches = [];
  renderPalette();
  paletteInput.focus();
  await loadPaletteSessions();
  if (!palette.hidden) renderPalette();
};
const closePalette = () => {
  palette.hidden = true;
  clearTimeout(paletteState.searchTimer);
};
paletteInput.addEventListener("input", () => {
  paletteState.active = 0;
  renderPalette();
  clearTimeout(paletteState.searchTimer);
  const query = paletteInput.value.trim();
  if (query.length < 2) return;
  paletteState.searchTimer = setTimeout(async () => {
    const matches = await api(`/search?q=${encodeURIComponent(query)}`).catch(() => []);
    if (paletteInput.value.trim() !== query) return;
    Object.assign(paletteState, { matches, matchQuery: query });
    renderPalette();
  }, 250);
});
paletteInput.addEventListener("keydown", (event) => {
  const count = paletteState.rows.filter((row) => row.run).length;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!count) return;
    paletteState.active = (paletteState.active + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
    renderPalette();
  } else if (event.key === "Enter") {
    event.preventDefault();
    runPaletteRow(paletteState.active);
  } else if (event.key === "Escape") {
    event.preventDefault();
    closePalette();
  }
});
paletteList.addEventListener("click", (event) => {
  const row = event.target.closest("[data-palette-index]");
  if (row) runPaletteRow(Number(row.dataset.paletteIndex));
});
paletteList.addEventListener("mousemove", (event) => {
  const row = event.target.closest("[data-palette-index]");
  if (!row || Number(row.dataset.paletteIndex) === paletteState.active) return;
  paletteState.active = Number(row.dataset.paletteIndex);
  for (const option of paletteList.querySelectorAll("[data-palette-index]")) option.setAttribute("aria-selected", String(option === row));
});
palette.addEventListener("mousedown", (event) => {
  if (event.target === palette) closePalette();
});
document.addEventListener("keydown", (event) => {
  if (keyRecording.actionId) return;
  const action = actionForEvent(event);
  if (!action || action.id.startsWith("surface:")) return;
  if (action.id === "palette") {
    event.preventDefault();
    if (palette.hidden) void openPalette();
    else closePalette();
  } else if (action.id === "stash" && document.body.dataset.view !== "settings" && !event.target.closest?.("dialog, .settings")) {
    event.preventDefault();
    stashDraft();
  } else if (action.id === "newSession") {
    event.preventDefault();
    setView("workspaces");
    byId("new-session").click();
  } else if (action.id === "toggleDev") {
    event.preventDefault();
    setView("workspaces");
    setDevOpen(!dev.open);
  }
});

// Animations stop when nobody can see them: the whole app while its tab is hidden, and the live answer when it's
// scrolled out of view.
document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("is-tab-hidden", document.hidden));
const liveVisibility = new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle("is-offscreen", !entry.isIntersecting);
}, { root: byId("messages") });
new MutationObserver(() => {
  const live = byId("messages").querySelector(".message-assistant.is-live");
  if (live && !live.dataset.watched) {
    live.dataset.watched = "true";
    liveVisibility.observe(live);
  }
}).observe(byId("messages"), { childList: true });


// ── Snoozing a session (after T3 Code): it leaves the list until the time you pick, then comes back on its own. ──
const snoozeMenu = Object.assign(document.createElement("div"), { className: "snooze-menu", hidden: true });
snoozeMenu.setAttribute("role", "menu");
document.body.append(snoozeMenu);
const snoozeTimes = () => {
  const at = (days, hour) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return date.getTime();
  };
  const now = new Date();
  const daysToMonday = ((8 - now.getDay()) % 7) || 7;
  return [
    ["1 hora", Date.now() + 3600000],
    ...(now.getHours() < 19 ? [["Esta noche, 20:00", at(0, 20)]] : []),
    ["Mañana, 9:00", at(1, 9)],
    ...(daysToMonday > 1 ? [["El lunes, 9:00", at(daysToMonday, 9)]] : []),
    ["En una semana", at(7, 9)],
  ];
};
const openSnoozeMenu = (anchor, sessionId) => {
  snoozeMenu.innerHTML = `<div class="snooze-head">Posponer hasta…</div>${snoozeTimes()
    .map(([label, at]) => `<button type="button" role="menuitem" data-snooze-at="${at}" data-snooze-id="${sessionId}"><span>${label}</span><small>${formatWhen(at)}</small></button>`)
    .join("")}`;
  const rect = anchor.getBoundingClientRect();
  snoozeMenu.style.left = `${Math.min(window.innerWidth - 230, rect.left)}px`;
  snoozeMenu.style.top = `${Math.min(window.innerHeight - 220, rect.bottom + 6)}px`;
  snoozeMenu.hidden = false;
};
snoozeMenu.addEventListener("click", async (event) => {
  const option = event.target.closest("[data-snooze-at]");
  if (!option) return;
  const workspace = currentWorkspace();
  snoozeMenu.hidden = true;
  if (!workspace) return;
  await saveWorkspaceField(workspace, { snoozedSessions: { ...(workspace.snoozedSessions ?? {}), [option.dataset.snoozeId]: Number(option.dataset.snoozeAt) } });
  renderSidebar();
  notify({ kind: "info", title: "Sesión pospuesta", body: `Vuelve a la lista ${formatWhen(Number(option.dataset.snoozeAt))}.` });
});
document.addEventListener("click", (event) => {
  if (!snoozeMenu.hidden && !event.target.closest(".snooze-menu, [data-snooze-session]")) snoozeMenu.hidden = true;
});
// Woken sessions reappear without a reload.
setInterval(() => {
  const workspace = currentWorkspace();
  const due = Object.values(workspace?.snoozedSessions ?? {}).some((at) => at <= Date.now() && at > Date.now() - 61000);
  if (due) renderSidebar();
}, 60000);
// The list of workspaces was read once at boot, so "Hace 1 h" (and the move to "En pausa") went stale while
// sessions kept working, here or in a terminal. Every minute the last activity is refreshed from the transcripts
// and the sidebar redraws; it only touches rows whose text changed.
const refreshActivity = async () => {
  if (document.hidden || state.isBooting) return;
  try {
    const fresh = await api("/workspaces");
    for (const workspace of state.workspaces) {
      const match = fresh.find((candidate) => candidate.id === workspace.id);
      if (match && (match.lastActivity ?? 0) > (workspace.lastActivity ?? 0)) workspace.lastActivity = match.lastActivity;
      if (match?.recentSessions) workspace.recentSessions = match.recentSessions;
      if (match && "git" in match) workspace.git = match.git;
    }
    // The open workspace's list only reloads on open or when a run ends: carry over what changed elsewhere (a
    // terminal session, a subagent) so its unread dot shows without reloading.
    const open = currentWorkspace();
    for (const recent of open?.recentSessions ?? []) {
      const session = state.sessions.find((candidate) => candidate.sessionId === recent.id);
      if (session && recent.mtime > (session.lastModified ?? 0)) session.lastModified = recent.mtime;
    }
  } catch {}
  renderSidebar();
};
setInterval(refreshActivity, 20000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void refreshActivity());

// ── Sounds (after T3 Code): short cues synthesized on the fly, no audio files — done, needs you, failed. ──
// Sounds: one short cue per event, each switchable, in one of four timbres, at your volume. "Solo en segundo
// plano" keeps them quiet while you are looking at the app.
const SOUND_CUES = {
  finished: [[660, 0], [880, 0.09]],
  attention: [[740, 0], [740, 0.16]],
  error: [[520, 0], [360, 0.12]],
  pedido: [[587, 0], [784, 0.07], [988, 0.14]],
  send: [[440, 0]],
};
const SOUND_EVENTS = [
  { kind: "finished", pref: "soundFinished", label: "Terminó", hint: "Una corrida termina bien" },
  { kind: "attention", pref: "soundAttention", label: "Te necesita", hint: "Pide permiso o te hace una pregunta" },
  { kind: "error", pref: "soundError", label: "Falló", hint: "Una corrida se detiene con un error" },
  { kind: "pedido", pref: "soundPedido", label: "Pedido del tablero", hint: "Un pedido le llega a Claude mientras trabaja" },
  { kind: "send", pref: "soundSend", label: "Enviaste", hint: "Un toque suave al mandar un mensaje" },
];
const SOUND_STYLES = {
  suave: { label: "Suave", wave: "sine", attack: 0.015, length: 0.22, shift: 1 },
  cristal: { label: "Cristal", wave: "triangle", attack: 0.004, length: 0.42, shift: 2 },
  retro: { label: "Retro", wave: "square", attack: 0.002, length: 0.12, shift: 1, gain: 0.35 },
  madera: { label: "Madera", wave: "triangle", attack: 0.002, length: 0.07, shift: 0.5 },
};
let soundContext = null;
const playCue = (kind, { force = false, style } = {}) => {
  if (!SOUND_CUES[kind]) return;
  const event = SOUND_EVENTS.find((candidate) => candidate.kind === kind);
  if (!force && (appearance.sounds === "off" || (event && appearance[event.pref] === "off") || (appearance.soundHidden === "on" && document.visibilityState === "visible"))) return;
  const look = SOUND_STYLES[style ?? appearance.soundStyle] ?? SOUND_STYLES.suave;
  const volume = (Number(appearance.soundVolume ?? 60) / 100) * 0.12 * (look.gain ?? 1);
  if (!volume) return;
  try {
    soundContext ??= new AudioContext();
    const now = soundContext.currentTime;
    for (const [frequency, offset] of SOUND_CUES[kind]) {
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = look.wave;
      oscillator.frequency.value = frequency * look.shift;
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(volume, now + offset + look.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + look.length);
      oscillator.connect(gain).connect(soundContext.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + look.length + 0.03);
    }
  } catch {}
};
const renderSoundSettings = () => {
  const box = byId("sound-settings");
  if (!box) return;
  const on = appearance.sounds !== "off";
  box.classList.toggle("is-off", !on);
  byId("sound-volume").value = String(appearance.soundVolume ?? 60);
  byId("sound-volume-out").textContent = `${appearance.soundVolume ?? 60}%`;
  byId("sound-styles").innerHTML = Object.entries(SOUND_STYLES).map(([id, look]) => `<button type="button" class="sound-style" data-sound-style="${id}" aria-pressed="${(appearance.soundStyle ?? "suave") === id}">${look.label}</button>`).join("");
  byId("sound-events").innerHTML = SOUND_EVENTS.map((event) => `<div class="sound-event"><div><b>${event.label}</b><span>${event.hint}</span></div><button type="button" class="sound-try" data-sound-try="${event.kind}" aria-label="Probar ${event.label}" title="Probar"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M8 5v14l11-7z"></path></svg></button><button type="button" class="switch" data-sound-pref="${event.pref}" role="switch" aria-checked="${appearance[event.pref] !== "off"}" aria-label="${event.label}"><i></i></button></div>`).join("");
  byId("sound-hidden").setAttribute("aria-checked", String(appearance.soundHidden === "on"));
};
byId("sound-settings")?.addEventListener("click", (event) => {
  const style = event.target.closest("[data-sound-style]");
  if (style) {
    setAppearance("soundStyle", style.dataset.soundStyle);
    renderSoundSettings();
    return playCue("finished", { force: true });
  }
  const tryIt = event.target.closest("[data-sound-try]");
  if (tryIt) return playCue(tryIt.dataset.soundTry, { force: true });
  const pref = event.target.closest("[data-sound-pref]");
  if (pref) {
    setAppearance(pref.dataset.soundPref, appearance[pref.dataset.soundPref] === "off" ? "on" : "off");
    return renderSoundSettings();
  }
  if (event.target.closest("#sound-hidden")) {
    setAppearance("soundHidden", appearance.soundHidden === "on" ? "off" : "on");
    renderSoundSettings();
  }
});
byId("sound-volume")?.addEventListener("input", (event) => {
  setAppearance("soundVolume", Number(event.target.value));
  byId("sound-volume-out").textContent = `${event.target.value}%`;
});
byId("sound-volume")?.addEventListener("change", () => playCue("finished", { force: true }));

// ── Big images (after T3 Code): instead of refusing them, they're re-encoded down a quality ladder and, if still
// too heavy, scaled down, so a phone photo or a 4K capture goes to Claude as an image. ──
const IMAGE_MAX_SIDE = 2400;
const compressImage = async (file) => {
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < 6; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.74, 0.62]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_ATTACHMENT_BYTES) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    }
    scale *= 0.75;
  }
  throw new Error("No pude achicar la imagen");
};

// ── Usage (after T3 Code): tokens per day and model from your transcripts, and what Workspaces runs cost. ──
const formatTokens = (count) => (count >= 1e6 ? `${(count / 1e6).toFixed(1)} M` : count >= 1e3 ? `${Math.round(count / 1e3)} k` : String(count));
const totalTokens = (entry) => (entry.input ?? 0) + (entry.output ?? 0) + (entry.cacheRead ?? 0) + (entry.cacheWrite ?? 0);
const renderUsage = async () => {
  const host = document.getElementById("settings-usage");
  if (!host) return;
  host.innerHTML = '<div class="usage-loading">Leyendo tus transcripts…</div>';
  const usage = await api("/usage").catch(() => null);
  if (!usage) {
    host.innerHTML = '<div class="usage-loading">No pude leer el uso.</div>';
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const sumSince = (days) => {
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    return usage.days.filter((day) => day.day >= since).reduce((total, day) => ({ output: total.output + day.output, all: total.all + totalTokens(day) }), { output: 0, all: 0 });
  };
  const tiles = [["Hoy", usage.days.filter((day) => day.day === today).reduce((total, day) => ({ output: total.output + day.output, all: total.all + totalTokens(day) }), { output: 0, all: 0 })], ["7 días", sumSince(7)], ["30 días", sumSince(30)]];
  const series = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(Date.now() - (29 - index) * 86400000).toISOString().slice(0, 10);
    return usage.days.find((entry) => entry.day === day) ?? { day, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  });
  const peak = Math.max(1, ...series.map(totalTokens));
  const outputPeak = Math.max(1, ...usage.models.map((model) => model.output));
  host.innerHTML = `
    <div class="usage-tiles">${tiles.map(([label, totals]) => `<div class="usage-tile"><span>${label}</span><b>${formatTokens(totals.all)}</b><small>${formatTokens(totals.output)} escritos por Claude</small></div>`).join("")}
      <div class="usage-tile"><span>Costo en Workspaces · 30 días</span><b>US$${usage.runs.costUsd.toFixed(2)}</b><small>${usage.runs.withCost} de ${usage.runs.count} corridas con costo</small></div></div>
    <div class="usage-chart" role="img" aria-label="Tokens por día, últimos 30 días">${series
      .map((day) => `<span class="usage-bar" style="--h: ${(totalTokens(day) / peak) * 100}%; --o: ${totalTokens(day) ? (day.output / totalTokens(day)) * 100 : 0}%" data-tip="${day.day.slice(5).replace("-", "/")} · ${formatTokens(totalTokens(day))} tokens"><i></i></span>`)
      .join("")}</div>
    <div class="usage-legend"><span><i class="is-all"></i>Leídos (contexto y caché)</span><span><i class="is-out"></i>Escritos</span></div>
    <div class="usage-lists">
      <div><h3>Por modelo</h3>${usage.models
        .map((model) => `<div class="usage-row"><span>${escapeHtml(model.model)}</span><span class="usage-meter"><i style="width: ${(model.output / outputPeak) * 100}%"></i></span><b>${formatTokens(model.output)}</b></div>`)
        .join("") || '<p class="settings-hint">Sin datos todavía.</p>'}</div>
      <div><h3>Por workspace</h3>${usage.workspaces
        .map((workspace) => `<div class="usage-row"><span><i class="usage-dot" style="background: ${workspace.color}"></i>${escapeHtml(workspace.name)}</span><b>${formatTokens(totalTokens(workspace))}</b><small>${workspace.costUsd ? `US$${workspace.costUsd.toFixed(2)}` : ""}</small></div>`)
        .join("")}</div>
    </div>
    <p class="settings-hint usage-note">Los tokens salen de todos tus transcripts de Claude Code en estos proyectos (también los de la terminal). El costo es el que informa Claude solo para lo que corriste desde Workspaces.</p>`;
};


// ── Novedades: the feature log inside Ajustes (same data as /features/), with its cropped screenshots. ──
let featureArea = "Todo";
const renderFeatureLog = () => {
  const host = document.getElementById("settings-features");
  if (!host) return;
  const areas = ["Todo", ...new Set(FEATURES.map((feature) => feature.area))];
  const shown = FEATURES.filter((feature) => featureArea === "Todo" || feature.area === featureArea);
  host.innerHTML = `<div class="features-filters">${areas.map((area) => `<button type="button" class="loader-family" data-feature-area="${escapeHtml(area)}" aria-selected="${area === featureArea}">${escapeHtml(area)}</button>`).join("")}</div>
    <div class="features-grid">${shown
      .map((feature) => `<article class="feature-card">
        ${feature.img ? `<button type="button" class="feature-shot" data-feature-zoom="/features/img/${feature.img}.jpg" aria-label="Ver captura de ${escapeHtml(feature.title)}"><img src="/features/img/${feature.img}.jpg" alt="" loading="lazy" onerror="this.parentElement.classList.add('is-missing'); this.remove()"></button>` : ""}
        <div class="feature-body">
          <div class="feature-title"><b>${escapeHtml(feature.title)}</b><span class="feature-date${feature.date.includes("4 oct") ? " is-new" : ""}">${escapeHtml(feature.date)}</span></div>
          <p>${escapeHtml(feature.desc)}</p>
          ${feature.how ? `<p class="feature-how">${feature.how}</p>` : ""}
          ${feature.from ? `<span class="feature-from">Idea de ${escapeHtml(feature.from)}</span>` : ""}
        </div>
      </article>`)
      .join("")}</div>`;
};
const featureZoom = Object.assign(document.createElement("div"), { className: "feature-zoom", hidden: true });
featureZoom.innerHTML = '<img alt="">';
document.body.append(featureZoom);
document.addEventListener("click", (event) => {
  const area = event.target.closest?.("[data-feature-area]");
  if (area) {
    featureArea = area.dataset.featureArea;
    return renderFeatureLog();
  }
  const zoom = event.target.closest?.("[data-feature-zoom]");
  if (zoom) {
    featureZoom.querySelector("img").src = zoom.dataset.featureZoom;
    featureZoom.hidden = false;
  } else if (event.target.closest?.(".feature-zoom")) featureZoom.hidden = true;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") featureZoom.hidden = true;
});

// ── New commits on the remote: checked every few minutes; the branch chip shows "↓ 3" and opens the list, with a
// fast-forward pull that asks first. ──
const remoteByWorkspace = new Map();
const REMOTE_POLL_MS = 3 * 60 * 1000;
const loadRemote = async (workspaceId, { fresh = false } = {}) => {
  const remote = await api(`/workspaces/${workspaceId}/remote${fresh ? "?fresh" : ""}`).catch(() => null);
  if (!remote) return null;
  const previous = remoteByWorkspace.get(workspaceId);
  remoteByWorkspace.set(workspaceId, remote);
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (workspace && workspaceId === state.workspaceId) renderBranch(workspace);
  if (remote.behind && remote.behind > (previous?.behind ?? 0) && previous) {
    notify({ kind: "info", title: `Hay ${remote.behind} cambio${remote.behind === 1 ? "" : "s"} nuevo${remote.behind === 1 ? "" : "s"} en ${remote.upstream}`, body: escapeHtml(remote.incoming[0]?.subject ?? ""), actions: [{ label: "Ver", tone: "primary", run: () => openRemoteMenu() }] });
  }
  return remote;
};
setInterval(() => {
  if (state.workspaceId && !document.hidden) void loadRemote(state.workspaceId);
}, REMOTE_POLL_MS);
const remoteMenu = Object.assign(document.createElement("div"), { className: "remote-menu", hidden: true });
document.body.append(remoteMenu);
const openRemoteMenu = async () => {
  const workspace = currentWorkspace();
  if (!workspace?.git) return;
  const chip = byId("branch-chip").getBoundingClientRect();
  remoteMenu.style.left = `${Math.max(8, chip.left)}px`;
  remoteMenu.style.bottom = `${window.innerHeight - chip.top + 8}px`;
  remoteMenu.innerHTML = '<div class="remote-head">Buscando cambios en el remoto…</div>';
  remoteMenu.hidden = false;
  const remote = await loadRemote(workspace.id, { fresh: true });
  if (remoteMenu.hidden) return;
  if (!remote?.upstream) {
    remoteMenu.innerHTML = `<div class="remote-head">La rama <b>${escapeHtml(workspace.git.branch)}</b> no sigue a ninguna rama remota.</div>`;
    return;
  }
  remoteMenu.innerHTML = `<div class="remote-head">${remote.behind ? `<b>${remote.behind}</b> commit${remote.behind === 1 ? "" : "s"} en <code>${escapeHtml(remote.upstream)}</code> que no tienes` : `Estás al día con <code>${escapeHtml(remote.upstream)}</code>`}${remote.ahead ? ` · tienes ${remote.ahead} sin subir` : ""}</div>
    ${remote.incoming.length ? `<div class="remote-list">${remote.incoming.map((commit) => `<div class="remote-commit"><code>${escapeHtml(commit.sha)}</code><span>${escapeHtml(commit.subject)}</span><small>${escapeHtml(commit.author)} · ${relativeTime(commit.at)}</small></div>`).join("")}</div>` : ""}
    <div class="remote-actions">${remote.behind ? `<button type="button" class="gh-fix" data-remote-pull>Traer ${remote.behind} cambio${remote.behind === 1 ? "" : "s"}</button>` : ""}<button type="button" class="gh-fix is-quiet" data-remote-refresh>Buscar de nuevo</button></div>`;
};
byId("branch-chip").addEventListener("click", (event) => {
  event.stopPropagation();
  if (remoteMenu.hidden) void openRemoteMenu();
  else remoteMenu.hidden = true;
});
byId("branch-chip").style.cursor = "pointer";
// The sync dot opens the same remote menu, and checks the remote again while you look at the app.
byId("rail-status").addEventListener("click", (event) => {
  event.stopPropagation();
  if (syncPanel.hidden) openSyncPanel();
  else syncPanel.hidden = true;
});
// Keep the dot honest without hovering: every repo's remote every few minutes while the app is in view.
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  for (const workspace of syncSummary().repos) void loadRemote(workspace.id).then(() => renderSyncDot());
}, 3 * 60 * 1000);
setTimeout(() => {
  for (const workspace of syncSummary().repos) void loadRemote(workspace.id).then(() => renderSyncDot());
}, 4000);
remoteMenu.addEventListener("click", async (event) => {
  event.stopPropagation();
  if (event.target.closest("[data-remote-refresh]")) return openRemoteMenu();
  if (!event.target.closest("[data-remote-pull]")) return;
  const workspace = currentWorkspace();
  const remote = remoteByWorkspace.get(workspace.id);
  remoteMenu.hidden = true;
  const isConfirmed = await confirmAction({
    title: `¿Traigo ${remote.behind} cambio${remote.behind === 1 ? "" : "s"} de ${remote.upstream}?`,
    detail: `<p>Es un <code>git pull --ff-only</code>: solo avanza tu rama, no mezcla ni pisa nada. Si tienes cambios que chocan o las ramas se separaron, git no hace nada y te dice por qué.</p>`,
    confirmLabel: "Traer cambios",
  });
  if (!isConfirmed) return;
  const result = await api(`/workspaces/${workspace.id}/remote/pull`, { method: "POST" }).catch((error) => ({ ok: false, output: error.message }));
  if (result.remote) remoteByWorkspace.set(workspace.id, result.remote);
  refreshGit(workspace.id);
  notify(result.ok ? { kind: "finished", title: "Cambios traídos", body: `Tu rama quedó al día con ${escapeHtml(remote.upstream)}.` } : { kind: "error", title: "Git no pudo traer los cambios", body: `<code>${escapeHtml(result.output)}</code>` });
});
document.addEventListener("click", (event) => {
  if (!remoteMenu.hidden && !event.target.closest(".remote-menu, #branch-chip")) remoteMenu.hidden = true;
});

// ── Historial (per workspace): what Claude did there, run by run, and the repo's commits, by day. ──
const historyUi = { tab: "runs", data: null, workspaceId: null };
const dayLabel = (timestamp) => {
  const label = formatWhen(timestamp).replace(/\s\d{1,2}:\d{2}.*$/, "");
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const loadHistory = async () => {
  const workspace = currentWorkspace();
  if (!workspace) return;
  if (historyUi.workspaceId !== workspace.id) historyUi.data = null;
  historyUi.workspaceId = workspace.id;
  renderHistory();
  historyUi.data = await api(`/workspaces/${workspace.id}/history`).catch(() => ({ runs: [], commits: [] }));
  renderHistory();
};
const renderHistory = () => {
  const host = byId("surface-history");
  if (!host) return;
  const data = historyUi.data;
  const tabs = `<div class="mockup-scope" role="tablist"><button type="button" role="tab" data-history-tab="runs" aria-selected="${historyUi.tab === "runs"}">Lo que hizo Claude${data ? ` · ${data.runs.length}` : ""}</button><button type="button" role="tab" data-history-tab="commits" aria-selected="${historyUi.tab === "commits"}">Commits${data ? ` · ${data.commits.length}` : ""}</button></div>`;
  if (!data) {
    host.innerHTML = `${tabs}<p class="gh-none">Cargando el historial…</p>`;
    return;
  }
  const items = historyUi.tab === "runs" ? data.runs.map((run) => ({ at: run.endedAt ?? run.startedAt, run })) : data.commits.map((commit) => ({ at: commit.at, commit }));
  if (!items.length) {
    host.innerHTML = `${tabs}<p class="gh-none">${historyUi.tab === "runs" ? "Todavía no corriste nada desde Workspaces en este proyecto." : "Este proyecto no tiene commits."}</p>`;
    return;
  }
  let lastDay = "";
  const rows = items
    .map(({ at, run, commit }) => {
      const day = dayLabel(at);
      const head = day !== lastDay ? `<h3 class="history-day">${escapeHtml(day)}</h3>` : "";
      lastDay = day;
      if (run) {
        const seconds = run.endedAt && run.startedAt ? Math.max(1, Math.round((run.endedAt - run.startedAt) / 1000)) : null;
        return `${head}<button type="button" class="history-row" ${run.sessionId ? `data-history-session="${run.sessionId}"` : "disabled"}>
          <span class="history-state is-${run.state}"></span>
          <span class="history-main"><b>${escapeHtml(run.title ?? "Sin título")}</b><small>${new Date(at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}${seconds ? ` · ${formatWorked(seconds * 1000)}` : ""}${run.files ? ` · ${run.files} archivo${run.files === 1 ? "" : "s"} <span class="add">+${run.add}</span> <span class="del">−${run.del}</span>` : ""}${run.costUsd ? ` · US$${run.costUsd.toFixed(2)}` : ""}${run.state === "error" ? " · con error" : run.state === "stopped" ? " · detenida" : ""}</small></span>
        </button>`;
      }
      return `${head}<div class="history-row is-commit"><code>${escapeHtml(commit.sha)}</code><span class="history-main"><b>${escapeHtml(commit.subject)}</b><small>${escapeHtml(commit.author)} · ${new Date(at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</small></span></div>`;
    })
    .join("");
  host.innerHTML = `${tabs}<div class="history-list">${rows}</div>`;
};
byId("surface-history")?.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-history-tab]");
  if (tab) {
    historyUi.tab = tab.dataset.historyTab;
    return renderHistory();
  }
  const row = event.target.closest("[data-history-session]");
  if (row) void openSession(row.dataset.historySession);
});


// ── Editor de agente: the workspace's Mochi as an agent — an emotion ring around the live avatar (it turns to put
// the chosen one on top), its states in an arc carousel, gem colours, and the profile that goes to Claude:
// name, role, description, language, notices and a voice that reads the reply when it's done. ──
const AGENT_EMOTIONS = [["", "Normal"], ["happy", "Feliz"], ["love", "Enamorado"], ["surprised", "Sorprendido"], ["proud", "Orgulloso"], ["wink", "Guiño"], ["yawn", "Con sueño"], ["annoyed", "Gruñón"]];
const AGENT_STATES = [["sleeping", "Durmiendo"], ["idle", "Normal"], ["thinking", "Pensando"], ["working", "Trabajando"], ["searching", "Buscando"], ["question", "Pregunta"], ["approval", "Pide permiso"], ["finished", "Terminó"], ["error", "Error"]];
const AGENT_LANGUAGES = [["auto", "Automático"], ["es", "Español"], ["en", "English"], ["pt", "Português"], ["fr", "Français"], ["de", "Deutsch"], ["it", "Italiano"]];
const AGENT_GEMS = [["classic", "Clásico", [237, 237, 239], [196, 197, 202]], ["#3b82f6", "Azul", [67, 126, 247], [0, 77, 233]], ["#14b8a6", "Turquesa", [39, 181, 162], [0, 149, 124]], ["#8b5cf6", "Violeta", [133, 84, 246], [62, 0, 205]], ["#ec4899", "Rosa", [227, 71, 152], [211, 0, 109]], ["#ef4444", "Rojo", [231, 66, 65], [207, 1, 0]], ["#f97316", "Naranja", [244, 115, 39], [216, 63, 0]], ["#06b6d4", "Cian", [27, 180, 206], [0, 147, 173]], ["#84cc16", "Lima", [136, 200, 28], [106, 164, 0]], ["#22c55e", "Verde", [54, 193, 92], [0, 159, 19]]];
const RING_RADIUS = 116;
const ARC_SLOTS = [[0, 34], [70, 22], [132, -12.7], [179, -66], [205, -132]];
const agentEditor = { workspaceId: null, previewState: "idle" };
const agentDialog = document.createElement("dialog");
agentDialog.className = "modal agent-editor";
agentDialog.setAttribute("aria-label", "Editor de agente");
document.body.append(agentDialog);
const agentProfileOf = (workspace) => ({ name: "", label: "", description: "", language: "auto", notify: true, voice: "off", voiceRate: 1, ...(workspace.agentProfile ?? {}) });
const gemStyle = ([, , light, deep]) => `background: radial-gradient(circle closest-side, rgb(${light.join(",")}) 0%, rgb(${deep.join(",")}) 100%)`;
const agentColor = (workspace) => mochiColorFor(workspace);
const renderAgentEditor = () => {
  const workspace = state.workspaces.find((candidate) => candidate.id === agentEditor.workspaceId);
  if (!workspace) return;
  const profile = agentProfileOf(workspace);
  const emote = workspace.mochiEmote ?? "";
  const color = agentColor(workspace);
  const emoteIndex = Math.max(0, AGENT_EMOTIONS.findIndex(([value]) => value === emote));
  const step = 360 / AGENT_EMOTIONS.length;
  const ringTurn = -emoteIndex * step;
  const ringFill = color || "#e9e9ec";
  const stateIndex = Math.max(0, AGENT_STATES.findIndex(([value]) => value === agentEditor.previewState));
  const voices = (window.speechSynthesis?.getVoices() ?? []).filter((voice) => /^(es|en|pt)/i.test(voice.lang)).slice(0, 12);
  agentDialog.innerHTML = `
    <header class="agent-head"><h2>${escapeHtml(profile.name || workspace.name)}</h2><button type="button" class="agent-close" data-agent-close aria-label="Cerrar">×</button></header>
    <div class="agent-scroll">
      <div class="agent-stage">
        <div class="agent-ring" role="radiogroup" aria-label="Emoción" style="--turn: ${ringTurn}deg">
          ${AGENT_EMOTIONS.map(([value, label], index) => `<div class="agent-ring-slot" style="--a: ${index * step}deg"><div class="agent-ring-upright"><button type="button" role="radio" class="agent-emotion" data-agent-emote="${value}" aria-checked="${value === emote}" aria-label="${label}" title="${label}" style="background: ${ringFill}"><canvas class="mochi" data-mochi="idle" data-mochi-color="${color}" data-mochi-emote="${value}" width="68" height="68" style="width: 34px; height: 34px"></canvas></button></div></div>`).join("")}
        </div>
        <canvas class="mochi agent-live" data-mochi="${agentEditor.previewState}" data-mochi-color="${color}" data-mochi-emote="${emote}" width="324" height="324" aria-label="Vista en vivo de ${escapeHtml(profile.name || workspace.name)}"></canvas>
        <div class="agent-arc" role="listbox" aria-label="Estado">
          ${AGENT_STATES.map(([value, label], index) => {
            const offset = index - stateIndex;
            const slot = ARC_SLOTS[Math.min(Math.abs(offset), ARC_SLOTS.length - 1)];
            const x = Math.sign(offset) * slot[0];
            const isHidden = Math.abs(offset) >= ARC_SLOTS.length;
            return `<button type="button" role="option" class="agent-arc-item" data-agent-state="${value}" aria-selected="${offset === 0}" aria-label="${label}" title="${label}" style="transform: translate(${x}px, ${slot[1]}px)${isHidden ? "; opacity: 0; pointer-events: none" : ""}"><canvas class="mochi" data-mochi="${value}" data-mochi-color="${color}" data-mochi-emote="${emote}" width="112" height="112" style="width: 56px; height: 56px"></canvas></button>`;
          }).join("")}
        </div>
        <div class="agent-state-name">${escapeHtml(AGENT_STATES[stateIndex][1])}</div>
      </div>
      <div class="agent-gems" role="radiogroup" aria-label="Color del agente">
        ${AGENT_GEMS.map((gem) => `<button type="button" role="radio" class="agent-gem" data-agent-color="${gem[0]}" aria-checked="${(workspace.mochiColor ?? "classic") === gem[0]}" aria-label="${gem[1]}" title="${gem[1]}" style="${gemStyle(gem)}"><i></i></button>`).join("")}
        <label class="agent-gem is-custom" title="Otro color"><input type="color" data-agent-custom value="${/^#/.test(workspace.mochiColor ?? "") ? workspace.mochiColor : "#c6f432"}" aria-label="Otro color"></label>
      </div>
      <div class="agent-card">
        <label class="agent-field"><span>Nombre</span><input data-agent-field="name" maxlength="48" placeholder="${escapeHtml(workspace.name)}" value="${escapeHtml(profile.name)}"></label>
        <label class="agent-field"><span>Etiqueta</span><input data-agent-field="label" maxlength="60" placeholder="Frontend, seguridad, copy…" value="${escapeHtml(profile.label)}"></label>
        <label class="agent-field is-tall"><span>Descripción</span><textarea data-agent-field="description" maxlength="500" rows="2" placeholder="Cómo quieres que trabaje: un segundo par de ojos para permisos y privacidad…">${escapeHtml(profile.description)}</textarea></label>
      </div>
      <div class="agent-card">
        <div class="agent-row"><span class="agent-row-label"><svg viewBox="0 0 24 24" width="17" height="17"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path></svg>Idioma</span><label class="select"><select data-agent-field="language">${AGENT_LANGUAGES.map(([value, label]) => `<option value="${value}"${profile.language === value ? " selected" : ""}>${label}</option>`).join("")}</select></label></div>
        <div class="agent-row"><span class="agent-row-label"><svg viewBox="0 0 24 24" width="17" height="17"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg><span>Avisos<small>Cuando termina, pregunta o pide permiso.</small></span></span><button type="button" class="switch" data-agent-toggle="notify" role="switch" aria-checked="${profile.notify !== false}" aria-label="Avisos"><i></i></button></div>
      </div>
      <div class="agent-card">
        <div class="agent-row"><span class="agent-row-label"><svg viewBox="0 0 24 24" width="17" height="17"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"></path></svg><span>Voz<small>Lee la respuesta cuando termina.</small></span></span>
          <span class="agent-voice"><button type="button" class="agent-play" data-agent-preview-voice aria-label="Escuchar la voz"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M7 5.4 18 12 7 18.6z"></path></svg></button><label class="select"><select data-agent-field="voice"><option value="off"${profile.voice === "off" ? " selected" : ""}>Apagada</option><option value="system"${profile.voice === "system" ? " selected" : ""}>Voz del sistema</option>${voices.map((voice) => `<option value="${escapeHtml(voice.name)}"${profile.voice === voice.name ? " selected" : ""}>${escapeHtml(voice.name.replace(/^(Microsoft|Google)\s*/, "").slice(0, 28))}</option>`).join("")}</select></label></span></div>
        <div class="agent-speed" role="radiogroup" aria-label="Velocidad de la voz">${[0.75, 1, 1.25, 1.5].map((rate) => `<button type="button" role="radio" data-agent-rate="${rate}" aria-checked="${Number(profile.voiceRate) === rate}">${String(rate).replace(".", ",")}×</button>`).join("")}</div>
      </div>
    </div>`;
};
const openAgentEditor = (workspaceId) => {
  agentEditor.workspaceId = workspaceId ?? state.workspaceId;
  agentEditor.previewState = "idle";
  renderAgentEditor();
  if (!agentDialog.open) agentDialog.showModal();
};
const saveAgentProfile = (changes) => {
  const workspace = state.workspaces.find((candidate) => candidate.id === agentEditor.workspaceId);
  if (!workspace) return;
  return saveWorkspaceField(workspace, { agentProfile: { ...agentProfileOf(workspace), ...changes } });
};
const speakText = (text, profile) => {
  if (!window.speechSynthesis || profile.voice === "off") return;
  const clean = String(text).replace(/```[\s\S]*?```/g, " (código) ").replace(/[`*_#>|[\]()]/g, " ").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 700);
  if (!clean) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = Number(profile.voiceRate) || 1;
  const voice = speechSynthesis.getVoices().find((candidate) => candidate.name === profile.voice);
  if (voice) utterance.voice = voice;
  else utterance.lang = profile.language && profile.language !== "auto" ? profile.language : "es";
  speechSynthesis.speak(utterance);
};
window.speechSynthesis?.addEventListener?.("voiceschanged", () => agentDialog.open && renderAgentEditor());
agentDialog.addEventListener("click", (event) => {
  if (event.target === agentDialog || event.target.closest("[data-agent-close]")) return agentDialog.close();
  const workspace = state.workspaces.find((candidate) => candidate.id === agentEditor.workspaceId);
  if (!workspace) return;
  const emote = event.target.closest("[data-agent-emote]");
  if (emote) return void saveWorkspaceField(workspace, { mochiEmote: emote.dataset.agentEmote }).then(renderAgentEditor);
  const stateButton = event.target.closest("[data-agent-state]");
  if (stateButton) {
    agentEditor.previewState = stateButton.dataset.agentState;
    return renderAgentEditor();
  }
  const gem = event.target.closest("[data-agent-color]");
  if (gem) return void saveWorkspaceField(workspace, { mochiColor: gem.dataset.agentColor }).then(renderAgentEditor);
  const toggle = event.target.closest("[data-agent-toggle]");
  if (toggle) return void saveAgentProfile({ [toggle.dataset.agentToggle]: toggle.getAttribute("aria-checked") !== "true" })?.then(renderAgentEditor);
  const rate = event.target.closest("[data-agent-rate]");
  if (rate) return void saveAgentProfile({ voiceRate: Number(rate.dataset.agentRate) })?.then(renderAgentEditor);
  if (event.target.closest("[data-agent-preview-voice]")) {
    const profile = agentProfileOf(workspace);
    speakText(`Hola, soy ${profile.name || workspace.name}. Así te voy a leer las respuestas cuando termine.`, { ...profile, voice: profile.voice === "off" ? "system" : profile.voice });
  }
});
agentDialog.addEventListener("change", (event) => {
  const field = event.target.closest("[data-agent-field]");
  if (field) return void saveAgentProfile({ [field.dataset.agentField]: field.value.trim?.() ?? field.value })?.then(() => field.dataset.agentField === "name" && renderAgentEditor());
  const custom = event.target.closest("[data-agent-custom]");
  const workspace = state.workspaces.find((candidate) => candidate.id === agentEditor.workspaceId);
  if (custom && workspace) void saveWorkspaceField(workspace, { mochiColor: custom.value }).then(renderAgentEditor);
});
document.addEventListener("click", (event) => {
  const open = event.target.closest?.("[data-open-agent-editor]");
  if (!open) return;
  event.preventDefault();
  byId("ws-settings-dialog")?.close?.();
  openAgentEditor(open.dataset.openAgentEditor);
});


// ── Agents library (rail → Agentes): subagents with an avatar, role, instructions, tools, model and scope. ──
const agentLibrary = { list: [], loadedAt: 0, tab: "all", editingId: null };
// The agents as documents (agent-doc.js) or as the cards grid; set up after the editor below.
let agentDoc = null;
const agentsMode = () => (localStorage.getItem("lens-ws-agents-mode") === "cards" ? "cards" : "doc");
const TOOL_CHOICES = [["Read", "Leer archivos"], ["Grep", "Buscar en el código"], ["Glob", "Buscar archivos"], ["Bash", "Terminal"], ["Edit", "Editar"], ["Write", "Crear archivos"], ["WebSearch", "Buscar en la web"], ["WebFetch", "Abrir páginas"], ["TodoWrite", "Lista de tareas"]];
const MODEL_CHOICES = [["inherit", "El de la sesión"], ["haiku", "Haiku"], ["sonnet", "Sonnet"], ["opus", "Opus"]];
const agentAppliesHere = (agent) => agent.scope !== "workspaces" || (agent.workspaceIds ?? []).includes(state.workspaceId);
const loadAgentLibrary = async ({ quiet = false } = {}) => {
  if (!quiet || Date.now() - agentLibrary.loadedAt > 30000) {
    agentLibrary.list = await api("/agents").catch(() => agentLibrary.list);
    agentLibrary.loadedAt = Date.now();
  }
  if (!quiet) renderAgentLibrary();
  return agentLibrary.list;
};
void loadAgentLibrary({ quiet: true }).then(() => renderThread());
const triggerSummary = (agent) => {
  const triggers = agent.triggers ?? {};
  const parts = [triggers.always && "siempre", triggers.images && "imágenes", triggers.pdfs && "PDFs", triggers.filesChanged && "al cambiar archivos", triggers.filePatterns?.length && triggers.filePatterns.join(" "), triggers.keywords?.length && `«${triggers.keywords.slice(0, 2).join("», «")}»${triggers.keywords.length > 2 ? "…" : ""}`].filter(Boolean);
  return parts.join(" · ");
};
const avatarCanvas = (avatar, size, extra = "") => `<canvas data-agent-avatar='${escapeHtml(JSON.stringify(avatar))}' width="${size * 2}" height="${size * 2}" style="width: ${size}px; height: ${size}px" ${extra}></canvas>`;
const renderAgentLibrary = () => {
  const here = agentLibrary.list.filter(agentAppliesHere);
  const tabs = [["all", "Todos", agentLibrary.list.length], ["global", "Globales", agentLibrary.list.filter((agent) => agent.scope !== "workspaces").length], ["here", "En este workspace", here.length]];
  byId("agents-tabs").innerHTML = tabs.map(([value, label, count]) => `<button type="button" role="tab" data-agents-tab="${value}" aria-selected="${agentLibrary.tab === value}">${label}<span class="tab-count">${count}</span></button>`).join("");
  const shown = agentLibrary.tab === "global" ? agentLibrary.list.filter((agent) => agent.scope !== "workspaces") : agentLibrary.tab === "here" ? here : agentLibrary.list;
  const workspaceNames = (ids) => ids.map((id) => state.workspaces.find((workspace) => workspace.id === id)?.name).filter(Boolean);
  byId("agents-grid").innerHTML = shown
    .map((agent) => {
      const scope = agent.scope === "workspaces" ? (workspaceNames(agent.workspaceIds ?? []).join(", ") || "Ningún workspace") : "Global";
      return `<article class="agent-card" data-agent-card="${agent.id}" tabindex="0">
        <div class="agent-card-top">${avatarCanvas(agent.avatar, 64, 'class="agent-card-avatar"')}<div class="agent-card-title"><b>${escapeHtml(agent.name)}</b><span>${escapeHtml(agent.label || "")}</span></div></div>
        <p>${escapeHtml(agent.description)}</p>
        <div class="agent-card-meta"><span class="agent-chip">${escapeHtml(MODEL_CHOICES.find(([value]) => value === agent.model)?.[1] ?? "El de la sesión")}</span><span class="agent-chip">${(agent.tools ?? []).length} herramientas</span><span class="agent-chip${agent.scope === "workspaces" ? " is-scoped" : ""}">${escapeHtml(scope)}</span>${triggerSummary(agent) ? `<span class="agent-chip is-trigger" title="${escapeHtml(triggerSummary(agent))}">⚡ ${escapeHtml(triggerSummary(agent))}</span>` : ""}</div>
        <div class="agent-card-actions"><button type="button" class="gh-fix" data-agent-use="${agent.id}"${agentAppliesHere(agent) ? "" : ' disabled title="No está disponible en este workspace"'}>Llamar</button><button type="button" class="gh-fix is-quiet" data-agent-edit="${agent.id}">Editar</button></div>
      </article>`;
    })
    .join("") || '<p class="gh-none">No hay agentes acá. Crea uno con «Nuevo agente».</p>';
  paintAgentAvatars(byId("agents-grid"));
  agentDoc?.render(shown);
};
byId("agents-tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-agents-tab]");
  if (!tab) return;
  agentLibrary.tab = tab.dataset.agentsTab;
  renderAgentLibrary();
});
byId("agents-grid").addEventListener("click", (event) => {
  const use = event.target.closest("[data-agent-use]");
  if (use) {
    setView("workspaces");
    const prompt = byId("prompt");
    prompt.value = `${prompt.value.trim() ? `${prompt.value.trimEnd()} ` : ""}@${use.dataset.agentUse} `;
    autosizePrompt();
    prompt.focus();
    return;
  }
  const card = event.target.closest("[data-agent-edit], [data-agent-card]");
  if (card) openAgentLibEditor(card.dataset.agentEdit ?? card.dataset.agentCard);
});
byId("agents-new").addEventListener("click", async () => {
  const agent = await api("/agents", { method: "POST", body: { name: "Nuevo agente", avatar: { shape: SHAPES[Math.floor(Math.random() * SHAPES.length)], emotion: "curious", color: GEMS[Math.floor(Math.random() * GEMS.length)][0] } } });
  agentLibrary.list.push(agent);
  renderAgentLibrary();
  void agentDoc?.select(agent.id);
  openAgentLibEditor(agent.id);
});
byId("agents-restore").addEventListener("click", async () => {
  agentLibrary.list = await api("/agents/restore", { method: "POST" });
  renderAgentLibrary();
  notify({ kind: "info", title: "Agentes de fábrica de vuelta", body: "Los que habías borrado volvieron; los que editaste siguen como los dejaste." });
});

// The editor: spinning emotion ring, morphing avatar, shape arc, gems — then role, instructions, tools, model, scope.
const ARC_POSITIONS = [[0, 34], [70.03, 21.98], [132.05, -12.71], [178.94, -66.09], [205.35, -132.06]];
const libEditor = { spin: 207.5, spinVelocity: 0, morph: null, face: { from: null, to: null, t: 1 }, look: { x: 0, y: 0, tx: 0, ty: 0 }, blinkAt: 0, frame: 0, saveTimer: 0 };
const editingAgent = () => agentLibrary.list.find((agent) => agent.id === agentLibrary.editingId);
const saveEditingAgent = (changes, { now = false } = {}) => {
  const agent = editingAgent();
  if (!agent) return;
  Object.assign(agent, changes);
  clearTimeout(libEditor.saveTimer);
  const send = () => api(`/agents/${agent.id}`, { method: "PATCH", body: changes }).then((saved) => { Object.assign(agent, saved); renderAgentLibrary(); }).catch(() => {});
  if (now) send();
  else libEditor.saveTimer = setTimeout(send, 350);
};
const openAgentLibEditor = (agentId) => {
  agentLibrary.editingId = agentId;
  const agent = editingAgent();
  if (!agent) return;
  libEditor.morph = null;
  libEditor.face = { from: agent.avatar.emotion, to: agent.avatar.emotion, t: 1 };
  const panel = byId("agent-lib-editor");
  const workspacesList = state.workspaces.map((workspace) => `<label class="agent-ws"><input type="checkbox" data-agent-ws="${workspace.id}"${(agent.workspaceIds ?? []).includes(workspace.id) ? " checked" : ""}><span class="agent-ws-dot" style="background: ${workspace.color}"></span>${escapeHtml(workspace.name)}</label>`).join("");
  panel.innerHTML = `
    <header class="ale-head"><h2>${escapeHtml(agent.name)}</h2><button type="button" class="agent-close" data-ale-close aria-label="Cerrar">×</button></header>
    <div class="ale-scroll">
      <div class="ale-stage">
        <div class="ale-ring" id="ale-ring">${EMOTIONS.map((emotion, index) => `<div class="ale-slot" data-index="${index}"><div class="ale-upright"><button type="button" class="ale-emotion" data-ale-emotion="${emotion}" aria-pressed="${emotion === agent.avatar.emotion}" aria-label="${EMOTION_LABELS[emotion]}" title="${EMOTION_LABELS[emotion]}"><canvas width="68" height="68" data-ale-face="${emotion}"></canvas></button></div></div>`).join("")}</div>
        <canvas class="ale-avatar" id="ale-avatar" width="324" height="324" aria-label="Vista del agente"></canvas>
        <div class="ale-shapes" id="ale-shapes" tabindex="0" aria-label="Forma">${SHAPES.map((shape) => `<button type="button" class="ale-shape" data-ale-shape="${shape}" title="${SHAPE_LABELS[shape]}" aria-label="${SHAPE_LABELS[shape]}"><canvas width="112" height="112" data-ale-shape-canvas="${shape}"></canvas></button>`).join("")}</div>
      </div>
      <div class="ale-gems">${GEMS.map(([name, light, deep]) => `<button type="button" class="ale-gem" data-ale-color="${name}" aria-pressed="${agent.avatar.color === name}" aria-label="${GEM_NAMES[name]}" title="${GEM_NAMES[name]}" style="background: radial-gradient(circle closest-side, rgb(${light}) 0%, rgb(${deep}) 100%)"><span class="g1"></span><span class="g2"></span><span class="g3"></span><span class="g4"></span></button>`).join("")}<label class="ale-gem is-custom" title="Otro color"><input type="color" data-ale-custom value="${/^#/.test(agent.avatar.color) ? agent.avatar.color : "#22c55e"}" aria-label="Otro color"></label></div>
      <div class="agent-card ale-card">
        <label class="agent-field"><span>Nombre</span><input data-ale-field="name" maxlength="48" value="${escapeHtml(agent.name)}"></label>
        <label class="agent-field"><span>Etiqueta</span><input data-ale-field="label" maxlength="60" value="${escapeHtml(agent.label ?? "")}" placeholder="Visión, seguridad, copy…"></label>
        <label class="agent-field is-tall"><span>Cuándo usarlo</span><textarea data-ale-field="description" maxlength="500" rows="3" placeholder="Claude lo llama cuando…">${escapeHtml(agent.description ?? "")}</textarea></label>
        <label class="agent-field is-tall"><span>Instrucciones</span><textarea data-ale-field="prompt" maxlength="6000" rows="6" placeholder="Cómo trabaja y qué devuelve">${escapeHtml(agent.prompt ?? "")}</textarea></label>
        <label class="agent-field"><span>Skills</span><input data-ale-field="skills" value="${escapeHtml((agent.skills ?? []).join(", "))}" placeholder="frontend-design, systematic-debugging"></label>
      </div>
      <div class="agent-card ale-card"><div class="ale-label">Herramientas</div><div class="ale-chips">${TOOL_CHOICES.map(([tool, label]) => `<button type="button" class="ale-chip" data-ale-tool="${tool}" aria-pressed="${(agent.tools ?? []).includes(tool)}" title="${tool}">${label}</button>`).join("")}</div>
        <div class="ale-label">Modelo</div><div class="agent-speed ale-models">${MODEL_CHOICES.map(([value, label]) => `<button type="button" role="radio" data-ale-model="${value}" aria-checked="${(agent.model ?? "inherit") === value}">${label}</button>`).join("")}</div></div>
      <div class="agent-card ale-card"><div class="ale-label">Se llama solo cuando…</div>
        <div class="ale-chips">${[["images", "Adjuntas imágenes"], ["pdfs", "Adjuntas PDFs"], ["filesChanged", "Claude cambia archivos"], ["always", "Siempre"]].map(([key, label]) => `<button type="button" class="ale-chip" data-ale-trigger="${key}" aria-pressed="${Boolean(agent.triggers?.[key])}">${label}</button>`).join("")}</div>
        <label class="agent-field"><span>Palabras</span><input data-ale-trigger-list="keywords" value="${escapeHtml((agent.triggers?.keywords ?? []).join(", "))}" placeholder="test, seguridad, commit"></label>
        <label class="agent-field"><span>Tipos de archivo</span><input data-ale-trigger-list="filePatterns" value="${escapeHtml((agent.triggers?.filePatterns ?? []).join(", "))}" placeholder="*.css, *.tsx"></label>
        <p class="settings-hint ale-trigger-hint">Además lo puedes llamar siempre con @${escapeHtml(agent.id)} en el composer.</p></div>
      <div class="agent-card ale-card"><div class="ale-label">Alcance</div><div class="agent-speed ale-scope"><button type="button" role="radio" data-ale-scope="global" aria-checked="${agent.scope !== "workspaces"}">Global</button><button type="button" role="radio" data-ale-scope="workspaces" aria-checked="${agent.scope === "workspaces"}">Solo en algunos workspaces</button></div>
        <div class="ale-workspaces"${agent.scope === "workspaces" ? "" : " hidden"}>${workspacesList}</div></div>
      <div class="ale-foot"><button type="button" class="ale-delete" data-ale-delete>Borrar agente</button><span class="settings-hint">Los cambios se guardan solos. Llega a Claude en la próxima sesión.</span></div>
    </div>`;
  panel.hidden = false;
  for (const canvas of panel.querySelectorAll("[data-ale-face]")) {
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    drawFace(ctx, canvas.dataset.aleFace, 34);
  }
  paintLibShapes();
  layoutLibShapes();
  libEditor.blinkAt = performance.now() + 2200;
  cancelAnimationFrame(libEditor.frame);
  libEditor.last = performance.now();
  libEditor.frame = requestAnimationFrame(animateLibEditor);
};
const closeAgentEditor = () => {
  const panel = byId("agent-lib-editor");
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  cancelAnimationFrame(libEditor.frame);
  agentLibrary.editingId = null;
};
const paintLibShapes = () => {
  const agent = editingAgent();
  for (const canvas of byId("agent-lib-editor").querySelectorAll("[data-ale-shape-canvas]")) {
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 112, 112);
    ctx.scale(112 / AVATAR_SIZE, 112 / AVATAR_SIZE);
    const points = outlineOf(canvas.dataset.aleShapeCanvas);
    const path = new Path2D();
    points.forEach(([x, y], index) => (index ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    ctx.fillStyle = canvas.dataset.aleShapeCanvas === agent?.avatar.shape ? "#d4d4d8" : "#71717a";
    ctx.fill(path);
  }
};
const layoutLibShapes = () => {
  const agent = editingAgent();
  const selected = SHAPES.indexOf(agent?.avatar.shape ?? "pocket");
  for (const [index, button] of [...byId("agent-lib-editor").querySelectorAll("[data-ale-shape]")].entries()) {
    const offset = index - selected;
    const [x, y] = ARC_POSITIONS[Math.min(Math.abs(offset), ARC_POSITIONS.length - 1)];
    const isFar = Math.abs(offset) >= ARC_POSITIONS.length;
    button.style.transform = `translate(${Math.sign(offset) * (isFar ? x + 40 : x)}px, ${y}px)`;
    button.style.opacity = isFar ? "0" : "1";
    button.setAttribute("aria-selected", String(offset === 0));
  }
};
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const animateLibEditor = (now) => {
  const agent = editingAgent();
  const canvas = byId("ale-avatar");
  if (!agent || !canvas) return;
  const dt = Math.min(0.05, (now - libEditor.last) / 1000);
  libEditor.last = now;
  // Ring: slow spin (as captured), with any impulse decaying; faces stay upright.
  libEditor.spin = (libEditor.spin + (2.9 + libEditor.spinVelocity) * dt) % 360;
  libEditor.spinVelocity *= Math.pow(0.12, dt);
  const ring = byId("ale-ring");
  ring.style.transform = `rotate(${libEditor.spin}deg)`;
  for (const slot of ring.children) {
    const angle = (Number(slot.dataset.index) * 360) / EMOTIONS.length;
    slot.style.transform = `rotate(${angle}deg) translateY(-116px)`;
    slot.firstElementChild.style.transform = `rotate(${-(angle + libEditor.spin)}deg)`;
  }
  // Morph and face change.
  let outline = outlineOf(agent.avatar.shape);
  if (libEditor.morph) {
    libEditor.morph.t = Math.min(1, libEditor.morph.t + dt / 0.55);
    const k = easeInOutCubic(libEditor.morph.t);
    outline = libEditor.morph.to.map((point, index) => [libEditor.morph.from[index][0] + (point[0] - libEditor.morph.from[index][0]) * k, libEditor.morph.from[index][1] + (point[1] - libEditor.morph.from[index][1]) * k]);
    libEditor.morph.current = outline;
    if (libEditor.morph.t >= 1) libEditor.morph = null;
  }
  libEditor.face.t = Math.min(1, libEditor.face.t + dt / 0.3);
  const face = libEditor.face.t < 0.5 ? libEditor.face.from : libEditor.face.to;
  const squeeze = libEditor.face.t < 1 ? Math.max(0.08, Math.abs(1 - 2 * easeInOutCubic(libEditor.face.t))) : 1;
  let blink = 1;
  if (now > libEditor.blinkAt) {
    const t = (now - libEditor.blinkAt) / 130;
    blink = t < 1 ? Math.max(0.1, Math.abs(1 - 2 * t)) : 1;
    if (t >= 1) libEditor.blinkAt = now + 2000 + Math.random() * 2800;
  }
  libEditor.look.x += (libEditor.look.tx - libEditor.look.x) * Math.min(1, dt * 8);
  libEditor.look.y += (libEditor.look.ty - libEditor.look.y) * Math.min(1, dt * 8);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const float = Math.sin(now / 625) * 3.2;
  const breathe = 1 + Math.sin(now / 476) * 0.014;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.translate(81, 81 + float);
  ctx.scale(breathe * 0.9, breathe * 0.9);
  ctx.translate(-81, -81);
  drawAgentAvatar(ctx, AVATAR_SIZE, agent.avatar, { outline, blink, face, squeeze, lookX: libEditor.look.x, lookY: libEditor.look.y });
  libEditor.frame = requestAnimationFrame(animateLibEditor);
};
document.addEventListener("pointermove", (event) => {
  const canvas = document.getElementById("ale-avatar");
  if (!canvas || byId("agent-lib-editor").hidden) return;
  const rect = canvas.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy) || 1, reach = Math.min(1, distance / 260);
  libEditor.look.tx = (dx / distance) * reach * 2.2;
  libEditor.look.ty = (dy / distance) * reach * 1.6;
});
byId("agent-lib-editor").addEventListener("click", (event) => {
  const agent = editingAgent();
  if (!agent) return;
  if (event.target.closest("[data-ale-close]")) return closeAgentEditor();
  const emotion = event.target.closest("[data-ale-emotion]");
  if (emotion && emotion.dataset.aleEmotion !== agent.avatar.emotion) {
    libEditor.face = { from: agent.avatar.emotion, to: emotion.dataset.aleEmotion, t: 0 };
    libEditor.spinVelocity += 70;
    for (const button of byId("agent-lib-editor").querySelectorAll("[data-ale-emotion]")) button.setAttribute("aria-pressed", String(button === emotion));
    return saveEditingAgent({ avatar: { ...agent.avatar, emotion: emotion.dataset.aleEmotion } }, { now: true });
  }
  const shape = event.target.closest("[data-ale-shape]");
  if (shape && shape.dataset.aleShape !== agent.avatar.shape) {
    libEditor.morph = { from: libEditor.morph?.current ?? outlineOf(agent.avatar.shape), to: outlineOf(shape.dataset.aleShape), t: 0 };
    saveEditingAgent({ avatar: { ...agent.avatar, shape: shape.dataset.aleShape } }, { now: true });
    layoutLibShapes();
    return paintLibShapes();
  }
  const gem = event.target.closest("[data-ale-color]");
  if (gem) {
    for (const button of byId("agent-lib-editor").querySelectorAll("[data-ale-color]")) button.setAttribute("aria-pressed", String(button === gem));
    return saveEditingAgent({ avatar: { ...agent.avatar, color: gem.dataset.aleColor } }, { now: true });
  }
  const tool = event.target.closest("[data-ale-tool]");
  if (tool) {
    const tools = new Set(agent.tools ?? []);
    if (tools.has(tool.dataset.aleTool)) tools.delete(tool.dataset.aleTool);
    else tools.add(tool.dataset.aleTool);
    tool.setAttribute("aria-pressed", String(tools.has(tool.dataset.aleTool)));
    return saveEditingAgent({ tools: [...tools] });
  }
  const trigger = event.target.closest("[data-ale-trigger]");
  if (trigger) {
    const triggers = { ...(agent.triggers ?? {}), [trigger.dataset.aleTrigger]: trigger.getAttribute("aria-pressed") !== "true" };
    trigger.setAttribute("aria-pressed", String(triggers[trigger.dataset.aleTrigger]));
    return saveEditingAgent({ triggers }, { now: true });
  }
  const model = event.target.closest("[data-ale-model]");
  if (model) {
    for (const button of byId("agent-lib-editor").querySelectorAll("[data-ale-model]")) button.setAttribute("aria-checked", String(button === model));
    return saveEditingAgent({ model: model.dataset.aleModel }, { now: true });
  }
  const scope = event.target.closest("[data-ale-scope]");
  if (scope) {
    for (const button of byId("agent-lib-editor").querySelectorAll("[data-ale-scope]")) button.setAttribute("aria-checked", String(button === scope));
    byId("agent-lib-editor").querySelector(".ale-workspaces").hidden = scope.dataset.aleScope !== "workspaces";
    const changes = { scope: scope.dataset.aleScope };
    if (scope.dataset.aleScope === "workspaces" && !(agent.workspaceIds ?? []).length && state.workspaceId) changes.workspaceIds = [state.workspaceId];
    if (changes.workspaceIds) for (const box of byId("agent-lib-editor").querySelectorAll("[data-agent-ws]")) box.checked = changes.workspaceIds.includes(box.dataset.agentWs);
    return saveEditingAgent(changes, { now: true });
  }
  if (event.target.closest("[data-ale-delete]")) {
    void confirmAction({ title: `¿Borro a ${agent.name}?`, detail: `<p>Deja de estar disponible para Claude. ${agent.builtin ? "Si es de fábrica, vuelve con «Restaurar los de fábrica»." : ""}</p>`, confirmLabel: "Borrar" }).then(async (isConfirmed) => {
      if (!isConfirmed) return;
      await api(`/agents/${agent.id}`, { method: "DELETE" }).catch(() => {});
      agentLibrary.list = agentLibrary.list.filter((candidate) => candidate.id !== agent.id);
      closeAgentEditor();
      renderAgentLibrary();
    });
  }
});
byId("agent-lib-editor").addEventListener("input", (event) => {
  const field = event.target.closest("[data-ale-field]");
  if (field) {
    const value = field.dataset.aleField === "skills" ? field.value.split(",").map((skill) => skill.trim()).filter(Boolean) : field.value;
    saveEditingAgent({ [field.dataset.aleField]: value });
    if (field.dataset.aleField === "name") byId("agent-lib-editor").querySelector(".ale-head h2").textContent = field.value || "Agente";
  }
  const custom = event.target.closest("[data-ale-custom]");
  const agent = editingAgent();
  if (custom && agent) saveEditingAgent({ avatar: { ...agent.avatar, color: custom.value } });
  const list = event.target.closest("[data-ale-trigger-list]");
  if (list && agent) saveEditingAgent({ triggers: { ...(agent.triggers ?? {}), [list.dataset.aleTriggerList]: list.value.split(",").map((word) => word.trim()).filter(Boolean) } });
});
byId("agent-lib-editor").addEventListener("change", (event) => {
  const box = event.target.closest("[data-agent-ws]");
  if (!box) return;
  const ids = [...byId("agent-lib-editor").querySelectorAll("[data-agent-ws]:checked")].map((input) => input.dataset.agentWs);
  saveEditingAgent({ workspaceIds: ids }, { now: true });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !byId("agent-lib-editor").hidden) closeAgentEditor();
});
agentDoc = initAgentDoc({
  root: byId("agents-doc"),
  api,
  escapeHtml,
  notify,
  confirmAction,
  avatarCanvas,
  paintAgentAvatars,
  agents: () => agentLibrary.list,
  openEditor: (agentId) => openAgentLibEditor(agentId),
  useAgent: (agentId) => {
    setView("workspaces");
    const prompt = byId("prompt");
    prompt.value = `${prompt.value.trim() ? `${prompt.value.trimEnd()} ` : ""}@${agentId} `;
    autosizePrompt();
    prompt.focus();
  },
  newAgent: () => byId("agents-new").click(),
  gemNames: GEM_NAMES,
  modelChoices: MODEL_CHOICES,
  toolChoices: TOOL_CHOICES,
  workspaceName: (workspaceId) => state.workspaces.find((workspace) => workspace.id === workspaceId)?.name,
  onChange: async ({ reload = false, removed = null } = {}) => {
    if (removed) agentLibrary.list = agentLibrary.list.filter((agent) => agent.id !== removed);
    if (reload) {
      agentLibrary.list = await api("/agents").catch(() => agentLibrary.list);
      agentLibrary.loadedAt = Date.now();
    }
    renderAgentLibrary();
  },
});
// Documento / Tarjetas: which of the two the Agentes view shows.
const applyAgentsMode = () => {
  const mode = agentsMode();
  byId("agents-view").classList.toggle("is-doc", mode === "doc");
  byId("agents-grid").hidden = mode === "doc";
  byId("agents-doc").hidden = mode !== "doc";
  for (const button of document.querySelectorAll("[data-agents-mode]")) button.setAttribute("aria-selected", String(button.dataset.agentsMode === mode));
};
for (const button of document.querySelectorAll("[data-agents-mode]")) {
  button.addEventListener("click", () => {
    localStorage.setItem("lens-ws-agents-mode", button.dataset.agentsMode);
    applyAgentsMode();
    if (button.dataset.agentsMode === "doc") void agentDoc.show();
    else renderAgentLibrary();
  });
}
applyAgentsMode();

// "¿Mandarlos al Mentor a entrenar?": when a run that used agents ends (only with "Sugerir entrenamiento al
// terminar" on), a notice with a box per agent. "Entrenar" trains them with that session alone; the answer —
// either one — closes the offer on the server, so it never shows again for that run.
const trainOffers = new Map();
const trainJobs = new Map();
const gemColor = (color) => {
  const gem = GEMS.find(([name]) => name === color);
  return gem ? `rgb(${gem[1].join(" ")})` : /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : "var(--dim)";
};
const agentNameOf = (agentId) => agentLibrary.list.find((agent) => agent.id === agentId)?.name ?? agentId;
const trainOfferBody = (entry) =>
  `<span class="train-offer">${entry.offer.agentIds
    .map((agentId) => `<label class="train-agent"><input type="checkbox" data-train-run="${escapeHtml(entry.offer.runId)}" data-train-agent="${escapeHtml(agentId)}"${entry.selected.has(agentId) ? " checked" : ""}><span class="train-av" style="background: ${gemColor(agentLibrary.list.find((agent) => agent.id === agentId)?.avatar?.color)}"></span>${escapeHtml(agentNameOf(agentId))}</label>`)
    .join("")}</span>`;
const openAgentPage = (agentId) => {
  localStorage.setItem("lens-ws-agents-mode", "doc");
  setView("agents");
  applyAgentsMode();
  void agentDoc?.select(agentId);
};
const showTrainOffer = async (offer) => {
  if (!offer?.runId || trainOffers.has(offer.runId)) return;
  if (!agentLibrary.list.length) await loadAgentLibrary({ quiet: true });
  const entry = { offer, selected: new Set(offer.agentIds) };
  trainOffers.set(offer.runId, entry);
  const count = offer.agentIds.length;
  notify({
    id: `train-offer-${offer.runId}`,
    kind: "mentor",
    title: `Usaste ${count === 1 ? "1 agente" : `${count} agentes`} en esta tarea · ¿Mandarlos al Mentor a entrenar?`,
    body: trainOfferBody(entry),
    persistent: true,
    actions: [
      { label: "Entrenar", tone: "primary", run: () => void startTraining(entry) },
      { label: "Ahora no", run: () => void api(`/mentor/offers/${encodeURIComponent(offer.runId)}/dismiss`, { method: "POST" }).catch(() => {}) },
    ],
  });
};
const startTraining = async (entry) => {
  const agentIds = entry.offer.agentIds.filter((agentId) => entry.selected.has(agentId));
  const noticeId = `train-job-${entry.offer.runId}`;
  if (!agentIds.length) {
    notify({ id: noticeId, kind: "error", title: "No elegiste ningún agente", body: "Marca al menos uno para entrenarlo." });
    trainOffers.delete(entry.offer.runId);
    return showTrainOffer(entry.offer);
  }
  notify({ id: noticeId, kind: "mentor", title: "El Mentor está entrenando…", body: `${escapeHtml(agentIds.map(agentNameOf).join(", "))} · con esta sesión`, persistent: true });
  try {
    const job = await api("/mentor/train", { method: "POST", body: { sessionId: entry.offer.sessionId, agentIds, runId: entry.offer.runId } });
    trainJobs.set(job.id, noticeId);
    pollTrainJob(job.id);
  } catch (error) {
    notify({ id: noticeId, kind: "error", title: "El Mentor no pudo entrenar", body: escapeHtml(error.message), persistent: true });
  }
};
const pollTrainJob = (jobId) =>
  setTimeout(async () => {
    if (!trainJobs.has(jobId)) return;
    const job = await api(`/mentor/jobs/${jobId}`).catch(() => null);
    if (job && job.state !== "running") return finishTrainJob(job);
    pollTrainJob(jobId);
  }, 3000);
const finishTrainJob = (job) => {
  const noticeId = trainJobs.get(job?.id);
  if (!noticeId) return;
  trainJobs.delete(job.id);
  if (job.state === "error") return notify({ id: noticeId, kind: "error", title: "El Mentor no terminó", body: escapeHtml(job.error ?? ""), persistent: true });
  const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
  const stats = Object.entries(job.report?.perAgent ?? {});
  const parts = stats.map(([agentId, agentStats]) => {
    const what = !agentStats.calls
      ? "no lo llamaste en esta sesión"
      : [agentStats.suggestions && count(agentStats.suggestions, "sugerencia", "sugerencias"), agentStats.comments && `${agentStats.comments} en espera de otra sesión`].filter(Boolean).join(" y ") || "sin cambios";
    return `<a href="#" data-open-agent="${escapeHtml(agentId)}">${escapeHtml(agentNameOf(agentId))}</a>: ${what}`;
  });
  const withSuggestions = stats.filter(([, agentStats]) => agentStats.suggestions);
  const total = withSuggestions.reduce((sum, [, agentStats]) => sum + agentStats.suggestions, 0);
  const title = total
    ? `${count(total, "sugerencia", "sugerencias")} para ${agentNameOf(withSuggestions[0][0])}${withSuggestions.length > 1 ? ` y ${withSuggestions.length - 1} más` : ""}`
    : "El Mentor terminó sin sugerencias";
  notify({
    id: noticeId,
    kind: "mentor",
    title,
    body: parts.join(" · "),
    persistent: true,
    actions: (withSuggestions.length ? withSuggestions : stats).slice(0, 2).map(([agentId]) => ({ label: `Ver ${agentNameOf(agentId)}`, run: () => openAgentPage(agentId) })),
  });
  if (document.body.dataset.view === "agents") void agentDoc?.show();
};
document.addEventListener("change", (event) => {
  const box = event.target.closest?.("[data-train-agent]");
  const entry = box && trainOffers.get(box.dataset.trainRun);
  if (!entry) return;
  if (box.checked) entry.selected.add(box.dataset.trainAgent);
  else entry.selected.delete(box.dataset.trainAgent);
  // The composer notices re-render from their stored body: keep it in step with the boxes.
  const live = liveNotices.get(`train-offer-${entry.offer.runId}`);
  if (live) live.body = trainOfferBody(entry);
});
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("[data-open-agent]");
  if (link) {
    event.preventDefault();
    return openAgentPage(link.dataset.openAgent);
  }
  // Closing the offer with ✕ counts as "Ahora no".
  const closed = event.target.closest?.('[data-notice-dismiss^="train-offer-"]');
  if (closed) void api(`/mentor/offers/${encodeURIComponent(closed.dataset.noticeDismiss.slice("train-offer-".length))}/dismiss`, { method: "POST" }).catch(() => {});
});
// Offers made while no tab was open (or before a reload) still show, until answered.
void api("/mentor/offers").then((offers) => offers.slice(-3).forEach((offer) => void showTrainOffer(offer))).catch(() => {});
// Ajustes → Notificaciones: "Sugerir entrenamiento al terminar" (the same switch as in the Mentor's settings).
const mentorOfferSwitch = byId("pref-mentorOffer");
const syncMentorOfferSwitch = async () => {
  const mentor = await api("/mentor").catch(() => null);
  if (mentor && mentorOfferSwitch) mentorOfferSwitch.setAttribute("aria-checked", String(Boolean(mentor.config.suggestOnFinish)));
};
mentorOfferSwitch?.addEventListener("click", async () => {
  const next = mentorOfferSwitch.getAttribute("aria-checked") !== "true";
  mentorOfferSwitch.setAttribute("aria-checked", String(next));
  await api("/mentor", { method: "PATCH", body: { suggestOnFinish: next } }).catch(() => mentorOfferSwitch.setAttribute("aria-checked", String(!next)));
});
for (const opener of document.querySelectorAll('.rail-item[data-view="settings"], [data-settings-nav="notifications"]')) opener.addEventListener("click", () => void syncMentorOfferSwitch());
void syncMentorOfferSwitch();

// Oficina: the workspaces as rooms and their sessions as Mochis (office.js).
const office = (officeView = initOffice({
  state,
  escapeHtml,
  mochiAttrs,
  pedidosCountOf: (workspaceId) => (pedidosByWorkspace.get(workspaceId) ?? []).filter((pedido) => !["listo", "revisar"].includes(pedido.state)).length,
  openWorkspace: (workspaceId) => {
    setView("workspaces");
    return openWorkspace(workspaceId);
  },
  openRunSession: (run) => {
    setView("workspaces");
    return openRunSession(run);
  },
}));
// Pestañas guardadas (its own view, like the board).
const tabsView = initTabsView({ api, notify, escapeHtml });
// The Notas view is wired once the edge notes exist (end of this file).
let notesView = null;
let copyView = null;
// ── Transferir: files between PCs on the same wifi (transfer.mjs). A full view: connect another PC (link
// or code) and see who's connected; send files to one or all and follow what comes and goes; and who else is on the
// network, with the ones that also run Lens marked so you can open theirs. ──
const transferUi = { data: null, to: "all", copied: "", renaming: null };
const TRANSFER_ICONS = {
  self: `<path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path><path d="M8 21h8M12 16v5"></path>`,
  pc: `<path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path><path d="M8 21h8M12 16v5"></path>`,
  router: `<rect x="3" y="13" width="18" height="7" rx="2"></rect><path d="M7 16.5h.01M11 16.5h.01M8 9a6 6 0 0 1 8 0M5.5 6.5a10 10 0 0 1 13 0"></path>`,
  device: `<rect x="4" y="4" width="16" height="16" rx="3"></rect><circle cx="12" cy="12" r="3"></circle>`,
};
const transferSize = (bytes) => {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
};
const isTransferShown = () => document.body.dataset.view === "transfer";
const loadTransfer = async ({ fresh = false, scan = false } = {}) => {
  if (!transferUi.data) renderTransfer();
  transferUi.data = await api(`/transfer${fresh ? "?fresh" : ""}`).catch((error) => ({ error: error.message }));
  renderTransfer();
  // The network list is scanned when you open the view, unless the last scan is under two minutes old.
  if (scan && transferUi.data.lan && !transferUi.data.lan.scanning && Date.now() - transferUi.data.lan.at > 120_000) void scanTransferNetwork();
};
const scanTransferNetwork = async () => {
  const lan = await api("/transfer/scan", { method: "POST" }).catch(() => null);
  if (lan && transferUi.data) transferUi.data.lan = lan;
  renderTransfer();
};
const transferItemRow = (item) => {
  const isIn = item.direction === "in";
  const isBusy = ["recibiendo", "subiendo"].includes(item.state);
  const percent = item.size ? Math.min(100, Math.round((item.received / item.size) * 100)) : 0;
  const extension = (/\.([a-z0-9]{1,4})$/i.exec(item.name)?.[1] ?? "file").toLowerCase();
  const detail = isBusy
    ? `${isIn ? "Recibiendo" : "Subiendo"} · ${transferSize(item.received)} de ${transferSize(item.size)}`
    : item.state === "error"
      ? `<span class="tr-bad">${escapeHtml(item.error ?? "Falló")}</span>`
      : `${transferSize(item.size)} · ${isIn ? `de ${escapeHtml(item.peerName)}` : `para ${escapeHtml(item.peerName)}${item.downloads ? ` · descargado${item.downloads > 1 ? ` ${item.downloads} veces` : ""}` : " · esperando que lo descarguen"}`} · ${escapeHtml(relativeTime(item.at))}`;
  const actions = isIn && item.state === "recibido"
    ? `<button type="button" class="tr-icon" data-tr-show="${item.id}" title="Mostrar en la carpeta" aria-label="Mostrar en la carpeta"><svg viewBox="0 0 24 24" width="15" height="15"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path></svg></button>`
    : !isIn && !isBusy
      ? `<button type="button" class="tr-icon" data-tr-remove="${item.id}" title="Dejar de ofrecerlo" aria-label="Dejar de ofrecerlo"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M18 6 6 18M6 6l12 12"></path></svg></button>`
      : "<span></span>";
  return `<li class="tr-item" data-tr-item="${item.id}">
    <span class="tr-ext tr-${isIn ? "in" : "out"}">${escapeHtml(extension)}</span>
    <span class="tr-name"><b title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</b><span>${detail}</span></span>
    ${actions}
    ${isBusy ? `<span class="tr-bar"><i style="width:${percent}%"></i></span>` : ""}
  </li>`;
};
const transferLanRow = (device) => {
  const title = device.name ?? device.label;
  const isRenaming = transferUi.renaming === device.key;
  const name = isRenaming
    ? `<input class="tr-rename" data-tr-rename-input="${escapeHtml(device.key)}" value="${escapeHtml(device.name ?? "")}" placeholder="${escapeHtml(device.label)}" maxlength="40">`
    : `<b>${escapeHtml(title)}</b>`;
  const detail = `${escapeHtml(device.ip)}${device.name ? ` · ${escapeHtml(device.label)}` : ""}${device.privateMac ? " · MAC privada" : ""}`;
  const lens = device.hasLens && !device.isSelf ? `<a class="tr-lens" href="http://${escapeHtml(device.ip)}:4361/" target="_blank" rel="noopener" title="Abrir su Transferir: te pedirá el código de esa PC">Tiene Lens · Abrir</a>` : "";
  const rename = device.isSelf ? "" : `<button type="button" class="tr-icon" data-tr-rename="${escapeHtml(device.key)}" title="Ponerle nombre" aria-label="Ponerle nombre"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg></button>`;
  return `<li class="tr-lan${device.isSelf ? " is-self" : ""}" title="${escapeHtml(device.mac ?? "")}">
    <span class="tr-lan-icon tr-kind-${device.kind}"><svg viewBox="0 0 24 24" width="17" height="17">${TRANSFER_ICONS[device.kind] ?? TRANSFER_ICONS.device}</svg></span>
    <span class="tr-name">${name}<span>${detail}</span></span>
    ${lens}${rename}
  </li>`;
};
const renderTransfer = () => {
  const host = byId("transfer-body");
  const netChip = byId("transfer-net");
  if (!host) return;
  const data = transferUi.data;
  if (!data) return void (host.innerHTML = `<p class="gh-none">Preparando la transferencia…</p>`);
  if (data.error) return void (host.innerHTML = `<p class="gh-none is-error">${escapeHtml(data.error)}</p>`);
  const { network, lan } = data;
  const isReady = network.proxyReady && network.firewallReady;
  netChip.className = `tv-net${isReady ? " is-ready" : " is-pending"}`;
  netChip.innerHTML = `<i></i>${isReady ? `Red lista · ${escapeHtml(network.lanIp ?? "")}` : "Falta abrir el puerto en Windows"}`;
  const setup = isReady
    ? ""
    : `<section class="tr-card tr-setup">
        <h3>Falta abrir el puerto en Windows</h3>
        <p>Las otras PCs no llegan a WSL por sí solas. Corre esto una vez en <b>PowerShell como administrador</b>:</p>
        <pre class="tr-code">${escapeHtml(network.setup.join("\n"))}</pre>
        <div class="tr-row">
          <button type="button" class="ghost" data-tr-copy="setup">${transferUi.copied === "setup" ? "Copiado" : "Copiar comandos"}</button>
          <button type="button" class="ghost" data-tr-recheck>Ya lo corrí, revisar</button>
        </div>
        <p class="tr-hint">${network.proxyReady ? "El puerto ya se reenvía; falta la regla del firewall." : "Falta el reenvío del puerto."} Tu red wifi tiene que estar como <b>privada</b> en Windows.</p>
      </section>`;
  const peers = data.peers;
  if (!peers.some((peer) => peer.id === transferUi.to)) transferUi.to = "all";
  const targets = [`<option value="all">Todos los dispositivos conectados</option>`, ...peers.map((peer) => `<option value="${peer.id}"${transferUi.to === peer.id ? " selected" : ""}>${escapeHtml(peer.name)}</option>`)].join("");
  const copyIcon = transferUi.copied === "link" ? `<svg viewBox="0 0 24 24" width="13" height="13"><path d="M20 6 9 17l-5-5"></path></svg>` : `<svg viewBox="0 0 24 24" width="13" height="13"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 0 1 2-2h10"></path></svg>`;
  // Only computers: the router and phones (randomized MAC, iPhone port) stay out of the list.
  // Only the other PCs with Workspaces open (their Transferir answers on 4361); the rest of the wifi is noise.
  const lanDevices = (lan?.devices ?? []).filter((device) => device.hasLens && !device.isSelf);
  host.innerHTML = `
    <div class="tv-col tv-left">
      <section class="tr-card tr-pair">
        <h3>Conecta otra PC</h3>
        <p>En el navegador de la otra PC, abre esta dirección:</p>
        <div class="tr-url"><span class="mono">${escapeHtml(data.url)}</span><button type="button" class="tr-icon" data-tr-copy="link" title="Copiar el link con el acceso (entra sin pedir el código)" aria-label="Copiar link">${copyIcon}</button></div>
        <p>Y escribe este código:</p>
        <div class="tr-pin" aria-label="Código ${data.pin.split("").join(" ")}">${data.pin.split("").map((digit) => `<span>${digit}</span>`).join("")}</div>
        <button type="button" class="tr-link" data-tr-newcode>Cambiar código (desconecta a todos)</button>
      </section>
      <section class="tr-card">
        <h3>Conectados${peers.length ? ` · ${peers.length}` : ""}</h3>
        ${peers.length
          ? `<ul class="tr-peers">${peers.map((peer) => `<li><span class="tr-dot${peer.online ? " is-on" : ""}"></span><span class="tr-name"><b>${escapeHtml(peer.name)}</b><span>${escapeHtml(peer.device)}${peer.online ? " · en línea" : " · desconectado"}</span></span><button type="button" class="tr-icon" data-tr-kick="${peer.id}" title="Desconectar" aria-label="Desconectar ${escapeHtml(peer.name)}"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M18 6 6 18M6 6l12 12"></path></svg></button></li>`).join("")}</ul>`
          : `<p>Todavía no se conectó nadie. Cuando otra PC entre con el link o el código, aparece aquí.</p>`}
      </section>
    </div>
    <div class="tv-col tv-center">
      ${setup}
      <section class="tr-card">
        <h3>Mandar</h3>
        <label class="tr-drop" id="tr-drop">
          <svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path></svg>
          <b>Arrastra archivos aquí</b>
          <span>o haz clic para elegirlos</span>
          <input type="file" multiple hidden id="tr-files">
        </label>
        <label class="tr-to">Para <select id="tr-to"${peers.length ? "" : " disabled"}>${targets}</select></label>
      </section>
      <section class="tr-card tr-activity">
        <div class="tr-head"><h3>Actividad</h3><button type="button" class="tr-link" data-tr-folder title="${escapeHtml(data.folder)}">Abrir carpeta de recibidos</button></div>
        ${data.items.length ? `<ul class="tr-items">${data.items.map(transferItemRow).join("")}</ul>` : `<p>Lo que mandes o recibas aparece aquí. Lo recibido se guarda en <span class="mono">${escapeHtml(data.folder)}</span>.</p>`}
      </section>
    </div>
    <div class="tv-col tv-right">
      <section class="tr-card tr-network">
        <div class="tr-head">
          <h3>Computadores en tu red${lanDevices.length ? ` · ${lanDevices.length}` : ""}</h3>
          <button type="button" class="ghost tr-scan" data-tr-scan ${lan?.scanning ? "disabled" : ""}>${lan?.scanning ? `<span class="tr-spin"></span>Buscando…` : "Buscar de nuevo"}</button>
        </div>
        ${lan?.error ? `<p class="tr-bad">${escapeHtml(lan.error)}</p>` : ""}
        ${lanDevices.length
          ? `<ul class="tr-lans">${lanDevices.map(transferLanRow).join("")}</ul><p class="tr-hint">Ábrela para pasarle archivos: te pedirá el código de esa PC.${lan.at ? ` Revisado ${escapeHtml(relativeTime(lan.at))}.` : ""}</p>`
          : `<p>${lan?.scanning ? "Buscando PCs en la red…" : lan?.at ? "Ninguna otra PC de tu red tiene Workspaces abierto. Ábrelo allá y busca de nuevo." : "Todavía no se buscó en la red."}</p>`}
      </section>
    </div>`;
  if (transferUi.renaming) {
    const input = host.querySelector("[data-tr-rename-input]");
    input?.focus();
    input?.select();
  }
};
// Progress of one row without rebuilding the whole view.
const patchTransferItem = (item) => {
  const items = transferUi.data?.items;
  if (!items) return;
  const index = items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) items[index] = item;
  else items.unshift(item);
  const row = document.querySelector(`[data-tr-item="${item.id}"]`);
  if (!row || index < 0) return renderTransfer();
  row.outerHTML = transferItemRow(item);
};
const onTransferEvent = (event) => {
  if (event.action === "received") {
    notify({ id: `transfer-${event.item.id}`, kind: "finished", title: "Llegó un archivo", body: `${event.item.name} (${transferSize(event.item.size)}) desde ${event.item.peerName}.`, actions: [{ label: "Mostrar", tone: "primary", run: () => void api("/transfer/open", { method: "POST", body: { id: event.item.id } }) }] });
  } else if (event.action === "joined") {
    notify({ id: `transfer-peer-${event.peer.id}`, kind: "info", title: `${event.peer.name} se conectó`, body: "Ya puede mandarte archivos y recibir los tuyos." });
  }
  if (!isTransferShown() || !transferUi.data) return;
  if (event.action === "item" || event.action === "received") patchTransferItem(event.item);
  else if (!transferUi.renaming) void loadTransfer();
};
const sendTransferFiles = (files) => {
  for (const file of files) {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/transfer/send?name=${encodeURIComponent(file.name)}&size=${file.size}&to=${encodeURIComponent(transferUi.to)}`);
    request.onload = () => {
      if (request.status === 200) return;
      let message = "No se pudo mandar";
      try {
        message = JSON.parse(request.responseText).error ?? message;
      } catch {}
      notify({ id: `transfer-error-${file.name}`, kind: "error", title: `No se mandó ${file.name}`, body: message });
    };
    request.send(file);
  }
};
const saveTransferName = async (key, name) => {
  transferUi.renaming = null;
  const lan = await api(`/transfer/devices/${encodeURIComponent(key)}`, { method: "PUT", body: { name } }).catch(() => null);
  if (lan && transferUi.data) transferUi.data.lan = lan;
  renderTransfer();
};
const transferView = byId("transfer-view");
transferView?.addEventListener("click", async (event) => {
  const target = event.target;
  const copy = target.closest("[data-tr-copy]");
  if (copy && transferUi.data) {
    const which = copy.dataset.trCopy;
    try {
      await navigator.clipboard.writeText(which === "setup" ? transferUi.data.network.setup.join("\n") : transferUi.data.link);
    } catch {
      return;
    }
    transferUi.copied = which;
    renderTransfer();
    setTimeout(() => {
      transferUi.copied = "";
      renderTransfer();
    }, 1600);
    return;
  }
  if (target.closest("[data-tr-recheck]")) return void loadTransfer({ fresh: true });
  if (target.closest("[data-tr-scan]")) return void scanTransferNetwork();
  if (target.closest("[data-tr-newcode]")) {
    transferUi.data = await api("/transfer/code", { method: "POST" }).catch(() => transferUi.data);
    return renderTransfer();
  }
  const rename = target.closest("[data-tr-rename]");
  if (rename) {
    transferUi.renaming = rename.dataset.trRename;
    return renderTransfer();
  }
  const kick = target.closest("[data-tr-kick]");
  if (kick) return void api(`/transfer/peers/${kick.dataset.trKick}`, { method: "DELETE" }).then(() => loadTransfer());
  const remove = target.closest("[data-tr-remove]");
  if (remove) return void api(`/transfer/items/${remove.dataset.trRemove}`, { method: "DELETE" }).then(() => loadTransfer());
  const show = target.closest("[data-tr-show]");
  if (show) return void api("/transfer/open", { method: "POST", body: { id: show.dataset.trShow } });
  if (target.closest("[data-tr-folder]")) return void api("/transfer/open", { method: "POST", body: {} });
});
transferView?.addEventListener("keydown", (event) => {
  const input = event.target.closest?.("[data-tr-rename-input]");
  if (!input) return;
  if (event.key === "Enter") void saveTransferName(input.dataset.trRenameInput, input.value);
  if (event.key === "Escape") {
    transferUi.renaming = null;
    renderTransfer();
  }
});
transferView?.addEventListener("focusout", (event) => {
  const input = event.target.closest?.("[data-tr-rename-input]");
  if (input && transferUi.renaming === input.dataset.trRenameInput) void saveTransferName(input.dataset.trRenameInput, input.value);
});
transferView?.addEventListener("change", (event) => {
  if (event.target.id === "tr-to") transferUi.to = event.target.value;
  if (event.target.id === "tr-files") {
    sendTransferFiles(event.target.files);
    event.target.value = "";
  }
});
// The whole view takes a drop, not only the box.
transferView?.addEventListener("dragover", (event) => {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  byId("tr-drop")?.classList.add("is-over");
});
transferView?.addEventListener("dragleave", (event) => {
  if (!transferView.contains(event.relatedTarget)) byId("tr-drop")?.classList.remove("is-over");
});
transferView?.addEventListener("drop", (event) => {
  if (!event.dataTransfer?.files.length) return;
  event.preventDefault();
  byId("tr-drop")?.classList.remove("is-over");
  sendTransferFiles(event.dataTransfer.files);
});

let attachmentsView = null;
const setView = (view) => {
  document.body.dataset.view = view;
  try {
    localStorage.setItem("lens-ws-view", view);
  } catch {}
  for (const item of document.querySelectorAll(".rail-item[data-view]")) {
    item.setAttribute("aria-current", String(item.dataset.view === view));
  }
  byId("settings").hidden = view !== "settings";
  byId("work-panel").hidden = view !== "panel";
  byId("board").hidden = view !== "board";
  byId("tabs-view").hidden = view !== "tabs";
  byId("office-view").hidden = view !== "office";
  byId("notes-view").hidden = view !== "notes";
  byId("copy-view").hidden = view !== "copy";
  if (view === "copy") copyView?.show();
  byId("transfer-view").hidden = view !== "transfer";
  if (view === "transfer") void loadTransfer({ scan: true });
  if (view === "notes") notesView?.show();
  byId("attachments-view").hidden = view !== "attachments";
  if (view === "attachments") attachmentsView?.show();
  if (view === "office") {
    for (const workspace of state.workspaces) void loadPedidosCount(workspace.id);
    requestAnimationFrame(() => office.render());
  }
  if (view === "tabs") void tabsView.load();
  byId("agents-view").hidden = view !== "agents";
  if (view === "agents") void loadAgentLibrary().then(() => agentsMode() === "doc" && agentDoc?.show());
  else closeAgentEditor();
  if (view === "board") void loadBoard();
  byId("knowledge").hidden = view !== "knowledge";
  if (view === "knowledge") showKnowledge();
  if (view === "settings") renderSettings();
  if (view === "panel") loadWorkPanel();
};
for (const item of document.querySelectorAll(".rail-item[data-view]")) {
  item.addEventListener("click", () => setView(item.dataset.view));
}

const saveSettings = async (changes) => {
  state.settings = await api("/settings", { method: "PATCH", body: changes }).catch(() => state.settings);
};

const setupSettings = async () => {
  state.settings = await api("/settings").catch(() => ({ defaults: {}, agentationWake: true }));
  const defaults = [
    ["default-model", state.config.models, "model", "Modelo"],
    ["default-effort", state.config.efforts.map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort })), "effort", "Esfuerzo"],
    ["default-access", state.config.access, "access", "Acceso"],
  ];
  for (const [id, options, key, title] of defaults) {
    fillSelect(byId(id), options, state.settings.defaults[key]);
    enhanceSelect(byId(id), pickerFor(key, title));
    byId(id).addEventListener("change", () => saveSettings({ defaults: { [key]: byId(id).value } }));
  }
  setNotificationPreferences({ ...(state.settings.notifications ?? {}), desktop: appearance.desktopNotify === "on" });
  for (const toggle of document.querySelectorAll("[data-notify]")) {
    const key = toggle.dataset.notify;
    toggle.setAttribute("aria-checked", String(state.settings.notifications?.[key] ?? key !== "onlyWhenHidden"));
    toggle.addEventListener("click", () => {
      const next = toggle.getAttribute("aria-checked") !== "true";
      toggle.setAttribute("aria-checked", String(next));
      setNotificationPreferences({ [key]: next });
      saveSettings({ notifications: { [key]: next } });
    });
  }
  byId("notice-examples").addEventListener("click", showNoticeExamples);
  const wake = byId("setting-wake");
  wake.setAttribute("aria-checked", String(state.settings.agentationWake !== false));
  wake.addEventListener("click", () => {
    const next = wake.getAttribute("aria-checked") !== "true";
    wake.setAttribute("aria-checked", String(next));
    saveSettings({ agentationWake: next });
  });
};

const updateWorkspaceSetting = async (workspaceId, changes) => {
  const updated = await api(`/workspaces/${workspaceId}`, { method: "PATCH", body: changes }).catch(() => null);
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (updated && workspace) Object.assign(workspace, changes);
  renderSidebar();
  if (workspaceId === state.workspaceId) renderThread();
};

// ── Settings navigation: one section at a time, search across all of them ──
let settingsSection = "general";
try {
  settingsSection = localStorage.getItem("lens-ws-settings-section") || "general";
} catch {}
const showSettingsSection = (section) => {
  settingsSection = section;
  try {
    localStorage.setItem("lens-ws-settings-section", section);
  } catch {}
  byId("settings-search").value = "";
  applySettingsFilter();
};
const applySettingsFilter = () => {
  const query = byId("settings-search").value.trim().toLowerCase();
  for (const item of document.querySelectorAll("[data-settings-nav]")) item.setAttribute("aria-current", String(!query && item.dataset.settingsNav === settingsSection));
  for (const group of document.querySelectorAll("[data-settings-section]")) {
    if (!query) {
      group.hidden = group.dataset.settingsSection !== settingsSection;
      for (const row of group.querySelectorAll(".settings-row, .settings-workspace")) row.hidden = false;
      continue;
    }
    const titleMatches = group.querySelector("h2").textContent.toLowerCase().includes(query);
    let anyRow = false;
    for (const row of group.querySelectorAll(".settings-row, .settings-workspace")) {
      const rowMatches = titleMatches || row.textContent.toLowerCase().includes(query);
      row.hidden = !rowMatches;
      anyRow ||= rowMatches;
    }
    group.hidden = !(titleMatches || anyRow);
  }
};
for (const item of document.querySelectorAll("[data-settings-nav]")) item.addEventListener("click", () => showSettingsSection(item.dataset.settingsNav));
byId("settings-search").addEventListener("input", applySettingsFilter);

// ── Ajustes → Estados: the studio. Everything you touch goes to a draft that only the preview shows; «Aplicar»
// saves it in the appearance prefs (and so in MySQL and the seeds), «Descartar» goes back to what is saved. ──
const STATE_SAVED_KEY = "lens-ws-state-palettes";
const STATE_SWATCHES = ["#c6f432", "#a5b4fc", "#a78bfa", "#22d3ee", "#4da3ff", "#f472b6", "#34d399", "#ff9f43", "#f5a524", "#ff8d97", "#ededed"];
const MOCHI_SWATCHES = ["#3b9eff", "#a78bfa", "#22d3ee", "#34d399", "#f5a524", "#f472b6"];
const STATE_NODE = { working: "is-live", subagent: "is-live is-sub", approval: "is-approval", question: "is-approval is-question", done: "is-done", error: "is-error", unread: "is-new", idle: "" };
const STATE_SAMPLE_TITLE = { working: "Personalización de colores", subagent: "Dónde está lo de Instagram", approval: "Scraper de referencias", question: "Revisar el onboarding", done: "Levantar Workspaces", error: "Configurar el puente", unread: "Soporte multiplataforma", idle: "Lo más pesado" };
const STATE_SAMPLE_WHEN = { working: "ahora", subagent: "1 min", approval: "3 min", question: "5 min", done: "8 min", error: "1 h", unread: "12 min", idle: "2 h" };
const STATE_GROUND = "#1a1a1a";
const ST_ICON = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>',
  warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path><path d="M12 9v4M12 17h.01"></path></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><path d="M17 21v-8H7v8M7 3v5h8"></path></svg>',
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"></path></svg>',
  drop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3z"></path></svg>',
};
const studio = { draft: null, tab: "templates", open: null, hexDraft: {}, mochiHexDraft: {}, family: "pro-", version: 0 };
const cloneSettings = (settings) => JSON.parse(JSON.stringify(settings));
const savedPalettes = () => {
  try {
    const list = JSON.parse(localStorage.getItem(STATE_SAVED_KEY) || "[]");
    return Array.isArray(list) ? list.filter((palette) => palette?.colors) : [];
  } catch {
    return [];
  }
};
const storePalettes = (list) => {
  try {
    localStorage.setItem(STATE_SAVED_KEY, JSON.stringify(list));
  } catch {}
};
// Plantillas: a whole look in one go (palette, loaders, Mochi and «unificar»). Every color passes 3:1 on #1a1a1a.
const STATE_TEMPLATES = [
  { id: "grafito", label: "Grafito clásico", hint: "Lo de siempre: lima al trabajar y ámbar al pedir permiso.", palette: "grafito", loader: "px-spiral", loaderColor: "indigo" },
  { id: "terminal", label: "Terminal", hint: "Verde fósforo y un ecualizador, como una consola de antes.", colors: { working: "#39ff6a", subagent: "#8bd450", approval: "#e6db74", question: "#66d9ef", done: "#a6e22e", error: "#ff6e6e", unread: "#50fa7b", idle: "#6b7d6b" }, loader: "pro-bars", loaderColor: "state", loaders: { subagent: "px-rain" }, mochi: { working: { anim: "searching" } } },
  { id: "neon", label: "Neón noche", hint: "Colores encendidos y un cometa que no para.", palette: "neon", loader: "pro-comet", loaderColor: "state", loaders: { subagent: "pro-orbit" } },
  { id: "pastel", label: "Pastel suave", hint: "Tonos claros y puntos que respiran.", palette: "pastel", loader: "pro-breath", loaderColor: "state" },
  { id: "zen", label: "Zen", hint: "Todo calmo: ondas lentas y un Mochi que piensa sin apuro.", colors: { working: "#9ad1c4", subagent: "#b9b4e8", approval: "#e8c48f", question: "#a9cfe8", done: "#a8d5a2", error: "#e8a3a3", unread: "#c8e3f0", idle: "#7d7d7d" }, loader: "pro-breath", loaderColor: "state", loaders: { subagent: "pro-waves" }, mochi: { working: { anim: "thinking" }, subagent: { anim: "thinking" }, done: { anim: "idle" }, error: { anim: "ratelimit" } } },
  { id: "arcade", label: "Arcade", hint: "Colores vivos, órbita y un Mochi que gira al terminar.", colors: { working: "#ffe14d", subagent: "#ff4dd2", approval: "#ff9f1c", question: "#4dd2ff", done: "#3dff8f", error: "#ff4d6a", unread: "#b48cff", idle: "#7a7a9a" }, loader: "pro-orbit", loaderColor: "state", loaders: { subagent: "pro-comet" }, mochi: { done: { anim: "dizzy" } } },
  { id: "atardecer", label: "Atardecer", hint: "Naranjas y rosas cálidos con un anillo orbital.", palette: "atardecer", loader: "pro-orbit", loaderColor: "state" },
  { id: "alto", label: "Alto contraste", hint: "Colores bien separados y fáciles de leer, pensada para accesibilidad.", colors: { working: "#ffe600", subagent: "#ff9eff", approval: "#ffb000", question: "#00e5ff", done: "#00ff85", error: "#ff5c5c", unread: "#8fb8ff", idle: "#a3a3a3" }, loader: "pro-bars", loaderColor: "state" },
];
const STATE_TEMPLATES_KEY = "lens-ws-state-templates";
const templateSettings = (template) => ({
  stateUnify: "on",
  statePalette: template.palette ?? "custom",
  stateColors: { ...(template.colors ?? {}) },
  stateLoaders: { ...(template.loaders ?? {}) },
  stateMochi: cloneSettings(template.mochi ?? {}),
  loader: template.loader,
  loaderColor: template.loaderColor,
});
const savedTemplates = () => {
  try {
    const list = JSON.parse(localStorage.getItem(STATE_TEMPLATES_KEY) || "[]");
    return Array.isArray(list) ? list.filter((template) => template?.settings) : [];
  } catch {
    return [];
  }
};
const storeTemplates = (list) => {
  try {
    localStorage.setItem(STATE_TEMPLATES_KEY, JSON.stringify(list));
  } catch {}
};
// Built-in ones by id, yours as "mine:<id>".
const allTemplates = () => [
  ...STATE_TEMPLATES.map((template) => ({ id: template.id, label: template.label, hint: template.hint, settings: templateSettings(template) })),
  ...savedTemplates().map((template) => ({ id: `mine:${template.id}`, label: template.name, hint: "Tu plantilla", settings: template.settings, isMine: true })),
];
const sortedEntries = (object) => Object.keys(object ?? {}).sort().map((key) => [key, object[key] && typeof object[key] === "object" ? sortedEntries(object[key]) : object[key]]);
const configKey = (settings) => JSON.stringify([settings.stateUnify, settings.statePalette, sortedEntries(settings.stateColors), sortedEntries(settings.stateLoaders), sortedEntries(settings.stateMochi), settings.loader, settings.loaderColor]);
const templateStatus = (settings) => {
  const key = configKey(settings);
  const templates = allTemplates();
  const exact = templates.find((template) => configKey(template.settings) === key);
  if (exact) return { template: exact, modified: false };
  const base = templates.find((template) => template.id === settings.stateTemplate);
  return base ? { template: base, modified: true } : null;
};
const loadTemplate = (id) => {
  const template = allTemplates().find((candidate) => candidate.id === id);
  if (!template) return;
  Object.assign(studio.draft, cloneSettings(template.settings), { stateTemplate: id });
  if (!loaderOptions().some((option) => option.id === studio.draft.loader)) studio.draft.loader = APPEARANCE_DEFAULTS.loader;
  studio.hexDraft = {};
  studio.mochiHexDraft = {};
};
const templateSummary = (settings) => {
  const status = templateStatus(settings);
  if (!status) return "Sin plantilla";
  return status.modified ? `Basada en ${status.template.label} · modificada` : status.template.label;
};
const draftColors = (draft) => Object.fromEntries(STATE_KEYS.map((key) => [key, stateColorOf(draft, key)]));
// How many things differ from what is saved: each scalar, and each state inside the maps.
const studioChanges = () => {
  const saved = stateSettings();
  const draft = studio.draft;
  let count = ["stateUnify", "statePalette", "loader", "loaderColor"].filter((key) => draft[key] !== saved[key]).length;
  for (const map of ["stateColors", "stateLoaders", "stateMochi"]) {
    for (const key of new Set([...Object.keys(draft[map]), ...Object.keys(saved[map])])) {
      if (JSON.stringify(draft[map][key]) !== JSON.stringify(saved[map][key])) count += 1;
    }
  }
  return count;
};
// The loader each state shows: Trabajando is the main one, Subagente its own (or Trabajando's); the rest none.
const studioLoaderOf = (key) => {
  const draft = studio.draft;
  if (key === "working") return draft.loader;
  if (key === "subagent") return draft.stateLoaders.subagent || draft.loader;
  return "none";
};
const loaderTitle = (id) => (id === "none" ? "Ninguno" : loaderOptions().find((option) => option.id === id)?.title ?? id);
const studioLoaderSwatch = (key) => {
  if (studio.draft.loaderColor === "state") return `var(--state-${key})`;
  return (LOADER_COLORS.find((color) => color.id === studio.draft.loaderColor) ?? LOADER_COLORS[0]).swatch;
};
const studioLoader = (id, key, size = "") => {
  if (!id || id === "none") return '<span class="st-tag">Ninguno</span>';
  if (isCssLoader(id)) return `<span class="st-loader${size}" data-loader-fixed><span class="pixels" data-pattern="${id}" style="--loader-swatch: ${studioLoaderSwatch(key)}">${"<i></i>".repeat(9)}</span></span>`;
  return `<span class="st-loader${size}" data-loader-fixed><span class="loader-pick-dmx" data-dmx-host="${id}" data-dmx-key="${key}"></span></span>`;
};
const studioMochi = (name, css) => `<canvas class="mochi" data-mochi="${name}" width="${css * 2}" height="${css * 2}" style="width: ${css}px; height: ${css}px" aria-hidden="true"></canvas>`;
const animLabel = (anim) => MOCHI_ANIMS.find(([id]) => id === anim)?.[1] ?? anim;
const contrastNote = (hex, { low = "Casi no se ve" } = {}) => {
  const ratio = contrastRatio(hex, STATE_GROUND);
  return ratio < 3
    ? `<div class="st-warn">${ST_ICON.warn}${low} sobre ${STATE_GROUND} · ${formatRatio(ratio)}. Elige uno más claro.</div>`
    : `<div class="st-contrast">${ST_ICON.check}<b>Se lee bien</b> sobre ${STATE_GROUND} · ${formatRatio(ratio)}</div>`;
};
const sampleRow = (key, { current = false, title = STATE_SAMPLE_TITLE[key] } = {}) => `<span class="st-row${current ? " is-current" : ""}${key === "unread" ? " is-unread" : ""}" data-k="${key}">
    <span class="session-node ${STATE_NODE[key]}" aria-hidden="true"></span><b>${escapeHtml(title)}</b><time>${STATE_SAMPLE_WHEN[key]}</time>
    <small class="${["unread", "idle"].includes(key) ? "" : "is-act"}">${escapeHtml(STATE_INFO[key].sample)}</small></span>`;

const renderStatesStudio = () => {
  const host = byId("states-studio");
  if (!host || !studio.draft) return;
  const draft = studio.draft;
  const isUnified = draft.stateUnify !== "off";
  // Keep the focus where it was across the re-render (same data-st-* attributes).
  const active = host.contains(document.activeElement) ? document.activeElement : null;
  const signature = active ? [...active.attributes].filter((attribute) => attribute.name.startsWith("data-st-")).map((attribute) => `[${attribute.name}="${CSS.escape(attribute.value)}"]`).join("") : "";
  const caret = active?.selectionStart;
  for (const dmx of host.querySelectorAll("[data-dmx-host]")) window.LensDotMatrix?.unmount(dmx);

  host.dataset.unify = isUnified ? "on" : "off";
  for (const key of STATE_KEYS) host.style.setProperty(`--state-${key}`, stateColorOf(draft, key));
  studio.version += 1;
  const prefix = `lensdraft${studio.version}`;
  registerMochiStates(prefix, draft);
  const mochi = (key, css) => studioMochi(`${prefix}-${key}`, css);
  const changes = studioChanges();
  const colors = draftColors(draft);

  const bar = `<div class="st-bar">
      <p class="st-bar-lead">Elige cómo se ve cada estado de una corrida. La vista previa cambia al instante; «Aplicar» lo lleva a la app.</p>
      <button type="button" class="st-btn is-quiet" data-st-fullscreen><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"></path></svg>Ver en pantalla completa</button>
      <div class="st-draft" data-count="${changes}" aria-live="polite">
        <span>${changes === 0 ? "Sin cambios" : changes === 1 ? "1 cambio sin aplicar" : `${changes} cambios sin aplicar`}</span>
        <button type="button" class="st-btn is-ghost" data-st-discard ${changes ? "" : "disabled"}>Descartar</button>
        <button type="button" class="st-btn is-primary" data-st-apply ${changes ? "" : "disabled"}>Aplicar</button>
      </div>
    </div>`;

  const workspaceHead = (name, color, meta) => `<div class="st-ws" style="--w: ${color}"><i></i>${name}<small>${meta}</small></div>`;
  const island = (key, activity) =>
    key === "idle"
      ? `<span class="st-island is-rest" data-k="idle">${mochi("idle", 26)}</span>`
      : `<span class="st-island" data-k="${key}">${mochi(key, 30)}<span class="st-it"><b>Lens-Mochi</b><span>${escapeHtml(activity)}</span></span>${["working", "subagent"].includes(key) && studioLoaderOf(key) !== "none" ? studioLoader(studioLoaderOf(key), key) : ""}</span>`;
  const stage = `<div class="st-stage" aria-label="Vista previa">
      <div class="st-side">
        ${workspaceHead("Lens-Mochi", "#ff8d97", "4")}
        <div class="st-list">${sampleRow("working", { current: true })}${sampleRow("subagent")}${sampleRow("unread")}${sampleRow("idle")}</div>
        ${workspaceHead("Wasin", "#f5a524", "master")}
        <div class="st-list">${sampleRow("approval")}${sampleRow("question")}</div>
        ${workspaceHead("ERP", "#4da3ff", "rediseno")}
        <div class="st-list">${sampleRow("done")}${sampleRow("error")}</div>
      </div>
      <div class="st-main">
        <div class="st-top">${island("working", "Leyendo island-motion.js")}</div>
        <div class="st-body">
          <span class="st-pin" data-k="working"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle class="st-trk" cx="15" cy="15" r="12"></circle><circle class="st-fil" cx="15" cy="15" r="12" stroke-dasharray="30 76"></circle></svg><span><b>Personalización de colores de estados y carga</b><small>2 de 5 · Detectar estados de la app</small></span></span>
          <div class="st-msg">Haz un mockup de la configuración y detecta qué estados existen en la app.</div>
          <div class="st-tool" data-k="subagent">${studioLoader(studioLoaderOf("subagent"), "subagent")}Agent<span>explorador · inventario de estados</span><em>Subagente · 3 pasos</em></div>
          <div class="st-thinking">${studioLoader(draft.loader, "working")}Pensando</div>
        </div>
      </div>
    </div>`;

  const frames = [
    ["working", "1 · Trabajando", "0:00", "Leyendo app.js"],
    ["approval", "2 · Pide permiso", "0:42", "Espera tu permiso"],
    ["subagent", "3 · Subagente", "1:05", "Un subagente: leyendo"],
    ["done", "4 · Listo", "3:18", "Listo"],
    ["idle", "5 · En calma", "3:26", ""],
  ];
  const story = `<div class="st-story" aria-label="Una corrida, paso a paso">${frames
    .map(([key, label, when, activity]) => `<div class="st-frame"><div class="st-frame-k"><b>${label}</b><span>${when}</span></div>${island(key, activity)}<p>Mochi: <span>${escapeHtml(animLabel(mochiAnimOf(draft, key)))}</span>${["working", "subagent"].includes(key) ? ` · Loader: <span>${escapeHtml(loaderTitle(studioLoaderOf(key)))}</span>` : ""}</p></div>`)
    .join("")}</div>`;

  const tabs = `<div class="st-tabs" role="tablist" aria-label="Secciones de Estados">
      ${[["templates", "Plantillas"], ["palette", "Paleta"], ["states", "Por estado"], ["loaders", "Loaders"], ["mochi", "Mochi"]].map(([id, label]) => `<button type="button" class="st-tab" role="tab" data-st-tab="${id}" aria-selected="${studio.tab === id}">${label}</button>`).join("")}
      <div class="st-unify">
        <button type="button" class="switch" role="switch" data-st-unify aria-checked="${isUnified}" aria-label="Unificar colores de estado"><i></i></button>
        <span><b>Unificar colores de estado</b><small>${isUnified ? "Un color por estado en la barra, la isla, Mochi y el mensaje fijado" : "Hoy Trabajando sale en lima, cian y azul"}</small></span>
        <span class="st-was" aria-hidden="true"><i style="background: #c6f432"></i><i style="background: #22d3ee"></i><i style="background: #3b9eff"></i>${ST_ICON.arrow}<i style="background: var(--state-working)"></i></span>
      </div>
    </div>`;

  let panel = "";
  if (studio.tab === "templates") {
    const saved = stateSettings();
    const savedStatus = templateStatus(saved);
    const draftKey = configKey(draft);
    const card = (template, index) => {
      const settings = template.settings;
      const tplPrefix = `${prefix}t${index}`;
      registerMochiStates(tplPrefix, settings);
      const working = stateColorOf(settings, "working");
      const swatch = settings.loaderColor === "state" ? working : (LOADER_COLORS.find((color) => color.id === settings.loaderColor) ?? LOADER_COLORS[0]).swatch;
      const loader = isCssLoader(settings.loader)
        ? `<span class="st-loader is-lg" data-loader-fixed><span class="pixels" data-pattern="${settings.loader}" style="--loader-swatch: ${swatch}">${"<i></i>".repeat(9)}</span></span>`
        : `<span class="st-loader is-lg" data-loader-fixed><span class="loader-pick-dmx" data-dmx-host="${escapeHtml(settings.loader)}" data-dmx-color="${escapeHtml(swatch)}"></span></span>`;
      const isActive = savedStatus?.template.id === template.id && !savedStatus.modified;
      const isBase = savedStatus?.template.id === template.id && savedStatus.modified;
      const inDraft = !isActive && configKey(settings) === draftKey;
      const tag = isActive ? '<span class="st-tag is-on">Activa</span>' : isBase ? '<span class="st-tag">Base · modificada</span>' : inDraft ? '<span class="st-tag">En la vista previa</span>' : "";
      return `<div class="st-tpl${isActive ? " is-active" : ""}" aria-current="${isActive}">
          <div class="st-tpl-stage">${studioMochi(`${tplPrefix}-working`, 40)}${loader}
            <span class="st-tpl-nodes">${STATE_KEYS.map((key) => `<i style="--c: ${stateColorOf(settings, key)}" title="${STATE_INFO[key].label}"></i>`).join("")}</span></div>
          <div class="st-tpl-text"><b>${escapeHtml(template.label)}</b>${tag}<small>${escapeHtml(template.hint)}</small></div>
          <div class="st-tpl-foot">
            ${template.isMine ? `<button type="button" class="st-btn is-ghost" data-st-template-del="${escapeHtml(template.id)}" aria-label="Borrar ${escapeHtml(template.label)}">Borrar</button>` : ""}
            <button type="button" class="st-btn ${inDraft ? "is-ghost" : "is-quiet"}" data-st-template="${escapeHtml(template.id)}" ${inDraft ? "disabled" : ""}>${inDraft ? "En uso" : "Usar"}</button>
          </div>
        </div>`;
    };
    const builtIn = allTemplates().filter((template) => !template.isMine);
    const mine = allTemplates().filter((template) => template.isMine);
    panel = `<div class="st-sec-h"><h3>Plantillas</h3><p>Un look completo de una vez: paleta, loaders, Mochi y el interruptor Unificar. «Usar» lo lleva a la vista previa; «Aplicar» lo guarda.</p></div>
      <p class="st-tpl-now">Guardada: <b>${escapeHtml(templateSummary(saved))}</b>${changes ? ` · En la vista previa: <b>${escapeHtml(templateSummary(draft))}</b>` : ""}</p>
      <div class="st-tpls">${builtIn.map((template, index) => card(template, index)).join("")}</div>
      <div class="st-mine">
        <div class="st-mine-head"><div><div class="settings-label">Mis plantillas</div><div class="settings-hint">${mine.length ? "Tus combinaciones guardadas. Úsalas o bórralas cuando quieras." : "Aún no guardas ninguna. Guarda lo que ves en la vista previa para volver a ello."}</div></div><button type="button" class="st-btn is-primary" data-st-save-template>${ST_ICON.save}Guardar como plantilla</button></div>
        ${mine.length ? `<div class="st-tpls" style="margin-top: 12px">${mine.map((template, index) => card(template, builtIn.length + index)).join("")}</div>` : ""}
      </div>`;
  } else if (studio.tab === "palette") {
    const custom = draft.statePalette === "custom" || Object.keys(draft.stateColors).length > 0;
    const dotKeys = ["working", "approval", "subagent", "done", "error", "unread"];
    const mine = savedPalettes();
    panel = `<div class="st-sec-h"><h3>Paleta</h3><p>Un juego de colores para todos los estados. Después cambias el que quieras en Por estado.</p></div>
      <div class="st-presets">
        ${STATE_PALETTES.map((palette) => `<button type="button" class="st-preset" data-st-palette="${palette.id}" aria-pressed="${!custom && draft.statePalette === palette.id}"><span class="st-dots">${dotKeys.map((key) => `<i style="--c: ${paletteColor(palette.id, key)}"></i>`).join("")}</span><span>${palette.label}${palette.hint ? ` <small>${palette.hint}</small>` : ""}</span></button>`).join("")}
        <button type="button" class="st-preset${custom ? "" : " is-custom"}" data-st-palette="custom" aria-pressed="${custom}"><span class="st-dots">${dotKeys.map((key) => `<i style="--c: ${colors[key]}"></i>`).join("")}</span><span>Personalizada</span></button>
      </div>
      <div class="st-mine">
        <div class="st-mine-head"><div><div class="settings-label">Mis paletas</div><div class="settings-hint">${mine.length ? "Toca una para usarla en la vista previa." : "Aún no guardas ninguna. Guarda la combinación actual para volver a ella."}</div></div><button type="button" class="st-btn is-primary" data-st-save-palette>${ST_ICON.save}Guardar como paleta</button></div>
        <div class="st-mine-slots">
          ${mine.map((palette) => `<div class="st-slot" role="button" tabindex="0" data-st-mine="${escapeHtml(palette.id)}" aria-pressed="${STATE_KEYS.every((key) => palette.colors[key] === colors[key])}"><span class="st-bars">${["working", "approval", "done", "error"].map((key) => `<i style="--c: ${HEX_COLOR.test(palette.colors[key] ?? "") ? palette.colors[key] : "transparent"}"></i>`).join("")}</span>${escapeHtml(palette.name)}<button type="button" class="st-slot-del" data-st-mine-del="${escapeHtml(palette.id)}" aria-label="Borrar ${escapeHtml(palette.name)}" title="Borrar">${ST_ICON.x}</button></div>`).join("")}
          ${'<div class="st-slot is-ghost" aria-hidden="true"><span class="st-bars"><i></i><i></i><i></i></span><span></span></div>'.repeat(Math.max(0, 3 - mine.length))}
        </div>
      </div>`;
  } else if (studio.tab === "states") {
    const head = '<div class="st-tr is-head" aria-hidden="true"><span>Estado</span><span>Color</span><span>Loader</span><span>Mochi</span><span>Así se ve</span><span></span></div>';
    const editor = (key) => {
      const hex = colors[key];
      const typed = studio.hexDraft[key];
      const isBad = typed != null && !HEX_COLOR.test(typed);
      const hasLoader = ["working", "subagent"].includes(key);
      const loaderChoices = key === "working" ? [...new Set([draft.loader, ...PRO_LOADERS.map((option) => option.id)])] : ["", "none", ...PRO_LOADERS.map((option) => option.id)];
      const current = key === "working" ? draft.loader : draft.stateLoaders.subagent ?? "";
      const chipPrefix = `${prefix}-x${key}`;
      const library = window.MochiEngine;
      for (const [anim] of MOCHI_ANIMS) {
        const base = mochiPristine?.[anim];
        if (!library?.BOT_STATES || !base) continue;
        const own = mochiColorOf(draft, key);
        const color = own ? hexToUnitRgb(own) : base.color;
        library.BOT_STATES[`${chipPrefix}-${anim}`] = { ...base, color, badge: base.badge ? { ...base.badge, color } : null, lensBase: anim };
      }
      return `<div class="st-edit" data-k="${key}">
        <div class="st-box"><h4>Color</h4>
          <div class="st-sgrid">${STATE_SWATCHES.map((color) => `<button type="button" style="--c: ${color}" data-st-color="${color}" aria-pressed="${color === hex}" aria-label="${color}" title="${color}"></button>`).join("")}</div>
          <div class="st-hexrow">
            <input class="st-hex" data-st-hex="${key}" value="${escapeHtml(typed ?? hex)}" aria-invalid="${isBad}" aria-label="Color de ${STATE_INFO[key].label} en hex" spellcheck="false" autocomplete="off" maxlength="7">
            <button type="button" class="st-btn is-quiet" data-st-pick="${key}">${ST_ICON.drop}Otro color</button>
            <input type="color" class="st-color-input" data-st-native="${key}" value="${hex}" tabindex="-1" aria-hidden="true">
            ${draft.stateColors[key] ? `<button type="button" class="st-btn is-ghost" data-st-reset="${key}">Volver a la paleta</button>` : ""}
          </div>
          <div data-st-hex-msg="${key}">${isBad ? `<div class="st-warn">${ST_ICON.warn}Usa el formato #RRGGBB</div>` : contrastNote(hex)}</div>
        </div>
        <div class="st-box"><h4>${hasLoader ? "Loader en la barra y el panel" : "Loader"}</h4>${
          hasLoader
            ? `<div class="st-chips">${loaderChoices.map((id) => `<button type="button" class="st-chip" data-st-sloader="${id}" aria-pressed="${id === current}">${id === "" ? `${studioLoader(draft.loader, key)}Como Trabajando` : id === "none" ? '<span class="st-tag">Ninguno</span>Solo el nodo' : `${studioLoader(id, key)}${escapeHtml(loaderTitle(id))}`}</button>`).join("")}</div>`
            : '<p class="settings-hint">Este estado no muestra loader: lo cuentan el nodo y Mochi.</p>'
        }</div>
        <div class="st-box"><h4>Mochi de la isla</h4><div class="st-chips">${MOCHI_ANIMS.map(([anim, label]) => `<button type="button" class="st-chip" data-st-anim="${anim}" aria-pressed="${anim === mochiAnimOf(draft, key)}">${studioMochi(`${chipPrefix}-${anim}`, 26)}${escapeHtml(label)}</button>`).join("")}</div></div>
      </div>`;
    };
    const rows = STATE_KEYS.map((key) => {
      const hex = colors[key];
      const ratio = contrastRatio(hex, STATE_GROUND);
      const isOpen = studio.open === key;
      const loaderCell = ["working", "subagent"].includes(key) ? `${studioLoader(studioLoaderOf(key), key)}${escapeHtml(loaderTitle(studioLoaderOf(key)))}` : `<span class="st-tag">${key === "unread" ? "Halo" : "Ninguno"}</span>`;
      return `<button type="button" class="st-tr" data-k="${key}" data-st-row="${key}" aria-expanded="${isOpen}">
          <span class="st-name"><b>${STATE_INFO[key].label}</b><small>${STATE_INFO[key].hint}</small></span>
          <span><span class="st-cell"><span class="st-swatch"></span><span class="mono">${hex}</span></span>${ratio < 3 ? `<span class="st-warn">${ST_ICON.warn}Casi no se ve · ${formatRatio(ratio)}</span>` : ""}</span>
          <span class="st-cell">${loaderCell}</span>
          <span class="st-cell">${mochi(key, 22)}${escapeHtml(animLabel(mochiAnimOf(draft, key)))}</span>
          <span class="st-cell">${sampleRow(key)}</span>
          <span class="st-chev">${ST_ICON.chevron}</span>
        </button>${isOpen ? editor(key) : ""}`;
    }).join("");
    panel = `<div class="st-sec-h"><h3>Por estado</h3><p>Cada estado con su color, loader y Mochi. ${isUnified ? "Con colores unificados, el color de la fila se usa en la barra lateral, la isla, Mochi y el mensaje fijado." : "Sin unificar, el color se usa en la barra lateral."}</p></div>
      <div class="st-table">${head}${rows}</div>`;
  } else if (studio.tab === "loaders") {
    const tags = (id) => [id === draft.loader ? "Trabajando" : "", draft.stateLoaders.subagent === id ? "Subagente" : ""].filter(Boolean);
    panel = `<div class="st-sec-h"><h3>Loaders</h3><p>La animación mientras Claude trabaja: junto a «Pensando», en la barra lateral y en las pestañas.</p></div>
      <div class="st-card">
        <div class="loader-families" role="tablist" aria-label="Familias de loaders">${LOADER_FAMILIES.map((family) => `<button type="button" role="tab" class="loader-family" data-st-family="${family.prefix}" aria-selected="${family.prefix === studio.family}">${family.label}${family.prefix === "pro-" ? ` <span class="st-tag">${PRO_LOADERS.length} nuevos</span>` : ""}</button>`).join("")}</div>
        <div class="st-lgrid">${loaderOptions()
          .filter((option) => option.id.startsWith(studio.family))
          .map((option) => `<button type="button" class="st-ltile" data-st-loader="${option.id}" aria-pressed="${option.id === draft.loader}"><span class="st-tags">${tags(option.id).map((tag) => `<span class="st-tag">${tag}</span>`).join("")}</span>${studioLoader(option.id, draft.stateLoaders.subagent === option.id && option.id !== draft.loader ? "subagent" : "working", " is-lg")}${escapeHtml(option.title)}</button>`)
          .join("")}</div>
        <p class="settings-hint" style="margin-top: 10px">Toca uno para Trabajando. El de Subagente se elige en Por estado. Los 6 de píxeles y los de la lente siguen en sus pestañas.</p>
      </div>
      <div class="st-card"><div class="st-row-set">
        <div><div class="settings-label">Color del loader</div><div class="settings-hint">El acento del tema, uno fijo o el del estado del lugar donde aparece.</div></div>
        <div class="st-lcolors">${LOADER_COLORS.map((color) =>
          color.id === "state"
            ? `<button type="button" class="st-lcolor is-state" data-st-lcolor="state" aria-pressed="${draft.loaderColor === "state"}" aria-label="Por estado" title="Por estado"><i style="--c: var(--state-working)"></i><i style="--c: var(--state-approval)"></i><i style="--c: var(--state-done)"></i><i style="--c: var(--state-error)"></i></button>`
            : `<button type="button" class="st-lcolor" data-st-lcolor="${color.id}" style="--swatch: ${color.swatch}" aria-pressed="${draft.loaderColor === color.id}" aria-label="${color.label}" title="${color.label}"></button>`).join("")}
          <span class="settings-hint" style="margin: 0">${escapeHtml((LOADER_COLORS.find((color) => color.id === draft.loaderColor) ?? LOADER_COLORS[0]).label)}</span></div>
      </div></div>`;
  } else {
    const keys = ["working", "approval", "subagent", "question", "done", "error", "idle"];
    panel = `<div class="st-sec-h"><h3>Mochi</h3><p>Color y animación del Mochi de la isla en cada estado. ${isUnified ? "Con colores unificados toma el color del estado." : "Sin unificar, cada estado usa el color de siempre de Mochi."}</p></div>
      <div class="st-mgrid">${keys
        .map((key) => {
          const own = draft.stateMochi[key]?.color;
          const typed = studio.mochiHexDraft[key];
          const isBad = typed != null && typed !== "" && !HEX_COLOR.test(typed);
          const warn = isBad ? `<div class="st-warn">${ST_ICON.warn}Usa el formato #RRGGBB</div>` : own && contrastRatio(own, STATE_GROUND) < 3 ? `<div class="st-warn">${ST_ICON.warn}Se pierde en la isla. Elige uno más claro.</div>` : "";
          return `<div class="st-mcard" data-k="${key}">
            <div class="st-mbig">${mochi(key, 52)}</div>
            <b>${STATE_INFO[key].label}</b>
            <div class="st-mcolors">
              <button type="button" class="st-lcolor is-follow" data-st-mcolor="" aria-pressed="${!own}" aria-label="${isUnified ? "Color del estado" : "Color de siempre"}" title="${isUnified ? "Color del estado" : "Color de siempre"}"></button>
              ${MOCHI_SWATCHES.map((color) => `<button type="button" class="st-lcolor" data-st-mcolor="${color}" style="--swatch: ${color}" aria-pressed="${own === color}" aria-label="${color}" title="${color}"></button>`).join("")}
              <input class="st-hex" data-st-mhex="${key}" value="${escapeHtml(typed ?? own ?? "")}" placeholder="#RRGGBB" aria-invalid="${isBad}" aria-label="Color de Mochi en ${STATE_INFO[key].label}, en hex" spellcheck="false" autocomplete="off" maxlength="7">
            </div>
            <div data-st-mhex-msg="${key}">${warn}</div>
            <label class="select"><span class="visually-hidden">Animación en ${STATE_INFO[key].label}</span><select data-st-manim="${key}">${MOCHI_ANIMS.map(([anim, label]) => `<option value="${anim}"${anim === mochiAnimOf(draft, key) ? " selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select></label>
          </div>`;
        })
        .join("")}</div>`;
  }

  host.innerHTML = `${bar}${stage}${story}${tabs}<div class="st-panel" role="tabpanel">${panel}</div>`;
  for (const dmx of host.querySelectorAll("[data-dmx-host]")) {
    const color = LOADER_COLORS.find((candidate) => candidate.id === draft.loaderColor) ?? LOADER_COLORS[0];
    const paint = dmx.dataset.dmxColor ? { color: dmx.dataset.dmxColor } : draft.loaderColor === "state" ? { color: `var(--state-${dmx.dataset.dmxKey || "working"})` } : color.solid ? { color: color.solid } : { colorPreset: color.id };
    window.LensDotMatrix?.mount(dmx, dmx.dataset.dmxHost, { size: 18, dotSize: 2.8, ...paint });
  }
  if (signature) {
    const again = host.querySelector(signature);
    again?.focus({ preventScroll: true });
    if (caret != null && again?.setSelectionRange) again.setSelectionRange(caret, caret);
  }
};

const setStudioColor = (key, hex) => {
  const draft = studio.draft;
  const base = paletteColor(draft.statePalette, key);
  if (hex.toLowerCase() === base.toLowerCase() && draft.statePalette !== "custom") delete draft.stateColors[key];
  else draft.stateColors[key] = hex.toLowerCase();
  delete studio.hexDraft[key];
};
const setStudioMochi = (key, patch) => {
  const next = { ...(studio.draft.stateMochi[key] ?? {}), ...patch };
  if (!next.anim || next.anim === MOCHI_DEFAULT_ANIM[key]) delete next.anim;
  if (!next.color) delete next.color;
  if (Object.keys(next).length) studio.draft.stateMochi[key] = next;
  else delete studio.draft.stateMochi[key];
};
const applyStudio = () => {
  const draft = studio.draft;
  setAppearance("stateUnify", draft.stateUnify);
  setAppearance("statePalette", draft.statePalette);
  for (const key of ["stateColors", "stateLoaders", "stateMochi"]) setAppearance(key, Object.keys(draft[key]).length ? JSON.stringify(draft[key]) : "");
  setAppearance("loader", draft.loader);
  setAppearance("loaderColor", draft.loaderColor);
  setAppearance("stateTemplate", draft.stateTemplate ?? "");
  applyStateTheme();
  refreshLoaders();
  renderSidebar();
  renderIsland();
  document.dispatchEvent(new Event("lens-states-applied"));
  studio.draft = cloneSettings(stateSettings());
  studio.hexDraft = {};
  studio.mochiHexDraft = {};
  renderStatesStudio();
};

const setupStatesStudio = () => {
  const host = byId("states-studio");
  if (!host) return;
  studio.draft = cloneSettings(stateSettings());
  if (!PRO_LOADERS.some((option) => option.id === appearance.loader)) studio.family = (LOADER_FAMILIES.find((family) => appearance.loader.startsWith(family.prefix)) ?? LOADER_FAMILIES[0]).prefix;
  host.addEventListener("click", (event) => {
    const target = event.target.closest("button, [data-st-mine]");
    if (!target || !host.contains(target)) return;
    const draft = studio.draft;
    const key = target.closest("[data-k]")?.dataset.k;
    const data = target.dataset;
    if (data.stApply != null) return applyStudio();
    if (data.stFullscreen != null) return openStatesDemo();
    if (data.stDiscard != null) {
      studio.draft = cloneSettings(stateSettings());
      studio.hexDraft = {};
      studio.mochiHexDraft = {};
    } else if (data.stTab) studio.tab = data.stTab;
    else if (data.stTemplate) loadTemplate(data.stTemplate);
    else if (data.stTemplateDel) storeTemplates(savedTemplates().filter((template) => `mine:${template.id}` !== data.stTemplateDel));
    else if (data.stSaveTemplate != null) {
      const list = savedTemplates();
      const used = new Set(list.map((template) => template.name));
      let number = list.length + 1;
      while (used.has(`Mi plantilla ${number}`)) number += 1;
      const id = Date.now().toString(36);
      const { stateTemplate, ...settings } = cloneSettings(draft);
      storeTemplates([...list, { id, name: `Mi plantilla ${number}`, settings }].slice(-12));
      draft.stateTemplate = `mine:${id}`;
      notify({ kind: "info", title: "Plantilla guardada", body: `Quedó como «Mi plantilla ${number}» en Mis plantillas.` });
    } else if (data.stUnify != null) draft.stateUnify = draft.stateUnify === "off" ? "on" : "off";
    else if (data.stPalette === "custom") {
      draft.stateColors = draftColors(draft);
      draft.statePalette = "custom";
      studio.tab = "states";
      studio.open ??= "working";
    } else if (data.stPalette) {
      draft.statePalette = data.stPalette;
      draft.stateColors = {};
      studio.hexDraft = {};
    } else if (data.stMineDel) {
      storePalettes(savedPalettes().filter((palette) => palette.id !== data.stMineDel));
    } else if (data.stMine) {
      const palette = savedPalettes().find((candidate) => candidate.id === data.stMine);
      if (!palette) return;
      draft.statePalette = "custom";
      draft.stateColors = Object.fromEntries(STATE_KEYS.filter((name) => HEX_COLOR.test(palette.colors[name] ?? "")).map((name) => [name, palette.colors[name]]));
    } else if (data.stSavePalette != null) {
      const list = savedPalettes();
      const used = new Set(list.map((palette) => palette.name));
      let number = list.length + 1;
      while (used.has(`Mi paleta ${number}`)) number += 1;
      storePalettes([...list, { id: Date.now().toString(36), name: `Mi paleta ${number}`, colors: draftColors(draft) }].slice(-12));
      notify({ kind: "info", title: "Paleta guardada", body: `Quedó como «Mi paleta ${number}» en Mis paletas.` });
    } else if (data.stRow) studio.open = studio.open === data.stRow ? null : data.stRow;
    else if (data.stColor && key) setStudioColor(key, data.stColor);
    else if (data.stPick) {
      const picker = host.querySelector(`[data-st-native="${data.stPick}"]`);
      try {
        picker?.showPicker();
      } catch {
        picker?.click();
      }
      return;
    } else if (data.stReset && key) {
      delete draft.stateColors[key];
      delete studio.hexDraft[key];
    } else if (data.stSloader != null && key) {
      if (key === "working") draft.loader = data.stSloader;
      else if (data.stSloader) draft.stateLoaders[key] = data.stSloader;
      else delete draft.stateLoaders[key];
    } else if (data.stAnim && key) setStudioMochi(key, { anim: data.stAnim });
    else if (data.stFamily) studio.family = data.stFamily;
    else if (data.stLoader) draft.loader = data.stLoader;
    else if (data.stLcolor) draft.loaderColor = data.stLcolor;
    else if (data.stMcolor != null && key) {
      setStudioMochi(key, { color: data.stMcolor });
      delete studio.mochiHexDraft[key];
    } else return;
    renderStatesStudio();
  });
  host.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key) || !event.target.matches?.("[data-st-mine]")) return;
    event.preventDefault();
    event.target.click();
  });
  // Hex fields: a valid color goes to the draft right away; anything else only shows the inline error.
  host.addEventListener("input", (event) => {
    const field = event.target;
    const typed = field.value.trim();
    if (field.dataset.stHex) {
      const key = field.dataset.stHex;
      if (HEX_COLOR.test(typed)) {
        setStudioColor(key, typed);
        return renderStatesStudio();
      }
      studio.hexDraft[key] = typed;
      field.setAttribute("aria-invalid", "true");
      host.querySelector(`[data-st-hex-msg="${key}"]`).innerHTML = `<div class="st-warn">${ST_ICON.warn}Usa el formato #RRGGBB</div>`;
    } else if (field.dataset.stMhex) {
      const key = field.dataset.stMhex;
      if (HEX_COLOR.test(typed) || typed === "") {
        setStudioMochi(key, { color: typed.toLowerCase() });
        delete studio.mochiHexDraft[key];
        return renderStatesStudio();
      }
      studio.mochiHexDraft[key] = typed;
      field.setAttribute("aria-invalid", "true");
      host.querySelector(`[data-st-mhex-msg="${key}"]`).innerHTML = `<div class="st-warn">${ST_ICON.warn}Usa el formato #RRGGBB</div>`;
    }
  });
  host.addEventListener("change", (event) => {
    const field = event.target;
    if (field.dataset.stNative) setStudioColor(field.dataset.stNative, field.value);
    else if (field.dataset.stManim) setStudioMochi(field.dataset.stManim, { anim: field.value });
    else return;
    renderStatesStudio();
  });
  // The preview follows the theme accent, and is drawn fresh whenever you open the section.
  document.querySelector('[data-settings-nav="states"]')?.addEventListener("click", renderStatesStudio);
  setupStatesDemo();
  renderStatesStudio();
};

// ── Estados a pantalla completa: a sample app drawn with the real CSS and a simulated run that loops through
// every state with your draft. All of it is pretend: no API, no runs, no pedidos. ──
const DEMO_TASKS = [
  ["Leer la configuración", "Leyendo styles.css"],
  ["Detectar estados de la app", "Buscando \"data-state\""],
  ["Armar la paleta", "Editando app.js"],
  ["Probar el contraste", "Corriendo node contrast.mjs"],
  ["Dejar la vista previa", "Comprobando el cambio"],
];
const DEMO_FRAMES = [
  ...DEMO_TASKS.map(([task, activity], index) => ({ key: "working", step: index + 1, task, activity })),
  { key: "approval", activity: "Necesita tu permiso" },
  { key: "subagent", activity: "Delegando: explorador" },
  { key: "question", activity: "Te hizo una pregunta" },
  { key: "done", activity: "Listo · 4 archivos" },
  { key: "error", activity: "Se detuvo con un error" },
  { key: "unread", activity: "Listo en otra sesión" },
  { key: "idle", activity: "Escribe abajo y despierta" },
];
const DEMO_SPEEDS = [["slow", "Lenta", 1.7], ["normal", "Normal", 1], ["fast", "Rápida", 0.55]];
const DEMO_STEP_MS = 2600;
const demo = { frame: 0, playing: true, speed: "normal", timer: 0, mochiKey: "", prefix: "", version: 0 };
const DEMO_ISLAND_STATE = { working: "working", subagent: "working", approval: "approval", question: "approval", done: "finished", error: "error", unread: "finished", idle: "rest" };

const renderDemoControls = () => {
  const dialog = byId("states-demo");
  const draft = studio.draft;
  const changes = studioChanges();
  const custom = draft.statePalette === "custom" || Object.keys(draft.stateColors).length > 0;
  const families = LOADER_FAMILIES.map((family) => {
    const options = loaderOptions().filter((option) => option.id.startsWith(family.prefix));
    return options.length ? `<optgroup label="${escapeHtml(family.label)}">${options.map((option) => `<option value="${option.id}"${option.id === draft.loader ? " selected" : ""}>${escapeHtml(option.title)}</option>`).join("")}</optgroup>` : "";
  }).join("");
  dialog.querySelector(".sd-bar").innerHTML = `
    <div class="sd-title"><h1>Vista previa de Estados</h1><p>${demo.reduced ? "Tienes el movimiento reducido: avanza con los estados de abajo." : "Una corrida de mentira, en bucle, con tu borrador. No toca tus sesiones."}</p></div>
    <button type="button" class="st-btn is-quiet" data-sd-play aria-pressed="${demo.playing}">${demo.playing ? "Pausar" : "Reproducir"}</button>
    <div class="island-size" role="group" aria-label="Velocidad">${DEMO_SPEEDS.map(([id, label]) => `<button type="button" data-sd-speed="${id}" aria-pressed="${demo.speed === id}">${label}</button>`).join("")}</div>
    <label class="select sd-select"><span class="visually-hidden">Plantilla</span><select data-sd-template>${(() => {
      const status = templateStatus(draft);
      const current = status && !status.modified ? status.template.id : "";
      return `<option value=""${current ? "" : " selected"}>${escapeHtml(status ? `Basada en ${status.template.label} · modificada` : "Sin plantilla")}</option>${allTemplates().map((template) => `<option value="${escapeHtml(template.id)}"${template.id === current ? " selected" : ""}>Plantilla ${escapeHtml(template.label)}</option>`).join("")}`;
    })()}</select></label>
    <label class="select sd-select"><span class="visually-hidden">Paleta</span><select data-sd-palette>${STATE_PALETTES.map((palette) => `<option value="${palette.id}"${!custom && draft.statePalette === palette.id ? " selected" : ""}>Paleta ${escapeHtml(palette.label)}</option>`).join("")}${custom ? '<option value="custom" selected>Paleta personalizada</option>' : ""}</select></label>
    <label class="select sd-select"><span class="visually-hidden">Loader</span><select data-sd-loader>${families}</select></label>
    <div class="st-draft" data-count="${changes}" aria-live="polite"><span>${changes === 0 ? "Sin cambios" : changes === 1 ? "1 cambio sin aplicar" : `${changes} cambios sin aplicar`}</span><button type="button" class="st-btn is-primary" data-sd-apply ${changes ? "" : "disabled"}>Aplicar</button></div>
    <button type="button" class="st-btn is-ghost" data-sd-close>Cerrar</button>`;
  dialog.querySelector(".sd-chips").innerHTML = STATE_KEYS.map((key) => `<button type="button" class="sd-chip" data-k="${key}" data-sd-jump="${key}" aria-pressed="false"><i></i>${STATE_INFO[key].label}</button>`).join("");
};

const renderDemoApp = () => {
  const dialog = byId("states-demo");
  if (!dialog?.open) return;
  const draft = studio.draft;
  const frame = DEMO_FRAMES[demo.frame];
  const key = frame.key;
  dialog.dataset.unify = draft.stateUnify === "off" ? "off" : "on";
  for (const name of STATE_KEYS) dialog.style.setProperty(`--state-${name}`, stateColorOf(draft, name));
  // Mochi states only get registered again when the draft changes, not every frame.
  const mochiKey = JSON.stringify([draft, accentHex()]);
  if (mochiKey !== demo.mochiKey) {
    demo.mochiKey = mochiKey;
    demo.version += 1;
    demo.prefix = `lensdemo${demo.version}`;
    registerMochiStates(demo.prefix, draft);
  }
  for (const chip of dialog.querySelectorAll("[data-sd-jump]")) chip.setAttribute("aria-pressed", String(chip.dataset.sdJump === key));
  for (const dmx of dialog.querySelectorAll(".sd-app [data-dmx-host]")) window.LensDotMatrix?.unmount(dmx);

  const step = frame.step ?? 5;
  const isRunning = ["working", "subagent", "approval", "question"].includes(key);
  const mochi = (name, css) => studioMochi(`${demo.prefix}-${name}`, css);
  // The demo session in the sidebar, as the real row would draw it in each state.
  const sessionNode = { working: " is-live", subagent: " is-live is-sub", approval: " is-approval", question: " is-approval is-question" }[key] ?? "";
  const sessionSub = {
    working: `<span class="session-activity">${escapeHtml(frame.activity)}</span>`,
    subagent: `<span class="session-activity is-sub">${escapeHtml(frame.activity)}</span>`,
    approval: '<span class="session-activity is-approval">Esperando tu permiso</span>',
    question: '<span class="session-activity is-approval is-question">Te pregunta</span>',
  }[key] ?? `<span>${key === "error" ? "Con error" : "rediseno"}</span>`;
  const row = (title, when, node, sub, { current = false, unread = false } = {}) => `<div class="session-row is-two-line is-node${unread ? " is-unread" : ""}" aria-current="${current}">
      <span class="session-node${node}" aria-hidden="true"></span><span class="session-title">${escapeHtml(title)}</span><span class="session-when">${when}</span><span class="session-sub">${sub}</span></div>`;
  const workspaceSub = {
    working: `<span class="workspace-sub is-live"><span class="pixels" aria-hidden="true"></span>Trabajando</span>`,
    subagent: `<span class="workspace-sub is-live"><span class="pixels" aria-hidden="true"></span>Trabajando</span>`,
    approval: '<span class="workspace-sub is-approval">Esperando tu permiso</span>',
    question: '<span class="workspace-sub is-approval">Te pregunta</span>',
    done: '<span class="workspace-sub is-done">Listo</span>',
    error: '<span class="workspace-sub is-error">Se detuvo con un error</span>',
  }[key] ?? '<span class="workspace-sub">hace 2 min</span>';
  const loaderOf = (name) => studioLoader(studioLoaderOf(name), name);
  const side = `<aside class="sd-side" aria-label="Sesiones de ejemplo">
      <div class="sd-ws" style="--w: #ff8d97"><i>L</i><span><b>Lens-Mochi</b>${workspaceSub.replace('<span class="pixels" aria-hidden="true"></span>', loaderOf(key === "subagent" ? "subagent" : "working"))}</span></div>
      <div class="session-sublist is-timeline">
        ${row("Personalización de colores", isRunning ? "ahora" : "1 min", sessionNode, sessionSub, { current: true })}
        ${row("Soporte multiplataforma", "12 min", key === "unread" ? " is-new" : "", key === "unread" ? "<span>respuesta nueva</span>" : "<span>main</span>", { unread: key === "unread" })}
        ${row("Lo más pesado", "2 h", "", "<span>main</span>")}
      </div>
      <div class="sd-ws" style="--w: #f5a524"><i>W</i><span><b>Wasin</b><span class="workspace-sub">hace 1 h</span></span></div>
      <div class="session-sublist is-timeline">${row("Scraper de referencias", "1 h", "", "<span>master</span>")}${row("Revisar el onboarding", "3 h", "", "<span>master</span>")}</div>
    </aside>`;

  const islandState = DEMO_ISLAND_STATE[key];
  const islandLabel = { working: "trabajando", subagent: "trabajando", approval: "espera tu permiso", question: "te pregunta", done: "listo", error: "con error", unread: "listo" }[key];
  const island = islandState === "rest"
    ? `<div class="island is-open sd-island is-rest" data-state="rest"><div class="island-inner">${mochi("idle", 34)}</div></div>`
    : `<div class="island is-open sd-island" data-state="${islandState}" data-attention="${key === "question" ? "question" : ""}" data-sub="${key === "subagent"}"><div class="island-inner">${mochi(key === "unread" ? "done" : key, 38)}<div class="island-text"><span class="island-title">${key === "unread" ? "Soporte multiplataforma" : "Lens-Mochi"} · ${islandLabel}</span><span class="island-activity">${escapeHtml(frame.activity)}</span></div>${["working", "subagent"].includes(key) ? loaderOf(key) : ""}</div></div>`;

  const ring = 2 * Math.PI * 13;
  const pinStatus = { approval: "waiting", question: "waiting", done: "done", unread: "done", error: "stopped" }[key] ?? "working";
  const pinNow = {
    working: `<b>${escapeHtml(frame.task)}</b><span> · ${step} de 5</span>`,
    subagent: "<b>Un subagente revisa los estados</b><span> · 5 de 5</span>",
    approval: "<b>Esperando tu permiso</b><span> · 5 de 5</span>",
    question: "<b>Esperando tu respuesta</b><span> · 5 de 5</span>",
    done: "5 tareas listas en 3 min 18 s",
    unread: "5 tareas listas en 3 min 18 s",
    error: "Claude paró<span> · 4 de 5</span>",
  }[key];
  const share = key === "error" ? 4 / 5 : step / 5;
  const pin = key === "idle" ? "" : `<div class="pinned-ask-wrap" style="top: 66px"><span class="pinned-ask" data-status="${pinStatus}">
      <span class="pinned-ask-ring"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="13" class="pinned-ask-track"></circle><circle cx="17" cy="17" r="13" class="pinned-ask-fill" stroke-dasharray="${share * ring} ${ring}"></circle></svg><span class="pinned-ask-mid">${pinStatus === "done" ? '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" class="pinned-ask-check"><path d="m6 12.5 4 4 8-9"></path></svg>' : `<span>${key === "error" ? 4 : step}</span>`}</span></span>
      <span class="pinned-ask-line"><span class="pinned-ask-sum">Personalización de colores de estados</span><span class="pinned-ask-now">${pinNow}</span></span></span></div>`;

  const tasks = `<div class="sd-tasks">${DEMO_TASKS.map(([task], index) => {
    const isDone = index < (key === "working" ? step - 1 : key === "error" ? 4 : 5);
    const isNow = key === "working" && index === step - 1;
    return `<div class="sd-task${isDone ? " is-done" : ""}${isNow ? " is-now" : ""}" data-k="${isDone ? "done" : "working"}"><i></i>${escapeHtml(task)}</div>`;
  }).join("")}</div>`;
  const live = {
    working: `<div class="thinking sd-thinking"><span class="thinking-pill">${loaderOf("working")}<span class="shimmer">Pensando</span></span></div>`,
    approval: `<div class="permission perm-card sd-card">
        <div class="perm-head">${mochi("approval", 32)}<div class="perm-what"><b>Mochi quiere usar Bash</b><span>Necesita tu permiso para seguir</span></div><span class="perm-chip is-tool">Bash</span></div>
        <pre class="perm-detail">npm run build --workspace lens</pre>
        <div class="perm-foot"><span class="perm-cwd"><span>~/root/personal/react-scan-lens</span></span><button type="button" class="perm-btn is-ghost" data-sd-next>Rechazar</button><button type="button" class="perm-btn is-primary" data-sd-next>Permitir</button></div>
      </div>`,
    subagent: `<div class="st-tool" data-k="subagent">${loaderOf("subagent")}Agent<span>explorador · inventario de estados</span><em>Subagente · 3 pasos</em></div>`,
    question: `<div class="permission perm-card sd-card sd-question">
        <div class="perm-head">${mochi("question", 32)}<div class="perm-what"><b>Mochi te pregunta</b><span>¿Qué paleta dejo por defecto?</span></div></div>
        <div class="perm-foot"><button type="button" class="perm-btn is-ghost" data-sd-next>Neón</button><button type="button" class="perm-btn is-primary" data-sd-next>Grafito</button></div>
      </div>`,
    done: '<div class="message-assistant"><p>Listo. Dejé la sección Estados con las paletas, los colores por estado, los loaders y Mochi.</p></div>',
    error: '<div class="message-assistant sd-error" data-k="error"><p>El build falló: <code>styles.css:5712</code> tiene una llave de más. Lo reviso cuando me digas.</p></div>',
    unread: '<div class="message-assistant"><p>Listo. Dejé la sección Estados con las paletas, los colores por estado, los loaders y Mochi.</p></div><p class="sd-note" data-k="unread"><i></i>«Soporte multiplataforma» terminó mientras mirabas esta sesión.</p>',
    idle: '<div class="message-assistant"><p>Listo. Dejé la sección Estados con las paletas, los colores por estado, los loaders y Mochi.</p></div>',
  }[key];
  const thread = `<section class="sd-thread" aria-label="Conversación de ejemplo">
      <header class="sd-header"><span class="sd-crumb">Lens-Mochi / Personalización de colores</span>${island}</header>
      ${pin}
      <div class="sd-messages">
        <div class="message-user">Haz la personalización de colores de estados y de carga, con una vista previa.</div>
        <div class="message-assistant"><p>Voy por partes: primero leo cómo están armados los estados y después armo la paleta.</p></div>
        ${tasks}
        ${live}
      </div>
      <div class="sd-composer"><div class="composer-box"><div class="composer-field"><textarea rows="2" placeholder="Pídele algo a Mochi…" aria-label="Mensaje de ejemplo" disabled></textarea></div>
        <div class="composer-row"><span class="spacer"></span><span class="send" data-mode="${isRunning ? "stop" : "send"}" aria-hidden="true"><svg class="icon-send" viewBox="0 0 24 24" width="17" height="17"><path d="m5 12 7-7 7 7M12 19V5"></path></svg><svg class="icon-stop" viewBox="0 0 24 24" width="12" height="12"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"></rect></svg></span></div></div></div>
    </section>`;
  const app = dialog.querySelector(".sd-app");
  app.innerHTML = side + thread;
  for (const dmx of app.querySelectorAll("[data-dmx-host]")) {
    const color = LOADER_COLORS.find((candidate) => candidate.id === draft.loaderColor) ?? LOADER_COLORS[0];
    const paint = draft.loaderColor === "state" ? { color: `var(--state-${dmx.dataset.dmxKey || "working"})` } : color.solid ? { color: color.solid } : { colorPreset: color.id };
    window.LensDotMatrix?.mount(dmx, dmx.dataset.dmxHost, { size: 18, dotSize: 2.8, ...paint });
  }
};
const scheduleDemo = () => {
  clearTimeout(demo.timer);
  if (!demo.playing || !byId("states-demo")?.open) return;
  const factor = DEMO_SPEEDS.find(([id]) => id === demo.speed)?.[2] ?? 1;
  const isTask = DEMO_FRAMES[demo.frame].key === "working";
  demo.timer = setTimeout(() => {
    demo.frame = (demo.frame + 1) % DEMO_FRAMES.length;
    renderDemoApp();
    scheduleDemo();
  }, DEMO_STEP_MS * factor * (isTask ? 0.55 : 1));
};
const openStatesDemo = () => {
  const dialog = byId("states-demo");
  if (!dialog) return;
  demo.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  demo.playing = !demo.reduced;
  demo.frame = 0;
  renderDemoControls();
  if (!dialog.open) dialog.showModal();
  renderDemoApp();
  scheduleDemo();
  dialog.querySelector("[data-sd-close]")?.focus();
};
const setupStatesDemo = () => {
  const dialog = byId("states-demo");
  if (!dialog) return;
  dialog.addEventListener("close", () => {
    clearTimeout(demo.timer);
    for (const dmx of dialog.querySelectorAll("[data-dmx-host]")) window.LensDotMatrix?.unmount(dmx);
    dialog.querySelector(".sd-app").innerHTML = "";
    renderStatesStudio();
  });
  dialog.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    const data = target.dataset;
    if (data.sdClose != null) return dialog.close();
    if (data.sdApply != null) {
      applyStudio();
      demo.mochiKey = "";
      renderDemoControls();
    } else if (data.sdPlay != null) {
      demo.playing = !demo.playing;
      renderDemoControls();
    } else if (data.sdSpeed) {
      demo.speed = data.sdSpeed;
      renderDemoControls();
    } else if (data.sdJump) demo.frame = DEMO_FRAMES.findIndex((frame) => frame.key === data.sdJump);
    else if (data.sdNext != null) demo.frame = (demo.frame + 1) % DEMO_FRAMES.length;
    else return;
    renderDemoApp();
    scheduleDemo();
  });
  // Palette and loader: they change the same draft as the section, without applying it.
  dialog.addEventListener("change", (event) => {
    const field = event.target;
    if (field.matches("[data-sd-palette]")) {
      if (field.value !== "custom") {
        studio.draft.statePalette = field.value;
        studio.draft.stateColors = {};
        studio.hexDraft = {};
      }
    } else if (field.matches("[data-sd-loader]")) studio.draft.loader = field.value;
    else if (field.matches("[data-sd-template]")) {
      if (field.value) loadTemplate(field.value);
    } else return;
    const which = ["data-sd-template", "data-sd-palette", "data-sd-loader"].find((name) => field.hasAttribute(name));
    renderDemoControls();
    dialog.querySelector(`[${which}]`)?.focus();
    renderDemoApp();
  });
};
document.addEventListener("keydown", (event) => {
  if (document.body.dataset.view !== "settings" || event.key !== "/" || event.target.closest?.("input, textarea")) return;
  event.preventDefault();
  byId("settings-search").focus();
});

const SHORTCUTS = [
  ["Enviar", "Enter"], ["Nueva línea", "Shift + Enter"], ["Comandos y skills", "/"], ["Archivos y apps", "@"],
  ["Encolar mientras Claude trabaja", "Enter"], ["Cerrar menús y paneles", "Esc"],
  ["Pedidos anteriores (composer vacío)", "↑ · ↓"], ["Buscar en Ajustes", "/"],
];
// The shortcut editor: "Cambiar" listens for the next combination; one already in use is refused with its owner.
const keyRecording = { actionId: null, message: "" };
const renderKeyEditor = () => {
  const host = byId("settings-keys");
  const editable = KEY_ACTIONS.map((action) => {
    const isRecording = keyRecording.actionId === action.id;
    const isChanged = Boolean(keyOverrides[action.id]);
    return `<div class="settings-row key-row${isRecording ? " is-recording" : ""}"><div class="settings-label">${escapeHtml(action.label)}${isRecording && keyRecording.message ? `<div class="settings-hint key-warning">${escapeHtml(keyRecording.message)}</div>` : ""}</div>
      <span class="settings-keys">${isRecording ? '<span class="key-listening">Presiona el atajo… (Esc cancela)</span>' : showBinding(bindingFor(action.id))}</span>
      <span class="key-actions"><button type="button" class="settings-button" data-key-change="${action.id}">${isRecording ? "Cancelar" : "Cambiar"}</button>${isChanged && !isRecording ? `<button type="button" class="settings-button is-quiet" data-key-reset="${action.id}" title="Volver a ${escapeHtml(action.key)}">↺</button>` : ""}</span></div>`;
  }).join("");
  const fixed = SHORTCUTS.map(([label, keys]) => `<div class="settings-row"><div class="settings-label">${escapeHtml(label)}</div><span class="settings-keys">${keys.split(" ").map((part) => (["·", "+"].includes(part) ? `<em>${part}</em>` : `<kbd>${escapeHtml(part)}</kbd>`)).join("")}</span></div>`).join("");
  host.innerHTML = `${editable}<div class="key-fixed-head">Fijos</div>${fixed}`;
};
const saveKeyOverrides = () => {
  try {
    localStorage.setItem(KEYS_STORAGE, JSON.stringify(keyOverrides));
  } catch {}
};
document.addEventListener("click", (event) => {
  const change = event.target.closest?.("[data-key-change]");
  if (change) {
    keyRecording.actionId = keyRecording.actionId === change.dataset.keyChange ? null : change.dataset.keyChange;
    keyRecording.message = "";
    return renderKeyEditor();
  }
  const reset = event.target.closest?.("[data-key-reset]");
  if (reset) {
    delete keyOverrides[reset.dataset.keyReset];
    saveKeyOverrides();
    renderKeyEditor();
  }
});
document.addEventListener("keydown", (event) => {
  if (!keyRecording.actionId) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    keyRecording.actionId = null;
    return renderKeyEditor();
  }
  const binding = bindingOfEvent(event);
  if (!binding) return;
  const isSurface = keyRecording.actionId.startsWith("surface:");
  if (!isSurface && !binding.startsWith("Mod")) {
    keyRecording.message = "Usa Ctrl (o ⌘) con una tecla, así no choca con lo que escribes.";
    return renderKeyEditor();
  }
  const owner = KEY_ACTIONS.find((action) => action.id !== keyRecording.actionId && bindingFor(action.id) === binding && action.id.startsWith("surface:") === isSurface);
  if (owner) {
    keyRecording.message = `Ese atajo ya lo usa «${owner.label}».`;
    return renderKeyEditor();
  }
  const action = KEY_ACTIONS.find((candidate) => candidate.id === keyRecording.actionId);
  if (binding === action.key) delete keyOverrides[action.id];
  else keyOverrides[action.id] = binding;
  saveKeyOverrides();
  keyRecording.actionId = null;
  renderKeyEditor();
}, true);

// Sincronizar y subir: seeds written, the change shown, then committed (only the seeds folder) and pushed on your OK.
byId("db-sync-seeds")?.addEventListener("click", async () => {
  const button = byId("db-sync-seeds");
  button.disabled = true;
  try {
    const check = await api("/db/seeds/sync", { method: "POST", body: {} }).catch((error) => ({ error: error.message }));
    if (check.error) return notify({ kind: "error", title: "No pude preparar los seeds", body: escapeHtml(check.error) });
    if (!check.changed) return notify({ kind: "info", title: "Los seeds ya estaban al día", body: `${check.agents} agentes y ${check.prefs} preferencias, igual que en el repo.` });
    const isConfirmed = await confirmAction({ title: "¿Subo los seeds al repo?", detail: `<p>Se commitea solo <code>packages/workspaces/seeds</code> y se hace push. Lo demás que tengas pendiente no se toca.</p><pre class="confirm-pre">${escapeHtml(check.stat)}</pre>`, confirmLabel: "Subir" });
    if (!isConfirmed) return;
    const result = await api("/db/seeds/sync", { method: "POST", body: { push: true } }).catch((error) => ({ error: error.message }));
    if (result.error) return notify({ kind: "error", title: "No pude subir los seeds", body: escapeHtml(result.error) });
    if (!result.pushed) return notify({ kind: "error", title: "Commit hecho, pero el push falló", body: `${escapeHtml(result.commit)} · ${escapeHtml(result.pushError ?? "")}. Baja los cambios y vuelve a intentar.` });
    notify({ kind: "info", title: "Seeds subidos", body: `${result.agents} agentes y ${result.prefs} preferencias · commit ${escapeHtml(result.commit)} en ${escapeHtml(result.branch)}.` });
  } finally {
    button.disabled = false;
  }
});
byId("db-export-seeds")?.addEventListener("click", async () => {
  const result = await api("/db/seeds", { method: "POST" }).catch((error) => ({ error: error.message }));
  if (result.error) return notify({ kind: "error", title: "No pude guardar los seeds", body: result.error });
  notify({ kind: "info", title: "Seeds guardados", body: `${result.agents} agentes y ${result.prefs} preferencias en packages/workspaces/seeds. Súbelos al repo para tenerlos en otra PC.` });
});
// Ajustes → General → Base de datos: whether MySQL is connected and what it holds.
// ── Sincronizar entre PCs (sync.mjs ↔ Lens Sync on the VPS): link this PC, pick how often changes go up, see what's
// pending, place workspaces that came from other PCs, and link or unlink PCs. ──
const SYNC_INTERVAL_LABELS = { realtime: "En tiempo real", "5m": "Cada 5 minutos", "10m": "Cada 10 minutos", "30m": "Cada 30 minutos", manual: "Solo cuando lo pida" };
const syncUi = { status: null, devices: null, error: "", busy: false, check: null, checking: false, passwordOpen: false, passwordDone: false };
const loadSyncSettings = async () => {
  syncUi.status = await api("/sync").catch(() => null);
  renderSyncSettings();
  if (syncUi.status?.configured) {
    syncUi.devices = await api("/sync/devices").then((data) => data.devices).catch(() => null);
    renderSyncSettings();
    void runSyncCheck();
  }
};
const runSyncCheck = async () => {
  if (syncUi.checking) return;
  syncUi.checking = true;
  renderSyncSettings();
  syncUi.check = await api("/sync/check").catch((error) => ({ error: error.message }));
  syncUi.checking = false;
  renderSyncSettings();
};
// The checklist: one row per group with what's on this PC and on the server; ✓ once nothing waits to go up.
const syncCheckBlock = () => {
  const check = syncUi.check;
  const head = `<div class="sync-check-head"><div><div class="settings-label">${!check || syncUi.checking ? "Verificando el servidor…" : check.error ? "No se pudo verificar" : check.ok ? "Todo está en el servidor" : "Falta subir algo"}</div><div class="settings-hint">${check?.error ? escapeHtml(check.error) : check?.checkedAt ? `Revisado ${escapeHtml(relativeTime(check.checkedAt))}` : "Compara lo que hay en esta PC con lo que guarda el servidor."}</div></div><button type="button" class="ghost" data-sync-check ${syncUi.checking ? "disabled" : ""}>Verificar</button></div>`;
  if (!check?.rows) return `<div class="settings-row sync-stack">${head}</div>`;
  const rows = check.rows
    .map((row) => `<li class="${row.ok ? "is-ok" : "is-waiting"}"><span class="sync-check-mark" aria-hidden="true">${row.ok ? `<svg viewBox="0 0 24 24" width="13" height="13"><path d="M20 6 9 17l-5-5"></path></svg>` : `<svg viewBox="0 0 24 24" width="13" height="13"><circle cx="12" cy="12" r="8"></circle><path d="M12 8v4l2.5 1.5"></path></svg>`}</span><b>${escapeHtml(row.label)}</b><span>${row.local} en esta PC · ${row.server} en el servidor${row.pending ? ` · <em>${row.pending} por subir</em>` : ""}</span></li>`)
    .join("");
  return `<div class="settings-row sync-stack">${head}<ul class="sync-check">${rows}</ul></div>`;
};
const syncStateLine = (status) => {
  if (status.running) return { tone: "busy", text: "Sincronizando…" };
  if (status.lastError) return { tone: "error", text: status.lastError };
  if (!status.enabled) return { tone: "off", text: "En pausa: los cambios se guardan aquí y suben cuando la actives" };
  if (status.pending) return { tone: "pending", text: `${status.pending} ${status.pending === 1 ? "cambio espera" : "cambios esperan"} para subir` };
  return { tone: "ok", text: status.lastSyncAt ? `Al día · ${relativeTime(status.lastSyncAt)}` : "Al día" };
};
const renderSyncSettings = () => {
  const host = byId("settings-sync");
  if (!host) return;
  const status = syncUi.status;
  if (!status) return void (host.innerHTML = `<div class="settings-row"><div class="settings-hint">Cargando…</div></div>`);
  const error = syncUi.error ? `<div class="settings-row"><div class="settings-hint sync-error">${escapeHtml(syncUi.error)}</div></div>` : "";
  if (!status.configured) {
    host.innerHTML = `
      <div class="settings-row sync-intro"><div><div class="settings-label">Tus cosas iguales en todas tus PCs</div><div class="settings-hint">Agentes, notas, perfiles, ajustes, workspaces, pedidos y adjuntos se guardan aquí primero y se suben a tu cuenta. Cada PC baja lo que cambió en las otras.</div></div></div>
      <form class="sync-login" id="sync-login">
        <div class="settings-row"><div><div class="settings-label">Servidor</div><div class="settings-hint">La dirección de Lens Sync en tu VPS.</div></div><input class="settings-input sync-field" id="sync-url" value="${escapeHtml(status.url || "https://sync.josbert.dev")}" autocomplete="url"></div>
        <div class="settings-row"><div><div class="settings-label">Correo</div></div><input class="settings-input sync-field" id="sync-email" type="email" value="${escapeHtml(status.email ?? "")}" autocomplete="username" required></div>
        <div class="settings-row"><div><div class="settings-label">Contraseña</div></div><input class="settings-input sync-field" id="sync-password" type="password" autocomplete="current-password" required></div>
        <div class="settings-row"><div><div class="settings-label">Nombre de esta PC</div><div class="settings-hint">Así la ves en la lista de tus PCs. La sesión queda abierta en esta PC hasta que la cierres.</div></div><input class="settings-input sync-field" id="sync-device" value="${escapeHtml(status.deviceName ?? "")}" maxlength="80"></div>
        ${error}
        <div class="settings-row sync-actions"><span></span><button type="submit" class="primary sync-button" ${syncUi.busy ? "disabled" : ""}>${syncUi.busy ? "Entrando…" : "Iniciar sesión"}</button></div>
      </form>`;
    return;
  }
  const line = syncStateLine(status);
  const options = status.intervals.map((interval) => `<option value="${interval}"${interval === status.interval ? " selected" : ""}>${SYNC_INTERVAL_LABELS[interval] ?? interval}</option>`).join("");
  const remote = status.remoteWorkspaces.length
    ? `<div class="settings-row sync-stack"><div><div class="settings-label">Workspaces de otras PCs</div><div class="settings-hint">Aparecen en la barra cuando les eliges una carpeta en esta PC.</div></div>
        <div class="sync-remote">${status.remoteWorkspaces.map((workspace) => `<div class="sync-remote-row"><b>${escapeHtml(workspace.name)}</b><input class="settings-input mono" data-sync-folder-input="${escapeHtml(workspace.id)}" placeholder="/home/jos/dev/${escapeHtml(workspace.name)}"><button type="button" class="ghost" data-sync-folder="${escapeHtml(workspace.id)}">Usar esta carpeta</button></div>`).join("")}</div></div>`
    : "";
  const devices = syncUi.devices
    ? syncUi.devices
        .filter((device) => !device.revoked)
        .map((device) => `<div class="sync-device"><span class="sync-dot is-${device.isYou ? "ok" : "off"}"></span><b>${escapeHtml(device.name)}</b><span class="settings-hint">${device.isYou ? "Esta PC" : device.lastSeen ? `Vista ${escapeHtml(relativeTime(device.lastSeen))}` : "Nunca se conectó"}</span>${device.isYou ? "" : `<button type="button" class="settings-remove" data-sync-revoke="${escapeHtml(device.id)}">Cerrar su sesión</button>`}</div>`)
        .join("")
    : `<div class="settings-hint">Cargando…</div>`;
  host.innerHTML = `
    <div class="settings-row"><div class="sync-state"><span class="sync-dot is-${line.tone}"></span><div><div class="settings-label">${escapeHtml(line.text)}</div><div class="settings-hint">${escapeHtml(status.email ?? "")} · ${escapeHtml(status.deviceName ?? "")}</div></div></div><button type="button" class="ghost" data-sync-now ${status.running ? "disabled" : ""}>Sincronizar ahora</button></div>
    ${error}
    ${syncCheckBlock()}
    <div class="settings-row"><div><div class="settings-label">Subir cambios</div><div class="settings-hint">Además, siempre sube al terminar una corrida de Claude y al cerrar Workspaces.</div></div><select class="settings-input" id="sync-interval">${options}</select></div>
    <div class="settings-row"><div><div class="settings-label">Sincronización activa</div><div class="settings-hint">Apagada, todo se sigue guardando en esta PC y sube al volver a prenderla.</div></div><button type="button" class="switch" id="sync-enabled" role="switch" aria-checked="${status.enabled}"><i></i></button></div>
    ${remote}
    <div class="settings-row sync-stack"><div><div class="settings-label">Tus PCs</div><div class="settings-hint">Para sumar otra, inicia sesión con tu correo en esa PC.</div></div><div class="sync-devices">${devices}</div></div>
    <div class="settings-row sync-stack">
      <div class="sync-check-head"><div><div class="settings-label">Contraseña</div><div class="settings-hint">${syncUi.passwordDone ? "Contraseña cambiada." : "Mínimo 10 caracteres."}</div></div><button type="button" class="ghost" data-sync-password-toggle>${syncUi.passwordOpen ? "Cancelar" : "Cambiar"}</button></div>
      ${syncUi.passwordOpen ? `<form class="sync-password" id="sync-password-form"><input class="settings-input" id="sync-current" type="password" placeholder="Contraseña actual" autocomplete="current-password" required><input class="settings-input" id="sync-next" type="password" placeholder="Nueva contraseña" autocomplete="new-password" minlength="10" required><button type="submit" class="ghost">Guardar</button></form>` : ""}
    </div>
    <div class="settings-row"><div><div class="settings-label">Cerrar sesión en esta PC</div><div class="settings-hint">Sube lo pendiente y deja de sincronizar. Tus archivos quedan como están.</div></div><button type="button" class="settings-remove" data-sync-logout>Cerrar sesión</button></div>`;
};
const syncAction = async (work) => {
  syncUi.error = "";
  syncUi.busy = true;
  renderSyncSettings();
  try {
    await work();
  } catch (error) {
    syncUi.error = error.message;
  } finally {
    syncUi.busy = false;
    renderSyncSettings();
  }
};
byId("settings-sync")?.addEventListener("click", (event) => {
  const target = event.target;
  if (target.closest("[data-sync-now]")) {
    return void syncAction(async () => {
      syncUi.status = await api("/sync/now", { method: "POST" });
      void runSyncCheck();
    });
  }
  if (target.closest("[data-sync-check]")) return void runSyncCheck();
  if (target.closest("#sync-enabled")) return void syncAction(async () => (syncUi.status = await api("/sync", { method: "PUT", body: { enabled: !syncUi.status.enabled } })));
  const revoke = target.closest("[data-sync-revoke]");
  if (revoke) {
    return void syncAction(async () => {
      await api(`/sync/devices/${revoke.dataset.syncRevoke}`, { method: "DELETE" });
      syncUi.devices = (await api("/sync/devices")).devices;
    });
  }
  const folder = target.closest("[data-sync-folder]");
  if (folder) {
    const input = byId("settings-sync").querySelector(`[data-sync-folder-input="${CSS.escape(folder.dataset.syncFolder)}"]`);
    return void syncAction(async () => {
      syncUi.status = await api(`/sync/workspaces/${encodeURIComponent(folder.dataset.syncFolder)}`, { method: "PUT", body: { path: input.value.trim() } });
      state.workspaces = await api("/workspaces");
      renderSidebar();
    });
  }
  if (target.closest("[data-sync-password-toggle]")) {
    Object.assign(syncUi, { passwordOpen: !syncUi.passwordOpen, passwordDone: false, error: "" });
    return renderSyncSettings();
  }
  if (target.closest("[data-sync-logout]")) {
    if (!confirm("¿Cerrar la sesión de esta PC? Lo pendiente se sube antes y tus archivos quedan como están.")) return;
    return void syncAction(async () => {
      syncUi.status = await api("/sync/logout", { method: "POST" });
      Object.assign(syncUi, { devices: null, check: null });
    });
  }
});
byId("settings-sync")?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "sync-login") {
    const body = { url: byId("sync-url").value, email: byId("sync-email").value, password: byId("sync-password").value, deviceName: byId("sync-device").value };
    return void syncAction(async () => {
      syncUi.status = await api("/sync/login", { method: "POST", body });
      void loadSyncSettings();
    });
  }
  if (event.target.id === "sync-password-form") {
    const body = { current: byId("sync-current").value, next: byId("sync-next").value };
    return void syncAction(async () => {
      await api("/sync/password", { method: "POST", body });
      Object.assign(syncUi, { passwordOpen: false, passwordDone: true });
    });
  }
});
byId("settings-sync")?.addEventListener("change", (event) => {
  if (event.target.id === "sync-interval") void syncAction(async () => (syncUi.status = await api("/sync", { method: "PUT", body: { interval: event.target.value } })));
});
// Notes and preferences that came from another PC: written into this browser's storage (without sending them back),
// and a notice to reload so every view picks them up.
let syncReloadOffered = 0;
const onSyncEvent = (event) => {
  if (event.type === "sync") {
    const wasRunning = syncUi.status?.running;
    syncUi.status = event.status;
    // The session ended (closed here or from another PC): back to the login screen.
    if (!event.status.configured) void showLoginGate(event.status);
    if (document.body.dataset.view !== "settings") return;
    renderSyncSettings();
    // A pass just ended: the checklist is refreshed with what's on the server now.
    if (wasRunning && !event.status.running && event.status.configured) void runSyncCheck();
    return;
  }
  if (event.type === "sync-prefs") {
    for (const [key, value] of Object.entries(event.prefs ?? {})) {
      try {
        if (value === null) localStorage.removeItem(key);
        else originalSetItem.call(localStorage, key, typeof value === "string" ? value : JSON.stringify(value));
      } catch {}
    }
  }
  if (Date.now() - syncReloadOffered < 60_000) return;
  syncReloadOffered = Date.now();
  notify({ id: "sync-arrived", kind: "info", title: "Llegaron cambios de otra PC", body: "Notas, agentes o ajustes que editaste en otra PC ya están aquí.", actions: [{ label: "Recargar", tone: "primary", run: () => location.reload() }] });
};

const renderDbStatus = async () => {
  const data = await api("/db").catch(() => null);
  const dot = byId("db-dot");
  if (!data) return;
  dot.dataset.on = String(data.connected);
  const counts = data.counts ?? {};
  byId("db-status").textContent = data.connected
    ? `Conectado a ${data.url.replace("mysql://", "")} · ${counts.ws_workspaces ?? 0} workspaces · ${counts.ws_pedidos ?? 0} pedidos · ${counts.ws_runs ?? 0} corridas · ${counts.ws_agents ?? 0} agentes · última copia ${relativeTime(data.lastSync)}`
    : `Sin conexión (${data.lastError || "MySQL no responde"}). Todo sigue guardándose en archivos y se copia apenas vuelva.`;
};
const renderSettingsExtras = async () => {
  void renderUsage();
  void renderDbStatus();
  void loadSyncSettings();
  renderFeatureLog();
  byId("pref-sounds").setAttribute("aria-checked", String(appearance.sounds !== "off"));
  byId("pref-minimap").setAttribute("aria-checked", String(appearance.minimap !== "off"));
  byId("pref-islandOthers").setAttribute("aria-checked", String(appearance.islandOthers !== "off"));
  byId("pref-desktopNotify").setAttribute("aria-checked", String(appearance.desktopNotify === "on"));
  byId("pref-sessionTabs").setAttribute("aria-checked", String(appearance.sessionTabs === "on"));
  renderSoundSettings();
  byId("pref-autoArchiveDays").value = String(appearance.autoArchiveDays ?? 0);
  byId("pref-archiveOnMerge").setAttribute("aria-checked", String(appearance.archiveOnMerge !== "off"));
  renderKeyEditor();
  byId("settings-models").innerHTML = state.config.models
    .map((model) => {
      const contextWindow = state.windowByModel[model.id] ?? Object.entries(state.windowByModel).find(([name]) => name.startsWith(model.id))?.[1];
      const isDefault = state.settings?.defaults?.model === model.id;
      return `<div class="settings-row"><div><div class="settings-label">${escapeHtml(model.label)}${isDefault ? ' <span class="settings-tag">Por defecto</span>' : ""}</div><div class="settings-hint"><code>${escapeHtml(model.id)}</code>${contextWindow ? ` · ventana de ${compactTokens(contextWindow)} tokens` : ""}</div></div><span class="settings-hint">Anthropic · tu plan</span></div>`;
    })
    .join("");
  byId("settings-git").innerHTML = state.workspaces.length
    ? state.workspaces
        .map((workspace) => `<div class="settings-row"><div><div class="settings-label">${escapeHtml(workspace.name)}</div><div class="settings-hint"><code>${escapeHtml(workspace.displayPath ?? workspace.path)}</code></div></div><span class="settings-git">${workspace.git ? `<code>⎇ ${escapeHtml(workspace.git.branch)}</code>${workspace.git.dirtyFiles ? ` <span class="settings-tag is-warn">${workspace.git.dirtyFiles} sin commit</span>` : ' <span class="settings-tag">limpio</span>'}` : '<span class="settings-hint">sin git</span>'}</span></div>`)
        .join("")
    : '<div class="settings-row"><div class="settings-hint">Todavía no hay workspaces.</div></div>';
  const archiveBox = byId("settings-archive");
  const withArchived = state.workspaces.filter((workspace) => (workspace.archivedSessions ?? []).length);
  if (!withArchived.length) {
    archiveBox.innerHTML = `<div class="settings-empty"><strong><svg viewBox="0 0 24 24" width="15" height="15"><rect x="3" y="4" width="18" height="4" rx="1"></rect><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"></path></svg>No hay sesiones archivadas</strong><span>Las que marques como lista aparecen aquí.</span></div>`;
    return;
  }
  const rows = [];
  for (const workspace of withArchived) {
    const sessions = await api(`/workspaces/${workspace.id}/sessions`).catch(() => []);
    for (const session of sessions.filter((candidate) => workspace.archivedSessions.includes(candidate.sessionId))) {
      rows.push(`<div class="settings-row"><div><div class="settings-label">${escapeHtml(session.title)}</div><div class="settings-hint">${escapeHtml(workspace.name)} · ${relativeTime(session.lastModified)}</div></div><button type="button" class="settings-button" data-unarchive="${workspace.id}:${session.sessionId}">Reabrir</button></div>`);
    }
  }
  archiveBox.innerHTML = rows.join("") || '<div class="settings-row"><div class="settings-hint">No hay sesiones archivadas.</div></div>';
};
byId("settings-archive").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-unarchive]");
  if (!button) return;
  const [workspaceId, sessionId] = button.dataset.unarchive.split(":");
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (!workspace) return;
  await saveWorkspaceField(workspace, { archivedSessions: (workspace.archivedSessions ?? []).filter((id) => id !== sessionId) });
  renderSettingsExtras();
});

const renderSettings = () => {
  renderSettingsExtras().then(applySettingsFilter);
  applySettingsFilter();
  const connected = state.agentation.connected;
  byId("settings-agentation-status").textContent = connected ? "Conectado a localhost:4747" : "Sin conexión con localhost:4747 (levántalo con npx agentation-mcp server)";
  byId("settings-agentation-dot").dataset.connected = String(connected);
  renderProfileBoard();
  const list = byId("settings-workspaces");
  if (!state.workspaces.length) {
    list.innerHTML = '<div class="settings-row"><div class="settings-hint">Todavía no hay workspaces.</div></div>';
    return;
  }
  list.innerHTML = state.workspaces
    .map(
      (workspace) => `<div class="settings-workspace" data-settings-workspace="${workspace.id}">
        <div class="settings-workspace-head">
          <span class="workspace-badge" style="background: ${workspace.color}22; color: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}${faviconFor(workspace.id) ? `<img class="workspace-favicon" src="${faviconFor(workspace.id)}" alt="">` : ""}</span>
          <input class="settings-input settings-name" data-field="name" value="${escapeHtml(workspace.name)}" aria-label="Nombre">
          <code class="settings-path">${escapeHtml(workspace.displayPath ?? workspace.path)}</code>
          <button type="button" class="settings-remove" data-remove-workspace="${workspace.id}">Quitar</button>
        </div>
        <div class="settings-workspace-fields">
          <label class="settings-field"><span>Grupo</span><input class="settings-input" data-field="group" value="${escapeHtml(workspace.group ?? "")}"></label>
          <label class="settings-field select"><span>Modelo</span><select data-field="model"></select></label>
          <label class="settings-field select"><span>Esfuerzo</span><select data-field="effort"></select></label>
          <label class="settings-field select"><span>Acceso</span><select data-field="access"></select></label>
          <div class="settings-field"><span>Color</span><div class="settings-colors">${WORKSPACE_SWATCHES.map(
            (color) => `<button type="button" class="settings-swatch" data-color="${color}" style="background: ${color}" aria-pressed="${color === workspace.color}" aria-label="Color ${color}"></button>`,
          ).join("")}</div></div>
        </div>
      </div>`,
    )
    .join("");
  for (const row of list.querySelectorAll("[data-settings-workspace]")) {
    const workspace = state.workspaces.find((candidate) => candidate.id === row.dataset.settingsWorkspace);
    const fields = [
      ["model", state.config.models, "Modelo"],
      ["effort", state.config.efforts.map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort })), "Esfuerzo"],
      ["access", state.config.access, "Acceso"],
    ];
    for (const [field, options, title] of fields) {
      const select = row.querySelector(`select[data-field="${field}"]`);
      fillSelect(select, options, workspace[field]);
      enhanceSelect(select, pickerFor(field, title));
      select.addEventListener("change", () => updateWorkspaceSetting(workspace.id, { [field]: select.value }));
    }
    for (const input of row.querySelectorAll("input[data-field]")) {
      input.addEventListener("change", () => {
        const value = input.value.trim();
        if (value) updateWorkspaceSetting(workspace.id, { [input.dataset.field]: value });
      });
    }
  }
};
const WORKSPACE_SWATCHES = ["#22d3ee", "#f5a524", "#a5b4fc", "#f472b6", "#34d399", "#ff8d97", "#c6f432", "#ededed"];

byId("settings").addEventListener("click", async (event) => {
  const swatch = event.target.closest("[data-color]");
  if (swatch) {
    const workspaceId = swatch.closest("[data-settings-workspace]").dataset.settingsWorkspace;
    for (const sibling of swatch.parentElement.children) sibling.setAttribute("aria-pressed", String(sibling === swatch));
    return updateWorkspaceSetting(workspaceId, { color: swatch.dataset.color });
  }
  const remove = event.target.closest("[data-remove-workspace]");
  if (remove) {
    const workspace = state.workspaces.find((candidate) => candidate.id === remove.dataset.removeWorkspace);
    if (!workspace || !confirm(`¿Quitar "${workspace.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
    await api(`/workspaces/${workspace.id}`, { method: "DELETE" }).catch(() => {});
    state.workspaces = state.workspaces.filter((candidate) => candidate !== workspace);
    if (state.workspaceId === workspace.id) state.workspaceId = null;
    renderSettings();
    renderAll();
  }
});

// ── Login gate: Workspaces opens only with a session of your Lens Sync account on this PC. The session doesn't expire;
// it ends when you close it (here or from another PC), and then this screen comes back. ──
let loginGate = null;
const showLoginGate = (status) => {
  if (loginGate) return loginGate.done;
  const element = document.createElement("div");
  element.className = "login-gate";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.setAttribute("aria-labelledby", "login-gate-title");
  const returning = Boolean(status?.email);
  element.innerHTML = `
    <div class="login-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="login-stage">
      <div class="login-mochi" aria-hidden="true">
        <p class="login-bubble">${returning ? "¡Hola de nuevo!" : "¡Hola! Soy Mochi"}</p>
        <canvas class="mochi" data-mochi="idle" width="320" height="320"></canvas>
        <span class="login-shadow"></span>
      </div>
      <form class="login-card" novalidate>
        <div class="login-head"><h1 id="login-gate-title">Lens Workspaces</h1><p>${returning ? "Entra para seguir donde quedaste." : "Inicia sesión con tu cuenta para entrar."}</p></div>
        <label class="login-field"><span>Correo</span><input name="email" type="email" autocomplete="username" required value="${escapeHtml(status?.email ?? "")}"></label>
        <label class="login-field"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password" required></label>
        <details class="login-more"><summary>Opciones</summary>
          <label class="login-field"><span>Servidor</span><input name="url" autocomplete="url" value="${escapeHtml(status?.url || "https://sync.josbert.dev")}"></label>
          <label class="login-field"><span>Nombre de esta PC</span><input name="device" maxlength="80" value="${escapeHtml(status?.deviceName ?? "")}"></label>
        </details>
        <p class="login-error" role="alert"></p>
        <button type="submit" class="primary login-submit"><span>Entrar</span></button>
        <p class="login-hint">La sesión queda abierta en esta PC hasta que la cierres.</p>
      </form>
    </div>`;
  document.body.append(element);
  document.body.classList.add("is-locked");
  const form = element.querySelector("form");
  const canvas = element.querySelector("canvas.mochi");
  const bubble = element.querySelector(".login-bubble");
  let mood = "idle";
  let peekAway = false;
  let bubbleTimer = 0;
  // Mochi's face: its state, a line in the bubble (gone after a while unless it should stay), and where it looks.
  const say = (text, { state = mood, stay = false } = {}) => {
    mood = state;
    canvas.dataset.mochi = state;
    clearTimeout(bubbleTimer);
    bubble.textContent = text;
    bubble.classList.remove("is-out");
    bubble.classList.remove("is-pop");
    void bubble.offsetWidth;
    bubble.classList.add("is-pop");
    if (!stay) bubbleTimer = setTimeout(() => bubble.classList.add("is-out"), 2600);
  };
  const look = (x, y) => {
    const engine = mochiEngines.get(canvas)?.engine;
    if (!engine) return;
    engine.lookX = Math.max(-1, Math.min(1, x));
    engine.lookY = Math.max(-1, Math.min(1, y));
  };
  element.addEventListener("pointermove", (event) => {
    if (peekAway) return;
    const box = canvas.getBoundingClientRect();
    look((event.clientX - (box.left + box.width / 2)) / (window.innerWidth / 2), (event.clientY - (box.top + box.height / 2)) / (window.innerHeight / 2));
  });
  const POKE_LINES = ["¡Eso hace cosquillas!", "¡Hola!", "Escribe tu contraseña y entramos"];
  canvas.addEventListener("click", () => {
    say(POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)], { state: "finished" });
    setTimeout(() => mood === "finished" && (canvas.dataset.mochi = mood = "idle"), 1400);
  });
  form.password.addEventListener("focus", () => {
    peekAway = true;
    look(-0.9, -0.8);
    say("No miro, lo prometo", { state: "idle", stay: true });
  });
  form.password.addEventListener("blur", () => {
    peekAway = false;
    look(0, 0);
    bubble.classList.add("is-out");
  });
  form.email.addEventListener("focus", () => say("¿Con qué correo entras?", { state: "searching" }));
  form.email.addEventListener("blur", () => mood === "searching" && (canvas.dataset.mochi = mood = "idle"));
  setTimeout(() => bubble.classList.add("is-out"), 2600);
  (returning ? form.password : form.email).focus();
  let resolveDone;
  loginGate = { element, done: new Promise((resolve) => (resolveDone = resolve)) };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const error = form.querySelector(".login-error");
    const submit = form.querySelector(".login-submit");
    const shake = () => {
      form.classList.remove("is-shaking");
      void form.offsetWidth;
      form.classList.add("is-shaking");
    };
    if (!form.email.value.trim() || !form.password.value) {
      error.textContent = "Escribe tu correo y tu contraseña.";
      say("Falta algo…", { state: "question" });
      return shake();
    }
    submit.disabled = true;
    submit.classList.add("is-busy");
    error.textContent = "";
    say("Revisando…", { state: "thinking", stay: true });
    try {
      syncUi.status = await api("/sync/login", { method: "POST", body: { url: form.url.value, email: form.email.value, password: form.password.value, deviceName: form.device.value } });
      say("¡Listo! Vamos", { state: "finished", stay: true });
      element.classList.add("is-leaving");
      setTimeout(() => {
        element.remove();
        document.body.classList.remove("is-locked");
        loginGate = null;
        resolveDone();
      }, 900);
    } catch (loginError) {
      error.textContent = loginError.message;
      say("Mmm, esa no es", { state: "error" });
      setTimeout(() => mood === "error" && (canvas.dataset.mochi = mood = "idle"), 1800);
      shake();
      form.password.select();
    } finally {
      submit.disabled = false;
      submit.classList.remove("is-busy");
    }
  });
  return loginGate.done;
};
const ensureSignedIn = async () => {
  const status = await api("/sync").catch(() => null);
  syncUi.status = status;
  if (status && !status.configured) await showLoginGate(status);
};

const boot = async () => {
  await ensureSignedIn();
  state.config = await api("/config");
  fillSelect(byId("model"), state.config.models);
  fillSelect(byId("effort"), state.config.efforts.map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort })));
  fillSelect(byId("access"), state.config.access);
  enhanceSelect(byId("model"), pickerFor("model", "Modelo"));
  enhanceSelect(byId("effort"), pickerFor("effort", "Esfuerzo"));
  enhanceSelect(byId("access"), pickerFor("access", "Acceso"));
  setupThemePicker();
  setupAccentPicker();
  setupSessionStylePicker();
  setupAppearance();
  setupStatesStudio();
  setupNoticeStylePicker();
  await setupSettings();
  byId("quick-actions").innerHTML = QUICK_ACTIONS.map(
    (action, index) => `<button type="button" data-quick="${index}">${escapeHtml(action.label)}</button>`,
  ).join("");
  refreshLoaders();
  state.isBooting = true;
  state.workspaces = await api("/workspaces");
  connectEvents();
  // Deep link (the Lens new tab uses it): ?workspace=<id>&session=<id> opens that place, ?new=workspace the create dialog.
  const deepLink = new URLSearchParams(location.search);
  const linkWorkspace = deepLink.get("workspace");
  if (linkWorkspace && state.workspaces.some((workspace) => workspace.id === linkWorkspace)) state.workspaceId = linkWorkspace;
  const hasSavedWorkspace = state.workspaces.some((workspace) => workspace.id === state.workspaceId);
  state.isBooting = false;
  if (hasSavedWorkspace) await openWorkspace(state.workspaceId, linkWorkspace ? deepLink.get("session") : null);
  else renderAll();
  let savedView = "workspaces";
  try {
    savedView = localStorage.getItem("lens-ws-view") || "workspaces";
  } catch {}
  setView(linkWorkspace || deepLink.has("new") ? "workspaces" : savedView);
  if (deepLink.get("new") === "workspace") openWorkspaceDialog();
  if (linkWorkspace || deepLink.has("new")) history.replaceState(null, "", location.pathname + location.hash);
};

boot();

// The side pane keeps a width you can drag (remembered); the conversation takes the rest.
const DEV_WIDTH_RANGE = { min: 320, max: 900 };
const applyDevWidth = (width) => {
  const clamped = Math.round(Math.min(DEV_WIDTH_RANGE.max, Math.max(DEV_WIDTH_RANGE.min, width)));
  document.documentElement.style.setProperty("--dev-width", `${clamped}px`);
  return clamped;
};
try {
  const savedWidth = Number(localStorage.getItem("lens-ws-dev-width"));
  if (savedWidth) applyDevWidth(savedWidth);
} catch {}
byId("dev-resizer").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  const main = byId("main").getBoundingClientRect();
  let width = 0;
  document.body.classList.add("is-resizing-dev");
  const move = (moveEvent) => {
    width = applyDevWidth(main.right - moveEvent.clientX);
  };
  const up = () => {
    document.body.classList.remove("is-resizing-dev");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    try {
      if (width) localStorage.setItem("lens-ws-dev-width", String(width));
    } catch {}
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
});
byId("dev-resizer").addEventListener("dblclick", () => {
  document.documentElement.style.removeProperty("--dev-width");
  try {
    localStorage.removeItem("lens-ws-dev-width");
  } catch {}
});

// Permission keys: Enter allows and Esc rejects the waiting permission, unless you are typing something.
document.addEventListener("keydown", (event) => {
  if ((event.key !== "Enter" && event.key !== "Escape") || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  const card = [...document.querySelectorAll("#messages .perm-card, #permission-dock .perm-card")].at(-1);
  if (!card || document.querySelector("dialog[open]")) return;
  const field = event.target.closest?.("input, textarea, select, [contenteditable]");
  if (field && !(field.id === "prompt" && !field.value.trim())) return;
  event.preventDefault();
  card.querySelector(event.key === "Enter" ? '[data-choice="allow"]' : '[data-choice="deny"]')?.click();
});

// Rail tooltips: each icon shows its name on hover (the labels are hidden to keep the rail icon-only).
for (const item of document.querySelectorAll(".rail .rail-item")) {
  const label = item.querySelector("span")?.textContent.trim();
  if (!label) continue;
  item.dataset.tip = label;
  item.dataset.tipSide = "right";
  item.setAttribute("aria-label", label);
  item.removeAttribute("title");
}


// Ocio (Música, Agua, Video): its own module; the music shows in the "Música" tab while it plays.
const ocio = initOcio({
  notify: (options) => notify(options),
  onWater: ({ due, message, celebrate }) => {
    waterDue = due ? { message } : null;
    renderIsland();
    if (celebrate) islandMotion.celebrate?.();
  },
  isClaudeWaiting: () => state.permissions.size > 0,
  onMusicChange: ({ playing, label }) => {
    // Once you start something, its controls live in the island (until you reload).
    if (playing) musicState.active = true;
    Object.assign(musicState, { playing, label });
    renderIsland();
    document.documentElement.dataset.musicPlaying = String(playing);
    const option = document.querySelector('#surface-menu [data-surface-open="music"] span');
    // The tab keeps its name; a small pulsing dot (CSS, data-music-playing) says it's playing.
    if (option) option.textContent = "Música";
  },
});

// Memory housekeeping, once a minute: only the sessions you opened lately stay cached (a closed one reloads when
// you come back), the thumbnails of what you sent keep the last 20, and the island's run memory stays short.
const SESSION_CACHE_KEEP = 12;
const recentViewKeys = [];
const noteViewKey = () => {
  if (!state.viewKey) return;
  const index = recentViewKeys.indexOf(state.viewKey);
  if (index !== -1) recentViewKeys.splice(index, 1);
  recentViewKeys.push(state.viewKey);
  if (recentViewKeys.length > SESSION_CACHE_KEEP) recentViewKeys.shift();
};
setInterval(noteViewKey, 2000);
setInterval(() => {
  noteViewKey();
  const keep = new Set([state.viewKey, ...recentViewKeys]);
  for (const run of state.runs.values()) {
    keep.add(run.sessionId);
    keep.add(`run:${run.runId}`);
  }
  for (const key of [...state.itemsByKey.keys()]) if (!keep.has(key)) state.itemsByKey.delete(key);
  while (sentImages.size > 20) sentImages.delete(sentImages.keys().next().value);
  for (const set of [islandSeenRuns, celebratedRuns]) {
    if (set.size <= 300) continue;
    set.clear();
    for (const run of state.runs.values()) set.add(run.runId);
  }
}, 60000);

// Something wide (a long code line, a focus jump) could scroll the thread sideways and hide its left edge: undo it.
byId("messages").addEventListener("scroll", () => {
  const container = byId("messages");
  if (container.scrollLeft) container.scrollLeft = 0;
}, { passive: true });


// ── Profiles: an account of Claude, its workspaces and its look. Switched from the avatar at the bottom of the rail. ──
const profileInitial = (profile) => escapeHtml((profile?.name ?? "?").trim()[0]?.toUpperCase() ?? "?");
const renderProfileButton = () => {
  const profile = activeProfileOf();
  const button = byId("profile-button");
  if (!profile) return;
  button.style.setProperty("--profile", profile.color);
  button.innerHTML = `<span>${profileInitial(profile)}</span>`;
  button.dataset.tip = `${profile.name}${profile.signedIn ? ` · ${profile.signedIn.email}` : profile.account === "own" ? " · sin iniciar sesión" : ""}`;
};
const planLabel = (account) => (account?.plan === "stripe_subscription" ? "Suscripción" : account?.plan ? account.plan : "");
const renderProfileMenu = () => {
  const menu = byId("profile-menu");
  menu.innerHTML = `<p class="profile-menu-head">Perfiles</p>${profiles.list
    .map((profile, index) => {
      const count = Array.isArray(profile.workspaceIds) ? profile.workspaceIds.length : state.workspaces.length;
      const who = profile.signedIn ? escapeHtml(profile.signedIn.email) : profile.account === "own" ? "Sin iniciar sesión" : "La cuenta de Claude Code";
      return `<button type="button" class="profile-row" role="menuitemradio" aria-checked="${profile.id === profiles.activeId}" data-profile-pick="${profile.id}">
        <span class="profile-avatar" style="--profile: ${profile.color}">${profileInitial(profile)}</span>
        <span class="profile-text"><b>${escapeHtml(profile.name)}${planLabel(profile.signedIn) ? `<i>${escapeHtml(planLabel(profile.signedIn))}</i>` : ""}</b><small class="${profile.account === "own" && !profile.signedIn ? "is-warn" : ""}">${who}</small><small>${count} ${count === 1 ? "workspace" : "workspaces"}${profile.account === "main" && profile.id !== "principal" ? " · misma cuenta" : ""}</small></span>
        ${profile.id === profiles.activeId ? '<svg class="profile-check" viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"></path></svg>' : index < 9 ? `<kbd>Alt ${index + 1}</kbd>` : ""}
      </button>`;
    })
    .join("")}<div class="profile-menu-sep"></div>
    <button type="button" class="profile-action" data-profile-new><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"></path></svg>Agregar perfil</button>
    <button type="button" class="profile-action" data-profile-edit="${profiles.activeId}"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>Editar este perfil</button>
    <button type="button" class="profile-action" data-profile-board><svg viewBox="0 0 24 24"><rect x="3" y="4" width="5" height="16" rx="1.5"></rect><rect x="10" y="4" width="5" height="11" rx="1.5"></rect><rect x="17" y="4" width="4" height="7" rx="1.5"></rect></svg>Workspaces por perfil</button>
    ${syncUi.status?.configured ? `<div class="profile-menu-sep"></div><button type="button" class="profile-action profile-logout" data-sync-signout><svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"></path></svg><span>Cerrar sesión<small>${escapeHtml(syncUi.status.email ?? "")}</small></span></button>` : ""}`;
};
// Workspaces por perfil: one column per profile; dragging a card moves it, Alt+drag shares it. Principal sees them
// all, so its column is only a source (dropping there takes the workspace out of the profile it came from).
function dragDots() {
  return '<svg class="pb-grip" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1"></circle><circle cx="15" cy="6" r="1"></circle><circle cx="9" cy="12" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="9" cy="18" r="1"></circle><circle cx="15" cy="18" r="1"></circle></svg>';
}
function renderProfileBoard() {
  const board = byId("profile-board");
  if (!board || !profiles.list.length) return;
  const card = (workspace, profileId) =>
    `<div class="pb-card" draggable="true" data-pb-ws="${workspace.id}" data-pb-from="${profileId}">${dragDots()}<i style="background: color-mix(in srgb, ${workspace.color} 22%, #262626); color: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}</i><span>${escapeHtml(workspace.name)}</span>${profileId === "principal" ? "" : `<button type="button" class="pb-remove" data-pb-remove="${workspace.id}" data-pb-from="${profileId}" aria-label="Quitar ${escapeHtml(workspace.name)} de este perfil" title="Quitar de este perfil"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"></path></svg></button>`}</div>`;
  const columns = profiles.list.map((profile) => {
    const isPrincipal = profile.id === "principal";
    const claimed = new Set(profiles.list.flatMap((other) => (other.id !== profile.id && Array.isArray(other.workspaceIds) ? other.workspaceIds : [])));
    const members = isPrincipal ? state.workspaces.filter((workspace) => !claimed.has(workspace.id)) : state.workspaces.filter((workspace) => profile.workspaceIds?.includes(workspace.id));
    const who = profile.signedIn ? escapeHtml(profile.signedIn.email) : profile.account === "own" ? "sin sesión" : isPrincipal ? "los sin perfil" : "misma cuenta";
    return `<div class="pb-col" data-pb-col="${profile.id}">
      <div class="pb-head"><span class="profile-avatar" style="--profile: ${profile.color}">${profileInitial(profile)}</span><b>${escapeHtml(profile.name)}</b><small>${who}${isPrincipal ? "" : ` · ${members.length}`}</small></div>
      ${isPrincipal ? '<p class="pb-note">Principal ve los workspaces que no son de otro perfil. Arrastra uno a un perfil para dárselo.</p>' : ""}
      ${members.map((workspace) => card(workspace, profile.id)).join("") || '<p class="pb-note">Arrastra un workspace acá.</p>'}
    </div>`;
  });
  if (profiles.list.length === 1) columns.push('<button type="button" class="pb-col pb-add" data-profile-new><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"></path></svg><b>Agregar perfil</b><small>Para repartir tus workspaces entre cuentas</small></button>');
  board.innerHTML = columns.join("");
};
const saveProfileWorkspaces = (profileId, workspaceIds) => api(`/profiles/${profileId}`, { method: "PATCH", body: { workspaceIds } });
const transferWorkspace = async ({ workspaceId, from, to, share }) => {
  if (from === to) return;
  const byIdOf = (id) => profiles.list.find((profile) => profile.id === id);
  const source = byIdOf(from);
  const target = byIdOf(to);
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  if (!target || !workspace) return;
  try {
    if (to !== "principal") {
      if (target.workspaceIds?.includes(workspaceId)) return notify({ kind: "info", title: `${workspace.name} ya está en ${target.name}` });
      await saveProfileWorkspaces(to, [...(target.workspaceIds ?? []), workspaceId]);
    }
    const leaves = from !== "principal" && (to === "principal" || !share);
    if (leaves) await saveProfileWorkspaces(from, (source.workspaceIds ?? []).filter((id) => id !== workspaceId));
    notify({ kind: "info", title: to === "principal" ? `${workspace.name} salió de ${source.name}` : `${workspace.name} ${leaves || from === "principal" ? "ahora está en" : "también está en"} ${target.name}` });
  } catch (error) {
    notify({ kind: "error", title: "No pude pasar el workspace", body: error.message });
  }
  await loadProfiles();
};
{
  const board = byId("profile-board");
  let dragging = null;
  board.addEventListener("dragstart", (event) => {
    const card = event.target.closest(".pb-card");
    if (!card) return;
    dragging = { workspaceId: card.dataset.pbWs, from: card.dataset.pbFrom };
    event.dataTransfer.effectAllowed = "copyMove";
    event.dataTransfer.setData("text/plain", card.dataset.pbWs);
    requestAnimationFrame(() => card.classList.add("is-dragging"));
  });
  board.addEventListener("dragend", () => {
    dragging = null;
    for (const element of board.querySelectorAll(".is-dragging, .is-over")) element.classList.remove("is-dragging", "is-over");
  });
  board.addEventListener("dragover", (event) => {
    const column = event.target.closest("[data-pb-col]");
    if (!dragging || !column) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
    for (const other of board.querySelectorAll(".pb-col.is-over")) if (other !== column) other.classList.remove("is-over");
    column.classList.toggle("is-over", column.dataset.pbCol !== dragging.from);
  });
  board.addEventListener("drop", (event) => {
    const column = event.target.closest("[data-pb-col]");
    if (!dragging || !column) return;
    event.preventDefault();
    const move = { ...dragging, to: column.dataset.pbCol, share: event.altKey };
    column.classList.remove("is-over");
    void transferWorkspace(move);
  });
  board.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-pb-remove]");
    if (remove) return void transferWorkspace({ workspaceId: remove.dataset.pbRemove, from: remove.dataset.pbFrom, to: "principal" });
    if (event.target.closest("[data-profile-new]")) openProfileDialog(null);
  });
}

const loadProfiles = async () => {
  const data = await api("/profiles").catch(() => null);
  if (!data) return;
  profiles.activeId = data.activeId;
  profiles.list = data.profiles;
  renderProfileButton();
  if (!byId("profile-menu").hidden) renderProfileMenu();
  renderProfileBoard();
  renderSidebar();
};
const setProfileMenu = (open) => {
  byId("profile-menu").hidden = !open;
  byId("profile-button").setAttribute("aria-expanded", String(open));
  if (open) renderProfileMenu();
};
const switchProfile = async (id) => {
  if (id === profiles.activeId) return setProfileMenu(false);
  const data = await api("/profiles/active", { method: "POST", body: { id } }).catch((error) => ({ error: error.message }));
  if (data.error) return notify({ kind: "error", title: "No pude cambiar de perfil", body: data.error });
  profiles.activeId = data.activeId;
  profiles.list = data.profiles;
  setProfileMenu(false);
  renderProfileButton();
  const profile = activeProfileOf();
  notify({ kind: "info", title: `Perfil: ${profile.name}`, body: profile.signedIn ? `Las corridas nuevas usan ${profile.signedIn.email}.` : profile.account === "own" ? "Este perfil todavía no inició sesión en Claude." : "Usa la cuenta de Claude Code." });
  // If the open workspace isn't part of this profile, open its first one.
  const shown = profileWorkspaces();
  if (state.workspaceId && !shown.some((workspace) => workspace.id === state.workspaceId)) {
    if (shown[0]) await openWorkspace(shown[0].id);
    else {
      state.workspaceId = null;
      renderAll();
    }
  } else renderSidebar();
};
byId("profile-button").addEventListener("click", (event) => {
  event.stopPropagation();
  setProfileMenu(byId("profile-menu").hidden);
});
byId("profile-menu").addEventListener("click", (event) => {
  const pick = event.target.closest("[data-profile-pick]");
  if (pick) return void switchProfile(pick.dataset.profilePick);
  if (event.target.closest("[data-profile-new]")) {
    setProfileMenu(false);
    return openProfileDialog(null);
  }
  if (event.target.closest("[data-sync-signout]")) {
    setProfileMenu(false);
    if (!confirm("¿Cerrar sesión en esta PC? Lo pendiente se sube antes y tus archivos quedan como están.")) return;
    return void api("/sync/logout", { method: "POST" })
      .then((status) => {
        syncUi.status = status;
        void showLoginGate(status);
      })
      .catch((error) => notify({ id: "sync-logout", kind: "error", title: "No se pudo cerrar la sesión", body: error.message }));
  }
  if (event.target.closest("[data-profile-board]")) {
    setProfileMenu(false);
    setView("settings");
    showSettingsSection("general");
    requestAnimationFrame(() => byId("profile-board-section").scrollIntoView({ block: "start", behavior: "smooth" }));
    return;
  }
  const edit = event.target.closest("[data-profile-edit]");
  if (edit) {
    setProfileMenu(false);
    openProfileDialog(edit.dataset.profileEdit);
  }
});
document.addEventListener("click", (event) => {
  if (!byId("profile-menu").hidden && !event.target.closest("#profile-menu, #profile-button")) setProfileMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !byId("profile-menu").hidden) setProfileMenu(false);
  // Alt+1…9 switches profile.
  if (event.altKey && !event.ctrlKey && !event.metaKey && /^Digit[1-9]$/.test(event.code)) {
    const profile = profiles.list[Number(event.code.slice(5)) - 1];
    if (profile) {
      event.preventDefault();
      void switchProfile(profile.id);
    }
  }
});

// The editor: name, color, account (only when creating), its workspaces, and the login steps for another account.
const openProfileDialog = (id) => {
  const editing = profiles.list.find((profile) => profile.id === id) ?? null;
  const draft = {
    name: editing?.name ?? "",
    color: editing?.color ?? ["#38bdf8", "#3dd68c", "#f5a524", "#ff6b6b", "#f472b6", "#a78bfa"][profiles.list.length % 6],
    account: editing ? editing.account : "main",
    workspaceIds: editing ? (Array.isArray(editing.workspaceIds) ? [...editing.workspaceIds] : null) : [],
  };
  const dialog = byId("profile-dialog");
  const isPrincipal = editing?.id === "principal";
  const render = () => {
    const current = profiles.list.find((profile) => profile.id === editing?.id) ?? editing;
    dialog.innerHTML = `<form method="dialog" class="profile-form">
      <header class="profile-form-head"><span class="profile-avatar is-big" style="--profile: ${draft.color}">${escapeHtml((draft.name || "?")[0].toUpperCase())}</span><div><h2>${editing ? "Editar perfil" : "Nuevo perfil"}</h2><p>Una cuenta de Claude, sus workspaces y su color.</p></div></header>
      <label class="profile-field"><span>Nombre</span><input name="name" maxlength="40" required value="${escapeHtml(draft.name)}" placeholder="Por ejemplo: Personal"></label>
      <div class="profile-field"><span>Color</span><div class="profile-swatches">${["#a78bfa", "#38bdf8", "#3dd68c", "#f5a524", "#ff6b6b", "#f472b6", "#c6f432"].map((color) => `<button type="button" class="profile-swatch" data-profile-color="${color}" style="--profile: ${color}" aria-pressed="${draft.color === color}" aria-label="Color ${color}"></button>`).join("")}</div></div>
      ${isPrincipal ? "" : `<div class="profile-field"><span>Cuenta de Claude</span>${editing
        ? `<div class="profile-account">${draft.account === "own" ? (current?.signedIn ? `<b>${escapeHtml(current.signedIn.email)}</b><small>${escapeHtml(current.signedIn.organization || "")}</small>` : `<b>Todavía sin iniciar sesión</b><small>Corre esto en tu terminal y entra con la otra cuenta (/login):</small><code>${escapeHtml(current?.loginCommand ?? "")}</code><div class="profile-account-actions"><button type="button" class="profile-mini" data-profile-copy>Copiar comando</button><button type="button" class="profile-mini" data-profile-recheck>Ya inicié sesión</button></div>`) : "<b>La misma de Principal</b><small>Comparten límites de uso.</small>"}</div>`
        : `<div class="profile-options"><button type="button" class="profile-option" data-profile-account="main" aria-pressed="${draft.account === "main"}"><b>La misma de Principal</b><small>Comparten límites de uso</small></button><button type="button" class="profile-option" data-profile-account="new" aria-pressed="${draft.account === "new"}"><b>Otra cuenta</b><small>Su propio login y su propio plan</small></button></div>`}</div>`}
      ${isPrincipal ? '<p class="profile-hint">Principal ve los workspaces que no son de otro perfil y usa la cuenta de Claude Code.</p>' : `<div class="profile-field"><span>Workspaces de este perfil</span><div class="profile-workspaces">${state.workspaces.map((workspace) => `<button type="button" class="profile-ws" data-profile-ws="${workspace.id}" aria-pressed="${draft.workspaceIds?.includes(workspace.id) ?? false}"><i style="background: color-mix(in srgb, ${workspace.color} 22%, #262626); color: ${workspace.color}">${escapeHtml(workspace.name[0]?.toUpperCase() ?? "?")}</i>${escapeHtml(workspace.name)}</button>`).join("") || '<small class="profile-hint">Todavía no tienes workspaces.</small>'}</div></div>`}
      <footer class="profile-form-foot">${editing && !isPrincipal ? '<button type="button" class="profile-delete" data-profile-delete>Borrar perfil</button>' : ""}<span class="spacer"></span><button type="button" class="profile-cancel" data-profile-cancel>Cancelar</button><button type="submit" class="profile-save">${editing ? "Guardar" : "Crear perfil"}</button></footer>
    </form>`;
  };
  render();
  dialog.onclick = async (event) => {
    const color = event.target.closest("[data-profile-color]");
    const account = event.target.closest("[data-profile-account]");
    const ws = event.target.closest("[data-profile-ws]");
    draft.name = dialog.querySelector('input[name="name"]')?.value ?? draft.name;
    if (color) draft.color = color.dataset.profileColor;
    else if (account) draft.account = account.dataset.profileAccount;
    else if (ws) {
      draft.workspaceIds ??= [];
      const index = draft.workspaceIds.indexOf(ws.dataset.profileWs);
      if (index === -1) draft.workspaceIds.push(ws.dataset.profileWs);
      else draft.workspaceIds.splice(index, 1);
    } else if (event.target.closest("[data-profile-cancel]")) return dialog.close();
    else if (event.target.closest("[data-profile-copy]")) {
      await navigator.clipboard?.writeText(profiles.list.find((profile) => profile.id === editing.id)?.loginCommand ?? "").catch(() => {});
      return notify({ kind: "info", title: "Comando copiado", body: "Pégalo en tu terminal y entra con /login." });
    } else if (event.target.closest("[data-profile-recheck]")) {
      await loadProfiles();
      const fresh = profiles.list.find((profile) => profile.id === editing.id);
      if (!fresh?.signedIn) notify({ kind: "info", title: "Todavía no veo la sesión", body: "Termina el /login en la terminal y vuelve a probar." });
    } else if (event.target.closest("[data-profile-delete]")) {
      await api(`/profiles/${editing.id}`, { method: "DELETE" }).catch(() => {});
      dialog.close();
      return loadProfiles();
    } else return;
    render();
  };
  dialog.onsubmit = async (event) => {
    event.preventDefault();
    draft.name = dialog.querySelector('input[name="name"]').value.trim();
    if (!draft.name) return;
    const body = { name: draft.name, color: draft.color, ...(isPrincipal ? {} : { workspaceIds: draft.workspaceIds ?? [] }) };
    const saved = editing
      ? await api(`/profiles/${editing.id}`, { method: "PATCH", body }).catch((error) => ({ error: error.message }))
      : await api("/profiles", { method: "POST", body: { ...body, account: draft.account } }).catch((error) => ({ error: error.message }));
    if (saved.error) return notify({ kind: "error", title: "No pude guardar el perfil", body: saved.error });
    await loadProfiles();
    if (!editing && saved.account === "own") return openProfileDialog(saved.id);
    dialog.close();
  };
  if (!dialog.open) dialog.showModal();
};
void loadProfiles();

// "Mientras no estabas": back after more than an hour away (tab hidden or app closed), a card says what happened —
// runs that finished or failed, permissions waiting, and pedidos ready to review — with a way into the panel.
const AWAY_SUMMARY_AFTER_MS = 60 * 60 * 1000;
const LAST_SEEN_KEY = "lens-ws-last-seen";
const readLastSeen = () => {
  try {
    return Number(localStorage.getItem(LAST_SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  } catch {}
};
const showAwaySummary = async (since) => {
  const data = await api(`/runs?since=${since}`).catch(() => null);
  const recent = (data?.recent ?? []).filter((run) => (run.endedAt ?? 0) > since);
  const finished = recent.filter((run) => run.state === "finished").length;
  const failed = recent.filter((run) => run.state === "error").length;
  const waiting = state.permissions.size;
  const pedidoLists = await Promise.all(state.workspaces.map((workspace) => api(`/workspaces/${workspace.id}/pedidos`).catch(() => [])));
  const review = pedidoLists.flat().filter((pedido) => pedido.state === "revisar").length;
  const parts = [
    finished && `${finished} ${finished === 1 ? "corrida terminó" : "corridas terminaron"}`,
    failed && `${failed} con error`,
    waiting && `${waiting} ${waiting === 1 ? "permiso te espera" : "permisos te esperan"}`,
    review && `${review} ${review === 1 ? "pedido para revisar" : "pedidos para revisar"}`,
  ].filter(Boolean);
  if (!parts.length) return;
  const hours = Math.round((Date.now() - since) / 3600000);
  notify({
    id: "away-summary",
    kind: "info",
    title: `Mientras no estabas${hours >= 1 ? ` (${hours} h)` : ""}`,
    body: escapeHtml(parts.join(" · ")),
    persistent: true,
    actions: [
      { label: "Ver el panel", tone: "primary", run: () => setView("panel") },
      ...(review ? [{ label: "Ver pedidos", run: () => setView("board") }] : []),
    ],
  });
};
const checkAway = () => {
  const lastSeen = readLastSeen();
  if (lastSeen && Date.now() - lastSeen > AWAY_SUMMARY_AFTER_MS) void showAwaySummary(lastSeen);
  markSeen();
};
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkAway();
  else markSeen();
});
setInterval(() => document.visibilityState === "visible" && markSeen(), 30000);
setTimeout(checkAway, 2500);


// Every preference this app keeps in the browser (lens-ws-*) is also saved in MySQL, a moment after it changes.
const PREFS_SKIP = new Set(["lens-ws-prefs-restored", "lens-ws-prefs-sent-v2"]);
const pendingPrefs = new Map();
let prefsTimer = 0;
const originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function setItem(key, value) {
  originalSetItem.call(this, key, value);
  if (this !== window.localStorage || !String(key).startsWith("lens-ws-") || PREFS_SKIP.has(key)) return;
  pendingPrefs.set(key, value);
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => {
    const body = Object.fromEntries(pendingPrefs);
    pendingPrefs.clear();
    api("/prefs", { method: "PUT", body }).catch(() => {});
  }, 1500);
};
// First run against the database: send everything you already have.
try {
  if (!localStorage.getItem("lens-ws-prefs-sent-v2")) {
    const all = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith("lens-ws-") && !PREFS_SKIP.has(key)) all[key] = localStorage.getItem(key);
    }
    api("/prefs", { method: "PUT", body: all }).then(() => originalSetItem.call(localStorage, "lens-ws-prefs-sent-v2", "1")).catch(() => {});
  }
} catch {}


// The tab's icon (and title) is Mochi in the mood of the moment, by priority: permission, question, water, error,
// working (animated), done, music, AFK (asleep after 10 min without you), calm. A small badge in the corner says
// what it is at a glance: a red dot for a permission, a blue drop for water, a note for music.
const faviconLink = (() => {
  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = Object.assign(document.createElement("link"), { rel: "icon", type: "image/png" });
    document.head.append(link);
  }
  return link;
})();
const BASE_TITLE = document.title;
// Modo ausente: its settings live here because the favicon (just below) also goes to sleep with them.
const AFK_DEFAULTS = { enabled: true, minutes: 5, template: "noche", message: "Fui por un café", showRuns: true, palette: "bosque", mochiColor: "", three: { ...MOCHI_3D_DEFAULTS } };
let afkSettings = { ...AFK_DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem("lens-ws-afk") ?? "{}");
  afkSettings = { ...AFK_DEFAULTS, ...saved, three: { ...MOCHI_3D_DEFAULTS, ...saved.three } };
} catch {}
const afkAfterMs = () => Math.max(1, Number(afkSettings.minutes) || AFK_DEFAULTS.minutes) * 60 * 1000;
let afkActive = false;
const RECENT_MS = 2 * 60 * 1000;
let lastActivityAt = Date.now();
for (const type of ["pointerdown", "keydown", "wheel", "pointermove"]) document.addEventListener(type, () => (lastActivityAt = Date.now()), { passive: true, capture: true });
const FAVICON_LOOKS = {
  approval: { mochi: "approval", badge: "#ff5a5f", title: "Pide permiso", animate: true },
  question: { mochi: "question", badge: "#f5a524", title: "Te pregunta", animate: true },
  water: { mochi: "question", badge: "water", title: "Hora de tomar agua" },
  error: { mochi: "error", badge: "#ff5a5f", title: "Se detuvo con un error" },
  working: { mochi: "working", title: "Trabajando", animate: true },
  done: { mochi: "finished", badge: "#3dd68c", title: "Listo", animate: true },
  music: { mochi: "idle", badge: "music" },
  afk: { mochi: "sleeping", title: "", animate: true },
  idle: { mochi: "idle" },
};
const faviconEngine = { engine: null, mochi: "" };
const faviconCanvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
const currentFaviconLook = () => {
  const permissions = [...state.permissions.values()];
  if (permissions.some((permission) => permission.toolName !== "AskUserQuestion")) return "approval";
  if (permissions.length) return "question";
  if (waterDue) return "water";
  const recent = [...state.finishedRuns.values()].filter((run) => Date.now() - (run.endedAt ?? 0) < RECENT_MS);
  if (recent.some((run) => run.state === "error")) return "error";
  if (state.runs.size) return "working";
  if (recent.some((run) => run.state === "finished")) return "done";
  if (musicState.playing) return "music";
  if (afkActive || Date.now() - lastActivityAt > afkAfterMs()) return "afk";
  return "idle";
};
const drawBadge = (context, badge) => {
  if (!badge) return;
  context.save();
  if (badge === "water") {
    context.fillStyle = "#38bdf8";
    context.beginPath();
    context.moveTo(50, 34);
    context.bezierCurveTo(50, 34, 62, 46, 62, 52);
    context.arc(50, 52, 12, 0, Math.PI, false);
    context.bezierCurveTo(38, 46, 50, 34, 50, 34);
    context.fill();
  } else if (badge === "music") {
    context.fillStyle = "#c6f432";
    context.beginPath();
    context.arc(46, 56, 6, 0, Math.PI * 2);
    context.fill();
    context.fillRect(50, 36, 3.5, 20);
    context.fillRect(50, 36, 10, 3.5);
  } else {
    context.fillStyle = "#111";
    context.beginPath();
    context.arc(52, 12, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = badge;
    context.beginPath();
    context.arc(52, 12, 8, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
};
let faviconKey = "";
let faviconFrameAt = 0;
const paintFavicon = () => {
  const library = window.MochiEngine;
  if (!library) return;
  const lookName = currentFaviconLook();
  const look = FAVICON_LOOKS[lookName];
  // Animated looks redraw a few times a second; still ones only when they change.
  const now = performance.now();
  if (lookName === faviconKey && (!look.animate || now - faviconFrameAt < 240)) return;
  if (!faviconEngine.engine) faviconEngine.engine = new library.BotEngine();
  const engine = faviconEngine.engine;
  if (faviconEngine.mochi !== look.mochi) {
    engine.setState(look.mochi, true);
    faviconEngine.mochi = look.mochi;
    engine.update(0.5);
  } else engine.update(Math.min(0.5, (now - faviconFrameAt) / 1000 || 0.25));
  faviconFrameAt = now;
  faviconKey = lookName;
  const context = faviconCanvas.getContext("2d");
  context.clearRect(0, 0, 64, 64);
  engine.draw(context, 64, 64);
  drawBadge(context, look.badge);
  faviconLink.href = faviconCanvas.toDataURL("image/png");
  const where = workspaceName(state.runs.values().next().value?.workspaceId ?? state.workspaceId);
  const title = lookName === "music" ? `${musicState.label}` : look.title;
  document.title = title ? `${title}${where && lookName !== "water" && lookName !== "music" ? ` · ${where}` : ""} — ${BASE_TITLE}` : BASE_TITLE;
};
paintFavicon();
setInterval(paintFavicon, 250);

// ── Modo ausente ──
// After a while without keyboard or mouse (or Alt+A), the window goes to sleep with Mochi: three templates —
// Noche (full screen), Tarjeta (a card over the blurred app with what happened) and Paseo (Mochi walks around).
// Any key, click or a real mouse move brings you back.
const AFK_TEMPLATES = { mochi3d: "Mochi 3D", noche: "Noche", aurora: "Aurora", tarjeta: "Tarjeta", paseo: "Paseo", pecera: "Pecera", minimal: "Mínimo" };
const AFK_PALETTES = { bosque: "Bosque", medianoche: "Medianoche", atardecer: "Atardecer", grafito: "Grafito" };
const AFK_MOCHI_COLORS = [["", "Original"], ["#ffd6e0", "Rosa"], ["#ffe8a3", "Amarillo"], ["#bfe3ff", "Celeste"], ["#d9c8ff", "Lila"], ["#c6f432", "Lima"], ["#ffffff", "Blanco"]];
const AFK_WALK_LINES = ["¿Sigues ahí?", "Te guardo el lugar.", "Claude sigue en lo suyo.", "No estaba durmiendo, eh.", "¿Fuiste por agua?", "Aquí te espero."];
let afkSince = 0;
const afkClock = (time = Date.now()) => new Date(time).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const afkMinutes = () => Math.max(1, Math.round((Date.now() - afkSince) / 60000));
// What kept going while you were away: live runs, the ones that ended and anything waiting for you.
const afkActivity = (since) => {
  const items = [];
  for (const run of state.runs.values()) items.push({ color: "#3b9eff", text: `${workspaceName(run.workspaceId) || "Sesión"} · trabajando` });
  if (state.permissions.size) items.push({ color: "#f5a524", text: `${state.permissions.size === 1 ? "Una sesión pide" : `${state.permissions.size} sesiones piden`} tu respuesta` });
  for (const run of state.finishedRuns.values()) {
    if ((run.endedAt ?? 0) < since) continue;
    items.push({ color: run.state === "error" ? "#ff5a5f" : "#3dd68c", text: `${workspaceName(run.workspaceId) || "Sesión"} · ${run.state === "error" ? "se detuvo" : "terminó"}`, at: afkClock(run.endedAt) });
  }
  return items.slice(0, 4);
};
const afkMochi = (size, mochi = "sleeping") => `<canvas class="mochi afk-mochi" data-mochi="${mochi}"${afkSettings.mochiColor ? ` data-mochi-color="${afkSettings.mochiColor}"` : ""} width="${size}" height="${size}" aria-hidden="true"></canvas>`;
// Deterministic sprinkles (stars, fireflies, bubbles): same layout every render, so a re-render doesn't jump.
const afkScatter = (count, seed, make) => Array.from({ length: count }, (_, index) => make(((index + 1) * seed * 9301 + 49297) % 233280 / 233280, ((index + 7) * seed * 4253 + 1931) % 104729 / 104729, index)).join("");
const afkZs = '<span class="afk-z"><i>z</i><i>z</i><i>z</i></span>';
function afkMarkup(settings, { preview = false } = {}) {
  const since = preview ? Date.now() - 27 * 60000 : afkSince;
  const activity = settings.showRuns ? (preview ? [{ color: "#3b9eff", text: "relay · trabajando" }, { color: "#3dd68c", text: "ERP · terminó", at: afkClock(Date.now() - 14 * 60000) }] : afkActivity(since)) : [];
  const message = escapeHtml(settings.message?.trim() || "Ausente");
  const minutes = preview ? 27 : afkMinutes();
  const pills = activity.map((item) => `<span class="afk-pill"><i style="background: ${item.color}"></i>${escapeHtml(item.text)}</span>`).join("");
  if (settings.template === "tarjeta") {
    return `<div class="afk-veil"></div><div class="afk-card">
      <div class="afk-mochi-wrap">${afkMochi(140)}${afkZs}</div>
      <span class="afk-status"><i></i>Ausente · ${minutes} min</span>
      <h2>${message}</h2>
      <p>Claude sigue trabajando; te aviso cuando necesite algo.</p>
      ${activity.length ? `<div class="afk-summary">${activity.map((item) => `<div><i style="background: ${item.color}"></i><span>${escapeHtml(item.text)}</span>${item.at ? `<small>${item.at}</small>` : ""}</div>`).join("")}</div>` : ""}
      <button type="button" class="afk-back primary" data-afk-exit>Volver</button>
    </div>`;
  }
  if (settings.template === "paseo") {
    const working = activity.filter((item) => item.color === "#3b9eff").length;
    return `<div class="afk-big"><b data-afk-clock>${afkClock()}</b><span>${message} · desde las ${afkClock(since)}</span></div>
      ${working ? `<span class="afk-tag"><i></i>${working === 1 ? "1 sesión trabajando" : `${working} sesiones trabajando`}</span>` : ""}
      <div class="afk-floor"></div><span class="afk-yarn"></span>
      <div class="afk-walker"><span class="afk-bubble" data-afk-line>${AFK_WALK_LINES[0]}</span>${afkMochi(160, "idle")}</div>
      <div class="afk-hint">Mueve el mouse para volver</div>`;
  }
  const since_ = `desde las ${afkClock(since)}`;
  // Mochi 3D: the scene is mounted on the canvas after this markup lands (see mountAfk3d).
  if (settings.template === "mochi3d") {
    return `<canvas class="afk-3d-canvas" data-afk-3d aria-label="Mochi en 3D"></canvas>
      <div class="afk-3d-top"><b data-afk-clock>${afkClock()}</b><span>${message} · ${since_}</span>${pills ? `<div class="afk-pills">${pills}</div>` : ""}</div>
      <div class="afk-3d-zzz" data-afk-3d-zzz><i>z</i><i>z</i><i>z</i></div>
      <div class="afk-3d-bubble" data-afk-3d-bubble></div>
      <div class="afk-3d-foot"><span>Toca a Mochi, arrástralo o acarícialo · <kbd>Esc</kbd> o cualquier tecla para volver</span><button type="button" class="primary" data-afk-exit>Volver</button></div>`;
  }
  if (settings.template === "aurora") {
    return `<div class="afk-aurora"><i></i><i></i><i></i><i></i></div><div class="afk-grain"></div>
      <div class="afk-glass">
        <div class="afk-mochi-wrap">${afkMochi(150)}${afkZs}</div>
        <b class="afk-glass-clock" data-afk-clock>${afkClock()}</b>
        <h2>${message}</h2><p>Ausente ${since_}</p>
        ${pills ? `<div class="afk-pills">${pills}</div>` : ""}
      </div>
      <div class="afk-hint">Toca cualquier tecla para volver</div>`;
  }
  if (settings.template === "pecera") {
    return `<div class="afk-rays"><i></i><i></i><i></i></div>
      <div class="afk-bubbles">${afkScatter(18, 7, (x, y, index) => `<i style="left: ${(x * 100).toFixed(1)}%; width: ${4 + Math.round(y * 12)}px; height: ${4 + Math.round(y * 12)}px; animation-duration: ${7 + y * 8}s; animation-delay: -${(x * 12).toFixed(1)}s"></i>`)}</div>
      <div class="afk-weeds"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="afk-center afk-float"><div class="afk-mochi-wrap">${afkMochi(170)}</div><h2>${message}</h2><p>Ausente ${since_} · <span data-afk-clock>${afkClock()}</span></p>${pills ? `<div class="afk-pills">${pills}</div>` : ""}</div>
      <div class="afk-hint">Toca cualquier tecla para volver</div>`;
  }
  if (settings.template === "minimal") {
    const date = new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
    return `<div class="afk-min"><b data-afk-clock>${afkClock()}</b><span>${escapeHtml(date)}</span><em>${message} · ${since_}</em>${pills ? `<div class="afk-pills">${pills}</div>` : ""}</div>
      <div class="afk-min-mochi">${afkMochi(96)}${afkZs}</div>`;
  }
  return `<div class="afk-sky"></div><div class="afk-band"></div>
    <div class="afk-stars">${afkScatter(46, 3, (x, y, index) => `<i style="left: ${(x * 100).toFixed(1)}%; top: ${(y * 62).toFixed(1)}%; width: ${index % 7 === 0 ? 3 : index % 3 === 0 ? 2 : 1}px; height: ${index % 7 === 0 ? 3 : index % 3 === 0 ? 2 : 1}px; animation-delay: ${(y * 5).toFixed(2)}s"></i>`)}</div>
    <span class="afk-shooting"></span><span class="afk-shooting is-late"></span>
    <span class="afk-moon"></span>
    <div class="afk-hills"><i></i><i></i><i></i></div>
    <div class="afk-flies">${afkScatter(12, 11, (x, y) => `<i style="left: ${(10 + x * 80).toFixed(1)}%; top: ${(58 + y * 30).toFixed(1)}%; animation-delay: -${(x * 9).toFixed(1)}s; animation-duration: ${6 + y * 6}s"></i>`)}</div>
    <div class="afk-clock" data-afk-clock>${afkClock()}</div>
    <div class="afk-center"><div class="afk-mochi-wrap">${afkMochi(180)}${afkZs}</div><h2>${message}</h2><p>Ausente ${since_}</p>${pills ? `<div class="afk-pills">${pills}</div>` : ""}</div>
    <div class="afk-hint">Toca cualquier tecla para volver · <kbd>Esc</kbd></div>`;
}
const afkLayer = Object.assign(document.createElement("div"), { className: "afk", id: "afk" });
afkLayer.hidden = true;
afkLayer.setAttribute("role", "dialog");
afkLayer.setAttribute("aria-label", "Modo ausente");
document.body.append(afkLayer);
let afkPointer = null;
let afkLineTimer = 0;
// The live 3D scenes: the AFK screen and the settings preview, each with its own WebGL context.
const afk3d = { screen: null, preview: null };
const afk3dOptions = () => ({ ...afkSettings.three, mochiColor: afkSettings.mochiColor });
const mountAfk3d = (slot, host, { interactive, lines = [] }) => {
  const canvas = host.querySelector("[data-afk-3d]");
  if (!canvas) return;
  const token = {};
  afk3d[slot] = token;
  mountMochi3D(host, { canvas, zzz: host.querySelector("[data-afk-3d-zzz]"), bubble: host.querySelector("[data-afk-3d-bubble]"), options: afk3dOptions(), lines, interactive, maxPixelRatio: interactive ? 1.5 : 1 })
    .then((scene) => {
      if (afk3d[slot] === token) afk3d[slot] = scene;
      else scene.destroy();
    })
    .catch((error) => {
      if (afk3d[slot] !== token) return;
      afk3d[slot] = null;
      console.warn("Mochi 3D no pudo arrancar", error);
      // Without WebGL the screen falls back to Aurora instead of staying black.
      if (slot === "screen" && !afkActive) return;
      host.dataset.template = "aurora";
      host.innerHTML = afkMarkup({ ...afkSettings, template: "aurora" }, { preview: slot === "preview" });
    });
};
const unmountAfk3d = (slot) => {
  afk3d[slot]?.destroy?.();
  afk3d[slot] = null;
};
const enterAfk = (manual = false) => {
  if (afkActive) return;
  afkActive = true;
  afkSince = manual ? Date.now() : lastActivityAt;
  afkPointer = null;
  afkLayer.dataset.template = afkSettings.template;
  afkLayer.dataset.palette = afkSettings.palette;
  afkLayer.innerHTML = afkMarkup(afkSettings);
  afkLayer.hidden = false;
  if (afkSettings.template === "mochi3d") {
    const lines = [...AFK_WALK_LINES, ...afkActivity(afkSince).map((item) => item.text)];
    mountAfk3d("screen", afkLayer, { interactive: true, lines });
  }
  clearInterval(afkLineTimer);
  let line = 0;
  afkLineTimer = setInterval(() => {
    for (const clock of afkLayer.querySelectorAll("[data-afk-clock]")) clock.textContent = afkClock();
    const bubble = afkLayer.querySelector("[data-afk-line]");
    if (bubble && Date.now() % 3 === 0) {
      line = (line + 1) % AFK_WALK_LINES.length;
      bubble.textContent = AFK_WALK_LINES[line];
      bubble.classList.remove("is-new");
      void bubble.offsetWidth;
      bubble.classList.add("is-new");
    }
    // The summary keeps up with what Claude does while you're away.
    if (afkSettings.template === "tarjeta" && afkSettings.showRuns) {
      const summary = afkLayer.querySelector(".afk-card");
      if (summary) {
        const fresh = afkMarkup(afkSettings);
        if (fresh !== afkLayer.dataset.last) {
          afkLayer.dataset.last = fresh;
          afkLayer.innerHTML = fresh;
        }
      }
    }
  }, 4000);
};
const exitAfk = () => {
  if (!afkActive) return;
  afkActive = false;
  clearInterval(afkLineTimer);
  unmountAfk3d("screen");
  afkLayer.hidden = true;
  afkLayer.innerHTML = "";
  delete afkLayer.dataset.last;
  lastActivityAt = Date.now();
};
setInterval(() => {
  if (!afkActive && afkSettings.enabled && Date.now() - lastActivityAt > afkAfterMs()) enterAfk();
}, 5000);
document.addEventListener("keydown", (event) => {
  if (afkActive) {
    event.preventDefault();
    event.stopPropagation();
    return exitAfk();
  }
  if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyA") {
    event.preventDefault();
    enterAfk(true);
  }
}, { capture: true });
// In Mochi 3D the mouse plays with Mochi, so only «Volver» or a key bring you back.
afkLayer.addEventListener("pointerdown", (event) => {
  if (afkSettings.template === "mochi3d" && !event.target.closest("[data-afk-exit]")) return;
  event.preventDefault();
  exitAfk();
});
// A nudge of the desk shouldn't wake it: only a real move (40px) does.
afkLayer.addEventListener("pointermove", (event) => {
  if (afkSettings.template === "mochi3d") return;
  if (!afkPointer) afkPointer = { x: event.clientX, y: event.clientY };
  else if (Math.hypot(event.clientX - afkPointer.x, event.clientY - afkPointer.y) > 40) exitAfk();
});

// Settings: on/off, after how long, template (with a live preview), message and the activity summary.
const saveAfkSettings = (changes) => {
  afkSettings = { ...afkSettings, ...changes };
  try {
    localStorage.setItem("lens-ws-afk", JSON.stringify(afkSettings));
  } catch {}
  renderAfkSettings();
};
function renderAfkSettings() {
  const card = byId("afk-settings");
  if (!card) return;
  byId("afk-enabled").setAttribute("aria-checked", String(afkSettings.enabled));
  byId("afk-minutes").value = String(afkSettings.minutes);
  if (document.activeElement !== byId("afk-message")) byId("afk-message").value = afkSettings.message;
  byId("afk-showRuns").setAttribute("aria-checked", String(afkSettings.showRuns));
  for (const option of card.querySelectorAll("[data-afk-template]")) option.setAttribute("aria-checked", String(option.dataset.afkTemplate === afkSettings.template));
  for (const option of card.querySelectorAll("[data-afk-palette]")) option.setAttribute("aria-checked", String(option.dataset.afkPalette === afkSettings.palette));
  for (const option of card.querySelectorAll("[data-afk-mochi]")) option.setAttribute("aria-checked", String(option.dataset.afkMochi === afkSettings.mochiColor));
  const is3d = afkSettings.template === "mochi3d";
  byId("afk-palette-row").hidden = is3d;
  byId("afk-3d-options").hidden = !is3d;
  if (is3d) {
    const three = afkSettings.three;
    for (const option of card.querySelectorAll("[data-afk3d-material]")) option.setAttribute("aria-checked", String(option.dataset.afk3dMaterial === three.material));
    for (const option of card.querySelectorAll("[data-afk3d-mode]")) option.setAttribute("aria-checked", String(Number(option.dataset.afk3dMode) === Number(three.mode)));
    for (const option of card.querySelectorAll("[data-afk3d-palette]")) option.setAttribute("aria-checked", String(option.dataset.afk3dPalette === three.palette));
    if (document.activeElement !== byId("afk-3d-grain")) byId("afk-3d-grain").value = String(three.grain);
    if (document.activeElement !== byId("afk-3d-speed")) byId("afk-3d-speed").value = String(three.speed);
  }
  const stage = byId("afk-preview");
  // A 3D preview that is already running only takes the new settings: rebuilding it would flash.
  if (is3d && stage.dataset.template === "mochi3d" && afk3d.preview) {
    stage.querySelector(".afk-3d-top")?.replaceWith(Object.assign(document.createElement("template"), { innerHTML: afkMarkup(afkSettings, { preview: true }) }).content.querySelector(".afk-3d-top"));
    afk3d.preview.update?.(afk3dOptions());
    return;
  }
  unmountAfk3d("preview");
  stage.dataset.template = afkSettings.template;
  stage.dataset.palette = afkSettings.palette;
  stage.innerHTML = afkMarkup(afkSettings, { preview: true });
  syncAfk3dPreview();
}
// The 3D preview only exists while Ajustes shows it: a WebGL context per hidden preview would be waste.
let isAfkPreviewSeen = false;
function syncAfk3dPreview() {
  const stage = byId("afk-preview");
  if (!stage) return;
  const wants = isAfkPreviewSeen && afkSettings.template === "mochi3d";
  if (wants && !afk3d.preview) mountAfk3d("preview", stage, { interactive: false });
  else if (!wants && afk3d.preview) unmountAfk3d("preview");
}
if (byId("afk-preview")) {
  new IntersectionObserver(([entry]) => {
    isAfkPreviewSeen = entry.isIntersecting;
    syncAfk3dPreview();
  }).observe(byId("afk-preview"));
}
const saveAfk3d = (changes) => saveAfkSettings({ three: { ...afkSettings.three, ...changes } });
byId("afk-settings")?.addEventListener("click", (event) => {
  const template = event.target.closest("[data-afk-template]");
  if (template) return saveAfkSettings({ template: template.dataset.afkTemplate });
  const palette = event.target.closest("[data-afk-palette]");
  if (palette) return saveAfkSettings({ palette: palette.dataset.afkPalette });
  const mochiColor = event.target.closest("[data-afk-mochi]");
  if (mochiColor) return saveAfkSettings({ mochiColor: mochiColor.dataset.afkMochi });
  const material3d = event.target.closest("[data-afk3d-material]");
  if (material3d) return saveAfk3d({ material: material3d.dataset.afk3dMaterial });
  const mode3d = event.target.closest("[data-afk3d-mode]");
  if (mode3d) return saveAfk3d({ mode: Number(mode3d.dataset.afk3dMode) });
  const palette3d = event.target.closest("[data-afk3d-palette]");
  if (palette3d) return saveAfk3d({ palette: palette3d.dataset.afk3dPalette });
  if (event.target.closest("#afk-enabled")) return saveAfkSettings({ enabled: !afkSettings.enabled });
  if (event.target.closest("#afk-showRuns")) return saveAfkSettings({ showRuns: !afkSettings.showRuns });
  if (event.target.closest("#afk-try")) {
    event.stopPropagation();
    setTimeout(() => enterAfk(true), 0);
  }
});
byId("afk-minutes")?.addEventListener("change", (event) => saveAfkSettings({ minutes: Number(event.target.value) }));
byId("afk-message")?.addEventListener("input", (event) => saveAfkSettings({ message: event.target.value.slice(0, 60) }));
byId("afk-3d-grain")?.addEventListener("input", (event) => saveAfk3d({ grain: Number(event.target.value) }));
byId("afk-3d-speed")?.addEventListener("input", (event) => saveAfk3d({ speed: Number(event.target.value) }));
  {
  const card = byId("afk-settings");
  if (card) {
    byId("afk-template-grid").innerHTML = Object.entries(AFK_TEMPLATES).map(([id, label]) => `<button type="button" role="radio" class="afk-thumb" data-afk-template="${id}" aria-checked="false"><span class="afk-thumb-art" data-art="${id}"><i></i></span>${label}</button>`).join("");
    byId("afk-palettes").innerHTML = Object.entries(AFK_PALETTES).map(([id, label]) => `<button type="button" role="radio" class="afk-palette" data-afk-palette="${id}" aria-checked="false" title="${label}" aria-label="${label}"><i data-palette="${id}"></i></button>`).join("");
    byId("afk-3d-materials").innerHTML = Object.entries(MOCHI_3D_MATERIALS).map(([id, label]) => `<button type="button" role="radio" class="afk-3d-chip" data-afk3d-material="${id}" aria-checked="false">${label}</button>`).join("");
    byId("afk-3d-modes").innerHTML = MOCHI_3D_MODES.map((label, index) => `<button type="button" role="radio" class="afk-3d-chip" data-afk3d-mode="${index}" aria-checked="false">${label}</button>`).join("");
    byId("afk-3d-palettes").innerHTML = Object.entries(MOCHI_3D_PALETTES).map(([id, palette]) => `<button type="button" role="radio" class="afk-3d-palette" data-afk3d-palette="${id}" aria-checked="false" title="${palette.label}" aria-label="${palette.label}" style="--g: linear-gradient(135deg, ${palette.c[1]}, ${palette.c[2]} 55%, ${palette.c[3]})"></button>`).join("");
    byId("afk-mochi-colors").innerHTML = AFK_MOCHI_COLORS.map(([color, label]) => `<button type="button" role="radio" class="afk-swatch" data-afk-mochi="${color}" aria-checked="false" title="${label}" aria-label="Mochi ${label.toLowerCase()}"${color ? ` style="--swatch: ${color}"` : ""}></button>`).join("");
    enhanceSelect(byId("afk-minutes"), { title: "Entrar después de", align: "end" });
  }
}
// The preview is the real screen at 960×600, scaled down to fit its frame.
{
  const frame = document.querySelector(".afk-preview-frame");
  if (frame) new ResizeObserver(() => frame.style.setProperty("--afk-scale", String(frame.clientWidth / 960 || 0.3))).observe(frame);
}
renderAfkSettings();

// Abrir con Lens: the project's page in the browser with the old Lens toolbar (react-scan + Agentation), its
// "Enviar a" already pointing at this workspace (?lens-destino=…), so what you annotate lands in its session.
// The eye gets a green dot while its project page has the Lens toolbar open (see lensConnections).
function renderLensButton() {
  const button = byId("open-lens");
  const connection = lensConnections.find((candidate) => candidate.workspaceId === state.workspaceId);
  button.classList.toggle("is-connected", Boolean(connection));
  button.title = connection ? `Lens conectado en ${connection.origin.replace(/^https?:\/\//, "")}` : "Abrir el proyecto con Lens (la toolbar manda a este workspace)";
}
byId("open-lens").addEventListener("click", () => {
  const workspace = state.workspaces.find((candidate) => candidate.id === state.workspaceId);
  if (workspace) void openWithLens(workspace);
});
async function openWithLens(workspace) {
  const lens = await api(`/workspaces/${workspace.id}/lens`).catch((error) => ({ error: error.message }));
  if (lens.error) return notify({ kind: "error", title: "No pude abrir Lens", body: lens.error });
  if (!lens.url) {
    notify({ kind: "info", title: "Falta la URL del proyecto", body: `Ponla en la configuración de ${workspace.name} (por ejemplo http://localhost:3000).` });
    openWorkspaceSettings(workspace.id);
    requestAnimationFrame(() => byId("wss-devurl")?.focus());
    return;
  }
  const url = new URL(lens.url);
  url.searchParams.set("lens-destino", lens.agentName);
  window.open(url.toString(), `lens-${workspace.id}`);
  notify({ kind: "info", title: `Lens abierto en ${workspace.name}`, body: `Lo que anotes con «Enviar a» llega a ${lens.agentName}.` });
}

// Notas del borde (EdgeNotes inside Workspaces), off until you turn them on in Ajustes. Their history is the
// Notas view, which reads and edits the same notes.
const edgeNotes = initEdgeNotes({ onHistory: () => setView("notes") });
// Send a note to a session you pick: it arrives as a message there, with that workspace's model and access. A
// session that is busy gets it in its queue, sent as soon as it finishes, like a message you queue yourself.
const noteTargets = {
  list: async () => {
    const perWorkspace = await Promise.all(
      state.workspaces.map((workspace) =>
        api(`/workspaces/${workspace.id}/sessions`)
          .then((sessions) => sessions.map((session) => ({ ...session, workspaceId: workspace.id })))
          .catch(() => []),
      ),
    );
    const busy = new Set([...state.runs.values()].map((run) => run.sessionId).filter(Boolean));
    return state.workspaces
      .map((workspace, index) => ({
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        color: workspace.color,
        lastActivity: workspace.lastActivity ?? 0,
        sessions: perWorkspace[index]
          .sort((first, second) => (second.lastModified ?? 0) - (first.lastModified ?? 0))
          .slice(0, 8)
          .map((session) => ({ sessionId: session.sessionId, title: session.title, lastModified: session.lastModified, busy: busy.has(session.sessionId) })),
      }))
      .sort((first, second) => second.lastActivity - first.lastActivity);
  },
  send: async ({ workspaceId, sessionId, text }) => {
    const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
    if (!workspace) throw new Error("Ese workspace ya no existe");
    const settings = { model: workspace.model ?? byId("model").value, effort: workspace.effort ?? byId("effort").value, access: workspace.access ?? byId("access").value };
    const enqueue = () => {
      state.queues.set(sessionId, [...queueFor(sessionId), { id: crypto.randomUUID(), workspaceId, text, images: [], ...settings }]);
      renderQueue();
      return "queued";
    };
    if (sessionId && [...state.runs.values()].some((run) => run.sessionId === sessionId)) return enqueue();
    try {
      const run = await api(`/workspaces/${workspaceId}/messages`, { method: "POST", body: { text, images: [], sessionId: sessionId ?? null, ...settings } });
      state.runs.set(run.runId, run);
      renderAll();
      return "sent";
    } catch (error) {
      if (sessionId && /ya está trabajando/.test(error.message)) return enqueue();
      throw error;
    }
  },
};
notesView = initNotesView({ store: edgeNotes.store, escapeHtml, notify, sendTo: noteTargets });
copyView = initCopyView({ api, state, notify, escapeHtml });
const pinnedAsk = initPinnedAsk({ state, byId, buildTaskList, parseUserMessage, runForView, mode: () => appearance.pinnedAsk ?? "on", escapeHtml });
for (const option of document.querySelectorAll("[data-pinned-ask]")) {
  option.setAttribute("aria-pressed", String(option.dataset.pinnedAsk === (appearance.pinnedAsk ?? "on")));
  option.addEventListener("click", () => {
    setAppearance("pinnedAsk", option.dataset.pinnedAsk);
    for (const other of document.querySelectorAll("[data-pinned-ask]")) other.setAttribute("aria-pressed", String(other.dataset.pinnedAsk === appearance.pinnedAsk));
    pinnedAsk.update();
  });
}
if (document.body.dataset.view === "copy") copyView.show();
if (document.body.dataset.view === "notes") notesView.show();
attachmentsView = initAttachmentsView({ api, escapeHtml, notify });
if (document.body.dataset.view === "attachments") attachmentsView.show();
