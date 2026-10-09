// Copiar: section-grab inside Workspaces (variante 1). Its whole app — projects, the editor where you pick sections on
// the page, the console, files and preview — runs in a frame from its own server; Workspaces starts that server and
// adds a bar on top: «Portar a un workspace», which turns a copied section into a pedido with its PORT.md.
export const initCopyView = ({ api, state, notify, escapeHtml }) => {
  const view = document.getElementById("copy-view");
  if (!view) return { show: () => {} };
  view.innerHTML = `
    <header class="cv-head">
      <div class="cv-title"><h1>Copiar</h1><span class="cv-status" data-cv-status><i></i>Arrancando section-grab…</span></div>
      <div class="cv-actions">
        <button type="button" class="cv-btn" data-cv-console title="Copiar desde la consola del navegador, en cualquier página">Script de consola</button>
        <button type="button" class="cv-btn" data-cv-reload title="Recargar section-grab">Recargar</button>
        <button type="button" class="cv-btn is-primary" data-cv-port>Portar a un workspace</button>
      </div>
    </header>
    <div class="cv-body">
      <iframe class="cv-frame" data-cv-frame title="section-grab" hidden></iframe>
      <div class="cv-empty" data-cv-empty><p data-cv-empty-text>Arrancando section-grab…</p></div>
      <aside class="cv-port" data-cv-panel hidden aria-label="Portar a un workspace">
        <header><strong>Portar a un workspace</strong><button type="button" class="cv-x" data-cv-close aria-label="Cerrar">×</button></header>
        <p class="cv-hint">Elige una sección copiada y el workspace donde va. Armo su PORT.md con los tokens de ese proyecto y queda como pedido en su tablero.</p>
        <label class="cv-field"><span>Workspace</span><select data-cv-workspace></select></label>
        <div class="cv-sections" data-cv-sections></div>
        <label class="cv-field"><span>Nota para Claude (opcional)</span><textarea data-cv-note rows="2" placeholder="Ej.: va en la home, después del hero"></textarea></label>
        <div class="cv-port-actions">
          <button type="button" class="cv-btn" data-cv-go="board" disabled>Al tablero</button>
          <button type="button" class="cv-btn is-primary" data-cv-go="send" disabled>Mandar a Claude</button>
        </div>
      </aside>
    </div>
    <dialog class="cv-dialog" data-cv-dialog aria-label="Script de consola">
      <header class="cv-dialog-head">
        <div><strong>Copiar desde la consola</strong><small data-cv-meta></small></div>
        <button type="button" class="cv-x" data-cv-dialog-close aria-label="Cerrar">×</button>
      </header>
      <ol class="cv-steps">
        <li>Abre la página que quieres copiar, con tu sesión iniciada si hace falta (sirve donde el copiado normal no entra: login, captcha, un modal abierto).</li>
        <li>Abre DevTools (<kbd>F12</kbd> o <kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>J</kbd>), ve a <b>Console</b>, pega el script y presiona <kbd>Enter</kbd>. Si Chrome lo bloquea, escribe <code>allow pasting</code> primero.</li>
        <li>Pasa el mouse por la página: <kbd>↑</kbd> <kbd>↓</kbd> sube o baja de bloque, click suma a la selección, <kbd>Enter</kbd> copia. Se baja un ZIP con <code>index.html</code>, el CSS que aplica, los assets y un <code>estilo.md</code>.</li>
      </ol>
      <pre class="cv-code" data-cv-code>Cargando…</pre>
      <footer class="cv-dialog-actions">
        <span class="cv-hint" data-cv-copied></span>
        <button type="button" class="cv-btn" data-cv-download>Descargar .js</button>
        <button type="button" class="cv-btn is-primary" data-cv-copy>Copiar script</button>
      </footer>
    </dialog>`;
  const $ = (selector) => view.querySelector(selector);
  let grab = null;
  let picked = null;
  let projects = [];

  const setStatus = (tone, text) => {
    const status = $("[data-cv-status]");
    status.dataset.tone = tone;
    status.innerHTML = `<i></i>${escapeHtml(text)}`;
  };
  const start = async () => {
    setStatus("wait", "Arrancando section-grab…");
    grab = await api("/grab").catch((error) => ({ ok: false, reason: error.message }));
    if (!grab.ok) {
      setStatus("bad", "section-grab no está disponible");
      $("[data-cv-empty-text]").textContent = grab.reason ?? "No pude arrancar section-grab.";
      $("[data-cv-empty]").hidden = false;
      $("[data-cv-frame]").hidden = true;
      return;
    }
    setStatus("ok", `section-grab en ${grab.url.replace(/^https?:\/\//, "")}`);
    const frame = $("[data-cv-frame]");
    if (!frame.src) frame.src = `${grab.url}/`;
    frame.hidden = false;
    $("[data-cv-empty]").hidden = true;
  };

  const loadProjects = async () => {
    if (!grab?.ok) return [];
    projects = await fetch(`${grab.url}/api/projects`).then((response) => (response.ok ? response.json() : [])).catch(() => []);
    return projects;
  };
  const paintPanel = () => {
    const workspaces = state.workspaces;
    const select = $("[data-cv-workspace]");
    const current = select.value || state.workspaceId || workspaces[0]?.id || "";
    select.innerHTML = workspaces.map((workspace) => `<option value="${escapeHtml(workspace.id)}"${workspace.id === current ? " selected" : ""}>${escapeHtml(workspace.name)}</option>`).join("");
    const rows = projects.flatMap((project) => project.sections.filter((section) => section.index && !section.viva).map((section) => ({ project, section })));
    $("[data-cv-sections]").innerHTML = rows.length
      ? rows
          .map(({ project, section }) => {
            const key = `${project.name}/${section.name}`;
            const cover = section.cover ? `<img src="${escapeHtml(grab.url + section.cover)}" alt="" loading="lazy">` : "<span></span>";
            return `<button type="button" class="cv-section${picked === key ? " is-on" : ""}" data-cv-pick="${escapeHtml(key)}">${cover}<span class="cv-section-text"><b>${escapeHtml(section.name)}</b><small>${escapeHtml(project.name)}${section.motion ? " · con movimiento" : ""}</small></span></button>`;
          })
          .join("")
      : '<p class="cv-hint">Todavía no copiaste ninguna sección. Copia una en section-grab y vuelve acá.</p>';
    for (const button of view.querySelectorAll("[data-cv-go]")) button.disabled = !picked || !select.value;
  };
  const openPanel = async () => {
    $("[data-cv-panel]").hidden = false;
    $("[data-cv-sections]").innerHTML = '<p class="cv-hint">Buscando tus secciones…</p>';
    await loadProjects();
    paintPanel();
  };

  let script = null;
  const openConsole = async () => {
    const dialog = $("[data-cv-dialog]");
    $("[data-cv-copied]").textContent = "";
    dialog.showModal();
    script = await api("/grab/consola").catch((error) => ({ ok: false, reason: error.message }));
    if (!script.ok) {
      $("[data-cv-code]").textContent = script.reason ?? "No encontré el script.";
      $("[data-cv-meta]").textContent = "";
      for (const button of view.querySelectorAll("[data-cv-copy], [data-cv-download]")) button.disabled = true;
      return;
    }
    for (const button of view.querySelectorAll("[data-cv-copy], [data-cv-download]")) button.disabled = false;
    $("[data-cv-code]").textContent = script.code;
    $("[data-cv-meta]").textContent = `${script.lines} líneas · ${(script.bytes / 1024).toFixed(0)} KB · actualizado ${new Date(script.updated).toLocaleDateString()}`;
  };
  const copyScript = async () => {
    if (!script?.ok) return;
    try {
      await navigator.clipboard.writeText(script.code);
    } catch {
      const area = Object.assign(document.createElement("textarea"), { value: script.code });
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    $("[data-cv-copied]").textContent = "Copiado. Pégalo en la consola de la página.";
    notify({ kind: "info", title: "Script copiado", body: "Pégalo en la consola (DevTools) de la página que quieres copiar." });
  };

  view.addEventListener("click", async (event) => {
    if (event.target.closest("[data-cv-console]")) return void openConsole();
    if (event.target.closest("[data-cv-dialog-close]")) return void $("[data-cv-dialog]").close();
    if (event.target.matches("[data-cv-dialog]")) return void $("[data-cv-dialog]").close();
    if (event.target.closest("[data-cv-copy]")) return void copyScript();
    if (event.target.closest("[data-cv-download]") && script?.ok) {
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([script.code], { type: "text/javascript" })), download: "grab-consola.js" });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
    if (event.target.closest("[data-cv-reload]")) {
      const frame = $("[data-cv-frame]");
      frame.removeAttribute("src");
      return void start();
    }
    if (event.target.closest("[data-cv-port]")) {
      const panel = $("[data-cv-panel]");
      if (!panel.hidden) return void (panel.hidden = true);
      return void openPanel();
    }
    if (event.target.closest("[data-cv-close]")) return void ($("[data-cv-panel]").hidden = true);
    const pick = event.target.closest("[data-cv-pick]");
    if (pick) {
      picked = picked === pick.dataset.cvPick ? null : pick.dataset.cvPick;
      return paintPanel();
    }
    const go = event.target.closest("[data-cv-go]");
    if (!go || !picked) return;
    const [project, section] = picked.split("/");
    const workspaceId = $("[data-cv-workspace]").value;
    const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
    for (const button of view.querySelectorAll("[data-cv-go]")) button.disabled = true;
    const result = await api("/grab/port", { method: "POST", body: { workspaceId, project, section, note: $("[data-cv-note]").value, send: go.dataset.cvGo === "send" } }).catch((error) => ({ error: error.message }));
    paintPanel();
    if (result.error) return notify({ kind: "error", title: "No pude portar la sección", body: escapeHtml(result.error) });
    $("[data-cv-note]").value = "";
    notify({
      kind: "info",
      title: result.started ? `Claude ya está portando ${section}` : `${section} quedó en el tablero de ${workspace?.name ?? "ese workspace"}`,
      body: result.tokens ? `Con los tokens de ${escapeHtml(result.tokens.split("/").slice(-2).join("/"))}.` : "Ese proyecto no tiene un archivo de tokens conocido: usará su CSS.",
    });
  });
  view.addEventListener("change", (event) => {
    if (event.target.matches("[data-cv-workspace]")) paintPanel();
  });

  return {
    show: () => {
      if (!grab?.ok) void start();
    },
  };
};
