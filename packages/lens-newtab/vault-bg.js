// Contraseñas, en segundo plano: el content script vault.js corre en cada web y no puede leer localhost:4360, así que
// pide acá. La extensión entra a la bóveda de Workspaces con el token que recibió al vincularla (Ajustes →
// Contraseñas → Vincular extensión); vive en chrome.storage.local, donde ninguna página llega. El sitio de cada pedido
// sale de la pestaña que lo manda (sender), nunca de lo que diga el mensaje. Lo carga background.js con importScripts.
"use strict";

const VAULT_TOKEN_KEY = "lens-vault-token";
const VAULT_PENDING_KEY = "lens-vault-pending";
const VAULT_PENDING_MS = 2 * 60 * 1000;
const VAULT_ICON_MAX_BYTES = 32 * 1024;

const vaultToken = async () => (await chrome.storage.local.get(VAULT_TOKEN_KEY))[VAULT_TOKEN_KEY] ?? "";
const pageOriginOf = (sender) => {
  try {
    const url = new URL(sender.tab?.url ?? sender.url ?? "");
    return ["http:", "https:"].includes(url.protocol) ? url.origin : "";
  } catch {
    return "";
  }
};

// One call to the vault: { ok, status, data }. Offline is status 0.
const vaultCall = async (path, { method = "GET", body } = {}) => {
  const token = await vaultToken();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${API}/vault/ext${path}`, {
      method,
      signal: ctrl.signal,
      cache: "no-store",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) await chrome.storage.local.remove(VAULT_TOKEN_KEY);
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  } finally {
    clearTimeout(timer);
  }
};

// What the key menu shows: offline, not linked, locked, or this site's logins (without passwords).
const vaultState = async (origin) => {
  if (!(await vaultToken())) {
    const ping = await getJson("/config").then(() => true, () => false);
    return { state: ping ? "unlinked" : "offline" };
  }
  const status = await vaultCall("/status");
  if (status.status === 0) return { state: "offline" };
  if (status.status === 401) return { state: "unlinked" };
  if (status.data.isLocked) return { state: "locked" };
  const match = await vaultCall(`/match?origin=${encodeURIComponent(origin)}`);
  if (match.status === 423) return { state: "locked" };
  return { state: "ready", logins: Array.isArray(match.data) ? match.data : [] };
};

// The site's favicon as a data: image, so Workspaces shows it without asking the site again. Anything that isn't a
// small image is skipped (the login is saved without it).
const iconAsDataUrl = async (iconUrl) => {
  try {
    const url = new URL(String(iconUrl ?? ""));
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const res = await fetch(url.href, { credentials: "omit", cache: "force-cache" });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res.ok || !type.startsWith("image/")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > VAULT_ICON_MAX_BYTES) return null;
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${type === "image/vnd.microsoft.icon" ? "image/x-icon" : type};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
};

const pendingByTab = async () => (await chrome.storage.session.get(VAULT_PENDING_KEY))[VAULT_PENDING_KEY] ?? {};

const handleVault = async (message, sender) => {
  const origin = pageOriginOf(sender);
  const tabId = String(sender.tab?.id ?? "");
  switch (message.type) {
    case "vault-state":
      return origin ? vaultState(origin) : { state: "offline" };
    case "vault-pair": {
      const result = await vaultCall("/pair", { method: "POST", body: { code: String(message.code ?? ""), name: "Lens · Nueva pestaña" } });
      if (result.ok && result.data.token) await chrome.storage.local.set({ [VAULT_TOKEN_KEY]: result.data.token });
      return { ok: result.ok, error: result.data.error ?? (result.status === 0 ? "Workspaces no responde" : "") };
    }
    case "vault-unlock": {
      const result = await vaultCall("/unlock", { method: "POST", body: { pin: String(message.pin ?? "") } });
      return { ok: result.ok, error: result.data.error ?? "" };
    }
    case "vault-fill": {
      const result = await vaultCall("/fill", { method: "POST", body: { id: String(message.id ?? ""), origin, confirmed: Boolean(message.confirmed) } });
      return result.ok ? { ok: true, username: result.data.username, password: result.data.password } : { ok: false, status: result.status, error: result.data.error ?? "" };
    }
    // A login typed on the page: kept a moment (memory only) so the next page of the same tab can offer to save it.
    case "vault-offer": {
      if (!origin || !message.username || !message.password) return { ok: false };
      const pending = await pendingByTab();
      pending[tabId] = { origin, username: String(message.username), password: String(message.password), siteName: String(message.siteName ?? "").slice(0, 80), iconUrl: String(message.iconUrl ?? ""), at: Date.now() };
      await chrome.storage.session.set({ [VAULT_PENDING_KEY]: pending });
      return { ok: true };
    }
    case "vault-pending": {
      const pending = await pendingByTab();
      const offer = pending[tabId];
      delete pending[tabId];
      await chrome.storage.session.set({ [VAULT_PENDING_KEY]: pending });
      if (!offer || Date.now() - offer.at > VAULT_PENDING_MS || !(await vaultToken())) return { offer: null };
      const check = await vaultCall("/check", { method: "POST", body: { origin: offer.origin, username: offer.username, password: offer.password } });
      if (!check.ok || check.data.isSaved) return { offer: null };
      // The password stays here: the page only needs to know who and where.
      pending[`offer:${tabId}`] = offer;
      await chrome.storage.session.set({ [VAULT_PENDING_KEY]: pending });
      return { offer: { origin: offer.origin, username: offer.username, siteName: offer.siteName, iconUrl: offer.iconUrl } };
    }
    case "vault-save": {
      const pending = await pendingByTab();
      const offer = pending[`offer:${tabId}`];
      delete pending[`offer:${tabId}`];
      await chrome.storage.session.set({ [VAULT_PENDING_KEY]: pending });
      if (!offer || !message.accept) return { ok: true };
      const icon = await iconAsDataUrl(offer.iconUrl);
      const result = await vaultCall("/save", { method: "POST", body: { origin: offer.origin, username: offer.username, password: offer.password, siteName: offer.siteName, icon } });
      return { ok: result.ok, isUpdate: Boolean(result.data.isUpdate), error: result.data.error ?? "" };
    }
    // "Guardar … en Workspaces" from the menu: what's typed on this page, saved right away.
    case "vault-save-now": {
      if (!origin || !message.username || !message.password) return { ok: false, error: "Escribe el usuario y la contraseña" };
      const icon = await iconAsDataUrl(message.iconUrl);
      const result = await vaultCall("/save", { method: "POST", body: { origin, username: String(message.username), password: String(message.password), siteName: String(message.siteName ?? "").slice(0, 80), icon } });
      return { ok: result.ok, isUpdate: Boolean(result.data.isUpdate), status: result.status, error: result.data.error ?? "" };
    }
    case "vault-open":
      chrome.tabs.create({ url: UI });
      return { ok: true };
    default:
      return null;
  }
};

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (typeof message?.type !== "string" || !message.type.startsWith("vault-")) return false;
  handleVault(message, sender).then(reply, () => reply(null));
  return true;
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "vault-fill") return;
  const target = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (target?.id) chrome.tabs.sendMessage(target.id, { type: "vault-shortcut" }).catch(() => {});
});
