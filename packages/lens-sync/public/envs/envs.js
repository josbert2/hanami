// Mis envs: the .env files saved in Workspaces → Contraseñas → Envs (packages/workspaces/envs.mjs), read from Lens Sync
// and decrypted here, in the browser. The account login gives a session token (kept in this tab only); the server
// hands back the "envs" records, still encrypted; the passphrase turns into the AES key with the same scrypt as
// Workspaces and never leaves the page.
(() => {
  const SESSION_KEY = "lens-envs-session";
  const DEVICE_NAME = "Web · Mis envs";
  const KEY_RECORD_ID = "llave";
  const CHECK_TEXT = "envs-de-workspaces";
  const SCRYPT_PARAMS = { N: 1 << 15, r: 8, p: 1, length: 32 };
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const $ = (id) => document.getElementById(id);

  let session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  let key = null;
  let keyRecord = null;
  let envs = [];
  let workspaceNames = new Map();

  const show = (step) => {
    for (const id of ["step-login", "step-passphrase", "step-list"]) $(id).hidden = id !== step;
    $("who").hidden = $("logout").hidden = !session;
    $("who").textContent = session?.email ?? "";
  };

  const api = async (path, options = {}) => {
    const response = await fetch(`/v1${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.token}` } : {}), ...options.headers },
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && session) {
      forgetSession();
      throw new Error("La sesión se cerró: vuelve a entrar");
    }
    if (!response.ok) throw new Error(body.error || `Error ${response.status}`);
    return body;
  };

  // Every live record of a store (one row per record; the "__shape" marker and list markers are skipped).
  const pullStore = async (store) => {
    const records = new Map();
    let since = 0;
    for (;;) {
      const page = await api(`/pull?store=${encodeURIComponent(store)}&since=${since}`);
      for (const change of page.changes) {
        if (change.id === "__shape" || change.id.endsWith("#")) continue;
        if (change.deleted) records.delete(change.id);
        else records.set(change.id, { device: change.device, ...change.data?.item });
      }
      since = page.cursor;
      if (!page.more) return records;
    }
  };

  const base64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  // Node's AES-GCM keeps the tag apart; WebCrypto wants it at the end of the ciphertext.
  const decrypt = async (secret) => {
    const data = base64(secret.data);
    const tag = base64(secret.tag);
    const joined = new Uint8Array(data.length + tag.length);
    joined.set(data);
    joined.set(tag, data.length);
    try {
      return decoder.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64(secret.iv) }, key, joined));
    } catch {
      return null;
    }
  };

  const forgetSession = () => {
    session = null;
    key = null;
    sessionStorage.removeItem(SESSION_KEY);
    show("step-login");
  };

  const loadEnvs = async () => {
    const [records, workspaces] = await Promise.all([pullStore("envs"), pullStore("workspaces")]);
    keyRecord = records.get(KEY_RECORD_ID) ?? null;
    records.delete(KEY_RECORD_ID);
    envs = [...records.values()].filter((entry) => entry.secret);
    workspaceNames = new Map([...workspaces.values()].map((workspace) => [workspace.id, workspace.name]));
  };

  const afterLogin = async () => {
    await loadEnvs();
    if (!keyRecord) {
      show("step-list");
      $("list").innerHTML = '<p class="envs-empty">Todavía no guardaste envs. Hazlo en Workspaces → Ajustes → Contraseñas → Envs, con el sync prendido.</p>';
      $("lock").hidden = $("search").hidden = true;
      return;
    }
    show("step-passphrase");
    document.querySelector("#passphrase-form input").focus();
  };

  const timeAgo = (time) => {
    const minutes = Math.round((Date.now() - time) / 60000);
    if (minutes < 1) return "recién";
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    return `hace ${Math.round(hours / 24)} d`;
  };
  const nameOf = (workspaceId) => (workspaceId ? (workspaceNames.get(workspaceId) ?? "Workspace") : "Sin workspace");
  const button = (label, onClick) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "envs-ghost";
    element.textContent = label;
    element.addEventListener("click", onClick);
    return element;
  };

  const flash = (element, text) => {
    const before = element.textContent;
    element.textContent = text;
    setTimeout(() => (element.textContent = before), 1400);
  };

  // Proyecto → envs: first the projects (every workspace of the account, the ones with envs first); a project opens
  // its own envs. "#p=<id>" in the URL keeps the open project on reload.
  const NO_WORKSPACE = "sin-workspace";
  const projectIdOf = (entry) => entry.workspaceId ?? NO_WORKSPACE;
  const currentProject = () => new URLSearchParams(location.hash.slice(1)).get("p");
  const openProject = (id) => {
    location.hash = id ? `p=${encodeURIComponent(id)}` : "";
    $("search").value = "";
    renderList();
  };

  const renderProjects = (list, query) => {
    const counts = new Map();
    for (const entry of envs) counts.set(projectIdOf(entry), (counts.get(projectIdOf(entry)) ?? 0) + 1);
    const projects = [...workspaceNames].map(([id, name]) => ({ id, name, count: counts.get(id) ?? 0 }));
    for (const id of counts.keys()) if (!workspaceNames.has(id)) projects.push({ id, name: id === NO_WORKSPACE ? "Sin workspace" : "Workspace", count: counts.get(id) });
    const shown = projects
      .filter((project) => !query || project.name.toLowerCase().includes(query))
      .sort((first, second) => Number(second.count > 0) - Number(first.count > 0) || first.name.localeCompare(second.name, "es"));
    if (!shown.length) {
      list.innerHTML = `<p class="envs-empty">${projects.length ? "Ningún proyecto se llama así" : "Todavía no hay proyectos en tu cuenta"}</p>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "envs-projects";
    for (const project of shown) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "envs-project";
      card.dataset.empty = project.count ? "0" : "1";
      const name = document.createElement("b");
      name.textContent = project.name;
      const count = document.createElement("span");
      count.textContent = project.count ? `${project.count} ${project.count === 1 ? "env" : "envs"}` : "Sin envs";
      card.append(name, count);
      card.addEventListener("click", () => openProject(project.id));
      grid.append(card);
    }
    list.append(grid);
    if (!envs.length) {
      const hint = document.createElement("p");
      hint.className = "envs-empty";
      hint.textContent = "Todavía no guardaste envs: en Workspaces → Ajustes → Contraseñas → Envs elige un proyecto y guarda sus .env.";
      list.append(hint);
    }
  };

  const renderProject = (list, projectId, query) => {
    const name = projectId === NO_WORKSPACE ? "Sin workspace" : (workspaceNames.get(projectId) ?? "Workspace");
    const head = document.createElement("div");
    head.className = "envs-crumb";
    const back = button("← Proyectos", () => openProject(null));
    const title = document.createElement("h2");
    title.textContent = name;
    head.append(back, title);
    list.append(head);
    const shown = envs
      .filter((entry) => projectIdOf(entry) === projectId)
      .filter((entry) => !query || entry.path.toLowerCase().includes(query))
      .sort((first, second) => first.path.localeCompare(second.path));
    if (!shown.length) {
      const empty = document.createElement("p");
      empty.className = "envs-empty";
      empty.textContent = query ? "Ningún archivo coincide" : `${name} no tiene envs guardados. Guárdalos desde Workspaces → Ajustes → Contraseñas → Envs.`;
      list.append(empty);
      return;
    }
    const rows = document.createElement("div");
    rows.className = "envs-group-rows";
    for (const entry of shown) rows.append(renderRow(entry));
    list.append(rows);
  };

  const renderList = () => {
    const query = $("search").value.trim().toLowerCase();
    const projectId = currentProject();
    $("search").placeholder = projectId ? "Buscar archivo" : "Buscar proyecto";
    const list = $("list");
    list.replaceChildren();
    if (projectId) renderProject(list, projectId, query);
    else renderProjects(list, query);
  };
  addEventListener("hashchange", () => key && renderList());

  const renderRow = (entry) => {
    const row = document.createElement("div");
    row.className = "envs-row";
    const main = document.createElement("div");
    main.className = "envs-row-main";
    const text = document.createElement("div");
    text.className = "envs-row-text";
    const path = document.createElement("b");
    path.textContent = entry.path;
    const meta = document.createElement("span");
    meta.textContent = `${entry.variables ?? 0} ${entry.variables === 1 ? "variable" : "variables"} · ${timeAgo(entry.updatedAt)}${entry.device ? ` · desde ${entry.device}` : ""}`;
    text.append(path, meta);
    let pre = null;
    const open = async () => {
      const content = await decrypt(entry.secret);
      if (content === null) throw new Error("Este env se guardó con otra frase");
      return content;
    };
    const fail = (error) => alert(error.message);
    const view = button("Ver", () =>
      pre
        ? (pre.remove(), (pre = null), (view.textContent = "Ver"))
        : open().then((content) => {
            pre = document.createElement("pre");
            pre.className = "envs-content";
            pre.textContent = content;
            row.append(pre);
            view.textContent = "Ocultar";
          }, fail),
    );
    const copy = button("Copiar", () => open().then((content) => navigator.clipboard.writeText(content)).then(() => flash(copy, "Copiado"), fail));
    const download = button("Descargar", () =>
      open().then((content) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
        link.download = entry.path.split("/").pop();
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }, fail),
    );
    const acts = document.createElement("div");
    acts.className = "envs-acts";
    acts.append(view, copy, download);
    main.append(text, acts);
    row.append(main);
    return row;
  };

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector("button");
    $("login-error").textContent = "";
    submit.disabled = true;
    try {
      const result = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: form.email.value, password: form.password.value, device: DEVICE_NAME }) });
      session = { token: result.token, deviceId: result.device.id, email: result.user.email };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      form.reset();
      await afterLogin();
    } catch (error) {
      $("login-error").textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });

  $("passphrase-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector("button");
    $("passphrase-error").textContent = "";
    submit.disabled = true;
    submit.textContent = "Abriendo…";
    try {
      const raw = await window.scrypt(encoder.encode(form.passphrase.value.normalize("NFC")), base64(keyRecord.salt), SCRYPT_PARAMS);
      key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
      if ((await decrypt(keyRecord.check)) !== CHECK_TEXT) {
        key = null;
        throw new Error("No es la frase de tus envs");
      }
      form.reset();
      $("lock").hidden = $("search").hidden = false;
      show("step-list");
      renderList();
    } catch (error) {
      $("passphrase-error").textContent = error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = "Abrir";
    }
  });

  $("search").addEventListener("input", renderList);
  $("lock").addEventListener("click", () => {
    key = null;
    $("list").replaceChildren();
    show("step-passphrase");
  });
  // Leaving closes this browser's session on the server too, so it doesn't stay among your PCs.
  $("logout").addEventListener("click", async () => {
    try {
      if (session) await api(`/devices/${session.deviceId}`, { method: "DELETE" });
    } catch {}
    forgetSession();
  });

  if (session) afterLogin().catch(() => forgetSession());
  else show("step-login");
})();
