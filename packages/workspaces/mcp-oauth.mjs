// Login propio de conectores MCP con OAuth: Workspaces se registra en la app (registro dinámico, RFC 7591) con su nombre
// y su logo, así la página de permiso dice «Workspaces» y no «Claude Code» (como Orca, que se registra como «Orca»).
// Al volver, deja la sesión en .credentials.json con la misma clave y forma que usa Claude Code (mcpOAuth), así la
// corrida del bot la encuentra y Claude Code la renueva solo con el clientId que registramos.
// Si la app no acepta registro dinámico, mcp-login.mjs sigue con el login de Claude Code.
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const CLIENT = {
  client_name: "Workspaces",
  client_uri: "https://sync.josbert.dev",
  logo_uri: "https://sync.josbert.dev/assets/workspaces-256.png",
};
const STATE_DIR = join(homedir(), ".config", "react-scan-lens", "mcp-oauth");
const CLIENTS_FILE = join(STATE_DIR, "clients.json");
const LOGIN_LIMIT_MS = 10 * 60_000;

export class NoOwnLogin extends Error {}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
};

const getJson = async (url) => {
  const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!response?.ok) return null;
  return response.json().catch(() => null);
};

const wellKnown = (base, name) => {
  const url = new URL(base);
  const path = url.pathname.replace(/\/+$/, "");
  return [...(path ? [`${url.origin}/.well-known/${name}${path}`] : []), `${url.origin}/.well-known/${name}`];
};

// Dónde se inicia sesión: la metadata del recurso (RFC 9728) dice qué servidor de autorización usa; sin ella, el mismo host.
const discover = async (serverUrl) => {
  let resource = null;
  let resourceMetadataUrl = null;
  for (const url of wellKnown(serverUrl, "oauth-protected-resource")) {
    resource = await getJson(url);
    if (resource?.authorization_servers?.length) {
      resourceMetadataUrl = url;
      break;
    }
    resource = null;
  }
  const issuer = resource?.authorization_servers?.[0] ?? new URL(serverUrl).origin;
  for (const url of [...wellKnown(issuer, "oauth-authorization-server"), ...wellKnown(issuer, "openid-configuration")]) {
    const metadata = await getJson(url);
    if (metadata?.authorization_endpoint && metadata?.token_endpoint) return { issuer, metadata, resource, resourceMetadataUrl };
  }
  throw new NoOwnLogin("Sin metadata OAuth");
};

const clientFor = async (issuer, metadata, redirectUri) => {
  const key = `${issuer}|${redirectUri}`;
  const clients = readJson(CLIENTS_FILE);
  if (clients[key]?.client_id) return clients[key];
  if (!metadata.registration_endpoint) throw new NoOwnLogin("Sin registro dinámico");
  const methods = metadata.token_endpoint_auth_methods_supported;
  const authMethod = !methods || methods.includes("none") ? "none" : methods.includes("client_secret_post") ? "client_secret_post" : "client_secret_basic";
  const response = await fetch(metadata.registration_endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ ...CLIENT, redirect_uris: [redirectUri], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: authMethod }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const client = response?.ok ? await response.json().catch(() => null) : null;
  if (!client?.client_id) throw new NoOwnLogin(`El registro respondió ${response?.status ?? "sin conexión"}`);
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(CLIENTS_FILE, `${JSON.stringify({ ...clients, [key]: client }, null, 2)}\n`, { mode: 0o600 });
  return client;
};

const base64url = (buffer) => buffer.toString("base64url");
const pending = new Map();

// Devuelve la URL de permiso; la sesión queda esperando el regreso en /api/mcp-oauth/callback.
export const startOwnLogin = async ({ name, server, key, credentialsFile, redirectUri, onDone }) => {
  const { issuer, metadata, resource, resourceMetadataUrl } = await discover(server.url);
  const client = await clientFor(issuer, metadata, redirectUri);
  const verifier = base64url(randomBytes(32));
  const state = base64url(randomBytes(16));
  const scopes = new Set(resource?.scopes_supported ?? []);
  if (metadata.scopes_supported?.includes("offline_access") && scopes.size) scopes.add("offline_access");
  const url = new URL(metadata.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: redirectUri,
    code_challenge: base64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    state,
    resource: server.url,
    ...(scopes.size ? { scope: [...scopes].join(" ") } : {}),
  }).toString();
  for (const [oldState, login] of pending) if (login.name === name) pending.delete(oldState);
  pending.set(state, { name, server, key, credentialsFile, redirectUri, verifier, client, issuer, metadata, resourceMetadataUrl, onDone, startedAt: Date.now() });
  return { url: url.href };
};

const saveForClaude = (login, tokens) => {
  const credentials = readJson(login.credentialsFile);
  credentials.mcpOAuth = {
    ...credentials.mcpOAuth,
    [login.key]: {
      serverName: login.name,
      serverUrl: login.server.url,
      accessToken: tokens.access_token,
      ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
      ...(tokens.expires_in ? { expiresAt: Date.now() + Number(tokens.expires_in) * 1000 } : {}),
      ...(tokens.scope ? { scope: tokens.scope } : {}),
      clientId: login.client.client_id,
      ...(login.client.client_secret ? { clientSecret: login.client.client_secret } : {}),
      issuer: login.metadata.issuer ?? login.issuer,
      redirectUri: login.redirectUri,
      discoveryState: { authorizationServerUrl: login.issuer, oauthMetadataFound: true, authServerMetadataUrl: null, resourceMetadataUrl: login.resourceMetadataUrl },
    },
  };
  mkdirSync(dirname(login.credentialsFile), { recursive: true });
  const isNew = !existsSync(login.credentialsFile);
  writeFileSync(login.credentialsFile, JSON.stringify(credentials, null, 2), { mode: 0o600 });
  if (!isNew) chmodSync(login.credentialsFile, 0o600);
};

// El regreso del navegador: cambia el código por la sesión y la guarda. Devuelve el texto para la pestaña.
export const finishOwnLogin = async (params) => {
  const login = pending.get(params.get("state") ?? "");
  if (!login || Date.now() - login.startedAt > LOGIN_LIMIT_MS) return { ok: false, message: "Este inicio de sesión ya no está abierto. Vuelve a Workspaces y empieza de nuevo." };
  pending.delete(params.get("state"));
  if (params.get("error")) {
    login.onDone?.(false, params.get("error_description") ?? "No diste el permiso.");
    return { ok: false, message: "No se dio el permiso. Puedes cerrar esta pestaña." };
  }
  const body = new URLSearchParams({ grant_type: "authorization_code", code: params.get("code") ?? "", redirect_uri: login.redirectUri, client_id: login.client.client_id, code_verifier: login.verifier, resource: login.server.url });
  const headers = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  if (login.client.client_secret) {
    if (login.client.token_endpoint_auth_method === "client_secret_basic") headers.authorization = `Basic ${Buffer.from(`${encodeURIComponent(login.client.client_id)}:${encodeURIComponent(login.client.client_secret)}`).toString("base64")}`;
    else body.set("client_secret", login.client.client_secret);
  }
  const response = await fetch(login.metadata.token_endpoint, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const tokens = response?.ok ? await response.json().catch(() => null) : null;
  if (!tokens?.access_token) {
    login.onDone?.(false, "La app no entregó la sesión.");
    return { ok: false, message: "La app no entregó la sesión. Vuelve a Workspaces e inténtalo otra vez." };
  }
  saveForClaude(login, tokens);
  login.onDone?.(true);
  return { ok: true, message: "Listo. Ya puedes cerrar esta pestaña y volver a Workspaces." };
};
