// «Estás por añadir esta web» (docs/mockups manual-20261008-0100, variante 3): cuando mandas una página a Pestañas
// (icono «+», Alt+Shift+S o clic derecho) la extensión abre esta pestaña con ?add=<url>. Sobre la nueva pestaña de
// siempre aparece una isla abajo con la vista previa real de la página: título y descripción se editan sobre el mismo
// texto, la categoría y las etiquetas vienen sugeridas por Workspaces. Enter guarda, Esc cancela y cierra la pestaña.
"use strict";
(() => {
  const params = new URLSearchParams(location.search);
  const target = params.get("add");
  if (!target) return;
  const CLOSE_AFTER_MS = 2000;

  const form = { url: target, title: params.get("title") || "", description: "", category: "", tags: [], image: "", favicon: "", siteName: "", purpose: "" };
  const view = { status: "loading", categories: [], duplicate: null, error: "" }; // loading | ready | duplicate | offline | saving | saved | error
  const edited = { title: false, description: false };

  const host = (() => { try { return new URL(target).hostname.replace(/^www\./, ""); } catch { return target; } })();
  const path = (() => { try { const u = new URL(target); return `${u.pathname === "/" ? "" : u.pathname}${u.search}`; } catch { return ""; } })();

  document.body.classList.add("is-adding");
  document.title = `Añadir · ${host}`;
  const island = document.createElement("section");
  island.className = "addtab";
  island.setAttribute("role", "dialog");
  island.setAttribute("aria-label", "Añadir a Pestañas");
  document.body.append(island);

  const closeTab = () => {
    try {
      chrome.tabs.getCurrent((tab) => (tab?.id ? chrome.tabs.remove(tab.id) : window.close()));
    } catch {
      window.close();
    }
  };
  const tellBackground = () => {
    try { chrome.runtime.sendMessage({ type: "tabs-saved" }, () => void chrome.runtime.lastError); } catch {}
  };

  const pixelLoader = `<span class="addtab-px" aria-hidden="true">${"<i></i>".repeat(9)}</span>`;
  const preview = () => form.image
    ? `<img class="addtab-og" src="${esc(form.image)}" alt="" referrerpolicy="no-referrer">`
    : `<div class="addtab-og is-empty">${form.favicon ? `<img src="${esc(form.favicon)}" alt="" referrerpolicy="no-referrer">` : `<b>${esc(host.charAt(0).toUpperCase())}</b>`}</div>`;

  const statusLine = () => {
    if (view.status === "loading") return `<div class="addtab-note">${pixelLoader}Leyendo ${esc(host)}… el título y la descripción aparecen en un segundo. Puedes escribir los tuyos ya.</div>`;
    if (view.status === "duplicate") return `<div class="addtab-note is-warn"><span class="addtab-pill">Ya está</span>La guardaste como «${esc(view.duplicate.title)}»${view.duplicate.category ? ` en ${esc(view.duplicate.category)}` : ""}.</div>`;
    if (view.status === "offline") return `<div class="addtab-note is-warn"><span class="addtab-pill">Apagado</span>Workspaces no responde en localhost:4360. Levántalo y vuelve a intentar.</div>`;
    if (view.status === "error") return `<div class="addtab-note is-warn"><span class="addtab-pill">Error</span>${esc(view.error)}</div>`;
    return "";
  };

  const categorySelect = () => {
    const options = [...new Set([form.category, ...view.categories].filter(Boolean))];
    return `<label class="addtab-select">${icon("magic", 14)}<span class="sr">Categoría</span>
      <select data-add="category" ${options.length ? "" : "disabled"}>${options.length ? options.map((c) => `<option ${c === form.category ? "selected" : ""}>${esc(c)}</option>`).join("") : "<option>Categoría…</option>"}</select></label>`;
  };

  const render = () => {
    if (view.status === "saved") {
      island.innerHTML = `<div class="addtab-saved" role="status"><span class="addtab-ok">${icon("tick", 16)}</span><div><b>Guardada en ${esc(form.category || "Pestañas")}</b><span>La pestaña se cierra en 2 s · <a href="${UI}tabs" data-add="open-tabs">Ver en Pestañas</a></span></div></div>`;
      return;
    }
    const canSave = ["ready", "loading"].includes(view.status);
    island.innerHTML = `
      <div class="addtab-head">
        ${mochi("addtab", 30, view.status === "loading" || view.status === "saving" ? "working" : "idle", { color: "#c6f432" })}
        <span class="addtab-lead"><b>Estás por añadir esta web</b> · haz clic en el texto para cambiarlo</span>
        <span class="addtab-esc"><kbd>Esc</kbd> cancelar</span>
      </div>
      <div class="addtab-row">
        ${preview()}
        <div class="addtab-text">
          <div class="addtab-site">${form.favicon ? `<img src="${esc(form.favicon)}" alt="" referrerpolicy="no-referrer">` : ""}<span>${esc(form.siteName || host)}</span><span class="mono trunc">${esc(path)}</span></div>
          <textarea class="addtab-title" data-add="title" rows="1" placeholder="Título" aria-label="Título">${esc(form.title)}</textarea>
          <textarea class="addtab-desc" data-add="description" rows="2" placeholder="Descripción: para recordar por qué la guardaste" aria-label="Descripción">${esc(form.description)}</textarea>
        </div>
      </div>
      ${statusLine()}
      <div class="addtab-meta">
        ${categorySelect()}
        <span class="addtab-sep"></span>
        ${icon("tag", 16)}
        <span class="addtab-tags">${form.tags.map((tag, i) => `<span class="addtab-tag">${esc(tag)}<button type="button" data-add="untag" data-i="${i}" aria-label="Quitar ${esc(tag)}">×</button></span>`).join("")}<input class="addtab-taginput" data-add="tag" type="text" placeholder="Etiqueta" aria-label="Nueva etiqueta" size="9"></span>
        <span class="grow"></span>
        <button type="button" class="btn ghost" data-add="cancel">Cancelar</button>
        ${view.status === "duplicate"
          ? `<a class="btn primary" href="${UI}tabs" data-add="open-tabs">Ver en Pestañas</a>`
          : `<button type="button" class="btn primary" data-add="save" ${canSave ? "" : "disabled"}>${view.status === "saving" ? pixelLoader : icon("tick", 16)}Guardar <kbd>↵</kbd></button>`}
      </div>`;
    fit();
  };

  // The textareas grow with their text instead of scrolling.
  const fit = () => {
    for (const area of island.querySelectorAll("textarea")) {
      area.style.height = "auto";
      area.style.height = `${area.scrollHeight}px`;
    }
  };

  // Re-render without losing where you were typing.
  const rerender = () => {
    const active = document.activeElement?.dataset?.add;
    const caret = document.activeElement?.selectionStart;
    render();
    const again = active && island.querySelector(`[data-add="${active}"]`);
    if (again) {
      again.focus();
      if (typeof caret === "number" && again.setSelectionRange) again.setSelectionRange(caret, caret);
    }
  };

  const load = async () => {
    try {
      const res = await fetch(`${API}/tabs/preview`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: target }), signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok) return Object.assign(view, { status: "error", error: data.reason || "No se puede guardar esta página." }), rerender();
      const { page, suggestion } = data;
      form.url = data.url;
      if (!edited.title) form.title = page.title || form.title;
      if (!edited.description) form.description = page.description || suggestion?.purpose || "";
      Object.assign(form, { image: page.image || "", favicon: page.favicon || "", siteName: page.siteName || "", purpose: suggestion?.purpose || "" });
      if (!form.category) form.category = suggestion?.category || "";
      if (!form.tags.length && suggestion?.tags) form.tags = suggestion.tags;
      view.categories = data.categories ?? [];
      view.duplicate = data.duplicate;
      view.status = data.duplicate ? "duplicate" : "ready";
    } catch {
      view.status = "offline";
    }
    rerender();
  };

  const save = async () => {
    if (!["ready", "loading"].includes(view.status) || !form.title.trim()) return;
    view.status = "saving";
    rerender();
    try {
      const item = { url: form.url, title: form.title.trim(), description: form.description.trim(), purpose: form.purpose, category: form.category || "Otros", tags: form.tags, image: form.image, favicon: form.favicon, siteName: form.siteName };
      const res = await fetch(`${API}/tabs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [item] }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const result = await res.json();
      if (!result.created?.length && result.duplicates?.length) {
        Object.assign(view, { status: "duplicate", duplicate: { ...result.duplicates[0], category: "" } });
        return rerender();
      }
      if (!result.created?.length) throw new Error(result.invalid?.[0]?.reason || "Workspaces no la aceptó.");
      view.status = "saved";
      tellBackground();
      render();
      setTimeout(closeTab, CLOSE_AFTER_MS);
    } catch (error) {
      Object.assign(view, { status: "error", error: `No se pudo guardar: ${error.message}` });
      rerender();
    }
  };

  const addTag = (input) => {
    const tag = input.value.trim().toLowerCase().replace(/,+$/, "");
    if (tag && !form.tags.includes(tag) && form.tags.length < 6) form.tags.push(tag);
    input.value = "";
    rerender();
  };

  island.addEventListener("input", (e) => {
    const field = e.target.dataset.add;
    if (field === "title" || field === "description") {
      form[field] = e.target.value;
      edited[field] = true;
      fit();
    }
  });
  island.addEventListener("change", (e) => {
    if (e.target.dataset.add === "category") form.category = e.target.value;
  });
  island.addEventListener("click", (e) => {
    const el = e.target.closest("[data-add]");
    if (!el) return;
    const action = el.dataset.add;
    if (action === "cancel") closeTab();
    if (action === "save") save();
    if (action === "untag") { form.tags.splice(Number(el.dataset.i), 1); rerender(); }
  });
  island.addEventListener("keydown", (e) => {
    e.stopPropagation(); // la nueva pestaña no se lleva las teclas (/, Ctrl+K) mientras editas aquí
    const field = e.target.dataset?.add;
    if (e.key === "Escape") { e.preventDefault(); closeTab(); return; }
    if (field === "tag" && (e.key === "Enter" || e.key === ",")) { e.preventDefault(); if (e.target.value.trim()) return addTag(e.target); if (e.key === "Enter") save(); return; }
    if (field === "tag" && e.key === "Backspace" && !e.target.value && form.tags.length) { form.tags.pop(); rerender(); return; }
    if (e.key === "Enter" && (field === "title" || e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !island.contains(document.activeElement) && $("#panel")?.hidden !== false) closeTab();
  });

  render();
  island.querySelector('[data-add="title"]')?.focus();
  load();
})();
