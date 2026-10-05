// Notifications: an in-app toast stack (bottom right, each with its own Mochi and actions), a system
// notification when Lens isn't in front, and Mochi's sound for the moment. What fires is decided by the
// settings saved on the server (settings.notifications).

const TOAST_LIFETIME_MS = 7000;
const SOUND_FOR = { finished: "finish", approval: "approval", question: "question", error: "error" };
const MOCHI_FOR = { finished: "finished", approval: "approval", question: "question", error: "error" };

let preferences = { finished: true, approval: true, question: true, sounds: true, onlyWhenHidden: false };
const toasts = new Map();
const audioCache = new Map();

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

// Where in-app notices go: "composer" (stacked above the composer, the default) or "corner" (toasts).
let noticeSink = null;
export const setNoticeSink = (sink) => {
  noticeSink = sink;
};
const noticeStyle = () => {
  try {
    return localStorage.getItem("lens-ws-notice-style") === "corner" ? "corner" : "composer";
  } catch {
    return "composer";
  }
};

export const setNotificationPreferences = (next) => {
  preferences = { ...preferences, ...next };
};

const stack = () => {
  let element = document.getElementById("toast-stack");
  if (!element) {
    element = document.createElement("div");
    element.id = "toast-stack";
    element.className = "toast-stack";
    element.setAttribute("aria-live", "polite");
    document.body.append(element);
  }
  return element;
};

const playSound = (kind) => {
  if (!preferences.sounds || !SOUND_FOR[kind]) return;
  const name = SOUND_FOR[kind];
  let audio = audioCache.get(name);
  if (!audio) {
    audio = new Audio(`/sounds/${name}.wav`);
    audio.volume = 0.35;
    audioCache.set(name, audio);
  }
  audio.currentTime = 0;
  audio.play().catch(() => {});
};

// Ask once, on the first click anywhere: browsers only allow the prompt after a user gesture.
document.addEventListener(
  "pointerdown",
  () => {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  },
  { once: true },
);

export const dismissNotification = (id) => {
  noticeSink?.remove(id);
  const toast = toasts.get(id);
  if (!toast) return;
  toasts.delete(id);
  clearTimeout(toast.timer);
  toast.system?.close();
  toast.element.classList.add("is-leaving");
  setTimeout(() => toast.element.remove(), 260);
};

/**
 * @param {{ id: string, kind: "finished"|"approval"|"question"|"error", title: string, body?: string,
 *   persistent?: boolean, actions?: { label: string, tone?: "primary"|"warn", run: () => void }[], onOpen?: () => void }} options
 */
export const notify = ({ id, kind, title, body = "", persistent = false, actions = [], onOpen }) => {
  const preferenceKey = kind === "error" ? "finished" : kind;
  // Kinds without their own switch (info, water…) always show; only the ones you can turn off are filtered.
  if (preferenceKey in preferences && !preferences[preferenceKey]) return;
  const isInFront = document.visibilityState === "visible" && document.hasFocus();
  if (preferences.onlyWhenHidden && isInFront) return;
  dismissNotification(id);
  playSound(kind);

  let system = null;
  if (!isInFront && preferences.desktop !== false && "Notification" in window && Notification.permission === "granted") {
    system = new Notification(title, { body: body.replace(/<[^>]+>/g, ""), tag: id, silent: true });
    system.onclick = () => {
      window.focus();
      onOpen?.();
      dismissNotification(id);
    };
  }

  if (noticeStyle() === "composer" && noticeSink) {
    noticeSink.add({ id, kind, title, body, actions, persistent, lifetime: TOAST_LIFETIME_MS });
    if (system) toasts.set(id, { element: document.createElement("i"), timer: 0, system });
    return;
  }

  const element = document.createElement("div");
  element.className = `toast is-${kind}`;
  element.innerHTML = `
    <canvas class="mochi" data-mochi="${MOCHI_FOR[kind] ?? "idle"}" width="88" height="88" style="width: 44px; height: 44px"></canvas>
    <div class="toast-body">
      <div class="toast-title"><strong>${escapeHtml(title)}</strong><button type="button" class="toast-close" aria-label="Cerrar aviso">✕</button></div>
      ${body ? `<div class="toast-text">${body}</div>` : ""}
      ${actions.length ? `<div class="toast-actions">${actions.map((action, index) => `<button type="button" class="toast-action${action.tone ? ` is-${action.tone}` : ""}" data-action="${index}">${escapeHtml(action.label)}</button>`).join("")}</div>` : ""}
    </div>`;
  element.addEventListener("click", (event) => {
    if (event.target.closest(".toast-close")) return dismissNotification(id);
    const action = event.target.closest("[data-action]");
    if (action) {
      actions[Number(action.dataset.action)]?.run();
      dismissNotification(id);
    }
  });
  stack().append(element);
  const timer = persistent ? 0 : setTimeout(() => dismissNotification(id), TOAST_LIFETIME_MS);
  toasts.set(id, { element, timer, system });
};
