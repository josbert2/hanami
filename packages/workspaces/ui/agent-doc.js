// Agentes como documento (estilo Notion): the agents in a tree by category with the Mentor pinned on top, each one
// a page — editable title and properties, instructions in blocks, memory, skills, examples and version history —
// and a side panel with the Mentor's suggestions, comments and the Mentor's own settings. Suggestions show as
// track changes (added underlined in lime, removed struck through) with the quote that backs them.

const CATEGORY_OF = {
  disenador: "Diseño", "mockups-en-variantes": "Diseño", "estados-de-pantalla": "Diseño", responsive: "Diseño", motion: "Diseño",
  "de-captura-a-mockup": "Diseño", "critico-de-diseno": "Diseño", "cazador-de-referencias": "Diseño", copy: "Diseño",
  revisor: "Código", seguridad: "Código", tester: "Código", explorador: "Código", depurador: "Código", investigador: "Código", "commits-pr": "Código",
  "motion-para-video": "Video", "riser-editor": "Video", "riser-motion": "Video", "riser-audio": "Video", "riser-qc": "Video", "orquestador-davinci-vfx": "Video",
  "gestor-de-pedidos": "Pedidos", "lector-imagenes": "Apoyo",
};
const CATEGORY_ORDER = ["Diseño", "Código", "Video", "Pedidos", "Apoyo"];
const categoryOf = (agent) => agent.category || CATEGORY_OF[agent.id] || "Otros";

const PATHS = {
  search: '<circle cx="11.5" cy="11.5" r="8.5"/><path d="M22 22l-3.5-3.5"/>',
  chevD: '<path d="M6 9l6 6 6-6"/>',
  chevR: '<path d="M9 6l6 6-6 6"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  magic: '<path d="M3.5 20.5l11-11M12.5 7.5l2-2 4 4-2 2"/><path d="M9 2.5l.6 1.6 1.6.6-1.6.6L9 6.9l-.6-1.6-1.6-.6 1.6-.6zM19 13.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="3.5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  tool: '<path d="M14.5 6.5a4 4 0 005 5l-8.5 8.5a2.1 2.1 0 01-3-3z"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/>',
  color: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 8h.01"/>',
  tag: '<path d="M3.5 12.5V5a1.5 1.5 0 011.5-1.5h7.5l8 8a2 2 0 010 2.8l-6.2 6.2a2 2 0 01-2.8 0z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
  folder: '<path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>',
  label: '<path d="M4 6V4.5h16V6M12 4.5v15M9 19.5h6"/>',
  global: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.5 2.6 3.8 5.8 3.8 9.5S14.5 18.9 12 21.5c-2.5-2.6-3.8-5.8-3.8-9.5S9.5 5.1 12 2.5z"/>',
  chart: '<path d="M3 21h18M6.5 17v-5M11.5 17V7M16.5 17v-8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  edit: '<path d="M13.5 5.5l5 5M4 20l1-5L15.5 4.5a2.1 2.1 0 013 0l1 1a2.1 2.1 0 010 3L9 19z"/>',
  trash: '<path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 001.5 1.4h7a1.5 1.5 0 001.5-1.4l1-13"/>',
  link: '<path d="M13.5 4.5H19.5V10.5M19.5 4.5L11 13M17 14v4.5a1.5 1.5 0 01-1.5 1.5h-10A1.5 1.5 0 014 18.5v-10A1.5 1.5 0 015.5 7H10"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 102.5-6L3.5 8.5M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  text: '<path d="M4 6V4.5h16V6M12 4.5v15M9 19.5h6"/>',
  shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  file: '<path d="M14 2.5H7A2.5 2.5 0 004.5 5v14A2.5 2.5 0 007 21.5h10a2.5 2.5 0 002.5-2.5V8z"/><path d="M14 2.5V8h5.5"/>',
  book: '<path d="M4 18.5V5.5A2 2 0 016 3.5h13v14H6a2 2 0 00-2 2 2 2 0 002 2h13"/><path d="M8.5 8h6"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
};
const icon = (name, extra = "") => `<svg class="adoc-i${extra ? ` ${extra}` : ""}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] ?? ""}</svg>`;

const SLASH_ITEMS = [
  ["text", "Texto", "", ""],
  ["shield", "Regla que no se negocia", "!", "Regla que no se negocia: "],
  ["list", "Lista", "", "- "],
  ["file", "Leer un archivo antes", "@", "Antes de empezar, lee @"],
  ["book", "Usar una skill", "", "Usa la skill "],
];
const SCHEDULE_LABELS = [["manual", "Manual"], ["session-end", "Al terminar una sesión"], ["nightly", "Cada noche"]];
const MODE_LABELS = [
  ["ask", "Pide tu aprobación", "Todo llega como sugerencia. Recomendado."],
  ["memory", "Aplica solo la memoria", "Las instrucciones siguen pidiendo aprobación."],
  ["auto", "Aplica todo solo", "Puedes deshacer desde el historial."],
];

// ── Text helpers: blocks, word diff (track changes) and sentence diff (history) ──
const splitBlocks = (prompt) => String(prompt ?? "").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
const lcsOps = (first, second) => {
  const rows = first.length, cols = second.length;
  if (rows * cols > 400_000) return [...first.map((value) => ["del", value]), ...second.map((value) => ["ins", value])];
  const table = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let row = rows - 1; row >= 0; row--) for (let col = cols - 1; col >= 0; col--) table[row][col] = first[row] === second[col] ? table[row + 1][col + 1] + 1 : Math.max(table[row + 1][col], table[row][col + 1]);
  const ops = [];
  let row = 0, col = 0;
  while (row < rows && col < cols) {
    if (first[row] === second[col]) ops.push(["same", first[row++]]), col++;
    else if (table[row + 1][col] >= table[row][col + 1]) ops.push(["del", first[row++]]);
    else ops.push(["ins", second[col++]]);
  }
  while (row < rows) ops.push(["del", first[row++]]);
  while (col < cols) ops.push(["ins", second[col++]]);
  return ops;
};
const sentences = (text) => String(text ?? "").split(/(?<=[.!?:])\s+|\n+/).map((part) => part.trim()).filter(Boolean);

export const initAgentDoc = ({ root, api, escapeHtml, notify, confirmAction, avatarCanvas, paintAgentAvatars, agents, openEditor, useAgent, newAgent, gemNames, modelChoices, toolChoices, workspaceName, onChange }) => {
  const ui = {
    selected: localStorage.getItem("lens-ws-agent-doc") || null,
    side: "suggestions",
    query: "",
    collapsed: new Set((() => { try { return JSON.parse(localStorage.getItem("lens-ws-agent-doc-collapsed") || "[]"); } catch { return []; } })()),
    shown: [],
    suggestions: [],
    comments: [],
    versions: new Map(),
    mentor: null,
    skills: null,
    usage: null,
    openDiffs: new Set(),
    editingFact: null,
    addingFact: false,
    addingSkill: false,
    watchEditing: false,
    rejectedOpen: false,
    dryRun: null,
    dirty: false,
    saveState: "",
    loaded: false,
  };
  const esc = escapeHtml;
  const all = () => agents();
  const agentById = (id) => all().find((agent) => agent.id === id);
  const current = () => (ui.selected === "mentor" ? null : agentById(ui.selected));
  const pendingOf = (agentId) => ui.suggestions.filter((suggestion) => suggestion.status === "pending" && (!agentId || suggestion.agentId === agentId));
  const shortId = (id) => String(id ?? "").slice(0, 8);
  const dateLabel = (at) => (at ? new Date(at).toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", "") : "");
  const whenLabel = (at) => {
    if (!at) return "";
    const date = new Date(at);
    const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
    return days === 0 ? `hoy a las ${time}` : days === 1 ? `ayer a las ${time}` : `el ${dateLabel(at)} a las ${time}`;
  };
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const authorLabel = (author) => ({ tu: "Tú", mentor: "Mentor", base: "Lens Workspaces" })[author] ?? "Tú";

  // ── Data ──
  const loadShared = async () => {
    const [suggestions, comments, mentor] = await Promise.all([api("/agent-suggestions").catch(() => ui.suggestions), api("/agent-comments").catch(() => ui.comments), api("/mentor").catch(() => ui.mentor)]);
    Object.assign(ui, { suggestions, comments, mentor, loaded: true });
  };
  const loadVersions = async (agentId) => {
    ui.versions.set(agentId, await api(`/agents/${agentId}/versions`).catch(() => ui.versions.get(agentId) ?? []));
  };
  let usageTries = 0;
  const loadUsage = async () => {
    const usage = await api("/agents/usage").catch(() => null);
    if (usage) ui.usage = usage;
    // The first count reads the week's transcripts in the background; ask again in a moment.
    if (usage && !usage.ready && usageTries++ < 8) setTimeout(() => void loadUsage().then(() => render()), 6000);
  };
  const loadSkills = async () => {
    ui.skills = await api("/agents/skills").catch(() => []);
  };
  const refresh = async () => {
    await loadShared();
    if (current()) await loadVersions(current().id);
    render();
  };

  // ── Saving ──
  const setSaveState = (text) => {
    ui.saveState = text;
    const label = root.querySelector("[data-doc-save-state]");
    if (label) label.textContent = text;
  };
  const saveAgent = async (agent, changes) => {
    Object.assign(agent, changes);
    setSaveState("Guardando…");
    try {
      const saved = await api(`/agents/${agent.id}`, { method: "PATCH", body: changes });
      Object.assign(agent, saved);
      setSaveState("Guardado");
      if (changes.prompt !== undefined) await loadVersions(agent.id);
      onChange();
    } catch (error) {
      setSaveState("No se guardó");
      notify({ kind: "error", title: "No se guardó el agente", body: error.message });
    }
  };

  // ── Tree ──
  const treeList = () => {
    const query = ui.query.trim().toLowerCase();
    const matches = ui.shown.filter((agent) => !query || `${agent.name} ${agent.label ?? ""} ${agent.id}`.toLowerCase().includes(query));
    const groups = new Map();
    for (const agent of matches) {
      const category = categoryOf(agent);
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(agent);
    }
    const order = [...groups.keys()].sort((first, second) => (CATEGORY_ORDER.indexOf(first) + 1 || 99) - (CATEGORY_ORDER.indexOf(second) + 1 || 99) || first.localeCompare(second));
    if (!order.length) return `<p class="adoc-tree-none">Ningún agente con «${esc(ui.query)}».</p>`;
    return order
      .map((category) => {
        const isOpen = query || !ui.collapsed.has(category);
        const items = isOpen
          ? groups
              .get(category)
              .map((agent) => {
                const pending = pendingOf(agent.id).length;
                const used = ui.usage?.agents?.[agent.id]?.total > 0;
                const marker = pending ? `<span class="adoc-badge" aria-label="${plural(pending, "sugerencia", "sugerencias")}">${pending}</span>` : ui.usage?.ready ? `<span class="adoc-state${used ? " is-active" : ""}" aria-label="${used ? "Usado esta semana" : "Sin uso esta semana"}"></span>` : "";
                return `<button type="button" class="adoc-tree-item" data-doc-select="${esc(agent.id)}" aria-current="${ui.selected === agent.id ? "page" : "false"}">${avatarCanvas(agent.avatar, 22, 'class="adoc-tree-av"')}<span class="adoc-tree-name">${esc(agent.name)}</span>${marker}</button>`;
              })
              .join("")
          : "";
        return `<div class="adoc-group"><button type="button" class="adoc-group-title" data-doc-group="${esc(category)}" aria-expanded="${Boolean(isOpen)}">${icon(isOpen ? "chevD" : "chevR", "sm")}${esc(category)}<span class="adoc-num">${groups.get(category).length}</span></button>${items}</div>`;
      })
      .join("");
  };
  const mentorLine = () => {
    const mentor = ui.mentor;
    if (!mentor) return "";
    if (mentor.running) return "Analizando sesiones…";
    if (!mentor.config.enabled) return "Apagado";
    return mentor.lastReport ? `Corrió ${whenLabel(mentor.lastReport.at)}` : "Prendido, aún no corre";
  };
  const treeHtml = () => {
    const pendingTotal = pendingOf().length;
    return `<nav class="adoc-tree" aria-label="Agentes">
      <div class="adoc-tree-head"><h2>Agentes <span class="adoc-num">${all().length}</span></h2><button type="button" class="adoc-icon" data-doc-new aria-label="Nuevo agente" title="Nuevo agente">${icon("add")}</button></div>
      <label class="adoc-search">${icon("search")}<input type="search" data-doc-search placeholder="Buscar agente" value="${esc(ui.query)}" aria-label="Buscar agente"></label>
      <button type="button" class="adoc-pinned" data-doc-select="mentor" aria-current="${ui.selected === "mentor" ? "page" : "false"}">
        <span class="adoc-mentor-av">${icon("magic")}</span>
        <span class="adoc-pinned-text"><b>Mentor</b><small>${esc(mentorLine())}</small></span>
        ${pendingTotal ? `<span class="adoc-badge" aria-label="${plural(pendingTotal, "sugerencia", "sugerencias")}">${pendingTotal}</span>` : ""}
      </button>
      <div class="adoc-tree-list">${treeList()}</div>
      <div class="adoc-legend">
        <span><span class="adoc-state is-active"></span>Usado en los últimos 7 días</span>
        <span><span class="adoc-state"></span>Sin uso esta semana</span>
        <span><span class="adoc-badge is-dot"></span>Tiene mejoras por revisar</span>
      </div>
    </nav>`;
  };

  // ── Track changes ──
  const trackChanges = (before, after) => {
    if (!before) return `<ins class="adoc-ins">${esc(after)}</ins>`;
    const tokens = (text) => String(text).split(/(\s+)/).filter((token) => token !== "");
    return lcsOps(tokens(before), tokens(after))
      .map(([kind, token]) => (kind === "same" ? esc(token) : kind === "ins" ? `<ins class="adoc-ins">${esc(token)}</ins>` : `<del class="adoc-del">${esc(token)}</del>`))
      .join("")
      .replace(/<\/ins><ins class="adoc-ins">/g, "")
      .replace(/<\/del><del class="adoc-del">/g, "");
  };
  const evidenceHtml = (suggestion) => {
    const sessions = suggestion.sessions?.length ? suggestion.sessions : (suggestion.sessionIds ?? []).map((id) => ({ id }));
    return `<div class="adoc-why">${suggestion.reason ? `${esc(suggestion.reason)} ` : ""}${suggestion.quote ? `<q>${esc(suggestion.quote)}</q>` : ""}
      <div class="adoc-src">${sessions.map((session) => `<span>sesión ${esc(shortId(session.id))}${session.project ? ` · ${esc(session.project)}` : ""}${session.at ? ` · ${esc(dateLabel(session.at))}` : ""}</span>`).join("")}</div></div>`;
  };
  const suggestionCard = (suggestion, { index, total, compact = false } = {}) => {
    const verb = suggestion.type === "memory" ? "sugiere recordar" : suggestion.before ? "sugiere cambiar este bloque" : "sugiere agregar un bloque";
    const agentName = compact && ui.selected === "mentor" ? ` · ${esc(agentById(suggestion.agentId)?.name ?? suggestion.agentId)}` : "";
    return `<article class="adoc-suggest" data-suggestion="${esc(suggestion.id)}" aria-label="Sugerencia ${index ?? ""}">
      <div class="adoc-suggest-head">${icon("magic", "sm is-accent")}<b>Mentor</b> ${verb}${agentName}${total ? `<span class="adoc-num">${index} de ${total}</span>` : ""}</div>
      <div class="adoc-suggest-body"><div class="adoc-suggest-text">${trackChanges(suggestion.before, suggestion.after)}</div>${evidenceHtml(suggestion)}</div>
      <div class="adoc-suggest-actions"><button type="button" class="gh-fix is-quiet" data-suggestion-reject="${esc(suggestion.id)}">${icon("close", "sm")}Rechazar</button><button type="button" class="gh-fix is-quiet" data-suggestion-accept="${esc(suggestion.id)}">${icon("check", "sm")}Aceptar</button></div>
    </article>`;
  };

  // ── Page sections ──
  const propsHtml = (agent) => {
    const model = agent.model ?? "inherit";
    const categories = [...new Set([...CATEGORY_ORDER, ...all().map(categoryOf)])];
    const usage = ui.usage?.agents?.[agent.id];
    const days = usage?.days ?? [0, 0, 0, 0, 0, 0, 0];
    const peak = Math.max(1, ...days);
    const usageHtml = !ui.usage
      ? '<span class="adoc-dim">Contando…</span>'
      : !ui.usage.ready
        ? '<span class="adoc-dim">Contando las llamadas de la semana…</span>'
        : `<span class="adoc-spark" aria-hidden="true">${days.map((count, index) => `<i class="${index === 6 ? "is-today" : ""}" style="height:${Math.max(12, Math.round((count / peak) * 100))}%"></i>`).join("")}</span><span class="adoc-tab-num">${usage?.total ? plural(usage.total, "llamada", "llamadas") : "Sin uso esta semana"}</span>`;
    const scope = agent.scope === "workspaces" ? (agent.workspaceIds ?? []).map(workspaceName).filter(Boolean).join(", ") || "Ningún workspace" : "Global · todos los workspaces";
    const keywords = agent.triggers?.keywords ?? [];
    return `<div class="adoc-props" role="list" aria-label="Propiedades">
      <div class="adoc-prop-k">${icon("label")}Etiqueta</div><div class="adoc-prop-v"><span class="adoc-inline" contenteditable="plaintext-only" spellcheck="false" data-doc-field="label" data-placeholder="Visión, seguridad, copy…">${esc(agent.label ?? "")}</span></div>
      <div class="adoc-prop-k">${icon("folder")}Categoría</div><div class="adoc-prop-v"><select class="adoc-select" data-doc-category aria-label="Categoría">${categories.map((category) => `<option value="${esc(category)}"${categoryOf(agent) === category ? " selected" : ""}>${esc(category)}</option>`).join("")}<option value="__new">Nueva categoría…</option></select></div>
      <div class="adoc-prop-k">${icon("cpu")}Modelo</div><div class="adoc-prop-v"><select class="adoc-select" data-doc-model aria-label="Modelo">${modelChoices.map(([value, label]) => `<option value="${value}"${model === value ? " selected" : ""}>${esc(value === "inherit" ? "Heredado del chat" : label)}</option>`).join("")}</select></div>
      <div class="adoc-prop-k">${icon("tool")}Herramientas</div><div class="adoc-prop-v">${toolChoices.map(([tool, label]) => `<button type="button" class="adoc-chip" data-doc-tool="${tool}" aria-pressed="${(agent.tools ?? []).includes(tool)}" title="${esc(label)}">${tool}</button>`).join("")}</div>
      <div class="adoc-prop-k">${icon("color")}Color</div><div class="adoc-prop-v"><button type="button" class="adoc-link" data-doc-editor>${avatarCanvas(agent.avatar, 16)}${esc(gemNames[agent.avatar?.color] ?? "Color propio")} · cambiar avatar</button></div>
      <div class="adoc-prop-k">${icon("info")}Cuándo usarlo</div><div class="adoc-prop-v"><span class="adoc-inline is-wide" contenteditable="plaintext-only" spellcheck="false" data-doc-field="description" data-placeholder="Claude lo llama cuando…">${esc(agent.description ?? "")}</span></div>
      <div class="adoc-prop-k">${icon("tag")}Se activa con</div><div class="adoc-prop-v">${keywords.map((word) => `<span class="adoc-chip is-static">${esc(word)}</span>`).join("")}<button type="button" class="adoc-link is-dim" data-doc-editor>${keywords.length ? "Editar" : "Agregar disparadores"}</button></div>
      <div class="adoc-prop-k">${icon("global")}Alcance</div><div class="adoc-prop-v"><button type="button" class="adoc-link" data-doc-editor>${esc(scope)}</button></div>
      <div class="adoc-prop-k">${icon("chart")}Uso, 7 días</div><div class="adoc-prop-v">${usageHtml}</div>
    </div>`;
  };

  const instructionsHtml = (agent, pending) => {
    const blocks = splitBlocks(agent.prompt);
    const instructionSuggestions = pending.filter((suggestion) => suggestion.type === "instructions");
    const placed = new Map();
    for (const suggestion of instructionSuggestions) {
      const at = suggestion.before ? blocks.findIndex((block) => block.includes(suggestion.before)) : -1;
      const key = at === -1 ? blocks.length - 1 : at;
      if (!placed.has(key)) placed.set(key, []);
      placed.get(key).push(suggestion);
    }
    const order = new Map(pending.map((suggestion, index) => [suggestion.id, index + 1]));
    const card = (suggestion) => suggestionCard(suggestion, { index: order.get(suggestion.id), total: pending.length });
    const versions = ui.versions.get(agent.id) ?? [];
    const blockHtml = (text) => `<div class="adoc-block"><div class="adoc-gutter"><button type="button" data-block-add aria-label="Agregar bloque debajo">${icon("add", "sm")}</button><button type="button" data-block-del aria-label="Borrar bloque">${icon("trash", "sm")}</button></div><div class="adoc-block-text" contenteditable="plaintext-only" spellcheck="false" data-block-text>${esc(text)}</div></div>`;
    return `<section class="adoc-section" aria-labelledby="adoc-h-instr">
      <div class="adoc-section-head"><h2 id="adoc-h-instr">Instrucciones</h2><span class="adoc-meta">v${versions.at(-1)?.n ?? 1}${instructionSuggestions.length ? ` · ${plural(instructionSuggestions.length, "sugerencia", "sugerencias")}` : ""}</span><span class="adoc-right"><button type="button" class="gh-fix is-quiet" data-doc-jump="adoc-h-hist">${icon("history", "sm")}Comparar versiones</button></span></div>
      <div class="adoc-blocks" data-doc-blocks>
        ${(placed.get(-1) ?? []).map(card).join("")}
        ${blocks.map((text, index) => `${blockHtml(text)}${(placed.get(index) ?? []).map(card).join("")}`).join("")}
        <div class="adoc-block is-new"><div class="adoc-gutter"></div><div class="adoc-block-text" contenteditable="plaintext-only" spellcheck="false" data-block-text data-block-new data-placeholder="Escribe o usa «/» para insertar"></div></div>
      </div>
    </section>`;
  };

  const memoryHtml = (agent) => {
    const memory = agent.memory ?? [];
    const pending = memory.filter((fact) => fact.status === "pending").length;
    const head = '<li class="adoc-mem-row is-head"><span>Hecho</span><span>Fuente</span><span>Fecha</span><span></span></li>';
    const addRow = ui.addingFact
      ? `<li class="adoc-mem-row is-adding"><input class="adoc-input" data-fact-new placeholder="Un hecho que deba recordar, en una línea" maxlength="500" aria-label="Nuevo hecho"><span class="adoc-mem-src">Tú</span><span class="adoc-mem-date">${esc(dateLabel(Date.now()))}</span><span class="adoc-mem-acts"><button type="button" class="adoc-icon" data-fact-save aria-label="Guardar hecho">${icon("check")}</button><button type="button" class="adoc-icon" data-fact-cancel aria-label="Cancelar">${icon("close")}</button></span></li>`
      : "";
    const rows = memory
      .map((fact) => {
        const isEditing = ui.editingFact === fact.id;
        const source = fact.source === "mentor" ? `Mentor<code>${fact.sessions?.length > 1 ? `de ${fact.sessions.length} sesiones` : fact.sessions?.length ? `sesión ${esc(shortId(fact.sessions[0]))}` : "de tus sesiones"}</code>` : `Tú${fact.sessions?.length ? `<code>sesión ${esc(shortId(fact.sessions[0]))}</code>` : ""}`;
        const text = isEditing ? `<input class="adoc-input" data-fact-edit="${esc(fact.id)}" value="${esc(fact.text)}" maxlength="500" aria-label="Editar hecho">` : fact.status === "pending" ? `<ins class="adoc-ins">${esc(fact.text)}</ins>` : esc(fact.text);
        const actions = isEditing
          ? `<button type="button" class="adoc-icon" data-fact-save-edit="${esc(fact.id)}" aria-label="Guardar">${icon("check")}</button><button type="button" class="adoc-icon" data-fact-cancel aria-label="Cancelar">${icon("close")}</button>`
          : fact.status === "pending"
            ? `<button type="button" class="adoc-icon is-accent" data-fact-approve="${esc(fact.id)}" aria-label="Aprobar hecho" title="Aprobar">${icon("check")}</button><button type="button" class="adoc-icon" data-fact-editing="${esc(fact.id)}" aria-label="Editar hecho" title="Editar">${icon("edit")}</button><button type="button" class="adoc-icon is-danger" data-fact-reject="${esc(fact.id)}" aria-label="Rechazar hecho" title="Rechazar">${icon("close")}</button>`
            : `<button type="button" class="adoc-icon" data-fact-editing="${esc(fact.id)}" aria-label="Editar hecho" title="Editar">${icon("edit")}</button><button type="button" class="adoc-icon is-danger" data-fact-delete="${esc(fact.id)}" aria-label="Borrar hecho" title="Borrar">${icon("trash")}</button>`;
        return `<li class="adoc-mem-row${fact.status === "pending" ? " is-pending" : ""}"><span class="adoc-mem-fact">${text}</span><span class="adoc-mem-src">${source}</span><span class="adoc-mem-date">${esc(dateLabel(fact.at))}</span><span class="adoc-mem-acts">${actions}</span></li>`;
      })
      .join("");
    const lastRun = ui.mentor?.lastReport;
    const empty = !memory.length && !ui.addingFact
      ? `<li class="adoc-empty-lead"><b>Este agente todavía no aprendió nada</b><p>Aquí aparecerán los hechos que le enseñes o que el Mentor saque de tus sesiones.${lastRun?.perAgent?.[agent.id] ? ` En su último análisis revisó ${plural(lastRun.perAgent[agent.id].sessions, "sesión", "sesiones")} de este agente.` : ""}</p><button type="button" class="gh-fix is-quiet" data-fact-add>${icon("add", "sm")}Agregar el primer hecho</button></li>
        <li class="adoc-mem-row is-ghost" aria-hidden="true"><span class="adoc-ghost" style="width:78%"></span><span class="adoc-ghost" style="width:70%"></span><span class="adoc-ghost" style="width:44px"></span><span></span></li>
        <li class="adoc-mem-row is-ghost" aria-hidden="true" style="opacity:.6"><span class="adoc-ghost" style="width:62%"></span><span class="adoc-ghost" style="width:56%"></span><span class="adoc-ghost" style="width:38px"></span><span></span></li>
        <li class="adoc-mem-row is-ghost" aria-hidden="true" style="opacity:.3"><span class="adoc-ghost" style="width:70%"></span><span class="adoc-ghost" style="width:64%"></span><span class="adoc-ghost" style="width:42px"></span><span></span></li>`
      : "";
    const foot = memory.length || ui.addingFact ? `<li class="adoc-mem-foot"><button type="button" class="gh-fix is-quiet" data-fact-add>${icon("add", "sm")}Agregar un hecho</button><span class="adoc-num">${plural(memory.length, "hecho", "hechos")}${pending ? ` · ${pending} por aprobar` : ""}</span></li>` : "";
    return `<section class="adoc-section" aria-labelledby="adoc-h-mem">
      <div class="adoc-section-head"><h2 id="adoc-h-mem">Memoria</h2><span class="adoc-meta">Lo que aprendió de tus sesiones. Lo aprobado va en su prompt como «Lo que aprendiste:».</span>${pending ? `<span class="adoc-right"><span class="adoc-pill is-warning"><i></i>${pending} por aprobar</span></span>` : ""}</div>
      <ul class="adoc-mem">${head}${rows}${addRow}${empty}${foot}</ul>
    </section>`;
  };

  const skillsHtml = (agent) => {
    const on = agent.skills ?? [];
    const off = (agent.skillsOff ?? []).filter((skill) => !on.includes(skill));
    const info = (name) => ui.skills?.find((skill) => skill.name === name || skill.folder === name);
    const rows = [...on.map((name) => [name, true]), ...off.map((name) => [name, false])]
      .map(([name, isOn]) => {
        const skill = info(name);
        const description = skill?.description || (name.includes(":") ? "Skill de un plugin." : ui.skills ? "No la encontré en ~/.claude/skills." : "");
        return `<div class="adoc-skill${isOn ? "" : " is-off"}"><label class="adoc-switch"><input type="checkbox" role="switch" data-skill-toggle="${esc(name)}"${isOn ? " checked" : ""} aria-label="Usar ${esc(name)}"><span></span></label>
          <div class="adoc-skill-text"><b>${esc(name)}</b><p>${esc(description)}</p></div>${skill ? `<span class="adoc-skill-path">${icon("link", "sm")}${esc(skill.path)}</span>` : ""}<button type="button" class="adoc-icon is-danger" data-skill-remove="${esc(name)}" aria-label="Quitar ${esc(name)}" title="Quitar">${icon("close")}</button></div>`;
      })
      .join("");
    const available = (ui.skills ?? []).filter((skill) => !on.includes(skill.name) && !off.includes(skill.name));
    const picker = ui.addingSkill ? `<div class="adoc-skill-add"><select class="adoc-select" data-skill-add aria-label="Elegir skill"><option value="">Elige una skill…</option>${available.map((skill) => `<option value="${esc(skill.name)}">${esc(skill.name)}</option>`).join("")}</select><button type="button" class="gh-fix is-quiet" data-skill-cancel>Cancelar</button></div>` : "";
    return `<section class="adoc-section" aria-labelledby="adoc-h-skills">
      <div class="adoc-section-head"><h2 id="adoc-h-skills">Skills</h2><span class="adoc-meta">${on.length + off.length ? `${on.length} de ${on.length + off.length} activas` : "Ninguna todavía"}</span><span class="adoc-right"><button type="button" class="gh-fix is-quiet" data-skill-adding>${icon("add", "sm")}Agregar skill</button></span></div>
      ${picker}${rows || (picker ? "" : '<p class="adoc-dim adoc-pad">Las skills le dan a este agente un método ya escrito. Agrega una de las que tienes en ~/.claude/skills.</p>')}
    </section>`;
  };

  const examplesHtml = (agent) => {
    const examples = agent.examples ?? [];
    const card = (example) => `<article class="adoc-example" data-example="${esc(example.id)}">
      <div class="adoc-example-top"><button type="button" class="adoc-pill ${example.kind === "bad" ? "is-danger" : "is-success"}" data-example-kind="${esc(example.id)}" title="Cambiar a ${example.kind === "bad" ? "buen" : "mal"} uso"><i></i>${example.kind === "bad" ? "Mal uso" : "Buen uso"}</button><button type="button" class="adoc-icon is-danger" data-example-delete="${esc(example.id)}" aria-label="Borrar ejemplo">${icon("trash")}</button></div>
      <p class="adoc-example-ask">Pedido: <span contenteditable="plaintext-only" spellcheck="false" data-example-field="ask" data-placeholder="lo que se le pidió">${esc(example.ask)}</span></p>
      <p class="adoc-example-ans" contenteditable="plaintext-only" spellcheck="false" data-example-field="answer" data-placeholder="Lo que hizo (o lo que debió hacer)">${esc(example.answer)}</p>
      <p class="adoc-example-note" contenteditable="plaintext-only" spellcheck="false" data-example-field="note" data-placeholder="Por qué está bien o mal">${esc(example.note)}</p>
    </article>`;
    const empty = `<article class="adoc-example is-ghost"><span class="adoc-pill is-success"><i></i>Buen uso</span><p class="adoc-dim">Un pedido real y lo que esperas que haga.</p><span class="adoc-ghost" style="width:80%"></span><span class="adoc-ghost" style="width:56%"></span></article><article class="adoc-example is-ghost"><span class="adoc-pill is-danger"><i></i>Mal uso</span><p class="adoc-dim">Lo que no quieres que repita.</p><span class="adoc-ghost" style="width:72%"></span><span class="adoc-ghost" style="width:48%"></span></article>`;
    return `<section class="adoc-section" aria-labelledby="adoc-h-ej">
      <div class="adoc-section-head"><h2 id="adoc-h-ej">Ejemplos</h2><span class="adoc-meta">Le muestran qué esperas</span><span class="adoc-right"><button type="button" class="gh-fix is-quiet" data-example-add>${icon("add", "sm")}Agregar ejemplo</button></span></div>
      <div class="adoc-examples">${examples.length ? examples.map(card).join("") : empty}</div>
    </section>`;
  };

  const diffHtml = (before, after) => {
    const ops = lcsOps(sentences(before), sentences(after)).filter(([kind]) => kind !== "same");
    if (!ops.length) return '<div class="adoc-diff"><div class="is-same">Sin cambios en el texto.</div></div>';
    return `<div class="adoc-diff">${ops.map(([kind, text]) => (kind === "ins" ? `<div class="is-add">+ ${esc(text)}</div>` : `<div class="is-rm">- <span>${esc(text)}</span></div>`)).join("")}</div>`;
  };
  const historyHtml = (agent) => {
    const versions = ui.versions.get(agent.id) ?? [];
    const list = [...versions].reverse();
    const rows = list.length
      ? list
          .map((version, index) => {
            const isCurrent = index === 0;
            const previous = versions[versions.indexOf(version) - 1];
            const showDiff = previous && (isCurrent || ui.openDiffs.has(version.id));
            const title = isCurrent ? "Versión actual" : version.note || "Cambio en las instrucciones";
            return `<div class="adoc-ver"><span class="adoc-ver-tag${isCurrent ? " is-current" : ""}">v${version.n}</span>
              <div><b>${esc(title)}</b><small>${esc(authorLabel(version.author))} · ${esc(dateLabel(version.at))}${isCurrent && version.note ? ` · ${esc(version.note.toLowerCase())}` : ""}</small>${showDiff ? diffHtml(previous.prompt, version.prompt) : ""}</div>
              <span class="adoc-ver-acts">${!isCurrent && previous ? `<button type="button" class="gh-fix is-quiet" data-version-diff="${esc(version.id)}">${ui.openDiffs.has(version.id) ? "Ocultar cambios" : "Ver cambios"}</button>` : ""}${isCurrent ? "" : `<button type="button" class="gh-fix is-quiet" data-version-restore="${esc(version.id)}">Restaurar</button>`}</span></div>`;
          })
          .join("")
      : `<div class="adoc-ver"><span class="adoc-ver-tag is-current">v1</span><div><b>Versión actual</b><small>${agent.builtin ? "De fábrica" : "Creado por ti"} · aún no hay cambios guardados</small></div><span></span></div>`;
    return `<section class="adoc-section" aria-labelledby="adoc-h-hist">
      <div class="adoc-section-head"><h2 id="adoc-h-hist">Historial de cambios</h2><span class="adoc-meta">${plural(Math.max(1, versions.length), "versión", "versiones")}</span></div>
      ${rows}
    </section>`;
  };

  const summaryHtml = (agentId, pending) => {
    if (!pending.length) return "";
    const sessions = new Set(pending.flatMap((suggestion) => suggestion.sessionIds ?? []));
    const instructions = pending.filter((suggestion) => suggestion.type === "instructions").length;
    const memory = pending.length - instructions;
    const parts = [instructions && `${instructions} en las instrucciones`, memory && `${memory} en la memoria`].filter(Boolean).join(", ");
    return `<section class="adoc-summary" aria-label="Resumen del Mentor">
      <span class="adoc-mentor-av is-md">${icon("magic")}</span>
      <div class="adoc-summary-text"><b>${pending.length === 1 ? "1 mejora propuesta" : `${pending.length} mejoras propuestas`} a partir de ${plural(sessions.size, "sesión", "sesiones")}</b><small>El Mentor lo vio en tus sesiones · ${parts}</small></div>
      <button type="button" class="gh-fix is-quiet" data-doc-review>Revisar una por una</button>
      <button type="button" class="gh-fix" data-suggestion-accept-all="${esc(agentId)}">${icon("check", "sm")}${pending.length === 1 ? "Aceptar" : `Aceptar las ${pending.length}`}</button>
    </section>`;
  };

  const agentPage = (agent) => {
    const pending = pendingOf(agent.id);
    return `<div class="adoc-bar"><button type="button" class="adoc-crumb" data-doc-select="">Agentes</button><span class="adoc-sep">/</span><span>${esc(categoryOf(agent))}</span><span class="adoc-sep">/</span><span class="adoc-cur">${esc(agent.name)}</span>
        <span class="adoc-right"><span class="adoc-dim" data-doc-save-state>${esc(ui.saveState)}</span><button type="button" class="gh-fix is-quiet" data-doc-use>Llamar con @${esc(agent.id)}</button><button type="button" class="adoc-icon is-danger" data-doc-delete aria-label="Borrar agente" title="Borrar agente">${icon("trash")}</button></span></div>
      <div class="adoc-inner">
        <button type="button" class="adoc-avatar" data-doc-editor aria-label="Cambiar avatar">${avatarCanvas(agent.avatar, 56)}</button>
        <h1 class="adoc-title" contenteditable="plaintext-only" spellcheck="false" data-doc-field="name" aria-label="Nombre del agente">${esc(agent.name)}</h1>
        <p class="adoc-sub">${esc(agent.label || "Sin etiqueta")} · ${agent.builtin ? "de fábrica" : "creado por ti"}</p>
        ${summaryHtml(agent.id, pending)}
        ${propsHtml(agent)}
        ${instructionsHtml(agent, pending)}
        ${memoryHtml(agent)}
        ${skillsHtml(agent)}
        ${examplesHtml(agent)}
        ${historyHtml(agent)}
      </div>`;
  };

  // ── The Mentor: settings (side tab and its own page) and its page ──
  const mentorSettings = ({ lime = false } = {}) => {
    const mentor = ui.mentor;
    if (!mentor) return '<p class="adoc-dim adoc-pad">Cargando el Mentor…</p>';
    const { config } = mentor;
    const watched = config.watch === "all" ? null : new Set(config.watch);
    const watchSummary = () => {
      if (!watched) return `<div class="adoc-watch"><span class="adoc-pill">Todos · ${all().length}</span></div>`;
      const names = all().filter((agent) => watched.has(agent.id)).map((agent) => agent.name);
      return `<div class="adoc-watch">${names.length ? names.slice(0, 8).map((name) => `<span class="adoc-pill">${esc(name)}</span>`).join("") + (names.length > 8 ? `<span class="adoc-pill">+${names.length - 8}</span>` : "") : '<span class="adoc-dim">Ninguno: no va a leer nada.</span>'}</div><p class="adoc-note">${names.length} de ${all().length}.</p>`;
    };
    const watchEditor = `<div class="adoc-watch-edit"><label class="adoc-check"><input type="checkbox" data-mentor-watch-all${watched ? "" : " checked"}>Todos los agentes</label>${all().map((agent) => `<label class="adoc-check"><input type="checkbox" data-mentor-watch="${esc(agent.id)}"${!watched || watched.has(agent.id) ? " checked" : ""}${watched ? "" : " disabled"}>${esc(agent.name)}</label>`).join("")}</div>`;
    const scheduleNote = { manual: "Solo cuando aprietes «Analizar ahora».", "session-end": "Un minuto y medio después de que termine una corrida de Workspaces, con lo nuevo.", nightly: "A las 03:00, solo con sesiones nuevas." }[config.schedule];
    const report = mentor.lastReport;
    const reportRows = report
      ? (() => {
          const entries = Object.entries(report.perAgent ?? {});
          const changed = entries.filter(([, stats]) => stats.suggestions || stats.comments);
          const quiet = entries.length - changed.length;
          return `<ul class="adoc-report">${changed
            .map(([agentId, stats]) => {
              const agent = agentById(agentId);
              return `<li>${agent ? avatarCanvas(agent.avatar, 22) : ""}<button type="button" class="adoc-link" data-doc-select="${esc(agentId)}">${esc(agent?.name ?? agentId)}</button><span class="adoc-num">${[stats.suggestions && plural(stats.suggestions, "mejora", "mejoras"), stats.comments && `${stats.comments} en espera`].filter(Boolean).join(" · ")}</span></li>`;
            })
            .join("")}${quiet ? `<li class="is-quiet"><span class="adoc-report-dot">${icon("check", "sm")}</span>${plural(quiet, "agente sin cambios", "agentes sin cambios")}</li>` : ""}<li class="is-quiet"><span class="adoc-report-dot">${icon("history", "sm")}</span>Leyó ${plural(report.sessionsRead, "sesión", "sesiones")} · ${plural(report.calls, "llamada", "llamadas")}<span class="adoc-num">${plural(report.suggestions, "sugerencia", "sugerencias")}${report.applied ? ` · ${report.applied} aplicadas` : ""}</span></li></ul>${report.error ? `<p class="adoc-note is-danger">No terminó: ${esc(report.error)}. La próxima vez vuelve a leer esas sesiones.</p>` : ""}${report.pendingFiles ? `<p class="adoc-note">Quedaron ${report.pendingFiles} transcripciones para la próxima vez (límite de sesiones).</p>` : ""}`;
        })()
      : '<p class="adoc-note">Todavía no corrió.</p>';
    const dry = ui.dryRun
      ? `<div class="adoc-dry"><b>Prueba sin Claude</b><p>Revisó ${plural(ui.dryRun.filesScanned, "transcripción", "transcripciones")}: ${plural(ui.dryRun.sessions.length, "sesión", "sesiones")} con ${plural(ui.dryRun.calls, "llamada", "llamadas")} a agentes vigilados. El prompt tendría ${ui.dryRun.promptChars.toLocaleString("es")} caracteres.</p>${ui.dryRun.sessions.length ? `<ul>${ui.dryRun.sessions.map((session) => `<li><code>${esc(shortId(session.id))}</code> ${esc(session.project)} · ${session.calls.map((call) => `${esc(agentById(call.agentId)?.name ?? call.agentId)} (${plural(call.followups, "respuesta tuya", "respuestas tuyas")})`).join(", ")}</li>`).join("")}</ul>` : ""}<button type="button" class="adoc-link is-dim" data-mentor-dry-close>Cerrar</button></div>`
      : "";
    const busy = Boolean(mentor.running);
    return `<section class="adoc-panel" aria-labelledby="adoc-h-mentor">
      <div class="adoc-panel-head"><span class="adoc-mentor-av is-md">${icon("magic")}</span><div class="adoc-grow"><b id="adoc-h-mentor">Mentor</b><small>Revisa sesiones y propone mejoras</small></div>
        <label class="adoc-switch" title="${config.enabled ? "Apagar" : "Prender"} el Mentor"><input type="checkbox" role="switch" data-mentor-enabled${config.enabled ? " checked" : ""} aria-label="Mentor prendido"><span></span></label></div>
      <p class="adoc-panel-note">${config.enabled ? `${busy ? "Analizando sesiones ahora." : "Prendido."} Cada análisis gasta tokens de tu cuenta.` : "Apagado: no lee sesiones ni gasta tokens. No corre ni de noche ni al terminar una sesión."}</p>
      <div class="adoc-panel-sec"><h3>Cuándo corre</h3><div class="adoc-seg" role="radiogroup" aria-label="Cuándo corre">${SCHEDULE_LABELS.map(([value, label]) => `<label><input type="radio" name="adoc-schedule" value="${value}" data-mentor-schedule${config.schedule === value ? " checked" : ""}><span>${label}</span></label>`).join("")}</div><p class="adoc-note">${scheduleNote}</p></div>
      <div class="adoc-panel-sec"><h3>Agentes que vigila<button type="button" class="adoc-link is-dim" data-mentor-watch-toggle>${ui.watchEditing ? "Listo" : "Editar"}</button></h3>${ui.watchEditing ? watchEditor : watchSummary()}</div>
      <div class="adoc-panel-sec"><h3>Cómo aplica los cambios</h3>${MODE_LABELS.map(([value, label, hint]) => `<label class="adoc-radio"><input type="radio" name="adoc-mode" value="${value}" data-mentor-mode${config.mode === value ? " checked" : ""}><span><b>${label}</b><small>${hint}</small></span></label>`).join("")}</div>
      <div class="adoc-panel-sec"><h3>Al terminar una tarea</h3><label class="adoc-radio"><span class="adoc-switch"><input type="checkbox" role="switch" data-mentor-offer${config.suggestOnFinish ? " checked" : ""} aria-label="Sugerir entrenamiento al terminar"><span></span></span><span><b>Sugerir entrenamiento al terminar</b><small>Si la tarea usó agentes, te pregunta si los mandas a entrenar con esa sesión. Funciona aunque el Mentor esté apagado: entrenas tú, a mano.</small></span></label></div>
      <div class="adoc-panel-sec"><h3>Límites</h3><div class="adoc-limits"><label>Hasta <input type="number" min="1" max="50" class="adoc-input is-num" data-mentor-limit="maxSessions" value="${config.maxSessions}"> sesiones por análisis</label><label>Se corta a los <input type="number" min="30" max="900" step="30" class="adoc-input is-num" data-mentor-limit="timeoutSec" value="${config.timeoutSec}"> s</label></div></div>
      <div class="adoc-panel-sec"><h3>Último informe${report ? ` · ${esc(whenLabel(report.at))}` : ""}</h3>${reportRows}</div>
      <div class="adoc-panel-foot"><button type="button" class="gh-fix${lime ? "" : " is-quiet"}" data-mentor-run${config.enabled && !busy ? "" : " disabled"} title="${config.enabled ? "" : "Préndelo primero"}">${icon("play", "sm")}${busy ? "Analizando…" : "Analizar ahora"}</button><button type="button" class="gh-fix is-quiet" data-mentor-dry${busy ? " disabled" : ""} title="Junta el material sin llamar a Claude">Probar sin Claude</button></div>
      ${dry}
    </section>`;
  };

  const mentorPage = () => {
    const mentor = ui.mentor;
    const pending = pendingOf();
    const byAgent = new Map();
    for (const suggestion of pending) byAgent.set(suggestion.agentId, (byAgent.get(suggestion.agentId) ?? 0) + 1);
    return `<div class="adoc-bar"><button type="button" class="adoc-crumb" data-doc-select="">Agentes</button><span class="adoc-sep">/</span><span class="adoc-cur">Mentor</span></div>
      <div class="adoc-inner">
        <span class="adoc-mentor-av is-lg">${icon("magic")}</span>
        <h1 class="adoc-title">Mentor</h1>
        <p class="adoc-sub">Agente global · lee cómo trabajan los demás agentes y lo que les corriges, y propone mejoras a sus instrucciones o a su memoria</p>
        ${mentorSettings({ lime: true })}
        <section class="adoc-section" aria-labelledby="adoc-h-wait">
          <div class="adoc-section-head"><h2 id="adoc-h-wait">Esperan tu respuesta</h2><span class="adoc-meta">${pending.length ? plural(pending.length, "sugerencia", "sugerencias") : "Nada por ahora"}</span></div>
          ${byAgent.size ? `<ul class="adoc-report">${[...byAgent].map(([agentId, count]) => { const agent = agentById(agentId); return `<li>${agent ? avatarCanvas(agent.avatar, 22) : ""}<button type="button" class="adoc-link" data-doc-select="${esc(agentId)}">${esc(agent?.name ?? agentId)}</button><span class="adoc-num">${plural(count, "mejora", "mejoras")}</span></li>`; }).join("")}</ul>` : '<p class="adoc-dim adoc-pad">Cuando el Mentor vea la misma corrección en dos sesiones, la propone aquí y en la página del agente.</p>'}
        </section>
        <section class="adoc-section" aria-labelledby="adoc-h-rules">
          <div class="adoc-section-head"><h2 id="adoc-h-rules">Sus instrucciones</h2><span class="adoc-meta">Lo que le pide a Claude en cada análisis</span></div>
          <pre class="adoc-rules">${esc(mentor?.rules ?? "")}</pre>
        </section>
      </div>`;
  };

  // ── Side panel ──
  const sideHtml = () => {
    const agent = current();
    const isMentor = ui.selected === "mentor";
    const pending = pendingOf(agent?.id);
    const comments = ui.comments.filter((comment) => !comment.resolved && (isMentor ? comment.author === "mentor" : comment.agentId === agent?.id));
    if (isMentor && ui.side === "mentor") ui.side = "suggestions";
    const tabs = [["suggestions", "Sugerencias", pending.length], ["comments", "Comentarios", comments.length], ...(isMentor ? [] : [["mentor", "Mentor", 0]])];
    let body = "";
    if (ui.side === "suggestions") {
      const rejected = ui.suggestions.filter((suggestion) => suggestion.status === "rejected" && (isMentor || suggestion.agentId === agent?.id));
      body = `${pending.length ? pending.map((suggestion, index) => suggestionCard(suggestion, { index: index + 1, total: pending.length, compact: true })).join("") : `<div class="adoc-panel adoc-pad"><b>Sin sugerencias</b><p class="adoc-note">${ui.mentor?.config.enabled ? "Cuando el Mentor vea una corrección repetida en dos sesiones, aparece aquí." : "El Mentor está apagado. Préndelo en la pestaña Mentor para que revise tus sesiones."}</p></div>`}
        ${rejected.length ? `<button type="button" class="adoc-link is-dim adoc-pad" data-doc-rejected>${ui.rejectedOpen ? "Ocultar" : "Ver"} ${plural(rejected.length, "rechazada", "rechazadas")}</button>${ui.rejectedOpen ? `<ul class="adoc-rejected">${rejected.map((suggestion) => `<li><del class="adoc-del">${esc(suggestion.after)}</del><small>${esc(dateLabel(suggestion.decidedAt))} · no la vuelve a proponer</small></li>`).join("")}</ul>` : ""}` : ""}`;
    } else if (ui.side === "comments") {
      body = `<section class="adoc-panel">${comments.length ? comments
        .map((comment) => `<div class="adoc-comment"><div class="adoc-who">${comment.author === "mentor" ? `<span class="adoc-mentor-av is-sm">${icon("magic")}</span><b>Mentor</b>` : `<span class="adoc-me">${icon("person", "sm")}</span><b>Tú</b>`}${isMentor ? `<button type="button" class="adoc-link is-dim" data-doc-select="${esc(comment.agentId)}">${esc(agentById(comment.agentId)?.name ?? comment.agentId)}</button>` : ""}<small>${esc(whenLabel(comment.at))}</small></div>${comment.anchor ? `<p class="adoc-anchor">${esc(comment.anchor)}</p>` : ""}<p>${esc(comment.text)}</p>${comment.proposal ? `<div class="adoc-suggest-text is-small">${trackChanges(comment.proposal.before, comment.proposal.after)}</div>` : ""}
          <div class="adoc-comment-acts">${comment.author === "mentor" && comment.proposal ? `<button type="button" class="gh-fix is-quiet" data-comment-propose="${esc(comment.id)}">Proponerlo ya</button><button type="button" class="gh-fix is-quiet" data-comment-ignore="${esc(comment.id)}">Ignorar</button>` : `<button type="button" class="gh-fix is-quiet" data-comment-resolve="${esc(comment.id)}">Resolver</button>`}</div></div>`)
        .join("") : '<div class="adoc-comment"><p class="adoc-note">No hay comentarios abiertos.</p></div>'}
        ${isMentor ? "" : '<div class="adoc-reply"><textarea class="adoc-input" rows="2" data-comment-new placeholder="Escribe un comentario…" aria-label="Nuevo comentario"></textarea><button type="button" class="gh-fix is-quiet" data-comment-add>Comentar</button></div>'}</section>`;
    } else body = mentorSettings();
    return `<aside class="adoc-side" aria-label="Sugerencias, comentarios y Mentor"><div class="adoc-tabs" role="tablist">${tabs.map(([value, label, count]) => `<button type="button" role="tab" data-doc-side="${value}" aria-selected="${ui.side === value}">${label}${count ? `<span class="adoc-num">${count}</span>` : ""}</button>`).join("")}</div>${body}</aside>`;
  };

  // ── Render ──
  const isEditing = () => {
    const active = document.activeElement;
    return Boolean(active && root.contains(active) && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) && !active.matches("[data-doc-search]"));
  };
  const render = (shown) => {
    if (shown) ui.shown = shown;
    if (root.hidden) return;
    // Typing in the page: wait until you leave the field, so the caret and the text stay put.
    if (isEditing()) {
      ui.dirty = true;
      return;
    }
    ui.dirty = false;
    if (ui.selected !== "mentor" && !agentById(ui.selected)) ui.selected = ui.shown[0]?.id ?? all()[0]?.id ?? "mentor";
    const scroll = { page: root.querySelector(".adoc-page")?.scrollTop ?? 0, side: root.querySelector(".adoc-side")?.scrollTop ?? 0, tree: root.querySelector(".adoc-tree-list")?.scrollTop ?? 0, key: root.dataset.selected };
    const agent = current();
    root.dataset.selected = ui.selected;
    root.innerHTML = `${treeHtml()}<main class="adoc-page">${agent ? agentPage(agent) : mentorPage()}</main>${sideHtml()}`;
    if (scroll.key === ui.selected) {
      root.querySelector(".adoc-page").scrollTop = scroll.page;
      root.querySelector(".adoc-side").scrollTop = scroll.side;
    }
    root.querySelector(".adoc-tree-list").scrollTop = scroll.tree;
    paintAgentAvatars(root);
  };
  const select = async (id) => {
    flushPrompt();
    ui.selected = id || ui.shown[0]?.id || "mentor";
    Object.assign(ui, { editingFact: null, addingFact: false, addingSkill: false, saveState: "" });
    localStorage.setItem("lens-ws-agent-doc", ui.selected);
    render();
    if (current()) {
      await loadVersions(current().id);
      render();
    }
  };

  // ── Instructions: blocks back into the prompt ──
  const collectPrompt = () => [...root.querySelectorAll("[data-block-text]")].map((element) => element.innerText.trim()).filter(Boolean).join("\n\n");
  let promptTimer = 0;
  const savePromptSoon = (delay = 1200) => {
    clearTimeout(promptTimer);
    const agent = current();
    if (!agent) return;
    promptTimer = setTimeout(() => {
      promptTimer = 0;
      // The page may already show another agent: its blocks aren't this one's prompt.
      if (root.dataset.selected !== agent.id) return;
      const prompt = collectPrompt();
      if (prompt !== (agent.prompt ?? "") && prompt) void saveAgent(agent, { prompt });
    }, delay);
  };
  const flushPrompt = () => {
    if (!promptTimer) return;
    clearTimeout(promptTimer);
    promptTimer = 0;
    const agent = current();
    const prompt = collectPrompt();
    if (agent && root.dataset.selected === agent.id && prompt && prompt !== (agent.prompt ?? "")) void saveAgent(agent, { prompt });
  };
  const blockElement = (text = "") => {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<div class="adoc-block"><div class="adoc-gutter"><button type="button" data-block-add aria-label="Agregar bloque debajo">${icon("add", "sm")}</button><button type="button" data-block-del aria-label="Borrar bloque">${icon("trash", "sm")}</button></div><div class="adoc-block-text" contenteditable="plaintext-only" spellcheck="false" data-block-text></div></div>`;
    wrapper.querySelector("[data-block-text]").textContent = text;
    return wrapper.firstElementChild;
  };
  const caretOffset = (element) => {
    const selection = getSelection();
    if (!selection.rangeCount) return element.innerText.length;
    const range = selection.getRangeAt(0);
    const before = range.cloneRange();
    before.selectNodeContents(element);
    before.setEnd(range.endContainer, range.endOffset);
    return before.toString().length;
  };
  const focusAt = (element, atEnd) => {
    element.focus();
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(!atEnd);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  // Where a new block goes: after the block (or after the suggestions that follow it), before the "new" line.
  const insertBlockAfter = (block, text = "") => {
    const element = blockElement(text);
    block.after(element);
    return element.querySelector("[data-block-text]");
  };

  // Slash menu.
  const slash = { open: false, target: null, index: 0 };
  const closeSlash = () => {
    root.querySelector(".adoc-slash")?.remove();
    Object.assign(slash, { open: false, target: null, index: 0 });
  };
  const openSlash = (target) => {
    closeSlash();
    const menu = document.createElement("div");
    menu.className = "adoc-slash";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", "Insertar bloque");
    menu.innerHTML = `<div class="adoc-slash-label">Insertar</div>${SLASH_ITEMS.map(([iconName, label, hint], index) => `<button type="button" class="adoc-slash-item" role="option" data-slash="${index}" aria-selected="${index === 0}"><span class="adoc-slash-ico">${icon(iconName, "sm")}</span>${label}${hint ? `<small>${hint}</small>` : ""}</button>`).join("")}`;
    target.closest(".adoc-block").appendChild(menu);
    Object.assign(slash, { open: true, target, index: 0 });
  };
  const pickSlash = (index) => {
    const target = slash.target;
    closeSlash();
    if (!target) return;
    target.textContent = SLASH_ITEMS[index][3];
    focusAt(target, true);
  };

  // ── Events ──
  root.addEventListener("click", async (event) => {
    const target = event.target;
    const agent = current();
    const pick = target.closest("[data-doc-select]");
    if (pick) return void select(pick.dataset.docSelect);
    const group = target.closest("[data-doc-group]");
    if (group) {
      const name = group.dataset.docGroup;
      if (ui.collapsed.has(name)) ui.collapsed.delete(name);
      else ui.collapsed.add(name);
      localStorage.setItem("lens-ws-agent-doc-collapsed", JSON.stringify([...ui.collapsed]));
      root.querySelector(".adoc-tree-list").innerHTML = treeList();
      return paintAgentAvatars(root.querySelector(".adoc-tree-list"));
    }
    if (target.closest("[data-doc-new]")) return newAgent();
    const side = target.closest("[data-doc-side]");
    if (side) {
      ui.side = side.dataset.docSide;
      return render();
    }
    const slashItem = target.closest("[data-slash]");
    if (slashItem) return pickSlash(Number(slashItem.dataset.slash));
    if (target.closest("[data-doc-jump]")) return root.querySelector(`#${target.closest("[data-doc-jump]").dataset.docJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (target.closest("[data-doc-review]")) return root.querySelector(".adoc-page .adoc-suggest, .adoc-page .adoc-mem-row.is-pending")?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target.closest("[data-doc-rejected]")) {
      ui.rejectedOpen = !ui.rejectedOpen;
      return render();
    }
    // Suggestions.
    const accept = target.closest("[data-suggestion-accept]");
    const reject = target.closest("[data-suggestion-reject]");
    const acceptAll = target.closest("[data-suggestion-accept-all]");
    if (accept || reject || acceptAll) {
      const button = accept ?? reject ?? acceptAll;
      button.disabled = true;
      try {
        if (acceptAll) {
          const result = await api("/agent-suggestions/accept-all", { method: "POST", body: { agentId: acceptAll.dataset.suggestionAcceptAll } });
          if (result.failed.length) notify({ kind: "error", title: `${plural(result.failed.length, "mejora no se pudo", "mejoras no se pudieron")} aplicar`, body: result.failed[0].error });
        } else await api(`/agent-suggestions/${(accept ?? reject).dataset[accept ? "suggestionAccept" : "suggestionReject"]}/${accept ? "accept" : "reject"}`, { method: "POST" });
        await onChange({ reload: true });
        await refresh();
      } catch (error) {
        button.disabled = false;
        notify({ kind: "error", title: "No se pudo", body: error.message });
      }
      return;
    }
    // Comments.
    const commentAction = target.closest("[data-comment-propose], [data-comment-ignore], [data-comment-resolve], [data-comment-add]");
    if (commentAction) {
      try {
        if (commentAction.dataset.commentPropose) await api(`/agent-comments/${commentAction.dataset.commentPropose}/propose`, { method: "POST" });
        else if (commentAction.dataset.commentIgnore) await api(`/agent-comments/${commentAction.dataset.commentIgnore}/ignore`, { method: "POST" });
        else if (commentAction.dataset.commentResolve) await api(`/agent-comments/${commentAction.dataset.commentResolve}`, { method: "PATCH", body: { resolved: true } });
        else {
          const text = root.querySelector("[data-comment-new]")?.value.trim();
          if (!text || !agent) return;
          await api("/agent-comments", { method: "POST", body: { agentId: agent.id, text } });
          root.querySelector("[data-comment-new]").value = "";
          root.querySelector("[data-comment-new]").blur();
        }
        await onChange({ reload: true });
        await refresh();
      } catch (error) {
        notify({ kind: "error", title: "No se pudo", body: error.message });
      }
      return;
    }
    // Mentor.
    if (target.closest("[data-mentor-watch-toggle]")) {
      ui.watchEditing = !ui.watchEditing;
      return render();
    }
    if (target.closest("[data-mentor-dry-close]")) {
      ui.dryRun = null;
      return render();
    }
    if (target.closest("[data-mentor-run]")) {
      try {
        ui.mentor = await api("/mentor/run", { method: "POST", body: {} });
        render();
        pollMentor();
      } catch (error) {
        notify({ kind: "error", title: "El Mentor no corrió", body: error.message });
      }
      return;
    }
    if (target.closest("[data-mentor-dry]")) {
      const button = target.closest("[data-mentor-dry]");
      button.disabled = true;
      button.textContent = "Juntando…";
      try {
        ui.dryRun = await api("/mentor/run", { method: "POST", body: { dryRun: true } });
      } catch (error) {
        notify({ kind: "error", title: "No se pudo juntar el material", body: error.message });
      }
      return render();
    }
    if (!agent) return;
    // Agent page.
    if (target.closest("[data-doc-editor]")) return openEditor(agent.id);
    if (target.closest("[data-doc-use]")) return useAgent(agent.id);
    if (target.closest("[data-doc-delete]")) {
      const isConfirmed = await confirmAction({ title: `¿Borro a ${agent.name}?`, detail: `<p>Deja de estar disponible para Claude. ${agent.builtin ? "Si es de fábrica, vuelve con «Restaurar los de fábrica»." : ""}</p>`, confirmLabel: "Borrar" });
      if (!isConfirmed) return;
      await api(`/agents/${agent.id}`, { method: "DELETE" }).catch(() => {});
      onChange({ removed: agent.id });
      return select("");
    }
    const tool = target.closest("[data-doc-tool]");
    if (tool) {
      const tools = new Set(agent.tools ?? []);
      if (tools.has(tool.dataset.docTool)) tools.delete(tool.dataset.docTool);
      else tools.add(tool.dataset.docTool);
      tool.setAttribute("aria-pressed", String(tools.has(tool.dataset.docTool)));
      return saveAgent(agent, { tools: [...tools] });
    }
    // Blocks.
    const add = target.closest("[data-block-add]");
    if (add) return focusAt(insertBlockAfter(add.closest(".adoc-block")), true);
    const remove = target.closest("[data-block-del]");
    if (remove) {
      remove.closest(".adoc-block").remove();
      return savePromptSoon(0);
    }
    // Memory.
    const memory = agent.memory ?? [];
    if (target.closest("[data-fact-add]")) {
      Object.assign(ui, { addingFact: true, editingFact: null });
      render();
      return root.querySelector("[data-fact-new]")?.focus();
    }
    if (target.closest("[data-fact-cancel]")) {
      Object.assign(ui, { addingFact: false, editingFact: null });
      return render();
    }
    if (target.closest("[data-fact-save]")) return saveNewFact(agent);
    const saveEdit = target.closest("[data-fact-save-edit]");
    if (saveEdit) return saveFactEdit(agent, saveEdit.dataset.factSaveEdit);
    const editing = target.closest("[data-fact-editing]");
    if (editing) {
      Object.assign(ui, { editingFact: editing.dataset.factEditing, addingFact: false });
      render();
      const input = root.querySelector("[data-fact-edit]");
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    const approve = target.closest("[data-fact-approve]");
    const rejectFact = target.closest("[data-fact-reject]");
    if (approve || rejectFact) {
      const fact = memory.find((candidate) => candidate.id === (approve ?? rejectFact).dataset[approve ? "factApprove" : "factReject"]);
      if (!fact) return;
      const suggestion = fact.suggestionId && ui.suggestions.find((candidate) => candidate.id === fact.suggestionId && candidate.status === "pending");
      try {
        if (suggestion) await api(`/agent-suggestions/${suggestion.id}/${approve ? "accept" : "reject"}`, { method: "POST" });
        else await saveAgent(agent, { memory: approve ? memory.map((candidate) => (candidate.id === fact.id ? { ...candidate, status: "approved" } : candidate)) : memory.filter((candidate) => candidate.id !== fact.id) });
        await onChange({ reload: true });
        return refresh();
      } catch (error) {
        return notify({ kind: "error", title: "No se pudo", body: error.message });
      }
    }
    const deleteFact = target.closest("[data-fact-delete]");
    if (deleteFact) {
      await saveAgent(agent, { memory: memory.filter((fact) => fact.id !== deleteFact.dataset.factDelete) });
      return render();
    }
    // Skills.
    if (target.closest("[data-skill-adding]")) {
      ui.addingSkill = true;
      if (!ui.skills) await loadSkills();
      render();
      return root.querySelector("[data-skill-add]")?.focus();
    }
    if (target.closest("[data-skill-cancel]")) {
      ui.addingSkill = false;
      return render();
    }
    const removeSkill = target.closest("[data-skill-remove]");
    if (removeSkill) {
      const name = removeSkill.dataset.skillRemove;
      await saveAgent(agent, { skills: (agent.skills ?? []).filter((skill) => skill !== name), skillsOff: (agent.skillsOff ?? []).filter((skill) => skill !== name) });
      return render();
    }
    // Examples.
    if (target.closest("[data-example-add]")) {
      const id = `e_${Date.now().toString(36)}`;
      await saveAgent(agent, { examples: [...(agent.examples ?? []), { id, kind: "good", ask: "", answer: "", note: "" }] });
      render();
      return root.querySelector(`[data-example="${agent.examples.at(-1)?.id}"] [data-example-field="ask"]`)?.focus();
    }
    const kind = target.closest("[data-example-kind]");
    if (kind) {
      await saveAgent(agent, { examples: (agent.examples ?? []).map((example) => (example.id === kind.dataset.exampleKind ? { ...example, kind: example.kind === "bad" ? "good" : "bad" } : example)) });
      return render();
    }
    const removeExample = target.closest("[data-example-delete]");
    if (removeExample) {
      await saveAgent(agent, { examples: (agent.examples ?? []).filter((example) => example.id !== removeExample.dataset.exampleDelete) });
      return render();
    }
    // History.
    const diff = target.closest("[data-version-diff]");
    if (diff) {
      if (ui.openDiffs.has(diff.dataset.versionDiff)) ui.openDiffs.delete(diff.dataset.versionDiff);
      else ui.openDiffs.add(diff.dataset.versionDiff);
      return render();
    }
    const restore = target.closest("[data-version-restore]");
    if (restore) {
      try {
        Object.assign(agent, await api(`/agents/${agent.id}/versions/${restore.dataset.versionRestore}/restore`, { method: "POST" }));
        await loadVersions(agent.id);
        onChange();
        notify({ kind: "info", title: "Versión restaurada", body: "Quedó como una versión nueva en el historial." });
        return render();
      } catch (error) {
        return notify({ kind: "error", title: "No se pudo restaurar", body: error.message });
      }
    }
  });

  const saveNewFact = async (agent) => {
    const text = root.querySelector("[data-fact-new]")?.value.trim();
    if (!text) return;
    ui.addingFact = false;
    root.querySelector("[data-fact-new]")?.blur();
    await saveAgent(agent, { memory: [...(agent.memory ?? []), { text, source: "tu", at: Date.now(), status: "approved" }] });
    render();
  };
  const saveFactEdit = async (agent, factId) => {
    const text = root.querySelector("[data-fact-edit]")?.value.trim();
    ui.editingFact = null;
    root.querySelector("[data-fact-edit]")?.blur();
    if (text) await saveAgent(agent, { memory: (agent.memory ?? []).map((fact) => (fact.id === factId ? { ...fact, text } : fact)) });
    render();
  };

  root.addEventListener("input", (event) => {
    const target = event.target;
    if (target.matches("[data-doc-search]")) {
      ui.query = target.value;
      root.querySelector(".adoc-tree-list").innerHTML = treeList();
      return paintAgentAvatars(root.querySelector(".adoc-tree-list"));
    }
    if (target.matches("[data-block-text]")) {
      if (target.innerText.trim() === "/") openSlash(target);
      else if (slash.open) closeSlash();
      if (!target.matches("[data-block-new]")) savePromptSoon();
    }
  });

  root.addEventListener("keydown", (event) => {
    const target = event.target;
    if (slash.open && target === slash.target) {
      const items = [...root.querySelectorAll("[data-slash]")];
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        slash.index = (slash.index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        items.forEach((item, index) => item.setAttribute("aria-selected", String(index === slash.index)));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        return pickSlash(slash.index);
      }
      if (event.key === "Escape") return closeSlash();
    }
    if (target.matches("[data-block-text]")) {
      // Enter splits the block at the caret (Shift+Enter is a line break inside it).
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        const text = target.innerText;
        const offset = caretOffset(target);
        const block = target.closest(".adoc-block");
        if (target.matches("[data-block-new]")) {
          if (!text.trim()) return;
          const created = blockElement(text.trim());
          block.before(created);
          target.textContent = "";
          savePromptSoon(0);
          return focusAt(target, false);
        }
        target.textContent = text.slice(0, offset).trimEnd();
        let anchor = block;
        while (anchor.nextElementSibling?.matches(".adoc-suggest")) anchor = anchor.nextElementSibling;
        const next = insertBlockAfter(anchor, text.slice(offset).trimStart());
        savePromptSoon();
        return focusAt(next, false);
      }
      if (event.key === "Backspace" && !target.matches("[data-block-new]") && !target.innerText.trim()) {
        event.preventDefault();
        const block = target.closest(".adoc-block");
        const blocks = [...root.querySelectorAll("[data-block-text]")];
        const previous = blocks[blocks.indexOf(target) - 1];
        block.remove();
        savePromptSoon(0);
        if (previous) focusAt(previous, true);
      }
      return;
    }
    if (target.matches("[data-doc-field]") && event.key === "Enter") {
      event.preventDefault();
      return target.blur();
    }
    if (target.matches("[data-fact-new]")) {
      if (event.key === "Enter") return void saveNewFact(current());
      if (event.key === "Escape") {
        ui.addingFact = false;
        target.blur();
        return render();
      }
    }
    if (target.matches("[data-fact-edit]")) {
      if (event.key === "Enter") return void saveFactEdit(current(), target.dataset.factEdit);
      if (event.key === "Escape") {
        ui.editingFact = null;
        target.blur();
        return render();
      }
    }
    if (target.matches("[data-comment-new]") && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      root.querySelector("[data-comment-add]")?.click();
    }
  });

  root.addEventListener("focusout", (event) => {
    const target = event.target;
    const agent = current();
    if (agent && target.matches("[data-block-text]")) {
      if (slash.open && !root.querySelector(".adoc-slash")?.contains(event.relatedTarget)) closeSlash();
      if (target.matches("[data-block-new]") && target.innerText.trim() && !event.relatedTarget?.closest?.(".adoc-slash")) {
        target.closest(".adoc-block").before(blockElement(target.innerText.trim()));
        target.textContent = "";
      }
      savePromptSoon(0);
    }
    if (agent && target.matches("[data-doc-field]")) {
      const field = target.dataset.docField;
      const value = target.innerText.trim();
      if (field === "name" && !value) target.textContent = agent.name;
      else if (value !== (agent[field] ?? "")) void saveAgent(agent, { [field]: value });
    }
    if (agent && target.matches("[data-example-field]")) {
      const card = target.closest("[data-example]");
      const examples = (agent.examples ?? []).map((example) => (example.id === card.dataset.example ? { ...example, [target.dataset.exampleField]: target.innerText.trim() } : example));
      if (JSON.stringify(examples) !== JSON.stringify(agent.examples ?? [])) void saveAgent(agent, { examples });
    }
    // Leaving a field: catch up with what changed meanwhile.
    setTimeout(() => {
      if (ui.dirty && !isEditing()) render();
    }, 0);
  });

  root.addEventListener("change", async (event) => {
    const target = event.target;
    const agent = current();
    if (target.matches("[data-mentor-enabled]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { enabled: target.checked } }).catch(() => ui.mentor);
      notify({ kind: "info", title: target.checked ? "Mentor prendido" : "Mentor apagado", body: target.checked ? "Cada análisis gasta tokens. Puedes apagarlo cuando quieras." : "No va a leer sesiones ni gastar tokens." });
      return render();
    }
    if (target.matches("[data-mentor-offer]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { suggestOnFinish: target.checked } }).catch(() => ui.mentor);
      return render();
    }
    if (target.matches("[data-mentor-schedule]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { schedule: target.value } }).catch(() => ui.mentor);
      return render();
    }
    if (target.matches("[data-mentor-mode]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { mode: target.value } }).catch(() => ui.mentor);
      return render();
    }
    if (target.matches("[data-mentor-limit]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { [target.dataset.mentorLimit]: Number(target.value) } }).catch(() => ui.mentor);
      return render();
    }
    if (target.matches("[data-mentor-watch-all]")) {
      ui.mentor = await api("/mentor", { method: "PATCH", body: { watch: target.checked ? "all" : all().map((candidate) => candidate.id) } }).catch(() => ui.mentor);
      return render();
    }
    if (target.matches("[data-mentor-watch]")) {
      const ids = [...root.querySelectorAll("[data-mentor-watch]:checked")].map((input) => input.dataset.mentorWatch);
      ui.mentor = await api("/mentor", { method: "PATCH", body: { watch: ids } }).catch(() => ui.mentor);
      return;
    }
    if (!agent) return;
    if (target.matches("[data-doc-model]")) return saveAgent(agent, { model: target.value });
    if (target.matches("[data-doc-category]")) {
      let category = target.value;
      if (category === "__new") {
        category = (window.prompt("Nombre de la categoría") ?? "").trim();
        if (!category) return render();
      }
      await saveAgent(agent, { category });
      return render();
    }
    if (target.matches("[data-skill-toggle]")) {
      const name = target.dataset.skillToggle;
      const skills = (agent.skills ?? []).filter((skill) => skill !== name);
      const skillsOff = (agent.skillsOff ?? []).filter((skill) => skill !== name);
      if (target.checked) skills.push(name);
      else skillsOff.push(name);
      await saveAgent(agent, { skills, skillsOff });
      return render();
    }
    if (target.matches("[data-skill-add]") && target.value) {
      ui.addingSkill = false;
      await saveAgent(agent, { skills: [...(agent.skills ?? []), target.value] });
      return render();
    }
  });

  // A real analysis answers at once; this follows it until it reports.
  let pollTimer = 0;
  const pollMentor = () => {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      const mentor = await api("/mentor").catch(() => null);
      if (!mentor) return;
      const wasRunning = ui.mentor?.running;
      ui.mentor = mentor;
      if (mentor.running) return pollMentor();
      if (wasRunning) announce(mentor.lastReport);
      await onChange({ reload: true });
      await refresh();
    }, 3000);
  };
  const announce = (report) => {
    if (!report) return;
    notify(report.error ? { kind: "error", title: "El Mentor no terminó", body: report.error } : { kind: "info", title: "El Mentor terminó", body: `Leyó ${plural(report.sessionsRead, "sesión", "sesiones")} e hizo ${plural(report.suggestions, "sugerencia", "sugerencias")}.` });
  };

  return {
    // Called when the agents view opens.
    show: async () => {
      if (!ui.skills) void loadSkills().then(() => render());
      void loadUsage().then(() => render());
      await refresh();
    },
    render,
    select,
    // The server says the Mentor finished (SSE "mentor").
    onMentor: (state) => {
      const wasRunning = ui.mentor?.running;
      ui.mentor = state;
      if (wasRunning && !state.running) announce(state.lastReport);
      void Promise.resolve(onChange({ reload: true })).then(refresh);
    },
  };
};
