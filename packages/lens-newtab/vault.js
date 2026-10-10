// Contraseñas en cada web: una llave en los campos de login abre las cuentas guardadas en Workspaces para este sitio y
// las llena con un clic (Alt+Shift+L llena sin mouse). Al iniciar sesión con una cuenta que no está, la página
// siguiente ofrece guardarla. Las contraseñas pasan solo por vault-bg.js; acá nunca se listan, solo se llenan.
"use strict";
(() => {
  if (window.top !== window || window.__lensVault) return;
  window.__lensVault = true;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^(4360|5180|5181)$/.test(location.port)) return;
  const OFFER_CHECK_MS = 1500;
  const STATE_FRESH_MS = 5000;
  const CHIP_HEIGHT_PX = 26;
  const KEY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.79 4.22c-2.96-2.95-7.76-2.95-10.7 0-2.07 2.05-2.69 5-1.89 7.6L2.5 16.52c-.33.34-.56 1.01-.49 1.49l.3 2.18c.11.72.78 1.4 1.5 1.5l2.18.3c.48.07 1.15-.15 1.49-.5l.82-.82a.5.5 0 0 0 0-.71l-1.94-1.94a.75.75 0 1 1 1.06-1.06l1.95 1.95c.19.19.51.19.7 0l2.12-2.11c2.59.81 5.54.18 7.6-1.87 2.95-2.95 2.95-7.76 0-10.71ZM14.5 12a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>';

  const send = (message) =>
    new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (value) => resolve(chrome.runtime.lastError ? null : value));
      } catch {
        resolve(null);
      }
    });
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ── Login fields ──────────────────────────────────────────────────────────────────────────────────────────────
  const isVisible = (input) => input.offsetParent !== null && !input.disabled && !input.readOnly && input.getBoundingClientRect().width > 30;
  const USER_TYPES = new Set(["text", "email", "tel", ""]);
  const typeOf = (input) => (input.getAttribute("type") ?? "").toLowerCase();
  const isTextLike = (input) => USER_TYPES.has(typeOf(input)) && isVisible(input);
  // A login is small: more text fields than this around a password means a bigger form (a product with a PIN, a
  // profile with "change password"), where only fields that say they're the username count.
  const LOGIN_MAX_TEXT_FIELDS = 3;
  const USERNAME_HINT = /user|usuario|e-?mail|correo|login|account|cuenta|rut|dni|identif|nombre.?de.?usuario/i;

  // The login's box: its form, or the nearest ancestor holding the password and a few fields.
  const scopeOf = (password) => {
    if (password.form) return password.form;
    let scope = password.parentElement;
    while (scope && scope !== document.body && [...scope.querySelectorAll("input")].filter(isTextLike).length < 1) scope = scope.parentElement;
    return scope ?? document.body;
  };
  const labelOf = (input) => [input.name, input.id, input.placeholder, input.getAttribute("aria-label"), input.getAttribute("autocomplete"), input.labels?.[0]?.textContent].filter(Boolean).join(" ");
  const looksLikeUsername = (input) => typeOf(input) === "email" || /username|email/.test(input.getAttribute("autocomplete") ?? "") || USERNAME_HINT.test(labelOf(input));

  // The username: in the password's own login box, the last text-like field before it that looks like a username (or
  // the only text field of a small login form).
  const usernameFor = (password) => {
    const fields = [...scopeOf(password).querySelectorAll("input")].filter(isTextLike);
    const before = fields.filter((input) => input.compareDocumentPosition(password) & Node.DOCUMENT_POSITION_FOLLOWING);
    const hinted = before.filter(looksLikeUsername).at(-1);
    if (hinted) return hinted;
    return fields.length <= LOGIN_MAX_TEXT_FIELDS && before.length === 1 ? before[0] : null;
  };
  // A password field belongs to a login unless it sits in a big form without a username (a PIN in a product form).
  const isLoginPassword = (password) => {
    if (!isVisible(password)) return false;
    const fields = [...scopeOf(password).querySelectorAll("input")].filter(isTextLike);
    return fields.length <= LOGIN_MAX_TEXT_FIELDS || Boolean(usernameFor(password));
  };
  const passwordFields = () => [...document.querySelectorAll('input[type="password"]')].filter(isLoginPassword);
  const loginFor = (field) => {
    if (field.type === "password") return isLoginPassword(field) ? { password: field, username: usernameFor(field) } : null;
    const password = passwordFields().find((candidate) => usernameFor(candidate) === field);
    return password ? { password, username: field } : null;
  };
  const isLoginField = (target) => target instanceof HTMLInputElement && Boolean(loginFor(target));

  // A value typed "for real": frameworks (React, Vue) listen to input events, not to the property.
  const setValue = (input, value) => {
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    input.focus();
    setter ? setter.call(input, value) : (input.value = value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  // ── UI (one shadow root for the chip, the menu and the save card) ─────────────────────────────────────────────
  const host = document.createElement("lens-vault");
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `<style>
    :host { all: initial; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .chip, .menu, .card { position: fixed; z-index: 2147483647; font: 13px/1.4 Inter, system-ui, -apple-system, sans-serif; color: #ededed; -webkit-font-smoothing: antialiased; }
    .chip { height: ${CHIP_HEIGHT_PX}px; min-width: ${CHIP_HEIGHT_PX}px; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 0 7px; border: 0; border-radius: 99px; background: #1d1d1f; color: #ededed; font: 600 11.5px/1 Inter, system-ui, sans-serif; box-shadow: 0 4px 12px -6px rgba(0,0,0,.5); cursor: pointer; }
    .chip:has(.count:not([hidden])) { padding: 0 9px 0 7px; }
    .chip:hover { background: #262628; }
    .chip svg { width: 14px; height: 14px; fill: #f472b6; }
    .menu { width: 290px; padding: 6px; border-radius: 14px; background: #1d1d1f; box-shadow: inset 0 0 0 1px #2e2e2e, 0 18px 40px -16px rgba(0,0,0,.75); }
    .head { display: flex; align-items: center; gap: 6px; padding: 6px 8px 8px; color: #a3a3a3; font-size: 11.5px; font-weight: 500; }
    .head i { width: 6px; height: 6px; border-radius: 50%; background: #f472b6; }
    .row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px; border: 0; border-radius: 10px; background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
    .who { flex: 1; min-width: 0; display: grid; gap: 1px; }
    .fav { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 8px; background: #fce7f3; color: #be185d; font: 700 13px/1 Inter, sans-serif; overflow: hidden; }
    .fav img { width: 100%; height: 100%; object-fit: contain; background: #fff; padding: 3px; }
    .fav.plus { background: rgba(244,114,182,.14); color: #f472b6; font-size: 17px; font-weight: 500; }
    .sep { height: 1px; margin: 4px 8px; background: #2e2e2e; }
    .foot { width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px; border: 0; border-radius: 10px; background: transparent; color: #a3a3a3; font: 500 12px Inter, system-ui, sans-serif; text-align: left; cursor: pointer; }
    .foot:hover { background: rgba(255,255,255,.07); color: #ededed; }
    .foot svg { width: 14px; height: 14px; fill: #f472b6; }
    .row:hover, .row:focus-visible { background: rgba(255,255,255,.07); outline: none; }
    .row b { font-weight: 600; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row span { color: #a3a3a3; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row.is-confirm { background: rgba(245,165,36,.14); }
    .row.is-confirm span { color: #f5a524; }
    .tag { margin-left: 6px; padding: 1px 6px; border-radius: 99px; background: rgba(245,165,36,.16); color: #f5a524; font-size: 10.5px; font-weight: 600; }
    .note { padding: 6px 10px 10px; color: #a3a3a3; font-size: 12px; text-wrap: pretty; }
    .note b { color: #ededed; font-weight: 600; }
    form { display: flex; gap: 6px; padding: 0 6px 6px; }
    input { flex: 1; min-width: 0; height: 34px; padding: 0 10px; border: 0; border-radius: 9px; outline: none; background: rgba(255,255,255,.07); color: #ededed; font: 600 14px ui-monospace, monospace; letter-spacing: .08em; box-shadow: inset 0 0 0 1px #2e2e2e; }
    input:focus { box-shadow: inset 0 0 0 1px rgba(255,255,255,.3); }
    .button { height: 34px; padding: 0 12px; border: 0; border-radius: 9px; background: #ededed; color: #1a1a1a; font: 600 12.5px Inter, system-ui, sans-serif; cursor: pointer; }
    .button.is-ghost { background: transparent; color: #ededed; box-shadow: inset 0 0 0 1px #2e2e2e; }
    .button:focus-visible, .chip:focus-visible { outline: 2px solid #f472b6; outline-offset: 1px; }
    .error { padding: 0 10px 8px; color: #ff8d97; font-size: 12px; }
    .card { right: 20px; top: 20px; width: 320px; padding: 14px; border-radius: 16px; background: #1d1d1f; box-shadow: inset 0 0 0 1px #2e2e2e, 0 18px 40px -16px rgba(0,0,0,.75); display: grid; gap: 10px; animation: in 220ms cubic-bezier(.22,1,.36,1) both; }
    .card b { font-weight: 600; }
    .card p { margin: 0; color: #a3a3a3; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .card-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .card-top > div { min-width: 0; }
    .card .acts { display: flex; gap: 6px; justify-content: flex-end; }
    @keyframes in { from { opacity: 0; transform: translateY(-6px); } }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
  </style><button class="chip" type="button" aria-label="Contraseñas de Workspaces" hidden>${KEY_ICON}<span class="count" hidden></span></button><div class="menu" role="menu" hidden></div><div class="card" role="dialog" hidden></div>`;
  const chip = shadow.querySelector(".chip");
  // A favicon that doesn't load gives way to the site's initial.
  shadow.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.parentElement?.classList.contains("fav")) return;
    image.parentElement.textContent = image.parentElement.dataset.initial ?? "?";
  }, true);
  const menu = shadow.querySelector(".menu");
  const card = shadow.querySelector(".card");
  const mount = () => {
    if (!host.isConnected) document.documentElement.append(host);
  };

  let anchor = null;
  let confirmId = "";

  const placeChip = () => {
    if (!anchor || !anchor.isConnected) return hideChip();
    const box = anchor.getBoundingClientRect();
    chip.style.left = `${box.right - chip.offsetWidth - 7}px`;
    chip.style.top = `${box.top + (box.height - CHIP_HEIGHT_PX) / 2}px`;
    if (!menu.hidden) {
      menu.style.left = `${Math.min(box.left, innerWidth - 300)}px`;
      menu.style.top = `${box.bottom + 6}px`;
    }
  };
  const hideChip = () => {
    chip.hidden = true;
    menu.hidden = true;
    anchor = null;
  };
  // The site's state, read once every few seconds: the chip's count and the menu share it.
  let siteState = { at: 0, value: null };
  const readState = async (isFresh = false) => {
    if (!isFresh && siteState.value && Date.now() - siteState.at < STATE_FRESH_MS) return siteState.value;
    siteState = { at: Date.now(), value: await send({ type: "vault-state" }) };
    return siteState.value;
  };
  const showCount = (state) => {
    const count = shadow.querySelector(".count");
    const total = state?.state === "ready" ? state.logins.length : 0;
    count.textContent = String(total);
    count.hidden = !total;
    chip.setAttribute("aria-label", total ? `Contraseñas de Workspaces: ${total} para este sitio` : "Contraseñas de Workspaces");
    placeChip();
  };
  const showChip = (field) => {
    mount();
    anchor = field;
    chip.hidden = false;
    placeChip();
    void readState().then(showCount);
  };

  const closeMenu = () => {
    menu.hidden = true;
    confirmId = "";
  };

  const fillWith = async (login, id, isConfirmed) => {
    const result = await send({ type: "vault-fill", id, confirmed: isConfirmed });
    if (result?.status === 409) {
      confirmId = id;
      return openMenu();
    }
    if (result?.status === 423) return openMenu();
    if (!result?.ok) return;
    setValue(login.username, result.username);
    setValue(login.password, result.password);
    closeMenu();
  };

  const initialOf = (name) => esc(String(name ?? "?").trim()[0]?.toUpperCase() ?? "?");
  const faviconOf = (entry) => {
    const initial = initialOf(entry.siteName || entry.label);
    return entry.icon ? `<span class="fav" data-initial="${initial}"><img src="${esc(entry.icon)}" alt=""></span>` : `<span class="fav">${initial}</span>`;
  };
  const openFoot = `<div class="sep"></div><button class="foot" data-open="1">${KEY_ICON}Abrir Contraseñas en Workspaces</button>`;
  // What's typed in this login right now, if it's complete and not one of the saved ones.
  const typedLogin = (state) => {
    const login = anchor ? loginFor(anchor) : null;
    const username = login?.username?.value?.trim() ?? "";
    const password = login?.password?.value ?? "";
    if (!username || !password) return null;
    return { username, password, isKnown: (state?.logins ?? []).some((entry) => entry.username === username) };
  };
  const saveRow = (state) => {
    const typed = typedLogin(state);
    if (!typed) return "";
    return `<button class="row" data-save-now="1"><span class="fav plus">+</span><span class="who"><b>${typed.isKnown ? "Actualizar la contraseña" : "Guardar en Workspaces"}</b><span>${esc(typed.username)}</span></span></button>`;
  };
  const saveTyped = async (typed) => {
    const result = await send({ type: "vault-save-now", username: typed.username, password: typed.password, siteName: siteName(), iconUrl: iconUrl() });
    if (result?.status === 423) return openMenu();
    lastOffer = `${typed.username}\n${typed.password}`;
    menu.innerHTML = `<div class="head"><i></i>Contraseñas de Workspaces</div><div class="note">${result?.ok ? `<b>${result.isUpdate ? "Contraseña actualizada" : "Guardado"}</b> · ${esc(typed.username)}` : esc(result?.error || "No lo pude guardar")}</div>`;
    showCount(await readState(true));
    window.setTimeout(closeMenu, 1600);
  };
  const renderMenu = (state) => {
    const login = anchor ? loginFor(anchor) : null;
    const head = `<div class="head"><i></i>Contraseñas de Workspaces</div>`;
    if (!state || state.state === "offline") return `${head}<div class="note">Workspaces no está abierto en esta PC.</div>`;
    if (state.state === "unlinked") return `${head}<div class="note">Vincula la extensión: en Workspaces, <b>Ajustes → Contraseñas → Vincular extensión</b>, y escribe el código.</div><form data-act="pair"><input name="code" inputmode="numeric" maxlength="6" placeholder="Código" autocomplete="off"><button class="button">Vincular</button></form><div class="error" hidden></div>`;
    if (state.state === "locked") return `${head}<div class="note">La bóveda está bloqueada.</div><form data-act="unlock"><input name="pin" type="password" inputmode="numeric" placeholder="PIN" autocomplete="off"><button class="button">Desbloquear</button></form><div class="error" hidden></div>`;
    if (!state.logins.length) return `${head}<div class="note">No hay logins guardados para <b>${esc(location.hostname)}</b>.</div>${typedLogin(state) ? saveRow(state) : ""}${openFoot}`;
    const rows = state.logins
      .map((entry) =>
        entry.id === confirmId
          ? `<button class="row is-confirm" data-fill="${esc(entry.id)}" data-confirmed="1">${faviconOf(entry)}<span class="who"><b>${esc(entry.label || entry.siteName)}</b><span>Es de producción: toca otra vez para llenarlo</span></span></button>`
          : `<button class="row" data-fill="${esc(entry.id)}">${faviconOf(entry)}<span class="who"><b>${esc(entry.label || entry.siteName)}</b><span>${esc(entry.username)}</span></span>${entry.needsConfirm ? '<span class="tag">Producción</span>' : ""}</button>`,
      )
      .join("");
    return `${rows}${login ? "" : '<div class="note">No encontré el campo de contraseña.</div>'}${typedLogin(state) ? `<div class="sep"></div>${saveRow(state)}` : ""}${openFoot}`;
  };

  const openMenu = async () => {
    if (!anchor) return;
    menu.innerHTML = `<div class="head"><i></i>Contraseñas de Workspaces</div><div class="note">Buscando…</div>`;
    menu.hidden = false;
    placeChip();
    const state = await readState(true);
    showCount(state);
    menu.innerHTML = renderMenu(state);
    placeChip();
    menu.querySelector("input")?.focus();
  };

  menu.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-save-now]")) {
      const typed = typedLogin(siteState.value);
      if (typed) void saveTyped(typed);
      return;
    }
    if (event.target.closest?.("[data-open]")) {
      void send({ type: "vault-open" });
      return closeMenu();
    }
    const row = event.target.closest?.("[data-fill]");
    if (!row || !anchor) return;
    const login = loginFor(anchor);
    if (login) void fillWith(login, row.dataset.fill, row.dataset.confirmed === "1");
  });
  menu.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const value = form.querySelector("input")?.value ?? "";
    const result = await send(form.dataset.act === "pair" ? { type: "vault-pair", code: value } : { type: "vault-unlock", pin: value });
    if (result?.ok) return openMenu();
    const error = menu.querySelector(".error");
    if (error) {
      error.textContent = result?.error || "No funcionó";
      error.hidden = false;
    }
  });
  chip.addEventListener("mousedown", (event) => event.preventDefault());
  chip.addEventListener("click", () => (menu.hidden ? void openMenu() : closeMenu()));

  document.addEventListener("focusin", (event) => {
    if (host.contains(event.target)) return;
    if (isLoginField(event.target)) showChip(event.target);
    else if (event.target instanceof HTMLElement && event.target.matches("input, textarea, select, [contenteditable]")) hideChip();
  }, true);
  document.addEventListener("pointerdown", (event) => {
    if (event.composedPath().includes(host) || event.target === anchor) return;
    if (!menu.hidden) closeMenu();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) closeMenu();
  }, true);
  addEventListener("scroll", placeChip, true);
  addEventListener("resize", placeChip);

  // Alt+Shift+L: one login for this site fills straight away; more (or none) open the menu on the first field.
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== "vault-shortcut") return;
    const password = passwordFields()[0];
    if (!password) return;
    const field = usernameFor(password) ?? password;
    showChip(field);
    void send({ type: "vault-state" }).then((state) => {
      const login = loginFor(field);
      if (state?.state === "ready" && state.logins.length === 1 && login && !state.logins[0].needsConfirm) return fillWith(login, state.logins[0].id, false);
      return openMenu();
    });
  });

  // ── Offering to save ──────────────────────────────────────────────────────────────────────────────────────────
  // The site as people know it: its declared name, else the title before " | " or " · ", else the host.
  const siteName = () =>
    document.querySelector('meta[property="og:site_name"]')?.content?.trim() ||
    document.querySelector('meta[name="application-name"]')?.content?.trim() ||
    document.title.split(/\s[|·—–-]\s/).at(-1)?.trim() ||
    location.hostname;
  // The biggest declared icon up to 64px, else /favicon.ico.
  const iconUrl = () => {
    const links = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')];
    const sizeOf = (link) => Number((link.getAttribute("sizes") ?? "").split("x")[0]) || 16;
    const best = links.filter((link) => sizeOf(link) <= 64).sort((first, second) => sizeOf(second) - sizeOf(first))[0] ?? links[0];
    try {
      return new URL(best?.getAttribute("href") ?? "/favicon.ico", location.href).href;
    } catch {
      return `${location.origin}/favicon.ico`;
    }
  };
  let lastOffer = "";
  const offerFromPage = () => {
    const password = passwordFields().find((input) => input.value);
    const username = password ? usernameFor(password)?.value?.trim() : "";
    if (!password || !username || lastOffer === `${username}\n${password.value}`) return;
    lastOffer = `${username}\n${password.value}`;
    void send({ type: "vault-offer", username, password: password.value, siteName: siteName(), iconUrl: iconUrl() });
    // A login that doesn't leave the page (a single-page app) gets the card here; if the password was wrong, "Ahora no".
    window.setTimeout(() => void showOffer(), OFFER_CHECK_MS);
  };
  document.addEventListener("submit", (event) => {
    if (event.target instanceof HTMLFormElement && event.target.querySelector('input[type="password"]')) offerFromPage();
  }, true);
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest('button, input[type="submit"], [role="button"]') && passwordFields().some((input) => input.value)) offerFromPage();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement && isLoginField(event.target)) offerFromPage();
  }, true);

  const showOffer = async () => {
    const result = await send({ type: "vault-pending" });
    const offer = result?.offer;
    if (!offer) return;
    mount();
    const where = offer.siteName || new URL(offer.origin).hostname;
    const icon = /^https?:/.test(offer.iconUrl ?? "") ? `<span class="fav" data-initial="${initialOf(where)}"><img src="${esc(offer.iconUrl)}" alt=""></span>` : `<span class="fav">${initialOf(where)}</span>`;
    card.innerHTML = `<div class="card-top">${icon}<div><b>¿Guardar este login?</b><p>${esc(where)} · ${esc(offer.username)}</p></div></div><div class="acts"><button class="button is-ghost" data-save="0">Ahora no</button><button class="button" data-save="1">Guardar</button></div>`;
    card.hidden = false;
  };
  card.addEventListener("click", async (event) => {
    const button = event.target.closest?.("[data-save]");
    if (!button) return;
    const accept = button.dataset.save === "1";
    const result = await send({ type: "vault-save", accept });
    if (!accept) {
      card.hidden = true;
      return;
    }
    card.innerHTML = `<div><b>${result?.ok ? (result.isUpdate ? "Contraseña actualizada" : "Guardado en Workspaces") : "No lo pude guardar"}</b><p>${result?.ok ? "Ajustes → Contraseñas" : esc(result?.error || "Workspaces no responde")}</p></div>`;
    window.setTimeout(() => (card.hidden = true), 2500);
  });
  void showOffer();
})();
