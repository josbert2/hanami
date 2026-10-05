// Pestañas guardadas (variante 3): categories on the side, one box that searches or saves the URLs you paste, and
// each tab with its favicon, title, link and what Claude says it is for. Opening one reopens it in a new tab.
const CATEGORY_COLORS = ["#3b9eff", "#a78bfa", "#f5a524", "#f472b6", "#3dd68c", "#22d3ee", "#ff8d97", "#c6f432", "#ededed"];
const URL_PATTERN = /https?:\/\/\S+/g;
const OPEN_ICON = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"></path></svg>';
const TRASH_ICON = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path></svg>';
const SPARK_ICON = '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"></path></svg>';

export const initTabsView = ({ api, notify, escapeHtml }) => {
  const view = document.getElementById("tabs-view");
  if (!view) return { load: () => {} };
  let tabs = [];
  let categories = [];
  let filter = { category: null, tag: null, query: "" };

  const colorOf = (category) => {
    const known = [...new Set([...categories, ...tabs.map((tab) => tab.category).filter(Boolean)])];
    return CATEGORY_COLORS[Math.max(0, known.indexOf(category)) % CATEGORY_COLORS.length];
  };
  const matches = (tab) => {
    if (filter.category && tab.category !== filter.category) return false;
    if (filter.tag && !(tab.tags ?? []).includes(filter.tag)) return false;
    if (!filter.query) return true;
    const haystack = [tab.title, tab.url, tab.description, tab.purpose, tab.category, ...(tab.tags ?? [])].join(" ").toLowerCase();
    return filter.query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
  };
  const countBy = (pick) => {
    const counts = new Map();
    for (const tab of tabs) for (const value of [pick(tab)].flat().filter(Boolean)) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts.entries()].sort((first, second) => second[1] - first[1]);
  };

  const cardHtml = (tab) => {
    const isBusy = tab.state === "leyendo" || tab.state === "pensando";
    const favicon = tab.favicon ? `<img src="${escapeHtml(tab.favicon)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
    const categoryOptions = [...new Set([...categories, ...tabs.map((candidate) => candidate.category).filter(Boolean)])]
      .map((category) => `<option value="${escapeHtml(category)}"${category === tab.category ? " selected" : ""}>${escapeHtml(category)}</option>`)
      .join("");
    return `<article class="tab-card${isBusy ? " is-busy" : ""}" data-tab="${escapeHtml(tab.id)}">
      <span class="tab-fav" style="--cat: ${colorOf(tab.category)}">${favicon}<b>${escapeHtml((tab.title || tab.url).trim()[0]?.toUpperCase() ?? "?")}</b></span>
      <div class="tab-body">
        <a class="tab-title" href="${escapeHtml(tab.url)}" target="_blank" rel="noopener" data-tab-open>${escapeHtml(tab.title || tab.url)}</a>
        <span class="tab-url">${escapeHtml(tab.url.replace(/^https?:\/\/(www\.)?/, ""))}</span>
        ${tab.description ? `<p class="tab-desc">${escapeHtml(tab.description)}</p>` : ""}
        ${isBusy ? `<p class="tab-why is-busy">${SPARK_ICON}<span>${tab.state === "leyendo" ? "Leyendo la página…" : "Pensando para qué la guardaste…"}</span></p>` : tab.purpose ? `<p class="tab-why">${SPARK_ICON}<span>${escapeHtml(tab.purpose)}</span></p>` : ""}
        <div class="tab-tags">
          ${tab.category ? `<label class="tab-cat" style="--cat: ${colorOf(tab.category)}"><i></i><select data-tab-category aria-label="Categoría">${categoryOptions}</select></label>` : ""}
          ${(tab.tags ?? []).map((tag) => `<button type="button" class="tab-tag" data-tab-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`).join("")}
        </div>
      </div>
      <div class="tab-actions">
        <a class="tab-action" href="${escapeHtml(tab.url)}" target="_blank" rel="noopener" title="Abrir" aria-label="Abrir">${OPEN_ICON}</a>
        <button type="button" class="tab-action" data-tab-delete title="Quitar" aria-label="Quitar">${TRASH_ICON}</button>
      </div>
    </article>`;
  };

  const render = () => {
    const visible = tabs.filter(matches);
    const categoryRows = countBy((tab) => tab.category);
    const tagRows = countBy((tab) => tab.tags ?? []).slice(0, 12);
    view.querySelector(".tabs-side").innerHTML = `
      <span class="tabs-side-head">Pestañas</span>
      <button type="button" class="tabs-side-item" data-tabs-category="" aria-current="${!filter.category && !filter.tag}">Todas<em>${tabs.length}</em></button>
      ${categoryRows.map(([category, count]) => `<button type="button" class="tabs-side-item" data-tabs-category="${escapeHtml(category)}" aria-current="${filter.category === category}"><i style="background: ${colorOf(category)}"></i>${escapeHtml(category)}<em>${count}</em></button>`).join("")}
      ${tagRows.length ? `<span class="tabs-side-head">Etiquetas</span>${tagRows.map(([tag, count]) => `<button type="button" class="tabs-side-item" data-tabs-tag="${escapeHtml(tag)}" aria-current="${filter.tag === tag}">${escapeHtml(tag)}<em>${count}</em></button>`).join("")}` : ""}`;
    view.querySelector(".tabs-list").innerHTML = visible.length
      ? visible.map(cardHtml).join("")
      : tabs.length
        ? `<p class="tabs-none">Nada coincide con «${escapeHtml(filter.query || filter.tag || filter.category || "")}».</p>`
        : `<div class="tabs-empty">
            <article class="tab-card is-ghost"><span class="tab-fav"></span><div class="tab-body"><span class="ghost-line" style="width: 46%"></span><span class="ghost-line" style="width: 70%"></span></div></article>
            <article class="tab-card is-ghost"><span class="tab-fav"></span><div class="tab-body"><span class="ghost-line" style="width: 38%"></span><span class="ghost-line" style="width: 60%"></span></div></article>
            <p class="tabs-empty-hint">Pega arriba el link de una pestaña que tengas abierta, o varias de una, y ciérralas en Chrome: quedan acá con para qué las guardaste.</p>
          </div>`;
  };

  const load = async () => {
    const data = await api("/tabs").catch(() => null);
    if (!data) return;
    tabs = data.tabs;
    categories = data.categories ?? [];
    render();
  };

  const save = async (text) => {
    const urls = text.match(URL_PATTERN) ?? [];
    if (!urls.length) return false;
    const result = await api("/tabs", { method: "POST", body: { urls } }).catch((error) => ({ error: error.message }));
    if (result.error) {
      notify({ kind: "error", title: "No pude guardar", body: result.error });
      return true;
    }
    const saved = result.created.length;
    notify({ kind: "info", title: saved ? (saved === 1 ? "Pestaña guardada" : `${saved} pestañas guardadas`) : "Ya estaban guardadas", body: saved ? "La IA le pone para qué es y su categoría en unos segundos." : "" });
    await load();
    return true;
  };

  const search = view.querySelector("[data-tabs-input]");
  search.addEventListener("input", () => {
    filter.query = URL_PATTERN.test(search.value) ? "" : search.value.trim();
    URL_PATTERN.lastIndex = 0;
    render();
  });
  search.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (await save(search.value)) {
      search.value = "";
      filter.query = "";
      render();
    }
  });
  search.addEventListener("paste", (event) => {
    const text = event.clipboardData?.getData("text") ?? "";
    if (!(text.match(URL_PATTERN) ?? []).length) return;
    event.preventDefault();
    void save(text);
  });
  view.querySelector("[data-tabs-many]").addEventListener("click", () => {
    const box = view.querySelector(".tabs-many");
    box.hidden = !box.hidden;
    if (!box.hidden) box.querySelector("textarea").focus();
  });
  view.querySelector("[data-tabs-many-save]").addEventListener("click", async () => {
    const area = view.querySelector(".tabs-many textarea");
    if (await save(area.value)) {
      area.value = "";
      view.querySelector(".tabs-many").hidden = true;
    }
  });

  view.addEventListener("click", async (event) => {
    const category = event.target.closest("[data-tabs-category]");
    if (category) {
      filter = { ...filter, category: category.dataset.tabsCategory || null, tag: null };
      return render();
    }
    const tag = event.target.closest("[data-tabs-tag], [data-tab-tag]");
    if (tag) {
      const value = tag.dataset.tabsTag ?? tag.dataset.tabTag;
      filter = { ...filter, tag: filter.tag === value ? null : value, category: null };
      return render();
    }
    const remove = event.target.closest("[data-tab-delete]");
    if (remove) {
      const id = remove.closest("[data-tab]").dataset.tab;
      tabs = tabs.filter((tab) => tab.id !== id);
      render();
      await api(`/tabs/${id}`, { method: "DELETE" }).catch(() => {});
    }
  });
  view.addEventListener("change", async (event) => {
    const select = event.target.closest("[data-tab-category]");
    if (!select) return;
    const id = select.closest("[data-tab]").dataset.tab;
    await api(`/tabs/${id}`, { method: "PATCH", body: { category: select.value } }).catch(() => {});
    await load();
  });

  return { load, isOpen: () => !view.hidden };
};
