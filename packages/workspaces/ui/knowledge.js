// "Contexto": a canvas of everything Claude reads in a workspace (CLAUDE.md, memory, skills, commands,
// subagents, MCP apps, hooks), drawn like React Flow: dotted grid, cards with handles, elbow edges, pan and
// zoom, a minimap, undo/redo for moves and a lock. Card positions are remembered per workspace.

const NODE_WIDTH = 248;
const NODE_HEIGHT = 74;
const COLUMN_X = [0, 340, 700];
const ROW_GAP = 16;
const GROUP_GAP = 46;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;

const ICONS = {
  workspace: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>',
  instructions: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6M8 13h8M8 17h5"></path>',
  memory: '<path d="M12 5a3 3 0 1 0-5.99.13 4 4 0 0 0-2.53 5.77 4 4 0 0 0 .55 6.85A4 4 0 1 0 12 18z"></path><path d="M12 5a3 3 0 1 1 5.99.13 4 4 0 0 1 2.53 5.77 4 4 0 0 1-.55 6.85A4 4 0 1 1 12 18z"></path>',
  skills: '<path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path>',
  commands: '<path d="M7 21 17 3"></path>',
  agents: '<rect x="4" y="8" width="16" height="12" rx="3"></rect><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"></path>',
  apps: '<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z"></path>',
  hooks: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"></path>',
  more: '<circle cx="5" cy="12" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle>',
};
const KIND_ICON = { instruction: "instructions", memory: "memory", skill: "skills", command: "commands", agent: "agents", app: "apps", hook: "hooks" };
const icon = (name) => `<svg viewBox="0 0 24 24" width="15" height="15">${ICONS[name] ?? ICONS.more}</svg>`;
const compactTokens = (value) => (value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}K` : String(value));

const SINGULAR = { instructions: "instrucción", memory: "memoria", skills: "skill", commands: "comando", agents: "subagente", apps: "app MCP", hooks: "hook" };
const PLURAL = { instructions: "instrucciones", memory: "memorias", skills: "skills", commands: "comandos", agents: "subagentes", apps: "apps MCP", hooks: "hooks" };
const READABLE_ZOOM = 0.72;
const GROUP_KIND = { instructions: "rule", memory: "memory", skills: "skill", commands: "command", agents: "agent" };
const KIND_LABEL = { skill: "skill", command: "comando", agent: "subagente", rule: "regla", memory: "recuerdo", instruction: "CLAUDE.md" };
const KIND_HINT = {
  skill: { name: "revisar-pr", description: "Cuándo usarla: al revisar un pull request…", body: "Pasos que Claude sigue cuando usa esta skill." },
  command: { name: "subir", description: "Qué hace el comando", body: "Lo que Claude debe hacer. $ARGUMENTS es lo que escribes después del comando." },
  agent: { name: "revisor-ui", description: "Cuándo delegarle trabajo", body: "Eres un especialista en… Tu trabajo es…" },
  rule: { name: "estilo-de-codigo", description: "De qué trata la regla", body: "La regla, escrita como instrucción para Claude." },
  memory: { name: "deploy-en-produccion", description: "Una línea que resume el recuerdo", body: "El detalle. Si es una preferencia, agrega el porqué." },
};
const USER_SCOPE_KINDS = new Set(["skill", "command", "agent"]);
const REMOVABLE = new Set(["skill", "command", "agent", "memory"]);

export const createKnowledgeCanvas = ({ root, api, escapeHtml, renderMarkdown }) => {
  const canvas = root.querySelector("#kcanvas");
  const viewport = root.querySelector("#kviewport");
  const nodesLayer = root.querySelector("#knodes");
  const edgesLayer = root.querySelector("#kedges");
  const minimap = root.querySelector("#kminimap");
  const drawer = root.querySelector("#kdrawer");
  const zoomLabel = root.querySelector("#kzoom");

  let data = null;
  let nodes = [];
  let edges = [];
  let view = { x: 80, y: 60, zoom: 1 };
  let tool = "select";
  let locked = false;
  let undoStack = [];
  let redoStack = [];
  let storageKey = "";

  const savePositions = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(nodes.map((node) => [node.id, { x: node.x, y: node.y }]))));
    } catch {}
  };
  const loadPositions = () => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    } catch {
      return {};
    }
  };

  // Columns: workspace → groups → items, each group centered on its own items.
  const layout = () => {
    nodes = [];
    edges = [];
    let y = 0;
    const groupNodes = [];
    for (const group of data.groups) {
      if (!group.total) continue;
      const items = group.items.map((item, index) => ({
        id: `${group.id}:${index}`,
        type: "item",
        group: group.id,
        item,
        x: COLUMN_X[2],
        y: y + index * (NODE_HEIGHT + ROW_GAP),
      }));
      if (group.total > group.items.length) {
        items.push({ id: `${group.id}:more`, type: "more", group: group.id, count: group.total - group.items.length, x: COLUMN_X[2], y: y + items.length * (NODE_HEIGHT + ROW_GAP) });
      }
      const blockHeight = items.length * (NODE_HEIGHT + ROW_GAP) - ROW_GAP;
      const groupNode = { id: group.id, type: "group", group, x: COLUMN_X[1], y: y + blockHeight / 2 - NODE_HEIGHT / 2 };
      groupNodes.push(groupNode);
      nodes.push(groupNode, ...items);
      for (const item of items) edges.push({ from: groupNode.id, to: item.id });
      y += blockHeight + GROUP_GAP;
    }
    const middle = groupNodes.length ? (groupNodes[0].y + groupNodes.at(-1).y) / 2 : 0;
    nodes.unshift({ id: "workspace", type: "workspace", x: COLUMN_X[0], y: middle });
    for (const groupNode of groupNodes) edges.push({ from: "workspace", to: groupNode.id, label: String(groupNode.group.total), dashed: true });
    const saved = loadPositions();
    for (const node of nodes) if (saved[node.id]) Object.assign(node, saved[node.id]);
  };

  const nodeHtml = (node) => {
    if (node.type === "workspace") {
      const totalTokens = data.groups.filter((group) => ["instructions", "memory"].includes(group.id)).reduce((sum, group) => sum + group.tokens, 0);
      return `<div class="knode is-workspace" data-node="workspace" style="--ws: ${data.workspace.color}">
        <div class="knode-top"><span class="knode-icon">${icon("workspace")}</span><div class="knode-text"><strong>${escapeHtml(data.workspace.name)}</strong><span>${escapeHtml(data.workspace.path)}</span></div></div>
        <div class="knode-foot"><span>≈ ${compactTokens(totalTokens)} tokens siempre</span><span class="knode-pill is-live">Workspace</span></div>
        <i class="knode-handle is-right"></i></div>`;
    }
    if (node.type === "group") {
      const group = node.group;
      return `<div class="knode is-group" data-node="${node.id}">
        <i class="knode-handle is-left"></i>
        <div class="knode-top"><span class="knode-icon">${icon(group.id)}</span><div class="knode-text"><strong>${escapeHtml(group.title)}</strong><span>${escapeHtml(group.subtitle)}</span></div></div>
        <div class="knode-foot"><span>${group.tokens ? `≈ ${compactTokens(group.tokens)} tokens` : `${group.total} en total`}</span><span class="knode-pill">${group.total}</span></div>
        ${GROUP_KIND[group.id] ? `<button type="button" class="knode-add" data-kadd="${GROUP_KIND[group.id]}" aria-label="Agregar a ${escapeHtml(group.title)}">+</button>` : ""}
        <i class="knode-handle is-right"></i></div>`;
    }
    if (node.type === "more") {
      return `<div class="knode is-more" data-node="${node.id}"><i class="knode-handle is-left"></i>
        <div class="knode-top"><span class="knode-icon">${icon("more")}</span><div class="knode-text"><strong>${node.count} más</strong><span>Clic para ver la lista completa</span></div></div></div>`;
    }
    const item = node.item;
    const meta = item.tokens ? `≈ ${compactTokens(item.tokens)} tokens · ${item.lines} líneas` : item.count ? `${item.count} script${item.count === 1 ? "" : "s"}` : item.kind === "app" ? "MCP" : "";
    return `<div class="knode is-item is-${item.kind}" data-node="${node.id}">
      <i class="knode-handle is-left"></i>
      <div class="knode-top"><span class="knode-icon">${icon(KIND_ICON[item.kind])}</span><div class="knode-text"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.subtitle || "—")}</span></div></div>
      <div class="knode-foot"><span>${escapeHtml(meta)}</span><span class="knode-pill" data-scope="${escapeHtml(item.scope)}">${escapeHtml(item.scope)}</span></div></div>`;
  };

  const anchor = (node, side) => ({ x: node.x + (side === "right" ? NODE_WIDTH : 0), y: node.y + NODE_HEIGHT / 2 });
  // Elbow edge with rounded corners, like React Flow's smoothstep.
  const edgePath = (from, to) => {
    const start = anchor(from, "right");
    const end = anchor(to, "left");
    const middleX = start.x + Math.max(24, (end.x - start.x) / 2);
    const radius = Math.min(10, Math.abs(end.y - start.y) / 2);
    if (radius < 1) return `M${start.x} ${start.y} H${end.x}`;
    const down = end.y > start.y ? 1 : -1;
    return `M${start.x} ${start.y} H${middleX - radius} Q${middleX} ${start.y} ${middleX} ${start.y + down * radius} V${end.y - down * radius} Q${middleX} ${end.y} ${middleX + radius} ${end.y} H${end.x}`;
  };

  const renderEdges = () => {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    edgesLayer.innerHTML = edges
      .map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) return "";
        const path = edgePath(from, to);
        let label = "";
        if (edge.label) {
          const start = anchor(from, "right");
          const end = anchor(to, "left");
          const x = start.x + Math.max(24, (end.x - start.x) / 2);
          label = `<g class="kedge-label" transform="translate(${x} ${end.y})"><rect x="-16" y="-11" width="32" height="22" rx="6"></rect><text text-anchor="middle" dy="4.5">${escapeHtml(edge.label)}</text></g>`;
        }
        return `<path class="kedge${edge.dashed ? " is-dashed" : ""}" d="${path}"></path>${label}`;
      })
      .join("");
  };

  const placeNodes = () => {
    for (const node of nodes) {
      const element = nodesLayer.querySelector(`[data-node="${CSS.escape(node.id)}"]`);
      if (element) element.style.transform = `translate(${node.x}px, ${node.y}px)`;
    }
    renderEdges();
    renderMinimap();
  };

  const applyView = () => {
    viewport.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
    canvas.style.backgroundPosition = `${view.x}px ${view.y}px`;
    canvas.style.backgroundSize = `${22 * view.zoom}px ${22 * view.zoom}px`;
    zoomLabel.textContent = `${Math.round(view.zoom * 100)}%`;
    renderMinimap();
  };

  const bounds = () => {
    const xs = nodes.flatMap((node) => [node.x, node.x + NODE_WIDTH]);
    const ys = nodes.flatMap((node) => [node.y, node.y + NODE_HEIGHT]);
    return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  };

  const fitView = () => {
    if (!nodes.length) return;
    const box = bounds();
    const rect = canvas.getBoundingClientRect();
    const fitZoom = Math.min((rect.width - 120) / (box.maxX - box.minX), (rect.height - 140) / (box.maxY - box.minY));
    const zoom = Math.min(1.1, Math.max(READABLE_ZOOM, fitZoom));
    const contentHeight = (box.maxY - box.minY) * zoom;
    const workspace = nodes.find((node) => node.type === "workspace");
    const x = fitZoom >= READABLE_ZOOM ? (rect.width - (box.maxX - box.minX) * zoom) / 2 - box.minX * zoom : 60 - box.minX * zoom;
    // Too tall to fit readable: start around the workspace card and let the user pan.
    const y = contentHeight <= rect.height - 140
      ? (rect.height - contentHeight) / 2 - box.minY * zoom - 20
      : rect.height / 2 - (workspace.y + NODE_HEIGHT / 2) * zoom;
    view = { zoom, x, y };
    applyView();
  };

  const zoomAt = (factor, clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const pointX = clientX - rect.left;
    const pointY = clientY - rect.top;
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
    view.x = pointX - ((pointX - view.x) * zoom) / view.zoom;
    view.y = pointY - ((pointY - view.y) * zoom) / view.zoom;
    view.zoom = zoom;
    applyView();
  };

  const renderMinimap = () => {
    if (!nodes.length) return;
    const box = bounds();
    const padding = 40;
    const width = minimap.clientWidth;
    const height = minimap.clientHeight;
    const scale = Math.min(width / (box.maxX - box.minX + padding * 2), height / (box.maxY - box.minY + padding * 2));
    const toMap = (x, y) => [(x - box.minX + padding) * scale, (y - box.minY + padding) * scale];
    const rect = canvas.getBoundingClientRect();
    const [rawX, rawY] = toMap(-view.x / view.zoom, -view.y / view.zoom);
    const viewWidth = Math.min(width, (rect.width / view.zoom) * scale);
    const viewHeight = Math.min(height, (rect.height / view.zoom) * scale);
    const viewX = Math.max(0, Math.min(width - viewWidth, rawX));
    const viewY = Math.max(0, Math.min(height - viewHeight, rawY));
    minimap.dataset.scale = String(scale);
    minimap.dataset.originX = String(box.minX - padding);
    minimap.dataset.originY = String(box.minY - padding);
    minimap.innerHTML =
      nodes
        .map((node) => {
          const [x, y] = toMap(node.x, node.y);
          return `<i class="kmini-node is-${node.type}" style="left: ${x}px; top: ${y}px; width: ${NODE_WIDTH * scale}px; height: ${NODE_HEIGHT * scale}px"></i>`;
        })
        .join("") +
      `<span class="kmini-view" style="left: ${viewX}px; top: ${viewY}px; width: ${viewWidth}px; height: ${viewHeight}px"></span>`;
  };

  // Drawer: what a node is, and the file itself when it has one.
  const openDrawer = async (node) => {
    let html = "";
    if (node.type === "group" || node.type === "more") {
      const group = data.groups.find((candidate) => candidate.id === (node.group?.id ?? node.group));
      html = `<h2>${escapeHtml(group.title)}</h2><p class="kdrawer-sub">${escapeHtml(group.subtitle)} · ${group.total}</p>
        <div class="kdrawer-list">${group.items
          .map((item) => `<div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.subtitle || "")}</span><em>${escapeHtml(item.scope)}</em></div>`)
          .join("")}${group.total > group.items.length ? `<p class="kdrawer-sub">Y ${group.total - group.items.length} más.</p>` : ""}</div>`;
    } else if (node.type === "workspace") {
      html = `<h2>${escapeHtml(data.workspace.name)}</h2><p class="kdrawer-sub">${escapeHtml(data.workspace.path)}</p>
        <div class="kdrawer-list">${data.groups.map((group) => `<div><strong>${escapeHtml(group.title)}</strong><span>${group.total} · ${group.tokens ? `≈ ${compactTokens(group.tokens)} tokens` : escapeHtml(group.subtitle)}</span></div>`).join("")}</div>`;
    } else {
      const item = node.item;
      const canEdit = item.path && !["hook", "app"].includes(item.kind);
      const canRemove = item.path && (REMOVABLE.has(item.kind) || (item.kind === "instruction" && item.path.includes("/.claude/rules/")));
      html = `<h2>${escapeHtml(item.title)}</h2><p class="kdrawer-sub">${escapeHtml(item.scope)}${item.path ? ` · <code>${escapeHtml(item.path)}</code>` : ""}</p>${item.subtitle ? `<p>${escapeHtml(item.subtitle)}</p>` : ""}
        ${canEdit || canRemove ? `<div class="kdrawer-actions">${canEdit ? '<button type="button" class="kbutton" data-kedit>Editar</button>' : ""}${canRemove ? '<button type="button" class="kbutton is-danger" data-kremove>Eliminar</button>' : ""}</div>` : ""}
        ${item.path ? '<div class="kdrawer-file">Cargando…</div>' : ""}`;
    }
    drawer.querySelector(".kdrawer-body").innerHTML = html;
    drawer.hidden = false;
    for (const element of nodesLayer.querySelectorAll(".is-selected")) element.classList.remove("is-selected");
    nodesLayer.querySelector(`[data-node="${CSS.escape(node.id)}"]`)?.classList.add("is-selected");
    if (node.type === "item" && node.item.path) {
      const file = await api(`/workspaces/${data.workspace.id}/knowledge/file?path=${encodeURIComponent(node.item.path)}`).catch((error) => ({ text: error.message }));
      const box = drawer.querySelector(".kdrawer-file");
      if (!box) return;
      drawer.dataset.path = node.item.path;
      drawer.fileText = String(file.text ?? "");
      // Markdown files render (without their frontmatter); anything else stays as plain text.
      if (/\.md$/.test(node.item.path) && renderMarkdown) {
        box.classList.add("is-markdown");
        box.innerHTML = renderMarkdown(String(file.text ?? "").replace(/^---\n[\s\S]*?\n---\n?/, ""));
      } else {
        box.textContent = file.text;
      }
    }
  };
  drawer.querySelector(".kdrawer-close").addEventListener("click", () => {
    drawer.hidden = true;
    for (const element of nodesLayer.querySelectorAll(".is-selected")) element.classList.remove("is-selected");
  });

  // ── Create / edit / remove ──
  const openCreate = (kind) => {
    const hint = KIND_HINT[kind];
    drawer.dataset.path = "";
    drawer.querySelector(".kdrawer-body").innerHTML = `
      <h2>Nuevo ${KIND_LABEL[kind]}</h2>
      <p class="kdrawer-sub">En ${escapeHtml(data.workspace.name)}</p>
      <form class="kform" data-kcreate="${kind}">
        ${USER_SCOPE_KINDS.has(kind) ? `<div class="kfield"><span>Dónde</span><div class="kseg" role="radiogroup">
          <button type="button" role="radio" data-kscope="project" aria-checked="true">Este proyecto<em>.claude/ del repo</em></button>
          <button type="button" role="radio" data-kscope="user" aria-checked="false">Todos mis proyectos<em>~/.claude/</em></button>
        </div></div>` : ""}
        ${kind === "memory" ? `<div class="kfield"><span>Tipo</span><div class="kseg is-four" role="radiogroup">
          ${[["project", "Proyecto"], ["feedback", "Preferencia"], ["user", "Sobre ti"], ["reference", "Referencia"]].map(([value, label], index) => `<button type="button" role="radio" data-kmemory="${value}" aria-checked="${index === 0}">${label}</button>`).join("")}
        </div></div>` : ""}
        <label class="kfield"><span>Nombre</span><input name="name" placeholder="${hint.name}" required autocomplete="off"></label>
        <label class="kfield"><span>Descripción</span><input name="description" placeholder="${escapeHtml(hint.description)}" autocomplete="off"></label>
        <label class="kfield"><span>Contenido</span><textarea name="body" rows="9" placeholder="${escapeHtml(hint.body)}"></textarea></label>
        <p class="kform-error" hidden></p>
        <div class="kdrawer-actions"><button type="submit" class="kbutton is-primary">Crear ${KIND_LABEL[kind]}</button><button type="button" class="kbutton" data-kcancel>Cancelar</button></div>
      </form>`;
    drawer.hidden = false;
    drawer.querySelector("input[name=name]").focus();
  };

  drawer.addEventListener("click", async (event) => {
    const scope = event.target.closest("[data-kscope], [data-kmemory]");
    if (scope) {
      for (const other of scope.parentElement.children) other.setAttribute("aria-checked", String(other === scope));
      return;
    }
    if (event.target.closest("[data-kcancel]")) {
      drawer.hidden = true;
      return;
    }
    const path = drawer.dataset.path;
    if (event.target.closest("[data-kedit]") && path) {
      const box = drawer.querySelector(".kdrawer-file");
      box.outerHTML = `<form class="kform" data-ksave><textarea name="text" rows="18" spellcheck="false">${escapeHtml(drawer.fileText ?? "")}</textarea>
        <p class="kform-error" hidden></p>
        <div class="kdrawer-actions"><button type="submit" class="kbutton is-primary">Guardar</button><button type="button" class="kbutton" data-kreopen>Cancelar</button></div></form>`;
      drawer.querySelector("[data-kedit]")?.remove();
      drawer.querySelector("textarea[name=text]").focus();
      return;
    }
    if (event.target.closest("[data-kreopen]")) {
      const node = nodes.find((candidate) => candidate.item?.path === path);
      if (node) openDrawer(node);
      return;
    }
    if (event.target.closest("[data-kremove]") && path) {
      if (!confirm(`¿Eliminar ${path}? Esto borra el archivo.`)) return;
      const result = await api(`/workspaces/${data.workspace.id}/knowledge/file?path=${encodeURIComponent(path)}`, { method: "DELETE" }).catch((error) => ({ error: error.message }));
      if (result.error) return alert(result.error);
      drawer.hidden = true;
      show(data.workspace.id);
    }
  });

  drawer.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const errorBox = form.querySelector(".kform-error");
    const fail = (message) => {
      errorBox.textContent = message;
      errorBox.hidden = false;
    };
    if (form.dataset.kcreate) {
      const kind = form.dataset.kcreate;
      const body = {
        kind,
        scope: form.querySelector('[data-kscope][aria-checked="true"]')?.dataset.kscope ?? "project",
        memoryType: form.querySelector('[data-kmemory][aria-checked="true"]')?.dataset.kmemory,
        name: form.elements.name.value,
        description: form.elements.description.value,
        body: form.elements.body.value,
      };
      const created = await api(`/workspaces/${data.workspace.id}/knowledge`, { method: "POST", body }).catch((error) => ({ error: error.message }));
      if (created.error) return fail(created.error);
      await show(data.workspace.id, created.path);
      return;
    }
    if (form.hasAttribute("data-ksave")) {
      const path = drawer.dataset.path;
      const saved = await api(`/workspaces/${data.workspace.id}/knowledge/file?path=${encodeURIComponent(path)}`, { method: "PUT", body: { text: form.elements.text.value } }).catch((error) => ({ error: error.message }));
      if (saved.error) return fail(saved.error);
      await show(data.workspace.id, path);
    }
  });

  const addButton = root.querySelector("#kadd-button");
  const addMenu = root.querySelector("#kadd-menu");
  addButton.addEventListener("click", () => {
    addMenu.hidden = !addMenu.hidden;
    addButton.setAttribute("aria-expanded", String(!addMenu.hidden));
  });
  root.addEventListener("click", (event) => {
    const add = event.target.closest("[data-kadd]");
    if (add) {
      event.stopPropagation();
      addMenu.hidden = true;
      addButton.setAttribute("aria-expanded", "false");
      openCreate(add.dataset.kadd);
      return;
    }
    if (!event.target.closest(".kadd-wrap")) addMenu.hidden = true;
  });

  // Pointer: drag a card (select tool, unlocked) or pan the canvas.
  let gesture = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".ktoolbar, .kminimap, .kdrawer, .knode-add")) return;
    const element = event.target.closest("[data-node]");
    const node = element && nodes.find((candidate) => candidate.id === element.dataset.node);
    if (node && tool === "select" && !locked) {
      gesture = { type: "node", node, startX: event.clientX, startY: event.clientY, originX: node.x, originY: node.y, moved: false };
    } else {
      gesture = { type: "pan", startX: event.clientX, startY: event.clientY, originX: view.x, originY: view.y, node, moved: false };
      canvas.classList.add("is-panning");
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!gesture) return;
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 3) gesture.moved = true;
    if (gesture.type === "node") {
      gesture.node.x = gesture.originX + deltaX / view.zoom;
      gesture.node.y = gesture.originY + deltaY / view.zoom;
      placeNodes();
    } else {
      view.x = gesture.originX + deltaX;
      view.y = gesture.originY + deltaY;
      applyView();
    }
  });
  canvas.addEventListener("pointerup", () => {
    if (!gesture) return;
    canvas.classList.remove("is-panning");
    if (gesture.type === "node" && gesture.moved) {
      undoStack.push({ id: gesture.node.id, from: { x: gesture.originX, y: gesture.originY }, to: { x: gesture.node.x, y: gesture.node.y } });
      redoStack = [];
      savePositions();
      updateHistoryButtons();
    }
    if (!gesture.moved && gesture.node) openDrawer(gesture.node);
    gesture = null;
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (event.target.closest(".kdrawer")) return;
      event.preventDefault();
      zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
    },
    { passive: false },
  );
  minimap.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    const rect = minimap.getBoundingClientRect();
    const scale = Number(minimap.dataset.scale);
    const worldX = (event.clientX - rect.left) / scale + Number(minimap.dataset.originX);
    const worldY = (event.clientY - rect.top) / scale + Number(minimap.dataset.originY);
    const canvasRect = canvas.getBoundingClientRect();
    view.x = canvasRect.width / 2 - worldX * view.zoom;
    view.y = canvasRect.height / 2 - worldY * view.zoom;
    applyView();
  });

  const updateHistoryButtons = () => {
    root.querySelector("#kundo").disabled = !undoStack.length;
    root.querySelector("#kredo").disabled = !redoStack.length;
  };
  const move = (step, positionKey) => {
    const node = nodes.find((candidate) => candidate.id === step.id);
    if (!node) return;
    Object.assign(node, step[positionKey]);
    placeNodes();
    savePositions();
    updateHistoryButtons();
  };
  root.querySelector(".ktoolbar").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.dataset.kaction;
    if (action === "select" || action === "hand") {
      tool = action;
      canvas.dataset.tool = tool;
      for (const other of root.querySelectorAll("[data-kaction=select], [data-kaction=hand]")) other.setAttribute("aria-pressed", String(other === button));
    } else if (action === "zoom-in" || action === "zoom-out") {
      const rect = canvas.getBoundingClientRect();
      zoomAt(action === "zoom-in" ? 1.2 : 1 / 1.2, rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else if (action === "fit") {
      fitView();
    } else if (action === "undo" && undoStack.length) {
      const step = undoStack.pop();
      redoStack.push(step);
      move(step, "from");
    } else if (action === "redo" && redoStack.length) {
      const step = redoStack.pop();
      undoStack.push(step);
      move(step, "to");
    } else if (action === "lock") {
      locked = !locked;
      button.setAttribute("aria-pressed", String(locked));
      canvas.dataset.locked = String(locked);
    } else if (action === "reset") {
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      show(data.workspace.id);
    }
  });

  const show = async (workspaceId, focusPath) => {
    data = await api(`/workspaces/${workspaceId}/knowledge`).catch(() => null);
    if (!data) return;
    storageKey = `lens-ws-knowledge-${workspaceId}`;
    drawer.hidden = true;
    layout();
    nodesLayer.innerHTML = nodes.map(nodeHtml).join("");
    placeNodes();
    undoStack = [];
    redoStack = [];
    updateHistoryButtons();
    root.querySelector("#knowledge-title").textContent = `Contexto · ${data.workspace.name}`;
    const counts = data.groups.filter((group) => group.total).map((group) => `${group.total} ${group.total === 1 ? SINGULAR[group.id] : PLURAL[group.id]}`);
    root.querySelector("#knowledge-sub").textContent = counts.join(" · ") || "Este workspace todavía no tiene contexto propio.";
    requestAnimationFrame(fitView);
    const focused = focusPath && nodes.find((node) => node.item?.path === focusPath);
    if (focused) openDrawer(focused);
  };

  return { show };
};
