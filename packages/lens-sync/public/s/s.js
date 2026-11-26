// A shared link (Enviar, or Mis envs → Compartir): "#<id>.<key>". Only the id goes to the server, which counts the view
// and returns the ciphertext; the key never leaves this page. Nothing is spent until «Mostrar», so link previews don't
// use a view. v1 is a bare env; v2 is { kind, title, text | url | username+password | file }, and a file comes encrypted
// from its own download with the ticket the opening gave. With a view time, the content is wiped when it runs out.
(() => {
  const $ = (id) => document.getElementById(id);
  const fromBase64url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), (char) => char.charCodeAt(0));
  // Shortened (Links): the id comes in ?i= and only the key in the #fragment, which the short link carried over.
  const fragment = location.hash.slice(1);
  const [id, keyText] = fragment.includes(".") ? fragment.split(".") : [new URLSearchParams(location.search).get("i"), fragment];
  const KIND_TITLES = { env: "Te compartieron un env", text: "Te compartieron un texto", url: "Te compartieron un link", secret: "Te compartieron una clave", file: "Te compartieron un archivo" };
  const blobUrls = [];
  let key = null;

  const formatBytes = (size) => (size < 1024 ? `${size} B` : size < 1048576 ? `${Math.round(size / 1024)} KB` : `${(size / 1048576).toFixed(1).replace(".", ",")} MB`);
  const formatSeconds = (seconds) => (seconds < 60 ? `${seconds} s` : seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${Math.round(seconds / 3600)} h`);
  const fact = (text) => $("facts").append(Object.assign(document.createElement("li"), { textContent: text }));
  const el = (tag, props = {}, ...children) => {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  };
  const flash = (button, text) => {
    const before = button.textContent;
    button.textContent = text;
    setTimeout(() => (button.textContent = before), 1400);
  };
  const decrypt = async (iv, bytes) =>
    crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64url(iv) }, key, bytes).catch(() => {
      throw new Error("La llave del link no abre esto: cópialo entero");
    });

  if (!id || !keyText) {
    $("intro-text").textContent = "A este link le falta una parte. Pídele a quien te lo mandó que lo copie entero.";
    $("open-form").hidden = true;
  } else {
    fetch(`/v1/shares/${encodeURIComponent(id)}/peek`, { method: "POST" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Este link no existe o ya venció");
        $("intro-title").textContent = KIND_TITLES[body.kind] ?? KIND_TITLES.text;
        if (body.needsPassword) {
          $("password-row").hidden = false;
          fact("Pide una contraseña");
        }
        if (body.viewSeconds) fact(`Se ve durante ${formatSeconds(body.viewSeconds)} y después se oculta`);
        if (body.fileSize) fact(`Archivo de ${formatBytes(body.fileSize)}`);
        fact("Puede que sirva para una sola vista");
      })
      .catch((error) => {
        $("intro-text").textContent = error.message;
        $("open-form").hidden = true;
      });
  }

  // One row with the value and its buttons (copy, show/hide for secrets).
  const field = (label, value, { secret = false, mono = true } = {}) => {
    const shown = el("div", { className: `send-value${mono ? " is-mono" : ""}` });
    shown.textContent = secret ? "•".repeat(Math.min(24, value.length)) : value;
    const copy = el("button", { type: "button", className: "envs-ghost", textContent: "Copiar" });
    copy.addEventListener("click", () => navigator.clipboard.writeText(value).then(() => flash(copy, "Copiado")));
    const acts = el("div", { className: "envs-acts" });
    if (secret) {
      const toggle = el("button", { type: "button", className: "envs-ghost", textContent: "Ver" });
      toggle.addEventListener("click", () => {
        const isHidden = toggle.textContent === "Ver";
        shown.textContent = isHidden ? value : "•".repeat(Math.min(24, value.length));
        toggle.textContent = isHidden ? "Ocultar" : "Ver";
      });
      acts.append(toggle);
    }
    acts.append(copy);
    return el("div", { className: "send-field" }, el("span", { className: "send-label", textContent: label }), el("div", { className: "send-field-row" }, shown, acts));
  };

  const download = (url, name) => {
    const link = el("a", { href: url, download: name });
    link.click();
  };

  const render = async (body) => {
    const container = $("body");
    const content = new TextDecoder().decode(await decrypt(body.data.iv, fromBase64url(body.data.ciphertext)));
    // v2 is told apart by what it decrypts to: links made before the server stored the kind come marked as env.
    let item = null;
    try {
      const parsed = JSON.parse(content);
      if (parsed?.v === 2 && typeof parsed.kind === "string") item = parsed;
    } catch {}
    if (!item) {
      // Mis envs → Compartir: the env as text.
      const fileName = body.name.split(" · ").pop().split("/").pop() || ".env";
      const lines = content.split(/\r?\n/).filter((line) => /^\s*(export\s+)?[A-Za-z_][\w.-]*\s*=/.test(line)).length;
      $("name").textContent = body.name;
      container.append(field(`${lines} ${lines === 1 ? "variable" : "variables"}`, content));
      const save = el("button", { type: "button", className: "envs-ghost", textContent: "Descargar" });
      save.addEventListener("click", () => {
        const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
        blobUrls.push(url);
        download(url, fileName);
      });
      container.querySelector(".envs-acts").append(save);
      return;
    }
    $("intro-title").textContent = KIND_TITLES[item.kind] ?? KIND_TITLES.text;
    $("name").textContent = item.title || "Sin título";
    if (item.kind === "text") container.append(field("Texto", item.text, { mono: false }));
    if (item.kind === "env") container.append(field("Env", item.text));
    if (item.kind === "url") {
      container.append(field("Link", item.url));
      const safe = /^https?:\/\//i.test(item.url);
      if (safe) container.append(el("a", { className: "envs-button send-go", href: item.url, target: "_blank", rel: "noopener noreferrer", textContent: "Abrir el link" }));
    }
    if (item.kind === "secret") {
      if (item.site) container.append(field("Sitio", item.site));
      if (item.username) container.append(field("Usuario", item.username));
      container.append(field("Contraseña", item.password, { secret: true }));
    }
    if (item.note) container.append(field("Nota", item.note, { mono: false }));
    if (item.kind === "file" && item.file) {
      const card = el("div", { className: "send-file" }, el("div", { className: "send-file-text" }, el("b", { textContent: item.file.name }), el("span", { textContent: `${formatBytes(item.file.size)} · descifrando…` })));
      container.prepend(card);
      const response = await fetch(`/v1/shares/${encodeURIComponent(id)}/file?t=${encodeURIComponent(body.fileTicket)}`);
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "No se pudo bajar el archivo");
      const plain = await decrypt(item.file.iv, await response.arrayBuffer());
      const url = URL.createObjectURL(new Blob([plain], { type: item.file.type || "application/octet-stream" }));
      blobUrls.push(url);
      card.querySelector("span").textContent = formatBytes(item.file.size);
      if (/^image\/(png|jpe?g|gif|webp|avif)$/.test(item.file.type) || (!item.file.type && /\.(png|jpe?g|gif|webp|avif)$/i.test(item.file.name))) card.prepend(el("img", { src: url, alt: item.file.name, className: "send-image" }));
      const save = el("button", { type: "button", className: "envs-button", textContent: "Descargar" });
      save.addEventListener("click", () => download(url, item.file.name));
      card.append(save);
    }
  };

  const startTimer = (seconds) => {
    const timer = $("timer");
    const until = Date.now() + seconds * 1000;
    timer.hidden = false;
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      timer.textContent = `Se oculta en ${left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `${left} s`}`;
      timer.dataset.low = left <= 10 ? "1" : "0";
      if (left > 0) return void setTimeout(tick, 250);
      $("body").replaceChildren();
      for (const url of blobUrls.splice(0)) URL.revokeObjectURL(url);
      key = null;
      $("shown").hidden = true;
      $("hidden-card").hidden = false;
    };
    tick();
  };

  $("open-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("reveal");
    button.disabled = true;
    $("error").textContent = "";
    try {
      const response = await fetch(`/v1/shares/${encodeURIComponent(id)}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: $("password").value || undefined }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Este link no existe o ya venció");
      key = await crypto.subtle.importKey("raw", fromBase64url(keyText), "AES-GCM", false, ["decrypt"]);
      const left = body.viewsLeft === null ? "" : body.viewsLeft === 0 ? "Era la última vista: guárdalo ahora." : `Quedan ${body.viewsLeft} ${body.viewsLeft === 1 ? "vista" : "vistas"}.`;
      $("meta").textContent = left;
      $("intro").hidden = true;
      $("shown").hidden = false;
      history.replaceState(null, "", location.pathname);
      await render(body);
      if (body.viewSeconds) startTimer(body.viewSeconds);
    } catch (error) {
      $("intro").hidden = false;
      $("shown").hidden = true;
      $("error").textContent = error.message;
      button.disabled = false;
    }
  });
})();
