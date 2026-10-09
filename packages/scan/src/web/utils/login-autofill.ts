import { WORKSPACES_REQUEST_TIMEOUT_MS, WORKSPACES_URL } from "~web/constants";
import { readSavedDestination } from "~web/views/toolbar/agentation-send-bar";

export interface SavedLogin {
  id: string;
  label: string;
  username: string;
  password: string;
  env: "local" | "prod";
}

const LOGINS_CACHE_MS = 30_000;
const USER_FIELD = /user|email|e-mail|login|correo|usuario|account|cuenta/i;
const POPUP_HOST_ID = "react-scan-login-autofill";
export const GUARD_SVG = `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><ellipse cx="13" cy="17" rx="10" ry="8" fill="#ececec"/><rect x="9" y="15" width="2" height="3" rx="1" fill="#222"/><rect x="15" y="15" width="2" height="3" rx="1" fill="#222"/><path d="M5 10a8 5 0 0 1 16 0z" fill="#1f2a44"/><rect x="3.5" y="9.5" width="19" height="2.5" rx="1.2" fill="#121a2e"/><rect x="11.6" y="5.5" width="2.8" height="2.8" rx=".6" transform="rotate(45 13 6.9)" fill="#c6f432"/></svg>`;

let cachedLogins: { at: number; logins: Array<SavedLogin> } | null = null;

export const forgetSavedLogins = () => {
  cachedLogins = null;
};

export const fetchLogins = async (): Promise<Array<SavedLogin>> => {
  if (cachedLogins && Date.now() - cachedLogins.at < LOGINS_CACHE_MS) return cachedLogins.logins;
  const query = new URLSearchParams({ agent: readSavedDestination() });
  const response = await fetch(`${WORKSPACES_URL}/api/lens/credentials?${query}`, {
    signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS),
  }).catch(() => null);
  const payload: { credentials?: Array<SavedLogin> } | null = response?.ok ? await response.json() : null;
  cachedLogins = { at: Date.now(), logins: payload?.credentials ?? [] };
  return cachedLogins.logins;
};

export const isPasswordField = (input: HTMLInputElement) => input.type === "password";
// An email field is a user field by itself (two-step logins often have nothing else on the first screen).
export const isUserField = (input: HTMLInputElement) =>
  input.type === "email" ||
  (["text", "tel", ""].includes(input.type) &&
    USER_FIELD.test(`${input.name} ${input.id} ${input.autocomplete} ${input.placeholder} ${input.getAttribute("aria-label") ?? ""}`));

// React and friends ignore a plain .value write; the native setter plus input/change events is what they listen to.
const setNativeValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

const fillLogin = (anchor: HTMLInputElement, login: SavedLogin) => {
  const scope: ParentNode = anchor.form ?? anchor.closest("form, [role='dialog'], main, body") ?? document;
  const inputs = Array.from(scope.querySelectorAll<HTMLInputElement>("input"));
  const userField = isUserField(anchor) ? anchor : inputs.find(isUserField);
  const passwordField = isPasswordField(anchor) ? anchor : inputs.find(isPasswordField);
  if (userField) setNativeValue(userField, login.username);
  if (passwordField) setNativeValue(passwordField, login.password);
  (passwordField ?? userField)?.focus();
};

export const escapeText = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const POPUP_CSS = `
  .popup { position: fixed; z-index: 2147483646; width: 280px; padding: 6px; border-radius: 14px; background: #161618; color: #ededed; font: 13px/1.35 Inter, ui-sans-serif, system-ui, sans-serif; box-shadow: 0 18px 40px rgba(0,0,0,.4), inset 0 0 0 1px rgba(255,255,255,.08); }
  .head { display: flex; align-items: center; gap: 8px; padding: 4px 8px 6px; color: #a3a3a3; font-size: 11px; }
  .option { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .option:hover, .option[aria-selected="true"] { background: rgba(255,255,255,.08); }
  .text { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .text b { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .text small { color: #a3a3a3; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .prod { margin-left: 6px; padding: 1px 6px; border-radius: 99px; background: rgba(255,90,95,.18); color: #ffb3b5; font-size: 10px; font-weight: 600; }
  kbd { font: 500 10.5px ui-monospace, monospace; padding: 2px 6px; border-radius: 5px; background: rgba(255,255,255,.08); color: #a3a3a3; }
`;

// When a login field on the project's page gets focus, Lens offers the logins saved for this page's origin in
// Workspaces; picking one fills user and password. Nothing is submitted: you press the page's own button.
export const startLoginAutofill = () => {
  const host = document.createElement("div");
  host.id = POPUP_HOST_ID;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${POPUP_CSS}</style><div class="popup" hidden></div>`;
  document.body.append(host);
  const popup = shadow.querySelector<HTMLDivElement>(".popup");
  if (!popup) return () => host.remove();
  let anchor: HTMLInputElement | null = null;
  let logins: Array<SavedLogin> = [];
  let selected = 0;

  const close = () => {
    popup.hidden = true;
    anchor = null;
  };
  const render = () => {
    popup.innerHTML = `<div class="head">${GUARD_SVG}<span>Mochi · tus logins guardados</span></div>${logins
      .map(
        (login, index) =>
          `<button type="button" class="option" data-index="${index}" aria-selected="${index === selected}"><span class="text"><b>${escapeText(login.label)}${login.env === "prod" ? '<span class="prod">Producción</span>' : ""}</b><small>${escapeText(login.username)}</small></span>${index === selected ? "<kbd>↵</kbd>" : ""}</button>`,
      )
      .join("")}`;
  };
  const place = (input: HTMLInputElement) => {
    const rect = input.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 288))}px`;
    popup.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - 20)}px`;
  };
  const choose = (index: number) => {
    const login = logins[index];
    const target = anchor;
    close();
    if (login && target) fillLogin(target, login);
  };

  const handleFocus = async (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || (!isPasswordField(target) && !isUserField(target))) return;
    const found = await fetchLogins();
    if (!found.length || document.activeElement !== target) return;
    logins = found;
    selected = 0;
    anchor = target;
    render();
    place(target);
    popup.hidden = false;
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (popup.hidden || event.target !== anchor) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      selected = (selected + (event.key === "ArrowDown" ? 1 : -1) + logins.length) % logins.length;
      render();
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(selected);
    } else if (event.key === "Escape") {
      close();
    }
  };
  const handlePointerDown = (event: PointerEvent) => {
    if (popup.hidden) return;
    if (event.composedPath().includes(popup)) return;
    if (event.target !== anchor) close();
  };
  popup.addEventListener("pointerdown", (event) => {
    const option = (event.target instanceof Element ? event.target : null)?.closest<HTMLElement>("[data-index]");
    if (!option) return;
    event.preventDefault();
    choose(Number(option.dataset.index));
  });

  // Login pages often autofocus the email before Lens starts, and clicking a field that already has focus fires no
  // focus event: a click on it, or a field already focused at start, opens the list too.
  const handleClick = (event: MouseEvent) => {
    if (popup.hidden && event.target instanceof HTMLInputElement && event.target === document.activeElement) void handleFocus({ target: event.target } as unknown as FocusEvent);
  };
  document.addEventListener("click", handleClick, true);
  if (document.activeElement instanceof HTMLInputElement) void handleFocus({ target: document.activeElement } as unknown as FocusEvent);
  document.addEventListener("focusin", handleFocus, true);
  document.addEventListener("keydown", handleKeyDown, true);
  document.addEventListener("pointerdown", handlePointerDown, true);
  window.addEventListener("scroll", () => anchor && place(anchor), { passive: true, capture: true });
  return () => {
    document.removeEventListener("focusin", handleFocus, true);
    document.removeEventListener("click", handleClick, true);
    document.removeEventListener("keydown", handleKeyDown, true);
    document.removeEventListener("pointerdown", handlePointerDown, true);
    host.remove();
  };
};
