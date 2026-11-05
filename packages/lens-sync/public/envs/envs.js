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
  let hmacKey = null;
  let keyRecord = null;
  let envs = [];
  let workspaceNames = new Map();
  let logos = new Map();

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
  const pullStore = async (store, read = (change) => ({ device: change.device, ...change.data?.item })) => {
    const records = new Map();
    let since = 0;
    for (;;) {
      const page = await api(`/pull?store=${encodeURIComponent(store)}&since=${since}`);
      for (const change of page.changes) {
        if (change.id === "__shape" || change.id.endsWith("#")) continue;
        if (change.deleted) records.delete(change.id);
        else records.set(change.id, read(change));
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

  // Same record Workspaces writes (envs.mjs upsert): AES-GCM with the tag apart and a 16-hex HMAC to compare contents.
  const toBase64 = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  const encrypt = async (plain) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(plain)));
    return { iv: toBase64(iv), tag: toBase64(sealed.slice(-16)), data: toBase64(sealed.slice(0, -16)) };
  };
  const contentHash = async (content) =>
    Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, encoder.encode(content))), (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
  const countVariables = (content) => content.split(/\r?\n/).filter((line) => /^\s*(export\s+)?[A-Za-z_][\w.-]*\s*=/.test(line)).length;
  const cleanPath = (path) => path.trim().replace(/\\/g, "/").replace(/^\.\/+/, "");
  const MAX_ENV_BYTES = 256 * 1024;
  // Llaves y archivos (envs.mjs saveEnvFile): same store and passphrase; the bytes go as base64 inside the ciphertext.
  const FILE_KIND = "archivo";
  const MAX_FILE_BYTES = 384 * 1024;
  const isFile = (entry) => entry.kind === FILE_KIND;
  const isText = (entry) => /^(text\/|application\/(json|x-pem-file|x-x509))/.test(entry.mime ?? "") || /\.(json|pem|p8|key|txt|crt|pub|plist|yml|yaml|xml)$/i.test(entry.path);
  // The tile at the start of each row: the extension, tinted by family (envs, JSON, keys and certificates, configs).
  const FAMILIES = [
    ["env", /^env$/],
    ["json", /^json$/],
    ["llave", /^(pem|key|p8|p12|pfx|crt|cer|pub|jks|keystore)$/],
    ["config", /^(plist|xml|ya?ml|toml|ini|conf)$/],
  ];
  const extensionOf = (entry) => {
    const name = entry.path.split("/").pop().toLowerCase();
    if (/^\.env(\.|$)/.test(name) || name.endsWith(".env")) return "env";
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(dot + 1).slice(0, 4) : isFile(entry) ? "file" : "env";
  };
  const fileTile = (entry) => {
    const extension = extensionOf(entry);
    const tile = document.createElement("span");
    tile.className = "envs-ext";
    tile.dataset.family = FAMILIES.find(([, test]) => test.test(extension))?.[0] ?? "otro";
    tile.textContent = extension;
    tile.setAttribute("aria-hidden", "true");
    return tile;
  };
  const sizeText = (bytes) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`);
  const bytesToBase64 = (bytes) => {
    let binary = "";
    for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
    return btoa(binary);
  };

  // Adds variables to a file without touching the rest: a key already there gets its new value on its own line, a new
  // key goes at the end. Comments and the other variables stay as they were.
  const VARIABLE_LINE = /^\s*(?:export\s+)?([A-Za-z_][\w.-]*)\s*=/;
  const mergeVariables = (original, added) => {
    const lines = original.replace(/\n$/, "").split("\n");
    if (lines.length === 1 && !lines[0]) lines.length = 0;
    for (const line of added.split(/\r?\n/)) {
      const name = line.match(VARIABLE_LINE)?.[1];
      if (!name) continue;
      const at = lines.findIndex((current) => current.match(VARIABLE_LINE)?.[1] === name);
      if (at >= 0) lines[at] = line;
      else lines.push(line);
    }
    return `${lines.join("\n")}\n`;
  };
  const decryptEntry = async (entry) => {
    const content = await decrypt(entry.secret);
    if (content === null) throw new Error("Este env se guardó con otra frase");
    return content;
  };

  const pushEnv = async (change) => {
    const result = await api("/push", { method: "POST", body: JSON.stringify({ changes: [change] }) });
    if (!result.accepted?.length) throw new Error("Otra PC lo cambió recién: recarga la página y vuelve a intentarlo");
  };
  const saveEnv = async (existing, projectId, path, content) => {
    const cleaned = cleanPath(path);
    if (!cleaned || cleaned.startsWith("/") || cleaned.split("/").includes("..")) throw new Error("Ponle un nombre como .env o backend/.env");
    const workspaceId = projectId === NO_WORKSPACE ? null : projectId;
    const same = existing ?? envs.find((entry) => !isFile(entry) && projectIdOf(entry) === projectId && entry.path === cleaned);
    // "+ Nuevo env" with the name of one that's already saved adds to it, never replaces it.
    if (same && !existing) content = mergeVariables(await decryptEntry(same), content);
    const bytes = encoder.encode(content).length;
    if (bytes > MAX_ENV_BYTES) throw new Error("Es demasiado grande para un .env");
    const now = Date.now();
    const item = {
      id: same?.id ?? crypto.randomUUID(),
      workspaceId,
      path: cleaned,
      secret: await encrypt(content),
      hash: await contentHash(content),
      variables: countVariables(content),
      bytes,
      device: "Web",
      createdAt: same?.createdAt ?? now,
      updatedAt: now,
    };
    const updatedAt = Math.max(now, (same?.syncedAt ?? 0) + 1);
    const position = same?.position ?? Math.max(0, ...envs.map((entry) => entry.position ?? 0)) + 1;
    await pushEnv({ store: "envs", id: item.id, updatedAt, data: { position, item } });
    await loadEnvs();
  };
  // A key or file from this computer: the same name in the same project replaces it.
  const saveFile = async (projectId, file) => {
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} pesa más de ${MAX_FILE_BYTES / 1024} KB`);
    if (!file.size) throw new Error(`${file.name} está vacío`);
    const name = file.name.replace(/\\/g, "/").split("/").pop();
    const workspaceId = projectId === NO_WORKSPACE ? null : projectId;
    const same = envs.find((entry) => isFile(entry) && projectIdOf(entry) === projectId && entry.path === name);
    const content = bytesToBase64(new Uint8Array(await file.arrayBuffer()));
    const now = Date.now();
    const item = {
      id: same?.id ?? crypto.randomUUID(),
      workspaceId,
      path: name,
      kind: FILE_KIND,
      mime: (file.type || "application/octet-stream").slice(0, 100),
      secret: await encrypt(content),
      hash: await contentHash(content),
      variables: 0,
      bytes: file.size,
      device: "Web",
      createdAt: same?.createdAt ?? now,
      updatedAt: now,
    };
    const updatedAt = Math.max(now, (same?.syncedAt ?? 0) + 1);
    const position = same?.position ?? Math.max(0, ...envs.map((entry) => entry.position ?? 0)) + 1;
    await pushEnv({ store: "envs", id: item.id, updatedAt, data: { position, item } });
  };
  const removeEnv = async (entry) => {
    await pushEnv({ store: "envs", id: entry.id, updatedAt: Math.max(Date.now(), (entry.syncedAt ?? 0) + 1), deleted: true });
    await loadEnvs();
  };

  // New env (entry null) or editing one: name and content, encrypted here before going up.
  const editor = (projectId, entry, content, onClose) => {
    const panel = document.createElement("form");
    panel.className = "envs-editor";
    const path = Object.assign(document.createElement("input"), { value: entry?.path ?? ".env", placeholder: ".env", required: true, spellcheck: false });
    path.setAttribute("aria-label", "Nombre del archivo");
    const text = Object.assign(document.createElement("textarea"), { value: content ?? "", placeholder: entry ? "CLAVE=valor" : "CLAVE=valor\nSi ya hay un archivo con este nombre, estas variables se le agregan: no se borra nada.", spellcheck: false, rows: entry ? 10 : 5 });
    text.setAttribute("aria-label", "Contenido del env");
    const error = Object.assign(document.createElement("p"), { className: "envs-error" });
    const save = Object.assign(document.createElement("button"), { type: "submit", className: "envs-button", textContent: "Guardar" });
    const cancel = button("Cancelar", onClose);
    const bar = document.createElement("div");
    bar.className = "envs-editor-bar";
    bar.append(path, cancel, save);
    panel.append(bar, text, error);
    panel.addEventListener("submit", async (event) => {
      event.preventDefault();
      save.disabled = true;
      error.textContent = "";
      try {
        await saveEnv(entry, projectId, path.value, text.value);
        renderList();
      } catch (failure) {
        error.textContent = failure.message;
        save.disabled = false;
      }
    });
    queueMicrotask(() => (entry ? text : path).focus());
    return panel;
  };

  const forgetSession = () => {
    session = null;
    key = null;
    hmacKey = null;
    sessionStorage.removeItem(SESSION_KEY);
    show("step-login");
  };

  const loadEnvs = async () => {
    const [records, workspaces, logoRecords] = await Promise.all([pullStore("envs", (change) => ({ device: change.device, ...change.data?.item, syncedAt: change.updatedAt, position: change.data?.position })), pullStore("workspaces"), pullStore("logos", (change) => change.data)]);
    keyRecord = records.get(KEY_RECORD_ID) ?? null;
    records.delete(KEY_RECORD_ID);
    // One per file: the same id never shows twice, whatever came down.
    envs = [...new Map([...records.values()].filter((entry) => entry.secret).map((entry) => [entry.id, entry])).values()];
    workspaceNames = new Map([...workspaces.values()].map((workspace) => [workspace.id, workspace.name]));
    // Each PC uploads the logos of the workspaces it has (logos.mjs in Workspaces); a workspace of the same name on
    // another PC borrows it.
    logos = new Map([...logoRecords].filter(([, logo]) => typeof logo === "string" && logo.startsWith("data:image/")));
    const byName = new Map();
    for (const [id, name] of workspaceNames) if (logos.has(id)) byName.set(name.toLowerCase(), logos.get(id));
    for (const [id, name] of workspaceNames) if (!logos.has(id) && byName.has(name.toLowerCase())) logos.set(id, byName.get(name.toLowerCase()));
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

  // Compartir (like Bitwarden Send): the env is encrypted here with a fresh key; the server keeps the ciphertext and
  // the key goes only in the link's #fragment, which browsers never send. The link dies at its date, its views or revoked.
  const SHARE_EXPIRY = [["1 hora", 3600e3], ["1 día", 86400e3], ["7 días", 7 * 86400e3]];
  const SHARE_VIEWS = [["1 vista", 1], ["5 vistas", 5], ["Sin límite", null]];
  const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const createShare = async (name, content, expiresIn, maxViews) => {
    const shareKey = crypto.getRandomValues(new Uint8Array(32));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const aes = await crypto.subtle.importKey("raw", shareKey, "AES-GCM", false, ["encrypt"]);
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, encoder.encode(content)));
    const result = await api("/shares", { method: "POST", body: JSON.stringify({ name, data: { v: 1, iv: base64url(iv), ciphertext: base64url(ciphertext) }, expiresIn, maxViews }) });
    return `${location.origin}/s/#${result.id}.${base64url(shareKey)}`;
  };
  const select = (options, initial) => {
    const element = document.createElement("select");
    element.className = "envs-select";
    options.forEach(([label], index) => element.add(new Option(label, String(index), index === initial, index === initial)));
    return element;
  };
  const shareTime = (time) => {
    const minutes = Math.round((time - Date.now()) / 60000);
    if (minutes <= 0) return "vencido";
    if (minutes < 60) return `vence en ${minutes} min`;
    const hours = Math.round(minutes / 60);
    return hours < 24 ? `vence en ${hours} h` : `vence en ${Math.round(hours / 24)} d`;
  };

  const renderShares = async (list) => {
    const section = document.createElement("section");
    section.className = "envs-shares";
    const title = document.createElement("h2");
    title.textContent = "Links compartidos";
    section.append(title);
    list.append(section);
    let shares = [];
    try {
      shares = (await api("/shares")).shares;
    } catch (error) {
      section.append(Object.assign(document.createElement("p"), { className: "envs-empty", textContent: `No pude leer los links: ${error.message}` }));
      return;
    }
    if (!shares.length) {
      section.append(Object.assign(document.createElement("p"), { className: "envs-shares-empty", textContent: "Todavía no compartiste ningún env. Usa «Compartir» dentro de un proyecto." }));
      return;
    }
    for (const share of shares) {
      const row = document.createElement("div");
      row.className = "envs-share-row";
      row.dataset.active = share.isActive ? "1" : "0";
      const text = document.createElement("div");
      text.className = "envs-row-text";
      const name = document.createElement("b");
      name.textContent = share.name;
      const meta = document.createElement("span");
      const views = share.maxViews === null ? `${share.views} ${share.views === 1 ? "vista" : "vistas"}` : `${share.views} de ${share.maxViews} ${share.maxViews === 1 ? "vista" : "vistas"}`;
      meta.textContent = share.isActive ? `${views} · ${shareTime(share.expiresAt)}` : `${views} · ya no sirve`;
      text.append(name, meta);
      row.append(text);
      if (share.isActive)
        row.append(
          button("Revocar", (event) => {
            const target = event.currentTarget;
            if (target.dataset.confirm !== "1") {
              target.dataset.confirm = "1";
              target.textContent = "¿Revocar?";
              setTimeout(() => ((target.dataset.confirm = ""), (target.textContent = "Revocar")), 3000);
              return;
            }
            api(`/shares/${share.id}`, { method: "DELETE" }).then(renderList, (error) => alert(error.message));
          }),
        );
      section.append(row);
    }
  };

  // The project's logo, or its initial on a tile when no PC uploaded one.
  const projectLogo = (projectId, name) => {
    const tile = document.createElement("span");
    tile.className = "envs-logo";
    const logo = logos.get(projectId);
    if (logo) {
      const image = document.createElement("img");
      image.src = logo;
      image.alt = "";
      tile.append(image);
    } else tile.textContent = (name.trim()[0] ?? "?").toUpperCase();
    return tile;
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
      count.textContent = project.count ? `${project.count} ${project.count === 1 ? "archivo" : "archivos"}` : "Sin envs";
      card.append(projectLogo(project.id, project.name), name, count);
      card.addEventListener("click", () => openProject(project.id));
      grid.append(card);
    }
    list.append(grid);
    if (!query) void renderShares(list);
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
    let adding = null;
    const add = button("+ Nuevo env", () => {
      if (adding) return void (adding.remove(), (adding = null));
      adding = editor(projectId, null, "", () => (adding.remove(), (adding = null)));
      head.after(adding);
    });
    add.classList.add("envs-crumb-add");
    const picker = Object.assign(document.createElement("input"), { type: "file", multiple: true, hidden: true });
    const upload = button("+ Subir archivo", () => picker.click());
    picker.addEventListener("change", async () => {
      upload.disabled = true;
      upload.textContent = "Subiendo…";
      const failed = [];
      for (const file of picker.files) await saveFile(projectId, file).catch((error) => failed.push(error.message));
      await loadEnvs();
      renderList();
      if (failed.length) alert(failed.join("\n"));
    });
    head.append(back, projectLogo(projectId, name), title, upload, add, picker);
    list.append(head);
    const shown = envs
      .filter((entry) => projectIdOf(entry) === projectId)
      .filter((entry) => !query || entry.path.toLowerCase().includes(query))
      .sort((first, second) => Number(isFile(first)) - Number(isFile(second)) || first.path.localeCompare(second.path));
    if (!shown.length) {
      const empty = document.createElement("p");
      empty.className = "envs-empty";
      empty.textContent = query ? "Ningún archivo coincide" : `${name} no tiene envs ni llaves guardados. Agrégalos con «+ Nuevo env», «+ Subir archivo» o desde Workspaces → Ajustes → Contraseñas → Envs.`;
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
    const file = isFile(entry);
    const what = file ? `llave · ${sizeText(entry.bytes ?? 0)}` : `${entry.variables ?? 0} ${entry.variables === 1 ? "variable" : "variables"}`;
    meta.textContent = `${what} · ${timeAgo(entry.updatedAt)}${entry.device ? ` · desde ${entry.device}` : ""}`;
    text.append(path, meta);
    let pre = null;
    // A key or file is base64 inside the ciphertext: as text only when it is text; to download, its bytes.
    const openRaw = () => decryptEntry(entry);
    const open = () => openRaw().then((content) => (file ? decoder.decode(base64(content)) : content));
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
      openRaw().then((content) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([file ? base64(content) : content], { type: file ? entry.mime || "application/octet-stream" : "text/plain" }));
        link.download = entry.path.split("/").pop();
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }, fail),
    );
    const acts = document.createElement("div");
    acts.className = "envs-acts";
    let panel = null;
    const share = button("Compartir", () => {
      if (panel) return void (panel.remove(), (panel = null));
      panel = document.createElement("div");
      panel.className = "envs-share-panel";
      const expiry = select(SHARE_EXPIRY, 1);
      const views = select(SHARE_VIEWS, 0);
      const result = document.createElement("div");
      result.className = "envs-share-result";
      const create = document.createElement("button");
      create.type = "button";
      create.className = "envs-button";
      create.textContent = "Crear link";
      create.addEventListener("click", async () => {
        create.disabled = true;
        try {
          const link = await createShare(`${nameOf(entry.workspaceId)} · ${entry.path}`, await open(), SHARE_EXPIRY[expiry.value][1], SHARE_VIEWS[views.value][1]);
          const input = Object.assign(document.createElement("input"), { value: link, readOnly: true, className: "envs-share-link" });
          const copyLink = button("Copiar link", () => navigator.clipboard.writeText(link).then(() => flash(copyLink, "Copiado")));
          result.replaceChildren(input, copyLink);
          input.select();
          void navigator.clipboard.writeText(link).then(() => flash(copyLink, "Copiado"), () => {});
        } catch (error) {
          result.textContent = error.message;
        } finally {
          create.disabled = false;
        }
      });
      const label = (text, control) => {
        const element = document.createElement("label");
        element.append(Object.assign(document.createElement("span"), { textContent: text }), control);
        return element;
      };
      panel.append(label("Vence en", expiry), label("Se puede abrir", views), create, result);
      row.append(panel);
    });
    let editing = null;
    const edit = button("Editar", () => {
      if (editing) return void (editing.remove(), (editing = null));
      open().then((content) => {
        editing = editor(projectIdOf(entry), entry, content, () => (editing.remove(), (editing = null)));
        row.append(editing);
      }, fail);
    });
    // One variable at a time: KEY and value, added to this file (or replacing that key's value) without touching the rest.
    let adding = null;
    const addVariable = button("+ Variable", () => {
      if (adding) return void (adding.remove(), (adding = null));
      adding = document.createElement("form");
      adding.className = "envs-variable";
      const name = Object.assign(document.createElement("input"), { placeholder: "CLAVE", required: true, spellcheck: false, pattern: "[A-Za-z_][\\w.\\-]*" });
      name.setAttribute("aria-label", "Nombre de la variable");
      const value = Object.assign(document.createElement("input"), { placeholder: "valor", spellcheck: false });
      value.setAttribute("aria-label", "Valor");
      const save = Object.assign(document.createElement("button"), { type: "submit", className: "envs-button", textContent: "Agregar" });
      const error = Object.assign(document.createElement("p"), { className: "envs-error" });
      adding.append(name, value, save, error);
      adding.addEventListener("submit", async (event) => {
        event.preventDefault();
        save.disabled = true;
        try {
          await saveEnv(entry, projectIdOf(entry), entry.path, mergeVariables(await open(), `${name.value.trim()}=${value.value}`));
          renderList();
        } catch (failure) {
          error.textContent = failure.message;
          save.disabled = false;
        }
      });
      row.append(adding);
      name.focus();
    });
    let confirmTimer = 0;
    const remove = button("Borrar", () => {
      if (remove.dataset.confirm !== "1") {
        remove.dataset.confirm = "1";
        remove.textContent = "¿Borrar?";
        confirmTimer = setTimeout(() => ((remove.dataset.confirm = "0"), (remove.textContent = "Borrar")), 3000);
        return;
      }
      clearTimeout(confirmTimer);
      removeEnv(entry).then(renderList, fail);
    });
    if (file) acts.append(...(isText(entry) ? [view, copy] : []), download, ...(isText(entry) ? [share] : []), remove);
    else acts.append(addVariable, view, copy, download, edit, share, remove);
    main.append(fileTile(entry), text, acts);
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
      key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
      hmacKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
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
    hmacKey = null;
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
