// Pestañas guardadas (variante 3): categories on the side, one box that searches or saves the URLs you paste, and
// each tab with its favicon, title, link and what Claude says it is for. Opening one reopens it in a new tab.
const CATEGORY_COLORS = ["#3b9eff", "#a78bfa", "#f5a524", "#f472b6", "#3dd68c", "#22d3ee", "#ff8d97", "#c6f432", "#ededed"];
const OPEN_ICON = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"></path></svg>';
const TRASH_ICON = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path></svg>';
const SPARK_ICON = '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"></path></svg>';

import { readTabLinks, tabUrlKey } from "./tab-url.js";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const shortUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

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

  // Each link in the text, sorted into new, already saved and not valid (with why). The server checks again.
  const sortLinks = (text) => {
    const savedByKey = new Map(tabs.map((tab) => [tabUrlKey(tab.url), tab]));
    const seen = new Set();
    const fresh = [];
    const duplicates = [];
    const invalid = [];
    for (const link of readTabLinks(text)) {
      if (!link.ok) {
        invalid.push(link);
        continue;
      }
      const key = tabUrlKey(link.url);
      if (seen.has(key)) continue;
      seen.add(key);
      const saved = savedByKey.get(key);
      if (saved) duplicates.push({ ...link, tab: saved });
      else fresh.push(link);
    }
    return { fresh, duplicates, invalid, total: fresh.length + duplicates.length + invalid.length };
  };

  const check = view.querySelector("[data-tabs-check]");
  const search = view.querySelector("[data-tabs-input]");
  const showCheck = (tone, html) => {
    check.hidden = !html;
    check.dataset.tone = tone;
    check.innerHTML = html ? `<i></i>${html}` : "";
    search.setAttribute("aria-invalid", String(tone === "bad"));
  };
  const summary = ({ fresh, duplicates, invalid }) =>
    [fresh.length && plural(fresh.length, "nuevo", "nuevos"), duplicates.length && plural(duplicates.length, "ya guardado", "ya guardados"), invalid.length && `<span class="is-bad">${plural(invalid.length, "no válido", "no válidos")}</span>`].filter(Boolean).join(" · ");

  // What Enter would do with the box as it is, said under it before you press it.
  const previewCheck = () => {
    const links = sortLinks(search.value);
    if (!links.total) return showCheck("", "");
    if (links.total === 1) {
      const [bad] = links.invalid;
      if (bad) return showCheck("bad", `<span>${escapeHtml(bad.reason)}</span><code>${escapeHtml(bad.text)}</code>`);
      const [duplicate] = links.duplicates;
      if (duplicate) return showCheck("warn", `<span>Ya la tienes guardada:</span><code>${escapeHtml(duplicate.tab.title || shortUrl(duplicate.tab.url))}</code><button type="button" data-tabs-show="${escapeHtml(duplicate.tab.id)}">Ver</button>`);
      return showCheck("ok", `<span><kbd>Enter</kbd> para guardar</span><code>${escapeHtml(shortUrl(links.fresh[0].url))}</code>`);
    }
    return showCheck(links.fresh.length ? (links.invalid.length ? "warn" : "ok") : "bad", `<span>${plural(links.total, "link", "links")}: ${summary(links)}${links.fresh.length ? " · <kbd>Enter</kbd> guarda los nuevos" : ""}</span>`);
  };

  // Saves the valid new links and returns what was left out, so the box can keep it for you to fix.
  const save = async (text) => {
    const links = sortLinks(text);
    if (!links.fresh.length) return links;
    const result = await api("/tabs", { method: "POST", body: { urls: links.fresh.map((link) => link.url) } }).catch((error) => ({ error: error.message }));
    if (result.error) {
      notify({ kind: "error", title: "No pude guardar", body: result.error });
      return { ...links, failed: true };
    }
    const saved = result.created.length;
    if (saved) notify({ kind: "info", title: saved === 1 ? "Pestaña guardada" : `${saved} pestañas guardadas`, body: "La IA le pone para qué es y su categoría en unos segundos." });
    await load();
    return { ...links, saved, invalid: [...links.invalid, ...(result.invalid ?? [])] };
  };
  const afterSave = (result) => {
    const leftover = result.invalid.map((link) => link.text).join(" ");
    if (result.saved && result.invalid.length) showCheck("bad", `<span>Guardé ${plural(result.saved, "link", "links")}; ${result.invalid.length === 1 ? `este no: ${escapeHtml(result.invalid[0].reason)}` : `estos ${result.invalid.length} no son válidos`}</span>`);
    else if (result.saved && result.duplicates.length) showCheck("warn", `<span>Guardé ${plural(result.saved, "link", "links")}; ${plural(result.duplicates.length, "ya estaba", "ya estaban")} guardado${result.duplicates.length === 1 ? "" : "s"}</span>`);
    else if (result.saved) showCheck("", "");
    return leftover;
  };
  const flashTab = (id) => {
    filter = { category: null, tag: null, query: "" };
    render();
    const card = view.querySelector(`[data-tab="${CSS.escape(id)}"]`);
    if (!card) return;
    card.scrollIntoView({ block: "nearest" });
    card.classList.add("is-flash");
    setTimeout(() => card.classList.remove("is-flash"), 1200);
  };

  search.addEventListener("input", () => {
    const hasLinks = readTabLinks(search.value).length > 0;
    filter.query = hasLinks ? "" : search.value.trim();
    render();
    previewCheck();
  });
  search.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const links = sortLinks(search.value);
    if (!links.total) return;
    if (!links.fresh.length) return previewCheck();
    const result = await save(search.value);
    if (result.failed) return;
    search.value = afterSave(result);
    filter.query = "";
    render();
  });
  search.addEventListener("paste", async (event) => {
    const text = event.clipboardData?.getData("text") ?? "";
    const links = sortLinks(text);
    if (!links.total) return;
    event.preventDefault();
    if (!links.fresh.length) {
      search.value = text.trim();
      filter.query = "";
      render();
      return previewCheck();
    }
    const result = await save(text);
    if (!result.failed) search.value = afterSave(result);
  });
  check.addEventListener("click", (event) => {
    const show = event.target.closest("[data-tabs-show]");
    if (!show) return;
    search.value = "";
    showCheck("", "");
    flashTab(show.dataset.tabsShow);
  });

  const area = view.querySelector(".tabs-many textarea");
  const manyCount = view.querySelector("[data-tabs-many-count]");
  const manySave = view.querySelector("[data-tabs-many-save]");
  const previewMany = () => {
    const links = sortLinks(area.value);
    manySave.disabled = !links.fresh.length;
    manySave.textContent = links.fresh.length > 1 ? `Guardar ${links.fresh.length}` : "Guardar";
    manyCount.innerHTML = links.total ? summary(links) + (links.invalid.length ? ` <span class="is-bad">— ${escapeHtml(links.invalid[0].reason)}: ${escapeHtml(links.invalid[0].text)}</span>` : "") : "";
  };
  area.addEventListener("input", previewMany);
  view.querySelector("[data-tabs-many]").addEventListener("click", () => {
    const box = view.querySelector(".tabs-many");
    box.hidden = !box.hidden;
    if (!box.hidden) {
      area.focus();
      previewMany();
    }
  });
  manySave.addEventListener("click", async () => {
    const result = await save(area.value);
    if (result.failed) return;
    // The ones that could not be saved stay in the box, one per line, so you can fix them.
    area.value = result.invalid.map((link) => link.text).join("\n");
    previewMany();
    if (!area.value) view.querySelector(".tabs-many").hidden = true;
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
