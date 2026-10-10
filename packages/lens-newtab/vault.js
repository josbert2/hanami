// Contraseñas en cada web: una llave en los campos de login abre las cuentas guardadas en Workspaces para este sitio y
// las llena con un clic (Alt+Shift+L llena sin mouse). Al iniciar sesión con una cuenta que no está, la página
// siguiente ofrece guardarla. Las contraseñas pasan solo por vault-bg.js; acá nunca se listan, solo se llenan.
"use strict";
(() => {
  if (window.top !== window || window.__lensVault) return;
  window.__lensVault = true;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^(4360|5180|5181)$/.test(location.port)) return;
  const OFFER_CHECK_MS = 1500;
  const CHIP_PX = 22;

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
  const passwordFields = () => [...document.querySelectorAll('input[type="password"]')].filter(isVisible);
  const USER_TYPES = new Set(["text", "email", "tel", ""]);
  // The username is the last visible text-like field before the password, in its form (or the page).
  const usernameFor = (password) => {
    const scope = password.form ?? document;
    const candidates = [...scope.querySelectorAll("input")].filter((input) => USER_TYPES.has((input.getAttribute("type") ?? "").toLowerCase()) && isVisible(input));
    const before = candidates.filter((input) => input.compareDocumentPosition(password) & Node.DOCUMENT_POSITION_FOLLOWING);
    return before.at(-1) ?? null;
  };
  const loginFor = (field) => {
    if (field.type === "password") return { password: field, username: usernameFor(field) };
    const password = passwordFields().find((candidate) => usernameFor(candidate) === field);
    return password ? { password, username: field } : null;
  };
  const isLoginField = (target) => target instanceof HTMLInputElement && (target.type === "password" || Boolean(loginFor(target)));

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
    .chip { width: ${CHIP_PX}px; height: ${CHIP_PX}px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 7px; background: #202020; color: #f472b6; box-shadow: inset 0 0 0 1px #2e2e2e, 0 4px 12px -6px rgba(0,0,0,.6); cursor: pointer; }
    .chip:hover { background: #262626; }
    .chip svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .menu { width: 290px; padding: 6px; border-radius: 14px; background: #1d1d1f; box-shadow: inset 0 0 0 1px #2e2e2e, 0 18px 40px -16px rgba(0,0,0,.75); }
    .head { display: flex; align-items: center; gap: 6px; padding: 6px 8px 8px; color: #a3a3a3; font-size: 11.5px; font-weight: 500; }
    .head i { width: 6px; height: 6px; border-radius: 50%; background: #f472b6; }
    .row { width: 100%; display: grid; gap: 2px; padding: 8px 10px; border: 0; border-radius: 10px; background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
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
    .card .acts { display: flex; gap: 6px; justify-content: flex-end; }
    @keyframes in { from { opacity: 0; transform: translateY(-6px); } }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
  </style><button class="chip" type="button" aria-label="Contraseñas de Workspaces" hidden><svg viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2"/></svg></button><div class="menu" role="menu" hidden></div><div class="card" role="dialog" hidden></div>`;
  const chip = shadow.querySelector(".chip");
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
    chip.style.left = `${box.right - CHIP_PX - 6}px`;
    chip.style.top = `${box.top + (box.height - CHIP_PX) / 2}px`;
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
  const showChip = (field) => {
    mount();
    anchor = field;
    chip.hidden = false;
    placeChip();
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

  const renderMenu = (state) => {
    const login = anchor ? loginFor(anchor) : null;
    const head = `<div class="head"><i></i>Contraseñas de Workspaces</div>`;
    if (!state || state.state === "offline") return `${head}<div class="note">Workspaces no está abierto en esta PC.</div>`;
    if (state.state === "unlinked") return `${head}<div class="note">Vincula la extensión: en Workspaces, <b>Ajustes → Contraseñas → Vincular extensión</b>, y escribe el código.</div><form data-act="pair"><input name="code" inputmode="numeric" maxlength="6" placeholder="Código" autocomplete="off"><button class="button">Vincular</button></form><div class="error" hidden></div>`;
    if (state.state === "locked") return `${head}<div class="note">La bóveda está bloqueada.</div><form data-act="unlock"><input name="pin" type="password" inputmode="numeric" placeholder="PIN" autocomplete="off"><button class="button">Desbloquear</button></form><div class="error" hidden></div>`;
    if (!state.logins.length) return `${head}<div class="note">No hay logins guardados para <b>${esc(location.hostname)}</b>. Inicia sesión y te ofrezco guardarlo.</div>`;
    const rows = state.logins
      .map((entry) =>
        entry.id === confirmId
          ? `<button class="row is-confirm" data-fill="${esc(entry.id)}" data-confirmed="1"><b>${esc(entry.label)}</b><span>Es de producción: toca otra vez para llenarlo</span></button>`
          : `<button class="row" data-fill="${esc(entry.id)}"><b>${esc(entry.label)}${entry.needsConfirm ? '<span class="tag">Producción</span>' : ""}</b><span>${esc(entry.username)}</span></button>`,
      )
      .join("");
    return `${head}${rows}${login ? "" : '<div class="note">No encontré el campo de contraseña.</div>'}`;
  };

  let lastState = null;
  const openMenu = async () => {
    if (!anchor) return;
    menu.innerHTML = `<div class="head"><i></i>Contraseñas de Workspaces</div><div class="note">Buscando…</div>`;
    menu.hidden = false;
    placeChip();
    lastState = await send({ type: "vault-state" });
    menu.innerHTML = renderMenu(lastState);
    placeChip();
    menu.querySelector("input")?.focus();
  };

  menu.addEventListener("click", (event) => {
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
  let lastOffer = "";
  const offerFromPage = () => {
    const password = passwordFields().find((input) => input.value);
    const username = password ? usernameFor(password)?.value?.trim() : "";
    if (!password || !username || lastOffer === `${username}\n${password.value}`) return;
    lastOffer = `${username}\n${password.value}`;
    void send({ type: "vault-offer", username, password: password.value });
    // A login that doesn't leave the page (a single-page app) gets the card here, once its form is gone: a wrong
    // password leaves the form on screen, and that one isn't worth saving.
    window.setTimeout(() => {
      if (!passwordFields().length) void showOffer();
    }, OFFER_CHECK_MS);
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
    card.innerHTML = `<div><b>¿Guardar este login en Workspaces?</b><p>${esc(offer.username)} · ${esc(new URL(offer.origin).hostname)}</p></div><div class="acts"><button class="button is-ghost" data-save="0">Ahora no</button><button class="button" data-save="1">Guardar</button></div>`;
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
