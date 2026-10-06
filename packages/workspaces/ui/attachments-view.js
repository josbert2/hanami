// Adjuntos: every file sent from the composer (dropped, pasted or picked), to look through and clear out. A grid
// grouped by day with a preview for images, filters by kind and age, and deletes that always ask first in a bar
// at the bottom, saying what goes and how much it weighs, because a deleted attachment does not come back.

const ICONS = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>',
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6"></path><path d="M20 4 10 14"></path><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"></path></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a1 1 0 0 1 1-1h10"></path></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path></svg>',
  file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"></path><path d="M14 3v5h5"></path></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>',
};
const FILTERS = [
  { id: "all", label: "Todos" },
  { id: "image", label: "Imágenes" },
  { id: "pdf", label: "PDF" },
  { id: "file", label: "Otros" },
  { id: "old", label: "Más de 30 días" },
];
const OLD_MS = 30 * 86_400_000;

const bytes = (size) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
};
const dayLabel = (at) => {
  const date = new Date(at);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const long = date.toLocaleDateString("es", { day: "numeric", month: "long" });
  if (date.toDateString() === today.toDateString()) return `Hoy, ${long}`;
  if (date.toDateString() === yesterday.toDateString()) return `Ayer, ${long}`;
  return date.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (letter) => letter.toUpperCase());
};
const time = (at) => new Date(at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const fileUrl = (item) => `/api/attachments/${encodeURIComponent(item.name)}/file`;

export const initAttachmentsView = ({ api, escapeHtml, notify }) => {
  const view = document.getElementById("attachments-view");
  if (!view) return { show: () => {} };
  let items = [];
  let filter = "all";
  let sort = "recent";
  let query = "";
  let selecting = false;
  const selected = new Set();
  let pending = null; // names waiting for the confirm bar
  let loaded = false;
  let loadError = "";

  view.innerHTML = `
    <header class="av-head">
      <div class="av-title"><h1>Adjuntos</h1><span class="av-count" data-av-count></span></div>
      <label class="av-search">${ICONS.search}<input data-av-search placeholder="Buscar por nombre" autocomplete="off" spellcheck="false"></label>
      <div class="av-seg" role="group" aria-label="Orden"><button type="button" data-av-sort="recent">Recientes</button><button type="button" data-av-sort="size">Más pesados</button></div>
      <button type="button" class="av-btn" data-av-select>Seleccionar</button>
    </header>
    <div class="av-chips" data-av-chips></div>
    <div class="av-body" data-av-body></div>
    <div class="av-confirm" data-av-confirm hidden></div>`;
  const $ = (selector) => view.querySelector(selector);

  const matches = (item) => {
    if (filter === "old" && Date.now() - item.at < OLD_MS) return false;
    if (["image", "pdf", "file"].includes(filter) && item.kind !== filter) return false;
    return !query || item.original.toLowerCase().includes(query.toLowerCase());
  };
  const visible = () => {
    const list = items.filter(matches);
    return sort === "size" ? [...list].sort((first, second) => second.size - first.size) : list;
  };
  const sizeOf = (names) => items.filter((item) => names.includes(item.name)).reduce((total, item) => total + item.size, 0);

  const renderHead = () => {
    const total = items.reduce((sum, item) => sum + item.size, 0);
    $("[data-av-count]").textContent = `${items.length} ${items.length === 1 ? "archivo" : "archivos"} · ${bytes(total)}`;
    for (const button of view.querySelectorAll("[data-av-sort]")) button.setAttribute("aria-pressed", String(button.dataset.avSort === sort));
    const select = $("[data-av-select]");
    select.textContent = selecting ? (selected.size ? `Borrar ${selected.size} · ${bytes(sizeOf([...selected]))}` : "Listo") : "Seleccionar";
    select.classList.toggle("is-danger", selecting && selected.size > 0);
    const counts = Object.fromEntries(FILTERS.map((entry) => [entry.id, 0]));
    for (const item of items) {
      counts.all += 1;
      counts[item.kind] += 1;
      if (Date.now() - item.at >= OLD_MS) counts.old += 1;
    }
    $("[data-av-chips]").innerHTML = FILTERS.map((entry) => `<button type="button" class="av-chip" data-av-filter="${entry.id}" aria-pressed="${entry.id === filter}">${entry.label}<span>${counts[entry.id]}</span></button>`).join("");
  };

  const card = (item) => {
    const isSelected = selected.has(item.name);
    const preview =
      item.kind === "image"
        ? `<img src="${fileUrl(item)}" alt="" loading="lazy" decoding="async">`
        : `<div class="av-file">${ICONS.file}<b>${escapeHtml(item.extension.toUpperCase() || "ARCHIVO")}</b></div>`;
    return `<article class="av-card${isSelected ? " is-selected" : ""}" data-av-item="${escapeHtml(item.name)}" title="${escapeHtml(item.original)}">
      <div class="av-preview">${preview}${selecting ? `<span class="av-check" aria-hidden="true">${isSelected ? ICONS.check : ""}</span>` : ""}</div>
      <div class="av-meta"><p class="av-name">${escapeHtml(item.original)}</p><p class="av-sub">${bytes(item.size)} · ${time(item.at)}${item.inDatabase === false ? ' · <span class="av-local">solo en disco</span>' : ""}</p></div>
      ${selecting ? "" : `<div class="av-actions"><button type="button" data-av-act="open" title="Abrir" aria-label="Abrir">${ICONS.open}</button><button type="button" data-av-act="copy" title="Copiar ruta" aria-label="Copiar ruta">${ICONS.copy}</button><button type="button" class="is-danger" data-av-act="delete" title="Borrar" aria-label="Borrar">${ICONS.trash}</button></div>`}
    </article>`;
  };

  const renderBody = () => {
    const body = $("[data-av-body]");
    if (!loaded) {
      body.innerHTML = `<div class="av-grid">${'<div class="av-card is-ghost"><div class="av-preview"></div><div class="av-meta"><p></p><p></p></div></div>'.repeat(8)}</div>`;
      return;
    }
    if (loadError) {
      body.innerHTML = `<div class="av-empty"><div class="av-empty-art"><span></span><span></span><span></span></div><p class="av-empty-title">No pude leer los adjuntos</p><p class="av-empty-text">${escapeHtml(loadError)}</p><button type="button" class="av-btn" data-av-retry>Reintentar</button></div>`;
      return;
    }
    const list = visible();
    if (!list.length) {
      const empty = items.length
        ? { title: "Nada coincide", text: "Prueba con otro nombre o con «Todos»." }
        : { title: "Todavía no hay adjuntos", text: "Lo que sueltes, pegues o adjuntes en el chat queda aquí, para revisarlo o borrarlo." };
      body.innerHTML = `<div class="av-empty"><div class="av-empty-art"><span></span><span></span><span></span></div><p class="av-empty-title">${empty.title}</p><p class="av-empty-text">${empty.text}</p></div>`;
      return;
    }
    if (sort === "size") {
      body.innerHTML = `<div class="av-grid">${list.map(card).join("")}</div>`;
      return;
    }
    const groups = new Map();
    for (const item of list) {
      const key = new Date(item.at).toDateString();
      if (!groups.has(key)) groups.set(key, { label: dayLabel(item.at), list: [] });
      groups.get(key).list.push(item);
    }
    body.innerHTML = [...groups.values()]
      .map((group) => `<div class="av-day"><span>${group.label}</span><span>${group.list.length} · ${bytes(group.list.reduce((sum, item) => sum + item.size, 0))}</span></div><div class="av-grid">${group.list.map(card).join("")}</div>`)
      .join("");
  };

  const renderConfirm = () => {
    const bar = $("[data-av-confirm]");
    if (!pending?.length) {
      bar.hidden = true;
      return;
    }
    const one = pending.length === 1 ? items.find((item) => item.name === pending[0]) : null;
    bar.innerHTML = `<p>${one ? `¿Borrar <b>${escapeHtml(one.original)}</b> (${bytes(one.size)})?` : `¿Borrar <b>${pending.length} adjuntos</b> (${bytes(sizeOf(pending))})?`} Se borra del disco y de la base de datos, y no se puede deshacer.</p><button type="button" class="av-btn" data-av-cancel>Cancelar</button><button type="button" class="av-btn is-danger" data-av-confirm-delete>Borrar</button>`;
    bar.hidden = false;
    requestAnimationFrame(() => bar.querySelector("[data-av-cancel]")?.focus());
  };

  const render = () => {
    if (view.hidden) return;
    renderHead();
    renderBody();
    renderConfirm();
  };

  const load = async () => {
    try {
      const list = await api("/attachments");
      if (!Array.isArray(list)) throw new Error(list?.error ?? "Respuesta inesperada");
      items = list;
      loadError = "";
    } catch (error) {
      items = [];
      // An old server without this route answers "Ruta desconocida": it shows up after Workspaces restarts.
      loadError = /desconocida|404/i.test(error.message) ? "El servidor todavía no tiene esta vista: aparece cuando Workspaces se reinicie." : error.message;
    }
    loaded = true;
    for (const name of [...selected]) if (!items.some((item) => item.name === name)) selected.delete(name);
    render();
  };

  const remove = async (names) => {
    let failed = 0;
    for (const name of names) {
      try {
        await api(`/attachments/${encodeURIComponent(name)}`, { method: "DELETE" });
      } catch {
        failed += 1;
      }
    }
    const freed = sizeOf(names);
    pending = null;
    selected.clear();
    selecting = false;
    await load();
    notify?.(
      failed
        ? { kind: "error", title: "No pude borrar todos", body: `${names.length - failed} borrados, ${failed} con error.` }
        : { kind: "info", title: names.length === 1 ? "Adjunto borrado" : `${names.length} adjuntos borrados`, body: `Liberaste ${bytes(freed)}.` },
    );
  };

  view.addEventListener("click", async (event) => {
    const chip = event.target.closest("[data-av-filter]");
    if (chip) {
      filter = chip.dataset.avFilter;
      return render();
    }
    const sortButton = event.target.closest("[data-av-sort]");
    if (sortButton) {
      sort = sortButton.dataset.avSort;
      return render();
    }
    if (event.target.closest("[data-av-select]")) {
      if (selecting && selected.size) {
        pending = [...selected];
        return renderConfirm();
      }
      selecting = !selecting;
      selected.clear();
      return render();
    }
    if (event.target.closest("[data-av-retry]")) {
      loaded = false;
      render();
      return load();
    }
    if (event.target.closest("[data-av-cancel]")) {
      pending = null;
      return renderConfirm();
    }
    if (event.target.closest("[data-av-confirm-delete]")) return remove(pending ?? []);
    const cardElement = event.target.closest("[data-av-item]");
    if (!cardElement) return;
    const item = items.find((candidate) => candidate.name === cardElement.dataset.avItem);
    if (!item) return;
    if (selecting) {
      if (selected.has(item.name)) selected.delete(item.name);
      else selected.add(item.name);
      return render();
    }
    const action = event.target.closest("[data-av-act]")?.dataset.avAct ?? "open";
    if (action === "open") window.open(fileUrl(item), "_blank", "noopener");
    else if (action === "copy") {
      try {
        await navigator.clipboard.writeText(item.path);
        notify?.({ kind: "info", title: "Ruta copiada", body: escapeHtml(item.path) });
      } catch {
        notify?.({ kind: "error", title: "No pude copiar", body: escapeHtml(item.path) });
      }
    } else if (action === "delete") {
      pending = [item.name];
      renderConfirm();
    }
  });
  view.addEventListener("input", (event) => {
    if (!event.target.matches("[data-av-search]")) return;
    query = event.target.value.trim();
    renderBody();
  });
  document.addEventListener("keydown", (event) => {
    if (view.hidden || event.key !== "Escape") return;
    if (pending) {
      pending = null;
      renderConfirm();
    } else if (selecting) {
      selecting = false;
      selected.clear();
      render();
    }
  });

  return {
    show: () => {
      render();
      void load();
    },
  };
};
