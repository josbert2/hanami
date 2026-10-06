// Notas del borde: EdgeNotes (~/edgenotes) dentro de Workspaces. Sticky notes anchored to the window edge in three
// states — collapsed (colored dashes in a dark capsule), fanned (tabs with their vertical label, opened by bringing
// the cursor to the edge) and expanded (the note open and editable). Same geometry and motion as the desktop app:
// hover and clicks are resolved against each tab's fixed slot, not the DOM, because the open card covers its
// neighbors. Notes live in localStorage ("lens-ws-notes"), which Workspaces mirrors to MySQL like every pref.

const NOTES_KEY = "lens-ws-notes";
const SETTINGS_KEY = "lens-ws-edgenotes";
const DEFAULTS = { enabled: false, side: "right", palette: "pastel", compact: false };
export const EDGE_PALETTES = {
  pastel: ["#BFDDF6", "#A9E6C6", "#DCD2F5", "#F5DE4E", "#F9C9DB", "#FBD8B4"],
  vivo: ["#7FC4F5", "#63D9A0", "#B79CF0", "#F5C518", "#F58BAE", "#F5A65B"],
  noche: ["#3D5A73", "#3B6B57", "#4E4470", "#6E6234", "#6E3F52", "#6E5238"],
};
const PROBE_W = 18; // how close to the edge the cursor must get to fan the deck
const PAD = 14; // slack around the deck that still counts as "on the notes"
const SAVE_DEBOUNCE = 250;

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const uid = () => Math.random().toString(36).slice(2, 10);
const SORT_KEY = "lens-ws-notes-sort";
const OLD_WELCOME_BODY = "Acerca el mouse al borde para abrir tus notas.\nClic derecho para fijar, cambiar el color o borrar.";
const WELCOME_BODY = "Acerca el mouse al borde para abrir tus notas.\nCon ✓ la marcas cumplida y pasa al historial (el reloj, junto al +).\nLas flechas ordenan por últimas editadas.\nClic derecho para fijar, cambiar el color o borrar.";
const DONE_KEY = "lens-ws-notes-done";
const SEEN_KEY = "lens-ws-notes-seen-v1";

export const EDGE_COLOR_NAMES = ["Azul", "Verde", "Violeta", "Amarillo", "Rosa", "Naranja"];

// onHistory: when Workspaces has the Notas view, the clock button on the deck opens it instead of the small modal.
export const initEdgeNotes = ({ onHistory = null } = {}) => {
  let settings = { ...DEFAULTS, ...read(SETTINGS_KEY, {}) };
  let notes = read(NOTES_KEY, []);
  // "manual" keeps the order you dragged; "recent" puts the last edited first. Pinned stay on top either way.
  let sortMode = read(SORT_KEY, "manual");
  // New = created or changed somewhere and not opened yet. The first time this runs, the notes you already had
  // count as seen, so they don't all light up.
  if (!read(SEEN_KEY, false)) {
    for (const note of notes) note.seenAt ??= note.updatedAt ?? Date.now();
    write(NOTES_KEY, notes);
    write(SEEN_KEY, true);
  }
  // Fulfilled notes leave the deck and land here, newest first, with when they were done.
  let done = read(DONE_KEY, []);
  // The welcome note you never edited gets the current tips (✓, history, sort); an edited one is left alone.
  for (const note of notes) {
    if (note.body === OLD_WELCOME_BODY) {
      note.body = WELCOME_BODY;
      write(NOTES_KEY, notes);
    }
  }
  const isNew = (note) => !note.seenAt || (note.updatedAt ?? 0) > note.seenAt + 1000;
  let state = "collapsed";
  let openId = null;
  let hovered = null;
  let noteEls = [];
  let scroll = 0;
  let lastCursorY = 0;
  let drag = null;
  let staggerTimer = 0;
  let saveTimer = 0;
  let toastTimer = 0;
  let undoAction = null;

  const rail = document.createElement("div");
  rail.id = "en-rail";
  rail.className = "collapsed";
  rail.innerHTML = '<div class="en-notes"></div><div class="en-tools"><button type="button" class="en-sort" aria-pressed="false"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4"></path><path d="M14 6h7M14 12h5M14 18h3"></path></svg></button><button type="button" class="en-history" title="Historial de notas" aria-label="Historial de notas"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l3 2"></path></svg></button><button type="button" class="en-add" title="Nueva nota" aria-label="Nueva nota">+</button></div>';
  const list = rail.querySelector(".en-notes");
  const addBtn = rail.querySelector(".en-add");
  const sortBtn = rail.querySelector(".en-sort");
  const paintSortButton = () => {
    const recent = sortMode === "recent";
    sortBtn.setAttribute("aria-pressed", String(recent));
    sortBtn.title = recent ? "Ordenadas por últimas editadas · clic para orden manual" : "Orden manual · clic para ver las últimas editadas primero";
    sortBtn.setAttribute("aria-label", sortBtn.title);
  };
  paintSortButton();
  const ctx = Object.assign(document.createElement("div"), { className: "en-ctx", hidden: true });
  const toastEl = Object.assign(document.createElement("div"), { className: "en-toast", hidden: true });
  toastEl.innerHTML = '<span></span><button type="button">Deshacer</button>';
  document.body.append(rail, ctx, toastEl);

  const cssVars = () => {
    const styles = getComputedStyle(rail);
    const px = (name) => parseFloat(styles.getPropertyValue(name)) || 0;
    return { tabW: px("--tab-w"), tabH: px("--tab-h"), gap: px("--gap"), cardH: px("--card-h") };
  };
  let CSS = { tabW: 34, tabH: 92, gap: 4, cardH: 210 };
  const leftSide = () => settings.side === "left";
  const colorOf = (note) => EDGE_PALETTES[settings.palette]?.[note.color] ?? EDGE_PALETTES.pastel[0];
  const label = (note) => note.title.trim() || "sin título";

  // Pinned first, then the manual order or the last edited first.
  const byMode = (group) => (sortMode === "recent" ? [...group].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)) : group);
  const sorted = () => [...byMode(notes.filter((note) => note.pinned)), ...byMode(notes.filter((note) => !note.pinned))];
  // Whoever shows the notes elsewhere (the Notas view) hears every change, from the deck or from itself.
  const listeners = new Set();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const persist = () => {
    write(NOTES_KEY, notes);
    emit();
  };
  const saveDone = () => {
    write(DONE_KEY, done);
    emit();
  };
  const schedulePersist = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, SAVE_DEBOUNCE);
  };
  const flush = () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    persist();
  };

  const deckPosition = (index, total) => {
    const middle = (total - 1) / 2;
    return middle === 0 ? 0 : (index - middle) / middle;
  };
  // Dock effect (like macOS): every tab sticks out by how close it is to the cursor, smoothly (a bell curve over
  // the distance), and leans a little toward it. The one under the cursor opens as the card.
  const DOCK_MAX_PX = 30;
  const DOCK_SPREAD = 1.7; // in tab pitches
  const setHoverAnchor = (index, cursorY = lastCursorY) => {
    const box = list.getBoundingClientRect();
    const pitch = CSS.tabH + CSS.gap;
    const isTracking = index !== null || state === "fanned";
    noteEls.forEach((element, position) => {
      const center = box.top + position * pitch + CSS.tabH / 2;
      const distance = Math.abs(cursorY - center) / pitch;
      const pull = isTracking ? Math.max(-6, Math.min(6, (cursorY - center) * 0.05 * Math.exp(-distance))) : 0;
      const magnify = isTracking && position !== index ? DOCK_MAX_PX * Math.exp(-((distance / DOCK_SPREAD) ** 2)) : 0;
      element.style.setProperty("--rel", index === null ? "0" : String(position - index));
      element.style.setProperty("--mag", `${magnify.toFixed(1)}px`);
      element.style.setProperty("--pull", `${pull.toFixed(1)}px`);
      element.classList.toggle("hovered", position === index);
    });
  };

  const fannedDeckHeight = () => (notes.length ? notes.length * CSS.tabH + (notes.length - 1) * CSS.gap : 0);
  const maxScroll = () => Math.max(0, fannedDeckHeight() - (window.innerHeight - 24));
  const applyScroll = () => {
    const max = maxScroll();
    scroll = Math.min(0, Math.max(-max, scroll));
    rail.classList.toggle("tall", max > 0);
    rail.style.setProperty("--scroll", `${scroll}px`);
  };

  const noteUnderCursor = (x, y) => {
    const box = list.getBoundingClientRect();
    const pitch = CSS.tabH + CSS.gap;
    const outside = leftSide() ? x > CSS.tabW + 10 : x < window.innerWidth - CSS.tabW - 10;
    if (outside && hovered !== null) {
      const center = box.top + hovered * pitch + CSS.tabH / 2;
      if (Math.abs(y - center) <= CSS.cardH / 2) return hovered;
    }
    const index = Math.floor((y - box.top) / pitch);
    if (index < 0 || index >= noteEls.length) return null;
    return y - box.top - index * pitch <= CSS.tabH ? index : null;
  };

  // The live region: the deck plus whatever sticks out of it (the open card, the menu, the toast).
  const liveRect = () => {
    const box = rail.getBoundingClientRect();
    let [x0, y0, x1, y1] = [box.left, box.top, box.right, box.bottom];
    for (const element of [...noteEls, ...(ctx.hidden ? [] : [ctx]), ...(toastEl.hidden ? [] : [toastEl])]) {
      const rect = element.getBoundingClientRect();
      x0 = Math.min(x0, rect.left);
      y0 = Math.min(y0, rect.top);
      x1 = Math.max(x1, rect.right);
      y1 = Math.max(y1, rect.bottom);
    }
    return { x0: x0 - PAD, y0: y0 - PAD, x1: x1 + PAD, y1: y1 + PAD };
  };
  const insideLive = (x, y) => {
    const rect = liveRect();
    return x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1;
  };
  const nearEdge = (x, y) => {
    const box = rail.getBoundingClientRect();
    const atEdge = leftSide() ? x <= PROBE_W : x >= window.innerWidth - PROBE_W;
    return atEdge && y >= box.top - 60 && y <= box.bottom + 60;
  };

  const pulseStagger = () => {
    rail.classList.add("staggered");
    clearTimeout(staggerTimer);
    staggerTimer = setTimeout(() => rail.classList.remove("staggered"), notes.length * 45 + 450);
  };
  const setState = (next) => {
    if (state === next) return;
    const fanning = state === "collapsed" || next === "collapsed";
    state = next;
    rail.classList.remove("collapsed", "fanned", "expanded");
    rail.classList.add(next);
    if (fanning) pulseStagger();
    applyScroll();
  };

  const render = () => {
    const ordered = sorted();
    rail.style.setProperty("--count", String(ordered.length));
    list.textContent = "";
    ordered.forEach((note, index) => {
      const element = document.createElement("div");
      element.className = `en-note${note.id === openId ? " open" : ""}${note.pinned ? " pinned" : ""}${isNew(note) ? " is-new" : ""}${note.status === "working" ? " is-working" : ""}`;
      element.dataset.id = note.id;
      element.style.setProperty("--i", String(index));
      element.style.setProperty("--pos", String(deckPosition(index, ordered.length)));
      element.style.setProperty("--color", colorOf(note));
      const band = document.createElement("div");
      band.className = "en-band";
      const bandText = document.createElement("span");
      bandText.textContent = label(note);
      band.append(bandText);
      const content = document.createElement("div");
      content.className = "en-content";
      const title = Object.assign(document.createElement("input"), { className: "en-title", placeholder: "Título", value: note.title });
      const body = Object.assign(document.createElement("textarea"), { className: "en-body", placeholder: "Escribe…", value: note.body, spellcheck: false });
      const onEdit = () => {
        note.title = title.value;
        note.body = body.value;
        note.updatedAt = Date.now();
        note.seenAt = note.updatedAt; // your own edits never mark it as new
        bandText.textContent = label(note);
        schedulePersist();
      };
      title.addEventListener("input", onEdit);
      body.addEventListener("input", onEdit);
      const doneBtn = Object.assign(document.createElement("button"), { type: "button", className: "en-done", title: "Marcar cumplida", ariaLabel: "Marcar cumplida" });
      doneBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>';
      // Handled on mousedown, before the deck reads it as a drag or an open.
      doneBtn.addEventListener("mousedown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        completeNote(note);
      });
      content.append(title, body, doneBtn);
      element.append(band, content);
      list.append(element);
    });
    noteEls = [...list.querySelectorAll(".en-note")];
    applyScroll();
  };
  const orderedNotes = () => sorted();

  // FLIP: remember where each note was, reorder, and let each glide from its old place.
  const reorderAnimated = (mutate) => {
    const before = new Map(noteEls.map((element) => [element.dataset.id, element.getBoundingClientRect().top]));
    mutate();
    for (const element of noteEls) {
      const previous = before.get(element.dataset.id);
      if (previous === undefined) continue;
      const delta = previous - element.getBoundingClientRect().top;
      if (Math.abs(delta) < 1) continue;
      element.style.transition = "none";
      element.style.transform = `translateY(${delta}px)`;
      requestAnimationFrame(() => {
        element.style.transition = "";
        element.style.transform = "";
      });
    }
  };

  const toast = (text, undo) => {
    toastEl.querySelector("span").textContent = text;
    undoAction = undo;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 10000);
  };
  const hideToast = () => {
    clearTimeout(toastTimer);
    undoAction = null;
    toastEl.classList.remove("show");
    setTimeout(() => {
      if (!undoAction) toastEl.hidden = true;
    }, 200);
  };
  toastEl.querySelector("button").addEventListener("click", () => {
    const action = undoAction;
    hideToast();
    action?.();
  });

  const applyOpenClass = () => {
    for (const element of noteEls) element.classList.toggle("open", element.dataset.id === openId);
  };
  const open = (id, focus = "body") => {
    openId = id;
    const opened = notes.find((note) => note.id === id);
    if (opened && isNew(opened)) {
      opened.seenAt = Date.now();
      persist();
      list.querySelector(`.en-note[data-id="${id}"]`)?.classList.remove("is-new");
    }
    applyOpenClass();
    setState("expanded");
    requestAnimationFrame(() => list.querySelector(`.en-note[data-id="${id}"] .en-${focus}`)?.focus());
  };
  const collapse = () => {
    flush();
    closeCtx();
    openId = null;
    hovered = null;
    setHoverAnchor(null);
    applyOpenClass();
    setState("collapsed");
  };
  const addNote = () => {
    const note = { id: uid(), title: "", body: "", color: notes.length % 6, pinned: false, createdAt: Date.now(), updatedAt: Date.now(), seenAt: Date.now() };
    notes.push(note);
    persist();
    render();
    open(note.id, "title");
  };
  const deleteNote = (note) => {
    const index = notes.indexOf(note);
    notes = notes.filter((candidate) => candidate !== note);
    persist();
    openId = null;
    hovered = null;
    setHoverAnchor(null);
    render();
    setState("collapsed");
    toast(`${note.title.trim() || "La nota"} eliminada`, () => {
      notes.splice(Math.max(0, index), 0, note);
      persist();
      render();
    });
  };
  const completeNote = (note) => {
    flush();
    const index = notes.indexOf(note);
    notes = notes.filter((candidate) => candidate !== note);
    const record = { ...note, completedAt: Date.now() };
    done = [record, ...done];
    persist();
    saveDone();
    openId = null;
    hovered = null;
    setHoverAnchor(null);
    render();
    setState("collapsed");
    toast(`${note.title.trim() || "La nota"} cumplida`, () => {
      done = done.filter((entry) => entry !== record);
      saveDone();
      notes.splice(Math.max(0, index), 0, note);
      persist();
      render();
    });
  };
  const restoreNote = (record) => {
    done = done.filter((entry) => entry !== record);
    saveDone();
    const { completedAt, ...note } = record;
    void completedAt;
    notes.push({ ...note, updatedAt: Date.now(), seenAt: Date.now() });
    persist();
    render();
  };

  // History: every note you have (with when it was created) and the fulfilled ones (with when they were done).
  const historyPanel = Object.assign(document.createElement("div"), { className: "en-history-panel", hidden: true });
  document.body.append(historyPanel);
  const when = (at) => (at ? new Date(at).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const excerpt = (note) => (note.title.trim() || note.body.trim().split("\n")[0] || "Sin título").slice(0, 80);
  const renderHistory = () => {
    const active = [...notes].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    historyPanel.innerHTML = `<div class="en-history-card" role="dialog" aria-label="Historial de notas">
      <header><strong>Historial de notas</strong><button type="button" class="en-history-close" aria-label="Cerrar">×</button></header>
      <section><h4>Activas <em>${active.length}</em></h4>${
        active.length ? `<ul>${active.map((note) => `<li><i style="background:${colorOf(note)}"></i><div><b></b><small>Creada ${when(note.createdAt)}</small></div></li>`).join("")}</ul>` : '<p class="en-history-empty">No tienes notas activas.</p>'
      }</section>
      <section><h4>Cumplidas <em>${done.length}</em></h4>${
        done.length ? `<ul>${done.map((entry, index) => `<li class="is-done"><i style="background:${colorOf(entry)}"></i><div><b></b><small>Creada ${when(entry.createdAt)} · cumplida ${when(entry.completedAt)}</small></div><button type="button" data-restore="${index}">Restaurar</button><button type="button" data-forget="${index}" class="is-danger">Borrar</button></li>`).join("")}</ul>` : '<p class="en-history-empty">Todavía no marcaste ninguna como cumplida.</p>'
      }</section>
    </div>`;
    // Titles go in as text, never as HTML.
    const titles = historyPanel.querySelectorAll("li b");
    [...active, ...done].forEach((note, index) => {
      if (titles[index]) titles[index].textContent = excerpt(note);
    });
  };
  const openHistory = () => {
    renderHistory();
    historyPanel.hidden = false;
    requestAnimationFrame(() => historyPanel.classList.add("show"));
  };
  const closeHistory = () => {
    historyPanel.classList.remove("show");
    setTimeout(() => (historyPanel.hidden = true), 180);
  };
  historyPanel.addEventListener("click", (event) => {
    if (event.target === historyPanel || event.target.closest(".en-history-close")) return closeHistory();
    const restore = event.target.closest("[data-restore]");
    if (restore) {
      restoreNote(done[Number(restore.dataset.restore)]);
      return renderHistory();
    }
    const forget = event.target.closest("[data-forget]");
    if (forget) {
      done = done.filter((_, index) => index !== Number(forget.dataset.forget));
      saveDone();
      renderHistory();
    }
  });
  document.addEventListener("keydown", (event) => event.key === "Escape" && !historyPanel.hidden && closeHistory());

  const togglePin = (note) => {
    reorderAnimated(() => {
      note.pinned = !note.pinned;
      persist();
      render();
      applyOpenClass();
    });
    toast(note.pinned ? "Nota fijada" : "Nota soltada", () => togglePin(note));
  };
  const cycleColor = (note) => {
    note.color = (note.color + 1) % 6;
    persist();
    list.querySelector(`.en-note[data-id="${note.id}"]`)?.style.setProperty("--color", colorOf(note));
  };

  addBtn.addEventListener("mousedown", (event) => {
    event.preventDefault();
    addNote();
  });
  rail.querySelector(".en-history").addEventListener("mousedown", (event) => {
    event.preventDefault();
    if (onHistory) {
      collapse();
      onHistory();
    } else openHistory();
  });
  sortBtn.addEventListener("mousedown", (event) => {
    event.preventDefault();
    reorderAnimated(() => {
      sortMode = sortMode === "recent" ? "manual" : "recent";
      write(SORT_KEY, sortMode);
      paintSortButton();
      render();
    });
  });

  // Context menu: right click on a tab to manage it without opening it.
  const closeCtx = () => {
    ctx.hidden = true;
    ctx.textContent = "";
  };
  const item = (text, onClick, { danger = false } = {}) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `en-ctx-item${danger ? " danger" : ""}`;
    button.textContent = text;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return button;
  };
  const separator = () => Object.assign(document.createElement("div"), { className: "en-ctx-sep" });
  const openCtxFor = (note) => {
    ctx.textContent = "";
    ctx.append(item("Editar", () => (closeCtx(), open(note.id))));
    ctx.append(item(note.pinned ? "Soltar" : "Fijar arriba", () => (closeCtx(), togglePin(note))));
    const colors = document.createElement("div");
    colors.className = "en-ctx-colors";
    EDGE_PALETTES[settings.palette].forEach((color, index) => {
      const swatch = document.createElement("button");
      swatch.type = "button";
      swatch.style.background = color;
      swatch.setAttribute("aria-label", `Color ${index + 1}`);
      swatch.setAttribute("aria-pressed", String(note.color === index));
      swatch.addEventListener("click", (event) => {
        event.stopPropagation();
        note.color = index;
        persist();
        render();
        closeCtx();
      });
      colors.append(swatch);
    });
    ctx.append(colors, separator(), item("Marcar cumplida", () => (closeCtx(), completeNote(note))), item("Eliminar", () => (closeCtx(), deleteNote(note)), { danger: true }));
  };

  // ── Pointer: the deck fans when the cursor reaches the edge and folds when it leaves the live region. ──
  document.addEventListener("mousemove", (event) => {
    if (!settings.enabled || drag) return;
    lastCursorY = event.clientY;
    if (state === "collapsed") {
      if (nearEdge(event.clientX, event.clientY)) setState("fanned");
      return;
    }
    if (state === "fanned" && !insideLive(event.clientX, event.clientY)) {
      hovered = null;
      setHoverAnchor(null);
      setState("collapsed");
      return;
    }
    const next = noteUnderCursor(event.clientX, event.clientY);
    if (next !== hovered || (next !== null && state === "fanned")) {
      hovered = next;
      setHoverAnchor(next, event.clientY);
    }
  });
  document.addEventListener("mousemove", (event) => {
    if (!drag) return;
    if (!drag.moved && Math.abs(event.clientY - drag.startY) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      noteEls[drag.from]?.classList.add("dragging");
    }
    const target = noteUnderCursor(event.clientX, event.clientY);
    if (target === null || target === drag.from) return;
    const ordered = orderedNotes();
    // Reordering only within the same pin group keeps "pinned first" true.
    if (ordered[target].pinned !== ordered[drag.from].pinned) return;
    const [moved] = ordered.splice(drag.from, 1);
    ordered.splice(target, 0, moved);
    notes = ordered;
    if (sortMode !== "manual") {
      sortMode = "manual";
      write(SORT_KEY, sortMode);
      paintSortButton();
    }
    drag.from = target;
    hovered = target;
    render();
    setHoverAnchor(target);
  });
  document.addEventListener("mousedown", (event) => {
    if (!settings.enabled) return;
    if (!ctx.hidden && !event.target.closest(".en-ctx")) closeCtx();
    if (event.target.closest(".en-ctx, .en-toast, .en-add, .en-sort, .en-history, .en-history-panel")) return;
    if (state === "expanded" && !insideLive(event.clientX, event.clientY)) return collapse();
    if (state === "collapsed" || hovered === null || event.button !== 0) return;
    const note = orderedNotes()[hovered];
    if (!note || note.id === openId) return;
    event.preventDefault();
    drag = { from: hovered, startY: event.clientY, moved: false };
  });
  document.addEventListener("mouseup", () => {
    if (!drag) return;
    const { from, moved } = drag;
    drag = null;
    if (moved) {
      noteEls[from]?.classList.remove("dragging");
      persist();
      return;
    }
    const note = orderedNotes()[from];
    if (note && note.id !== openId) open(note.id);
  });
  document.addEventListener("contextmenu", (event) => {
    if (!settings.enabled || state === "collapsed" || hovered === null || !insideLive(event.clientX, event.clientY)) return;
    const note = orderedNotes()[hovered];
    if (!note) return;
    event.preventDefault();
    ctx.hidden = false;
    openCtxFor(note);
    const width = 200;
    const height = 190;
    ctx.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8))}px`;
    ctx.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8))}px`;
  });
  rail.addEventListener("wheel", (event) => {
    if (state === "collapsed" || maxScroll() === 0) return;
    event.preventDefault();
    scroll -= event.deltaY;
    applyScroll();
    const next = noteUnderCursor(leftSide() ? 1 : window.innerWidth - 1, lastCursorY);
    if (next !== hovered) {
      hovered = next;
      setHoverAnchor(next);
    }
  }, { passive: false });
  document.addEventListener("keydown", (event) => {
    if (!settings.enabled) return;
    if (event.key === "Escape" && !ctx.hidden) return closeCtx();
    if (event.key === "Escape" && state === "expanded") {
      event.preventDefault();
      event.stopPropagation();
      return collapse();
    }
    const note = notes.find((candidate) => candidate.id === openId);
    if (!note || !event.ctrlKey) return;
    if (event.key === "p") {
      event.preventDefault();
      togglePin(note);
    } else if (event.key === ".") {
      event.preventDefault();
      cycleColor(note);
    } else if (event.key === "Backspace" && event.target.closest?.(".en-note")) {
      event.preventDefault();
      deleteNote(note);
    }
  }, { capture: true });
  window.addEventListener("blur", () => state === "expanded" && collapse());
  window.addEventListener("resize", applyScroll);
  window.addEventListener("dragstart", (event) => event.target.closest?.("#en-rail") && event.preventDefault());

  // Another tab (or the MySQL restore) changed the notes: reload unless one is being edited.
  window.addEventListener("storage", (event) => {
    if (event.key === NOTES_KEY && state !== "expanded") {
      notes = read(NOTES_KEY, []);
      render();
      emit();
    }
    if (event.key === DONE_KEY) {
      done = read(DONE_KEY, []);
      emit();
    }
    if (event.key === SETTINGS_KEY) applySettings({ ...DEFAULTS, ...read(SETTINGS_KEY, {}) });
  });

  const applySettings = (next) => {
    settings = next;
    rail.hidden = !settings.enabled;
    rail.dataset.side = settings.side;
    rail.dataset.compact = settings.compact ? "1" : "0";
    ctx.dataset.side = toastEl.dataset.side = settings.side;
    if (!settings.enabled) collapse();
    CSS = cssVars();
    render();
    renderSettings();
  };
  const save = (changes) => {
    const next = { ...settings, ...changes };
    write(SETTINGS_KEY, next);
    applySettings(next);
  };

  // Settings card (Ajustes → General → Notas del borde).
  const renderSettings = () => {
    const card = document.getElementById("edgenotes-settings");
    if (!card) return;
    document.getElementById("en-enabled").setAttribute("aria-checked", String(settings.enabled));
    document.getElementById("en-compact").setAttribute("aria-checked", String(settings.compact));
    for (const option of card.querySelectorAll("[data-en-side]")) option.setAttribute("aria-checked", String(option.dataset.enSide === settings.side));
    for (const option of card.querySelectorAll("[data-en-palette]")) option.setAttribute("aria-checked", String(option.dataset.enPalette === settings.palette));
    const count = document.getElementById("en-count");
    if (count) count.textContent = notes.length === 1 ? "1 nota" : `${notes.length} notas`;
  };
  const card = document.getElementById("edgenotes-settings");
  if (card) {
    document.getElementById("en-palettes").innerHTML = Object.entries(EDGE_PALETTES)
      .map(([id, colors]) => `<button type="button" role="radio" class="en-palette-option" data-en-palette="${id}" aria-checked="false"><span>${colors.map((color) => `<i style="background: ${color}"></i>`).join("")}</span>${id[0].toUpperCase()}${id.slice(1)}</button>`)
      .join("");
    card.addEventListener("click", (event) => {
      if (event.target.closest("#en-enabled")) return save({ enabled: !settings.enabled });
      if (event.target.closest("#en-compact")) return save({ compact: !settings.compact });
      const side = event.target.closest("[data-en-side]");
      if (side) return save({ side: side.dataset.enSide });
      const palette = event.target.closest("[data-en-palette]");
      if (palette) return save({ palette: palette.dataset.enPalette });
      if (event.target.closest("#en-new")) {
        if (!settings.enabled) save({ enabled: true });
        setTimeout(addNote, 60);
      }
    });
  }

  // First run with the feature on: leave one note ready, closed.
  if (!notes.length) {
    notes = [{ id: uid(), title: "Bienvenida", body: WELCOME_BODY, color: 0, pinned: false, createdAt: Date.now(), updatedAt: Date.now() }];
    persist();
  }
  applySettings(settings);

  // The same notes for the Notas view: it reads and edits through here, so the deck and the view never disagree.
  const byId = (id) => notes.find((note) => note.id === id);
  const store = {
    notes: () => sorted(),
    done: () => done,
    colors: () => EDGE_PALETTES[settings.palette] ?? EDGE_PALETTES.pastel,
    colorOf,
    isNew,
    sortMode: () => sortMode,
    setSortMode: (mode) => {
      sortMode = mode === "recent" ? "recent" : "manual";
      write(SORT_KEY, sortMode);
      paintSortButton();
      render();
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    create: () => {
      const note = { id: uid(), title: "", body: "", color: notes.length % 6, pinned: false, createdAt: Date.now(), updatedAt: Date.now(), seenAt: Date.now() };
      notes.push(note);
      persist();
      render();
      return note;
    },
    update: (id, changes) => {
      const note = byId(id);
      if (!note) return;
      Object.assign(note, changes, { updatedAt: Date.now(), seenAt: Date.now() });
      schedulePersist();
      render();
    },
    markSeen: (id) => {
      const note = byId(id);
      if (!note || !isNew(note)) return;
      note.seenAt = Date.now();
      persist();
      render();
    },
    togglePin: (id) => byId(id) && togglePin(byId(id)),
    complete: (id) => byId(id) && completeNote(byId(id)),
    remove: (id) => byId(id) && deleteNote(byId(id)),
    restore: (record) => restoreNote(record),
    forget: (record) => {
      done = done.filter((entry) => entry !== record);
      saveDone();
    },
    flush,
  };
  return { addNote, setEnabled: (enabled) => save({ enabled }), store };
};
