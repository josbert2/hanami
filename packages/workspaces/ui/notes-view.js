// Notas (variante 2): the edge notes in a view of their own. A list on the left — Activas, Cumplidas and Fijadas,
// a filter per color with its name, grouped by day — and the note open on the right, edited in place, with how it
// looks on the edge. Everything goes through the EdgeNotes store, so the deck and this view never disagree.
import { EDGE_COLOR_NAMES } from "./edgenotes.js";

const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8.5 12.5 2.5 2.5 4.5-5"></path></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3z"></path><path d="M12 13v7"></path></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path></svg>',
  restore: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"></rect><path d="M8 3v4M16 3v4M4 10h16"></path></svg>',
  working: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M10 8.5v7l5.5-3.5z"></path></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14"></path><path d="m21 3-7 18-4-7-7-4z"></path></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>',
};
const TABS = [
  { id: "active", label: "Activas" },
  { id: "working", label: "En curso" },
  { id: "done", label: "Cumplidas" },
  { id: "pinned", label: "Fijadas" },
];
const SAVE_HINT_MS = 1400;

const dayKey = (at) => new Date(at || 0).toDateString();
const dayLabel = (at) => {
  const date = new Date(at || 0);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const long = date.toLocaleDateString("es", { day: "numeric", month: "long" });
  if (date.toDateString() === today.toDateString()) return `Hoy, ${long}`;
  if (date.toDateString() === yesterday.toDateString()) return `Ayer, ${long}`;
  return date.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (letter) => letter.toUpperCase());
};
const time = (at) => new Date(at || 0).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const whenLong = (at) => `${dayLabel(at).replace(/^./, (letter) => letter.toLowerCase())} · ${time(at)}`;
const firstLine = (text) => text.trim().split("\n")[0] ?? "";

export const initNotesView = ({ store, escapeHtml, notify, sendTo }) => {
  const view = document.getElementById("notes-view");
  if (!view || !store) return { show: () => {} };
  let tab = "active";
  let color = null;
  let query = "";
  let selectedId = null;
  let saveHintTimer = 0;

  view.innerHTML = `
    <header class="nv-head">
      <div class="nv-title"><h1>Notas</h1><span class="nv-count" data-nv-count></span></div>
      <label class="nv-search">${ICONS.search}<input data-nv-search placeholder="Buscar por título o texto" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>
      <div class="nv-seg" role="group" aria-label="Orden"><button type="button" data-nv-sort="manual">Manual</button><button type="button" data-nv-sort="recent">Por fecha</button></div>
      <button type="button" class="nv-btn" data-nv-new>${ICONS.plus}Nueva nota</button>
    </header>
    <div class="nv-body">
      <section class="nv-list" aria-label="Lista de notas">
        <div class="nv-tabs" role="tablist" data-nv-tabs></div>
        <div class="nv-chips" data-nv-chips></div>
        <div class="nv-rows" data-nv-rows></div>
      </section>
      <section class="nv-detail" data-nv-detail aria-label="Nota abierta"></section>
    </div>`;
  const $ = (selector) => view.querySelector(selector);

  const label = (note) => note.title.trim() || firstLine(note.body) || "Sin título";
  const colorName = (note) => EDGE_COLOR_NAMES[note.color] ?? "Color";
  // "En curso": a note you are working on right now. It stays an active note, with a flag on top.
  const isWorking = (note) => note.status === "working";
  const pool = () =>
    tab === "done" ? store.done() : tab === "pinned" ? store.notes().filter((note) => note.pinned) : tab === "working" ? store.notes().filter(isWorking) : store.notes();
  const matches = (note) => {
    if (color !== null && note.color !== color) return false;
    if (!query) return true;
    const haystack = `${note.title}\n${note.body}`.toLowerCase();
    return query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
  };
  const visible = () => pool().filter(matches);
  const findSelected = () => (tab === "done" ? store.done().find((entry) => entry.id === selectedId) : store.notes().find((note) => note.id === selectedId)) ?? null;

  const renderHead = () => {
    const active = store.notes().length;
    const done = store.done().length;
    $("[data-nv-count]").textContent = `${active} ${active === 1 ? "activa" : "activas"} · ${done} ${done === 1 ? "cumplida" : "cumplidas"}`;
    for (const button of view.querySelectorAll("[data-nv-sort]")) button.setAttribute("aria-pressed", String(button.dataset.nvSort === store.sortMode()));
  };

  const renderTabs = () => {
    const counts = { active: store.notes().length, working: store.notes().filter(isWorking).length, done: store.done().length, pinned: store.notes().filter((note) => note.pinned).length };
    $("[data-nv-tabs]").innerHTML = TABS.map((entry) => `<button type="button" role="tab" class="nv-tab" data-nv-tab="${entry.id}" aria-selected="${entry.id === tab}">${entry.label}<em>${counts[entry.id]}</em></button>`).join("");
    const colors = store.colors();
    const perColor = new Map();
    for (const note of pool()) perColor.set(note.color, (perColor.get(note.color) ?? 0) + 1);
    $("[data-nv-chips]").innerHTML =
      `<button type="button" class="nv-chip" data-nv-color="" aria-pressed="${color === null}">Todos los colores</button>` +
      [...perColor.entries()]
        .sort((first, second) => first[0] - second[0])
        .map(([index, count]) => `<button type="button" class="nv-chip" data-nv-color="${index}" aria-pressed="${color === index}" style="--c: ${colors[index] ?? colors[0]}"><i></i>${EDGE_COLOR_NAMES[index] ?? "Color"}<span>${count}</span></button>`)
        .join("");
  };

  const rowHtml = (note) => {
    const isDone = tab === "done";
    // Color (and pinned) first, then the start of the text, unless the title already is that text.
    const body = note.title.trim() ? firstLine(note.body) : "";
    const working = !isDone && isWorking(note);
    const sub = [isDone ? `${colorName(note)} · cumplida ${time(note.completedAt)}` : `${working ? "En curso · " : ""}${colorName(note)}${note.pinned ? " · Fijada" : ""}`, body || (note.body.trim() ? "" : "Sin texto")].filter(Boolean).join(" · ");
    const actions = isDone
      ? `<button type="button" class="nv-icon" data-nv-act="restore" title="Restaurar" aria-label="Restaurar">${ICONS.restore}</button><button type="button" class="nv-icon is-danger" data-nv-act="forget" title="Borrar del historial" aria-label="Borrar del historial">${ICONS.trash}</button>`
      : `<button type="button" class="nv-icon${working ? " is-on" : ""}" data-nv-act="working" title="${working ? "Quitar de en curso" : "Marcar en curso"}" aria-label="${working ? "Quitar de en curso" : "Marcar en curso"}">${ICONS.working}</button>${sendTo ? `<button type="button" class="nv-icon" data-nv-act="send" title="Enviar a una sesión" aria-label="Enviar a una sesión">${ICONS.send}</button>` : ""}<button type="button" class="nv-icon" data-nv-act="complete" title="Marcar como cumplida" aria-label="Marcar como cumplida">${ICONS.check}</button><button type="button" class="nv-icon${note.pinned ? " is-on" : ""}" data-nv-act="pin" title="${note.pinned ? "Soltar" : "Fijar"}" aria-label="${note.pinned ? "Soltar" : "Fijar"}">${ICONS.pin}</button><button type="button" class="nv-icon is-danger" data-nv-act="remove" title="Olvidar nota" aria-label="Olvidar nota">${ICONS.trash}</button>`;
    return `<div class="nv-row${isDone ? " is-done" : ""}${working ? " is-working" : ""}" role="button" tabindex="0" data-nv-row="${escapeHtml(note.id)}" aria-selected="${note.id === selectedId}" style="--c: ${store.colorOf(note)}">
      <i class="nv-dot"></i>
      <div class="nv-row-text"><p class="nv-row-title">${escapeHtml(label(note))}</p><p class="nv-row-sub">${escapeHtml(sub)}</p></div>
      <div class="nv-row-side">${working ? '<span class="nv-working" title="En curso" aria-label="En curso"></span>' : ""}${!isDone && store.isNew(note) ? '<span class="nv-new" title="Sin abrir" aria-label="Sin abrir"></span>' : ""}${note.pinned && !isDone ? `<span class="nv-pinned">${ICONS.pin}</span>` : ""}<span class="nv-time">${time(isDone ? note.completedAt : note.createdAt)}</span></div>
      <div class="nv-row-actions">${actions}</div>
    </div>`;
  };

  const renderRows = () => {
    const items = visible();
    const rows = $("[data-nv-rows]");
    if (!items.length) {
      const empty =
        query || color !== null
          ? { title: "Nada coincide", text: "Prueba con otra palabra o con «Todos los colores»." }
          : tab === "done"
            ? { title: "Aún no has cumplido ninguna nota", text: "Cuando marques una como cumplida queda aquí, con la hora en que la cerraste." }
            : tab === "pinned"
              ? { title: "No tienes notas fijadas", text: "Fija las que quieras arriba del borde y de esta lista." }
              : tab === "working"
                ? { title: "Nada en curso", text: "Marca en curso la nota en la que estás trabajando y la tienes a mano aquí." }
              : { title: "No tienes notas activas", text: "Escribe una con «Nueva nota» o con el + del borde." };
      rows.innerHTML = `<div class="nv-empty"><i class="nv-dot"></i><div><p class="nv-row-title">${empty.title}</p><p class="nv-row-sub">${empty.text}</p></div></div><div class="nv-ghost"><i></i><span></span></div><div class="nv-ghost"><i></i><span></span></div>${tab === "done" && !query && color === null ? '<button type="button" class="nv-btn is-ghost" data-nv-tab="active">Ver activas</button>' : ""}`;
      return;
    }
    // Grouped by day: most notes share one, so each row only needs its time.
    const groups = new Map();
    for (const note of items) {
      const at = tab === "done" ? note.completedAt : note.createdAt;
      const key = dayKey(at);
      if (!groups.has(key)) groups.set(key, { label: dayLabel(at), notes: [] });
      groups.get(key).notes.push(note);
    }
    rows.innerHTML = [...groups.values()].map((group) => `<div class="nv-group"><span>${group.label}</span><span>${group.notes.length}</span></div>${group.notes.map(rowHtml).join("")}`).join("");
  };

  const edgePreview = (note) => {
    const neighbors = store.notes().filter((candidate) => candidate.id !== note.id).slice(0, 2);
    const tabs = [note, ...neighbors].map((entry, index) => `<div class="nv-edge-tab" style="--c: ${store.colorOf(entry)}; top: ${16 + index * 72}px">${escapeHtml(label(entry).slice(0, 24))}</div>`).join("");
    return `<div class="nv-edge"><small>Así se ve en el borde</small><div class="nv-edge-stage">${tabs}<div class="nv-edge-card" style="--c: ${store.colorOf(note)}"><b data-nv-edge-title>${escapeHtml(note.title.trim() || "Sin título")}</b><span data-nv-edge-body>${escapeHtml(note.body.trim().slice(0, 90))}</span></div></div></div>`;
  };

  const renderDetail = () => {
    const detail = $("[data-nv-detail]");
    const note = findSelected();
    if (!note) {
      detail.innerHTML = `<div class="nv-sheet is-empty"><div class="nv-sheet-main"><div><div class="nv-ph-title"></div><div class="nv-ph-line"></div><div class="nv-ph-line is-short"></div><p class="nv-ph-hint">${visible().length ? "Elige una nota de la lista para abrirla aquí." : "Aquí se abre la nota que elijas."}</p></div></div></div>`;
      return;
    }
    const isDone = tab === "done";
    const colors = store.colors();
    detail.innerHTML = `<div class="nv-sheet" style="--c: ${store.colorOf(note)}">
      <div class="nv-sheet-top">
        <div class="nv-swatches" role="radiogroup" aria-label="Color">${colors.map((swatch, index) => `<button type="button" role="radio" class="nv-swatch" data-nv-swatch="${index}" aria-checked="${note.color === index}" aria-label="${EDGE_COLOR_NAMES[index]}" style="--c: ${swatch}"${isDone ? " disabled" : ""}></button>`).join("")}</div>
        <span class="nv-color-name" data-nv-color-name>${colorName(note)}</span>
        <span class="nv-saved" data-nv-saved hidden>${ICONS.check}Cambios guardados</span>
      </div>
      <div class="nv-sheet-main">
        <div class="nv-editor">
          <input class="nv-edit-title" data-nv-title placeholder="Título" value="${escapeHtml(note.title)}"${isDone ? " readonly" : ""}>
          <textarea class="nv-edit-body" data-nv-text placeholder="Escribe…" spellcheck="false"${isDone ? " readonly" : ""}>${escapeHtml(note.body)}</textarea>
          <div class="nv-meta">
            <span>${ICONS.calendar}Creada ${whenLong(note.createdAt)}</span>
            ${note.sentTo ? `<span class="nv-meta-sent">${ICONS.send}Enviada a ${escapeHtml(note.sentTo.label)} · ${whenLong(note.sentTo.at)}</span>` : ""}
            ${!isDone && isWorking(note) ? `<span class="nv-meta-working">${ICONS.working}En curso desde ${whenLong(note.workingAt)}</span>` : ""}
            ${isDone ? `<span>${ICONS.check}Cumplida ${whenLong(note.completedAt)}</span>` : `<span data-nv-edited>${ICONS.clock}${note.updatedAt && note.updatedAt - (note.createdAt ?? 0) > 60_000 ? `Editada ${whenLong(note.updatedAt)}` : "Sin cambios desde que la creaste"}</span>`}
          </div>
        </div>
        ${isDone ? "" : edgePreview(note)}
      </div>
      <div class="nv-sheet-foot">
        ${
          isDone
            ? `<button type="button" class="nv-btn is-primary" data-nv-act="restore">${ICONS.restore}Restaurar</button><span class="nv-grow"></span><button type="button" class="nv-btn is-danger" data-nv-act="forget">${ICONS.trash}Borrar del historial</button>`
            : `<button type="button" class="nv-btn${isWorking(note) ? " is-on" : " is-ghost"}" data-nv-act="working">${ICONS.working}${isWorking(note) ? "Quitar de en curso" : "Marcar en curso"}</button>${sendTo ? `<button type="button" class="nv-btn is-ghost" data-nv-act="send">${ICONS.send}Enviar a sesión</button>` : ""}<button type="button" class="nv-btn is-primary" data-nv-act="complete">${ICONS.check}Marcar como cumplida <kbd>Ctrl ↵</kbd></button><button type="button" class="nv-btn is-ghost" data-nv-act="pin">${ICONS.pin}${note.pinned ? "Soltar" : "Fijar"}</button><span class="nv-grow"></span><button type="button" class="nv-btn is-danger" data-nv-act="remove">${ICONS.trash}Olvidar nota</button>`
        }
      </div>
    </div>`;
    if (!isDone) store.markSeen(note.id);
  };

  // While you type in the open note, only the list and the counts redraw; the editor keeps its caret.
  let isTyping = false;
  const render = () => {
    if (!view.isConnected || view.hidden) return;
    if (selectedId && !findSelected()) selectedId = null;
    if (!selectedId) selectedId = visible()[0]?.id ?? null;
    renderHead();
    renderTabs();
    renderRows();
    if (!isTyping) renderDetail();
  };
  store.subscribe(() => {
    if (!view.hidden) render();
  });

  const select = (id) => {
    store.flush();
    selectedId = id;
    isTyping = false;
    render();
  };
  // ── Send to a session: a picker over the view with your workspaces and their recent sessions. ──
  const picker = Object.assign(document.createElement("div"), { className: "nv-send", hidden: true });
  view.append(picker);
  let pickerNote = null;
  let pickerTargets = [];
  const noteMessage = (note) => [`Nota: ${label(note)}`, note.body.trim()].filter(Boolean).join("\n\n");
  const closeSendPicker = () => {
    picker.hidden = true;
    pickerNote = null;
  };
  const renderPicker = (filter = "") => {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
    const fits = (text) => words.every((word) => text.toLowerCase().includes(word));
    const groups = pickerTargets
      .map((target) => ({ ...target, sessions: target.sessions.filter((session) => fits(`${target.workspaceName} ${session.title ?? ""}`)), showNew: fits(`${target.workspaceName} nueva sesión`) }))
      .filter((target) => target.sessions.length || target.showNew);
    picker.querySelector("[data-nv-send-list]").innerHTML = groups.length
      ? groups
          .map(
            (target) => `<div class="nv-send-group"><span style="--c: ${escapeHtml(target.color ?? "#888")}"><i></i>${escapeHtml(target.workspaceName)}</span>${target.sessions
              .map((session) => `<button type="button" class="nv-send-item" data-nv-send-ws="${escapeHtml(target.workspaceId)}" data-nv-send-session="${escapeHtml(session.sessionId)}" data-nv-send-label="${escapeHtml(`${target.workspaceName} · ${session.title || "Sesión sin título"}`)}"><b>${escapeHtml(session.title || "Sesión sin título")}</b><small>${session.busy ? "Trabajando · se envía cuando termine" : time(session.lastModified)}</small></button>`)
              .join("")}${target.showNew ? `<button type="button" class="nv-send-item is-new" data-nv-send-ws="${escapeHtml(target.workspaceId)}" data-nv-send-session="" data-nv-send-label="${escapeHtml(`${target.workspaceName} · sesión nueva`)}"><b>+ Nueva sesión</b><small>en ${escapeHtml(target.workspaceName)}</small></button>` : ""}</div>`,
          )
          .join("")
      : '<p class="nv-send-empty">No hay sesiones con ese nombre.</p>';
  };
  const openSendPicker = async (note) => {
    pickerNote = note;
    picker.innerHTML = `<div class="nv-send-card" role="dialog" aria-label="Enviar la nota a una sesión">
      <header><strong>Enviar a una sesión</strong><button type="button" data-nv-send-close aria-label="Cerrar">×</button></header>
      <p class="nv-send-note"></p>
      <label class="nv-search">${ICONS.search}<input data-nv-send-search placeholder="Buscar workspace o sesión" autocomplete="off" spellcheck="false"></label>
      <div class="nv-send-list" data-nv-send-list><p class="nv-send-empty">Cargando sesiones…</p></div>
    </div>`;
    picker.querySelector(".nv-send-note").textContent = label(note);
    picker.hidden = false;
    requestAnimationFrame(() => picker.querySelector("[data-nv-send-search]")?.focus());
    try {
      pickerTargets = await sendTo.list();
    } catch {
      pickerTargets = [];
    }
    if (pickerNote === note) renderPicker(picker.querySelector("[data-nv-send-search]")?.value ?? "");
  };
  picker.addEventListener("input", (event) => {
    if (event.target.matches("[data-nv-send-search]")) renderPicker(event.target.value);
  });
  picker.addEventListener("click", async (event) => {
    if (event.target === picker || event.target.closest("[data-nv-send-close]")) return closeSendPicker();
    const item = event.target.closest("[data-nv-send-ws]");
    if (!item || !pickerNote) return;
    const note = pickerNote;
    const target = { workspaceId: item.dataset.nvSendWs, sessionId: item.dataset.nvSendSession || null, label: item.dataset.nvSendLabel };
    closeSendPicker();
    try {
      store.flush();
      const result = await sendTo.send({ workspaceId: target.workspaceId, sessionId: target.sessionId, text: noteMessage(note) });
      store.update(note.id, { sentTo: { label: target.label, workspaceId: target.workspaceId, sessionId: target.sessionId, at: Date.now() } });
      notify?.({ id: `note-sent-${note.id}`, kind: "info", title: result === "queued" ? "Nota en cola" : "Nota enviada", body: escapeHtml(result === "queued" ? `${target.label} está trabajando: le llega cuando termine.` : target.label) });
    } catch (error) {
      notify?.({ id: `note-sent-${note.id}`, kind: "error", title: "No pude enviar la nota", body: escapeHtml(error.message) });
    }
  });
  document.addEventListener("keydown", (event) => event.key === "Escape" && !picker.hidden && closeSendPicker());

  const act = (action, id) => {
    const isDone = tab === "done";
    const note = isDone ? store.done().find((entry) => entry.id === id) : store.notes().find((entry) => entry.id === id);
    if (!note) return;
    if (action === "send") return openSendPicker(note);
    if (action === "complete") {
      const next = visible()[visible().indexOf(note) + 1]?.id ?? null;
      store.complete(id);
      selectedId = next;
      const record = store.done()[0];
      notify?.({ id: `note-done-${id}`, kind: "info", title: "Nota cumplida", body: escapeHtml(label(note)), actions: [{ label: "Deshacer", run: () => store.restore(record) }] });
    } else if (action === "working") {
      store.update(id, isWorking(note) ? { status: null, workingAt: null } : { status: "working", workingAt: Date.now() });
      if (tab === "working" && !isWorking(note)) selectedId = null;
    } else if (action === "pin") store.togglePin(id);
    else if (action === "remove") {
      selectedId = null;
      store.remove(id);
      notify?.({ id: `note-removed-${id}`, kind: "info", title: "Nota olvidada", body: escapeHtml(label(note)) });
    } else if (action === "restore") {
      store.restore(note);
      selectedId = null;
    } else if (action === "forget") {
      selectedId = null;
      store.forget(note);
    }
    isTyping = false;
    render();
  };

  view.addEventListener("click", (event) => {
    const tabButton = event.target.closest("[data-nv-tab]");
    if (tabButton) {
      tab = tabButton.dataset.nvTab;
      color = null;
      selectedId = null;
      isTyping = false;
      return render();
    }
    const chip = event.target.closest("[data-nv-color]");
    if (chip) {
      color = chip.dataset.nvColor === "" ? null : Number(chip.dataset.nvColor);
      selectedId = null;
      return render();
    }
    const sort = event.target.closest("[data-nv-sort]");
    if (sort) return store.setSortMode(sort.dataset.nvSort);
    if (event.target.closest("[data-nv-new]")) {
      tab = "active";
      color = null;
      query = "";
      $("[data-nv-search]").value = "";
      const note = store.create();
      selectedId = note.id;
      isTyping = false;
      render();
      return requestAnimationFrame(() => $("[data-nv-title]")?.focus());
    }
    const swatch = event.target.closest("[data-nv-swatch]");
    if (swatch && selectedId) {
      store.update(selectedId, { color: Number(swatch.dataset.nvSwatch) });
      isTyping = false;
      return render();
    }
    const action = event.target.closest("[data-nv-act]");
    if (action) {
      const row = action.closest("[data-nv-row]");
      return act(action.dataset.nvAct, row ? row.dataset.nvRow : selectedId);
    }
    const row = event.target.closest("[data-nv-row]");
    if (row) select(row.dataset.nvRow);
  });
  view.addEventListener("keydown", (event) => {
    const row = event.target.closest?.("[data-nv-row]");
    if (row && (event.key === "Enter" || event.key === " ") && event.target === row) {
      event.preventDefault();
      select(row.dataset.nvRow);
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && selectedId && tab !== "done") {
      event.preventDefault();
      act("complete", selectedId);
    }
  });

  const showSaved = () => {
    const saved = $("[data-nv-saved]");
    if (!saved) return;
    saved.hidden = false;
    clearTimeout(saveHintTimer);
    saveHintTimer = setTimeout(() => (saved.hidden = true), SAVE_HINT_MS);
  };
  view.addEventListener("input", (event) => {
    if (event.target.matches("[data-nv-search]")) {
      query = event.target.value.trim();
      selectedId = null;
      return render();
    }
    const field = event.target.matches("[data-nv-title]") ? "title" : event.target.matches("[data-nv-text]") ? "body" : null;
    if (!field || !selectedId || tab === "done") return;
    isTyping = true;
    store.update(selectedId, { [field]: event.target.value });
    const note = findSelected();
    if (note) {
      const title = $("[data-nv-edge-title]");
      const body = $("[data-nv-edge-body]");
      if (title) title.textContent = note.title.trim() || "Sin título";
      if (body) body.textContent = note.body.trim().slice(0, 90);
    }
    showSaved();
  });
  view.addEventListener("focusout", (event) => {
    if (event.target.matches?.("[data-nv-title], [data-nv-text]")) {
      store.flush();
      isTyping = false;
    }
  });
  // "/" jumps to the search, like the rest of the app's lists.
  document.addEventListener("keydown", (event) => {
    if (view.hidden || event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
    const active = document.activeElement;
    if (active && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return;
    event.preventDefault();
    $("[data-nv-search]").focus();
  });

  return {
    show: () => {
      isTyping = false;
      render();
    },
  };
};
