// Enviar (como Bitwarden Send): a text, link, password, env or file, encrypted here with a fresh AES key. The server
// keeps the ciphertext and the options (date, views, view time, password); the key goes only in the link's #fragment.
// The session is the same one Mis envs uses (this tab only).
(() => {
  const SESSION_KEY = "lens-envs-session";
  const DEVICE_NAME = "Web · Enviar";
  const MAX_FILE_BYTES = 200 * 1024 * 1024;
  const KIND_LABELS = { env: "Env", text: "Texto", url: "Link", secret: "Clave", file: "Archivo" };
  const $ = (id) => document.getElementById(id);
  const encoder = new TextEncoder();
  let session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");

  const base64url = (bytes) => {
    let text = "";
    for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const formatBytes = (size) => (size < 1024 ? `${size} B` : size < 1048576 ? `${Math.round(size / 1024)} KB` : `${(size / 1048576).toFixed(1).replace(".", ",")} MB`);
  const flash = (button, text) => {
    const before = button.textContent;
    button.textContent = text;
    setTimeout(() => (button.textContent = before), 1400);
  };

  const show = (step) => {
    for (const id of ["step-login", "step-send"]) $(id).hidden = id !== step;
    $("who").hidden = $("logout").hidden = !session;
    $("who").textContent = session?.email ?? "";
  };
  const forgetSession = () => {
    session = null;
    sessionStorage.removeItem(SESSION_KEY);
    show("step-login");
  };
  const api = async (path, options = {}) => {
    const response = await fetch(`/v1${path}`, {
      ...options,
      headers: { ...(typeof options.body === "string" ? { "Content-Type": "application/json" } : {}), ...(session ? { Authorization: `Bearer ${session.token}` } : {}), ...options.headers },
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && session) {
      forgetSession();
      throw new Error("La sesión se cerró: vuelve a entrar");
    }
    if (!response.ok) throw new Error(body.error || `Error ${response.status}`);
    return body;
  };

  // ── Compose ──
  const form = $("compose");
  const kind = () => form.kind.value;
  const syncKind = () => {
    for (const section of form.querySelectorAll(".send-kind")) section.hidden = section.dataset.kind !== kind();
    form.querySelector("[data-note]").hidden = kind() === "env";
  };
  form.addEventListener("change", (event) => event.target.name === "kind" && syncKind());
  syncKind();

  const pickFile = (file) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      $("compose-error").textContent = "El archivo pesa más de 200 MB.";
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(file);
    $("file").files = transfer.files;
    $("drop-title").textContent = file.name;
    $("drop-sub").textContent = `${formatBytes(file.size)} · toca para cambiarlo`;
    $("drop").dataset.filled = "1";
    if (!form.title.value) form.title.value = file.name;
  };
  $("file").addEventListener("change", () => pickFile($("file").files[0]));
  for (const type of ["dragenter", "dragover"]) $("drop").addEventListener(type, (event) => (event.preventDefault(), ($("drop").dataset.over = "1")));
  for (const type of ["dragleave", "drop"]) $("drop").addEventListener(type, () => delete $("drop").dataset.over);
  $("drop").addEventListener("drop", (event) => (event.preventDefault(), pickFile(event.dataTransfer.files[0])));

  const payload = () => {
    const title = form.title.value.trim();
    const note = kind() === "env" ? undefined : form.note.value.trim() || undefined;
    if (kind() === "text") {
      if (!form.text.value.trim()) throw new Error("Escribe el texto");
      return { v: 2, kind: "text", title, text: form.text.value, note };
    }
    if (kind() === "url") {
      if (!/^https?:\/\/\S+$/i.test(form.url.value.trim())) throw new Error("El link tiene que empezar con http:// o https://");
      return { v: 2, kind: "url", title, url: form.url.value.trim(), note };
    }
    if (kind() === "secret") {
      if (!form.secret.value) throw new Error("Falta la contraseña a compartir");
      return { v: 2, kind: "secret", title, site: form.site.value.trim() || undefined, username: form.username.value.trim() || undefined, password: form.secret.value, note };
    }
    if (kind() === "env") {
      if (!form.env.value.trim()) throw new Error("Pega el env");
      return { v: 2, kind: "env", title, text: form.env.value };
    }
    if (!$("file").files[0]) throw new Error("Elige un archivo");
    return { v: 2, kind: "file", title, note };
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const create = $("create");
    $("compose-error").textContent = "";
    create.disabled = true;
    try {
      const item = payload();
      const shareKey = crypto.getRandomValues(new Uint8Array(32));
      const aes = await crypto.subtle.importKey("raw", shareKey, "AES-GCM", false, ["encrypt"]);
      const seal = async (bytes) => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        return { iv: base64url(iv), bytes: new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, bytes)) };
      };
      let fileCipher = null;
      if (item.kind === "file") {
        const file = $("file").files[0];
        create.textContent = "Cifrando…";
        fileCipher = await seal(new Uint8Array(await file.arrayBuffer()));
        item.file = { name: file.name, type: file.type, size: file.size, iv: fileCipher.iv };
      }
      const sealed = await seal(encoder.encode(JSON.stringify(item)));
      const result = await api("/shares", {
        method: "POST",
        body: JSON.stringify({
          name: item.title,
          kind: item.kind,
          data: { v: 2, iv: sealed.iv, ciphertext: base64url(sealed.bytes) },
          expiresIn: Number(form.expires.value),
          maxViews: form.views.value ? Number(form.views.value) : null,
          viewSeconds: form.seconds.value ? Number(form.seconds.value) : null,
          password: form.password.value || undefined,
        }),
      });
      if (fileCipher) {
        create.textContent = "Subiendo…";
        await api(`/shares/${result.id}/file`, { method: "PUT", body: fileCipher.bytes, headers: { "Content-Type": "application/octet-stream" } });
      }
      const link = `${location.origin}/s/#${result.id}.${base64url(shareKey)}`;
      $("link").value = link;
      $("result").hidden = false;
      $("link").select();
      void navigator.clipboard.writeText(link).then(() => flash($("copy-link"), "Copiado"), () => {});
      for (const name of ["text", "url", "site", "username", "secret", "env", "note", "password"]) form[name].value = "";
      await renderShares();
    } catch (error) {
      $("compose-error").textContent = error.message;
    } finally {
      create.disabled = false;
      create.textContent = "Crear link";
    }
  });
  $("copy-link").addEventListener("click", () => navigator.clipboard.writeText($("link").value).then(() => flash($("copy-link"), "Copiado")));

  // ── Mis envíos ──
  const shareTime = (time) => {
    const minutes = Math.round((time - Date.now()) / 60000);
    if (minutes <= 0) return "vencido";
    if (minutes < 60) return `vence en ${minutes} min`;
    const hours = Math.round(minutes / 60);
    return hours < 48 ? `vence en ${hours} h` : `vence en ${Math.round(hours / 24)} días`;
  };
  const renderShares = async () => {
    const section = $("shares");
    let shares = [];
    try {
      shares = (await api("/shares")).shares;
    } catch (error) {
      section.textContent = error.message;
      return;
    }
    section.replaceChildren(Object.assign(document.createElement("h2"), { textContent: "Mis envíos" }));
    if (!shares.length) section.append(Object.assign(document.createElement("p"), { className: "envs-shares-empty", textContent: "Todavía no mandaste nada." }));
    for (const share of shares) {
      const row = document.createElement("div");
      row.className = "envs-share-row";
      row.dataset.active = share.isActive ? "1" : "0";
      const text = document.createElement("div");
      text.className = "envs-row-text";
      const name = document.createElement("b");
      name.textContent = share.name;
      const views = share.maxViews === null ? `${share.views} ${share.views === 1 ? "vista" : "vistas"}` : `${share.views} de ${share.maxViews}`;
      const extras = [KIND_LABELS[share.kind] ?? "Env", share.hasPassword ? "con contraseña" : "", share.viewSeconds ? `se ve ${share.viewSeconds < 60 ? `${share.viewSeconds} s` : `${Math.round(share.viewSeconds / 60)} min`}` : "", share.fileSize ? formatBytes(share.fileSize) : ""].filter(Boolean);
      const meta = document.createElement("span");
      meta.textContent = `${extras.join(" · ")} · ${views} · ${share.isActive ? shareTime(share.expiresAt) : "ya no sirve"}`;
      text.append(name, meta);
      row.append(text);
      if (share.isActive) {
        const revoke = document.createElement("button");
        revoke.type = "button";
        revoke.className = "envs-ghost";
        revoke.textContent = "Anular";
        revoke.addEventListener("click", () => {
          if (revoke.dataset.confirm !== "1") return void ((revoke.dataset.confirm = "1"), (revoke.textContent = "¿Anular?"));
          api(`/shares/${share.id}`, { method: "DELETE" }).then(renderShares, (error) => alert(error.message));
        });
        row.append(revoke);
      }
      section.append(row);
    }
  };

  // ── Login ──
  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const login = event.currentTarget;
    const submit = login.querySelector("button");
    $("login-error").textContent = "";
    submit.disabled = true;
    try {
      const result = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: login.email.value, password: login.password.value, device: DEVICE_NAME }) });
      session = { token: result.token, deviceId: result.device.id, email: result.user.email };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      login.reset();
      show("step-send");
      await renderShares();
    } catch (error) {
      $("login-error").textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  $("logout").addEventListener("click", () => {
    if (session?.deviceId) void api(`/devices/${session.deviceId}`, { method: "DELETE" }).catch(() => {});
    forgetSession();
  });

  if (session) {
    show("step-send");
    void renderShares();
  } else show("step-login");
})();
