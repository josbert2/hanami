import { LOGIN_CAPTURE_TTL_MS, LOGIN_PROMPT_DELAY_MS, LOGIN_SAVED_NOTICE_MS, WORKSPACES_REQUEST_TIMEOUT_MS, WORKSPACES_URL } from "~web/constants";
import { readSavedDestination } from "~web/views/toolbar/agentation-send-bar";
import { GUARD_SVG, escapeText, fetchLogins, forgetSavedLogins, isPasswordField, isUserField } from "./login-autofill";

interface CapturedLogin {
  origin: string;
  username: string;
  password: string;
  capturedAt: number;
}

type PromptKind = "save" | "update";

const PENDING_KEY = "react-scan-login-pending";
const NEVER_KEY = "react-scan-login-never";
const PROMPT_HOST_ID = "react-scan-login-save";

const PROMPT_CSS = `
  .card { position: fixed; z-index: 2147483646; top: 16px; right: 16px; width: 320px; padding: 14px; border-radius: 16px; background: #161618; color: #ededed; font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; box-shadow: 0 18px 44px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.09); animation: enter 220ms cubic-bezier(.16,1,.3,1) both; }
  @keyframes enter { from { opacity: 0; transform: translateY(-8px) scale(.98); } }
  .head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
  .head b { display: block; font-size: 13.5px; font-weight: 600; }
  .head small { display: block; color: #a3a3a3; font-size: 11.5px; }
  .close { margin-left: auto; align-self: flex-start; width: 24px; height: 24px; border: 0; border-radius: 7px; background: transparent; color: #a3a3a3; font-size: 16px; line-height: 1; cursor: pointer; }
  .close:hover { background: rgba(255,255,255,.08); color: #ededed; }
  .field { display: flex; flex-direction: column; gap: 3px; margin-bottom: 8px; }
  .field span { color: #a3a3a3; font-size: 11px; }
  .field input { box-sizing: border-box; width: 100%; height: 32px; padding: 0 10px; border: 0; border-radius: 9px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); color: #ededed; font: inherit; outline: none; }
  .field input:focus { box-shadow: inset 0 0 0 1px rgba(198,244,50,.7); }
  .secret { display: flex; align-items: center; gap: 6px; }
  .secret code { flex: 1; min-width: 0; overflow: hidden; height: 32px; padding: 0 10px; border-radius: 9px; background: rgba(255,255,255,.06); color: #ededed; font: 12.5px/32px ui-monospace, monospace; letter-spacing: .08em; white-space: nowrap; text-overflow: ellipsis; }
  .ghost { height: 32px; padding: 0 10px; border: 0; border-radius: 9px; background: transparent; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); color: #d4d4d4; font: 500 12px Inter, ui-sans-serif, system-ui, sans-serif; cursor: pointer; }
  .ghost:hover { background: rgba(255,255,255,.07); color: #fff; }
  .actions { display: flex; align-items: center; gap: 6px; margin-top: 12px; }
  .never { margin-right: auto; padding: 0; border: 0; background: none; color: #8a8a8a; font: 12px Inter, ui-sans-serif, system-ui, sans-serif; cursor: pointer; }
  .never:hover { color: #ededed; text-decoration: underline; }
  .primary { height: 32px; padding: 0 14px; border: 0; border-radius: 9px; background: #c6f432; color: #10120b; font: 600 12.5px Inter, ui-sans-serif, system-ui, sans-serif; cursor: pointer; }
  .primary:hover { filter: brightness(1.06); }
  .primary:disabled { opacity: .5; cursor: progress; }
  .error { margin-top: 8px; color: #ffb3b5; font-size: 12px; }
  .done { display: flex; align-items: center; gap: 10px; }
  .done b { font-size: 13px; }
`;

const readJson = <Value>(storage: Storage, key: string, fallback: Value): Value => {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as Value) : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (storage: Storage, key: string, value: unknown) => {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {}
};

const isNeverHere = () => readJson<Array<string>>(localStorage, NEVER_KEY, []).includes(location.origin);
const neverHere = () => writeJson(localStorage, NEVER_KEY, [...new Set([...readJson<Array<string>>(localStorage, NEVER_KEY, []), location.origin])]);

// The login being sent: a filled password, plus the user field next to it (or the one remembered from the first
// screen of a two-step login).
let lastUsername = "";
const captureFrom = (scope: ParentNode): CapturedLogin | null => {
  const inputs = Array.from(scope.querySelectorAll<HTMLInputElement>("input"));
  const passwordField = inputs.find((input) => isPasswordField(input) && input.value);
  if (!passwordField) return null;
  const username = inputs.find((input) => isUserField(input) && input.value.trim())?.value.trim() || lastUsername;
  if (!username) return null;
  return { origin: location.origin, username, password: passwordField.value, capturedAt: Date.now() };
};

const kindFor = async (login: CapturedLogin): Promise<PromptKind | null> => {
  const saved = await fetchLogins();
  const same = saved.find((candidate) => candidate.username === login.username);
  if (!same) return "save";
  return same.password === login.password ? null : "update";
};

const labelFor = () => location.hostname.replace(/^www\./, "") + (location.port ? `:${location.port}` : "");

// Like a password manager: signing in with a login Workspaces doesn't have (or with a new password) offers to save
// it for this page. The sign-in usually navigates, so the capture waits in sessionStorage and the offer shows on the
// page that comes next. "Nunca en este sitio" is remembered in this browser.
export const startLoginSavePrompt = () => {
  const host = document.createElement("div");
  host.id = PROMPT_HOST_ID;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${PROMPT_CSS}</style><div class="card" hidden></div>`;
  document.body.append(host);
  const card = shadow.querySelector<HTMLDivElement>(".card");
  if (!card) return () => host.remove();
  let shownFor: CapturedLogin | null = null;
  let isRevealed = false;
  let hideTimer = 0;

  const close = () => {
    card.hidden = true;
    shownFor = null;
    writeJson(sessionStorage, PENDING_KEY, null);
  };

  const render = (login: CapturedLogin, kind: PromptKind, error = "") => {
    card.innerHTML = `
      <div class="head">${GUARD_SVG}<span><b>${kind === "save" ? "¿Guardar este login?" : "¿Actualizar la contraseña?"}</b><small>${kind === "save" ? "Mochi lo guarda en Workspaces para este sitio" : `Cambió la de ${escapeText(login.username)}`}</small></span><button type="button" class="close" data-action="dismiss" aria-label="Cerrar">×</button></div>
      ${kind === "save" ? `<label class="field"><span>Nombre</span><input name="label" value="${escapeText(labelFor())}" /></label>` : ""}
      <label class="field"><span>Usuario</span><input name="username" value="${escapeText(login.username)}" /></label>
      <div class="field"><span>Contraseña</span><div class="secret"><code>${isRevealed ? escapeText(login.password) : "•".repeat(Math.min(16, login.password.length))}</code><button type="button" class="ghost" data-action="reveal">${isRevealed ? "Ocultar" : "Ver"}</button></div></div>
      <div class="actions"><button type="button" class="never" data-action="never">Nunca en este sitio</button><button type="button" class="ghost" data-action="dismiss">Ahora no</button><button type="button" class="primary" data-action="save">${kind === "save" ? "Guardar" : "Actualizar"}</button></div>
      ${error ? `<div class="error">${escapeText(error)}</div>` : ""}`;
    card.dataset.kind = kind;
  };

  const show = async (login: CapturedLogin) => {
    if (isNeverHere() || login.origin !== location.origin || Date.now() - login.capturedAt > LOGIN_CAPTURE_TTL_MS) return close();
    const kind = await kindFor(login);
    if (!kind) return close();
    shownFor = login;
    isRevealed = false;
    window.clearTimeout(hideTimer);
    render(login, kind);
    card.hidden = false;
  };

  const save = async () => {
    if (!shownFor) return;
    const button = card.querySelector<HTMLButtonElement>(".primary");
    if (button) button.disabled = true;
    const label = card.querySelector<HTMLInputElement>('input[name="label"]')?.value.trim();
    const username = card.querySelector<HTMLInputElement>('input[name="username"]')?.value.trim() || shownFor.username;
    const response = await fetch(`${WORKSPACES_URL}/api/lens/credentials`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent: readSavedDestination(), label, username, password: shownFor.password }),
      signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS * 3),
    }).catch(() => null);
    const payload: { workspace?: string; error?: string } | null = response ? await response.json().catch(() => null) : null;
    if (!response?.ok) {
      render({ ...shownFor, username }, card.dataset.kind === "update" ? "update" : "save", payload?.error ?? "Workspaces no respondió (localhost:4360)");
      return;
    }
    forgetSavedLogins();
    writeJson(sessionStorage, PENDING_KEY, null);
    shownFor = null;
    card.innerHTML = `<div class="done">${GUARD_SVG}<span><b>Guardado</b><br /><small style="color:#a3a3a3">En ${escapeText(payload?.workspace ?? "Workspaces")} · Credenciales</small></span></div>`;
    hideTimer = window.setTimeout(() => {
      card.hidden = true;
    }, LOGIN_SAVED_NOTICE_MS);
  };

  card.addEventListener("click", (event) => {
    const action = (event.target instanceof Element ? event.target : null)?.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "dismiss") close();
    else if (action === "never") {
      neverHere();
      close();
    } else if (action === "reveal" && shownFor) {
      isRevealed = !isRevealed;
      const code = card.querySelector("code");
      const toggle = card.querySelector<HTMLButtonElement>('[data-action="reveal"]');
      if (code) code.textContent = isRevealed ? shownFor.password : "•".repeat(Math.min(16, shownFor.password.length));
      if (toggle) toggle.textContent = isRevealed ? "Ocultar" : "Ver";
    } else if (action === "save") void save();
  });

  // A sign-in is a form submit, a click on its button, or Enter in the password: SPAs often skip the submit event.
  const remember = (scope: ParentNode) => {
    if (isNeverHere()) return;
    const login = captureFrom(scope);
    if (!login) return;
    writeJson(sessionStorage, PENDING_KEY, login);
    window.setTimeout(() => void show(login), LOGIN_PROMPT_DELAY_MS);
  };
  const scopeOf = (element: Element) => element.closest("form, [role='dialog'], main") ?? document;
  const handleSubmit = (event: Event) => {
    if (event.target instanceof HTMLFormElement) remember(event.target);
  };
  const handleClick = (event: MouseEvent) => {
    const button = (event.target instanceof Element ? event.target : null)?.closest<HTMLElement>("button, input[type='submit'], [role='button']");
    if (!button || event.composedPath().includes(host)) return;
    const scope = scopeOf(button);
    if (scope.querySelector("input[type='password']")) remember(scope);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement && (isPasswordField(event.target) || isUserField(event.target))) remember(scopeOf(event.target));
  };
  // Two-step logins ask the email first: it's kept for the password screen.
  const handleChange = (event: Event) => {
    if (event.target instanceof HTMLInputElement && isUserField(event.target) && event.target.value.trim()) lastUsername = event.target.value.trim();
  };

  document.addEventListener("submit", handleSubmit, true);
  document.addEventListener("click", handleClick, true);
  document.addEventListener("keydown", handleKeyDown, true);
  document.addEventListener("change", handleChange, true);

  const pending = readJson<CapturedLogin | null>(sessionStorage, PENDING_KEY, null);
  if (pending) void show(pending);

  return () => {
    document.removeEventListener("submit", handleSubmit, true);
    document.removeEventListener("click", handleClick, true);
    document.removeEventListener("keydown", handleKeyDown, true);
    document.removeEventListener("change", handleChange, true);
    window.clearTimeout(hideTimer);
    host.remove();
  };
};
