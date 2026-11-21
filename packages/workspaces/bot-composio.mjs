// Composio, como en Orca: las apps que Workspaces no conecta solo (HubSpot, Outlook, Figma…) se conectan con la cuenta
// de Composio del dueño. Su API key queda en ~/.config/react-scan-lens/composio.json (solo legible por ti). Cada bot
// tiene su usuario en Composio y una sesión de «Tool Router», cuya URL MCP va a su .mcp.json como el conector
// «composio»: por ahí el bot usa las apps que conectaste. Cada app se conecta con un link de inicio de sesión que abre
// Composio; Workspaces pregunta cada 2 s hasta que la conexión queda activa.
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { listBots, setBotConnector, updateBot } from "./bots.mjs";

const API = "https://backend.composio.dev/api/v3.1";
const KEY_FILE = join(homedir(), ".config", "react-scan-lens", "composio.json");
const TIMEOUT_MS = 15_000;
// Sin herramientas para gestionar conexiones ni el «workbench»: las conexiones las haces tú desde Workspaces.
const SESSION_OPTIONS = { manage_connections: { enable: false }, workbench: { enable: false } };
export const COMPOSIO_CONNECTOR = "composio";

export class ComposioError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const readKey = () => {
  try {
    return String(JSON.parse(readFileSync(KEY_FILE, "utf8")).key ?? "") || null;
  } catch {
    return null;
  }
};

const userOf = (botId) => `workspaces-bot-${botId}`;

const call = async (key, path, { method = "GET", body } = {}) => {
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      headers: { "x-api-key": key, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ComposioError("Composio no respondió. Revisa tu conexión.", 502);
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401) throw new ComposioError("Composio no aceptó la clave. Copia una API key de proyecto en Composio y pégala de nuevo.", 401);
  if (response.status === 404) throw new ComposioError("Composio ya no tiene eso.", 404);
  if (!response.ok) {
    const error = data?.error ?? {};
    if (error.slug === "ToolRouterV2_NoManagedAuth") throw new ComposioError("Esta app necesita una configuración única en Composio: tu propia app de desarrollador, en Auth Configs.");
    if (response.status === 429 || response.status === 402) throw new ComposioError("Composio dice que llegaste al límite de tu plan o de pedidos. Prueba más tarde.", 429);
    throw new ComposioError(error.message ? `Composio: ${error.message}` : `Composio respondió ${response.status}.`, 502);
  }
  return data;
};

const statusOf = (status, reason) => {
  if (/before authorization/i.test(reason ?? "")) return "failed";
  switch (String(status).toUpperCase()) {
    case "ACTIVE":
      return "active";
    case "INITIALIZING":
    case "INITIATED":
      return "pending";
    case "FAILED":
      return "failed";
    default:
      return "expired";
  }
};

const connectionOf = (account) => ({ id: account.id, app: account.toolkit?.slug ?? "", status: statusOf(account.status, account.status_reason), label: account.state?.val?.displayName?.trim() || null });

const botOf = (botId) => {
  const bot = listBots().find((entry) => entry.id === botId);
  if (!bot?.folder) throw new ComposioError("Ese bot no existe", 404);
  return bot;
};

const requireKey = () => {
  const key = readKey();
  if (!key) throw new ComposioError("Agrega primero tu clave de Composio.");
  return key;
};

export const composioStatus = () => ({ hasKey: Boolean(readKey()) });

// Guarda la clave solo si Composio la acepta (una lista de una app basta para probarla).
export const saveComposioKey = async (rawKey) => {
  const key = String(rawKey ?? "").trim();
  if (!key) throw new ComposioError("Pega tu clave de Composio.");
  await call(key, "/toolkits?limit=1");
  mkdirSync(dirname(KEY_FILE), { recursive: true });
  writeFileSync(KEY_FILE, `${JSON.stringify({ key })}\n`, { mode: 0o600 });
  chmodSync(KEY_FILE, 0o600);
  return composioStatus();
};

export const removeComposioKey = () => {
  if (existsSync(KEY_FILE)) rmSync(KEY_FILE);
  return composioStatus();
};

// La sesión del bot: la que ya tiene si Composio la sigue reconociendo, si no una nueva. Su URL MCP queda como el
// conector «composio» del bot.
const ensureSession = async (key, bot) => {
  const saved = bot.composio?.sessionId;
  if (saved) {
    try {
      await call(key, `/tool_router/session/${encodeURIComponent(saved)}`, { method: "PATCH", body: SESSION_OPTIONS });
      setBotConnector(bot.id, COMPOSIO_CONNECTOR, { type: "http", url: bot.composio.mcpUrl });
      return saved;
    } catch (error) {
      if (!(error instanceof ComposioError && error.status === 404)) throw error;
    }
  }
  const session = await call(key, "/tool_router/session", { method: "POST", body: { user_id: userOf(bot.id), ...SESSION_OPTIONS } });
  if (!session?.session_id || !session?.mcp?.url) throw new ComposioError("Composio no armó la sesión del bot.", 502);
  updateBot(bot.id, { composio: { sessionId: session.session_id, mcpUrl: session.mcp.url } });
  setBotConnector(bot.id, COMPOSIO_CONNECTOR, { type: "http", url: session.mcp.url });
  return session.session_id;
};

export const botComposio = async (botId) => {
  const bot = botOf(botId);
  const key = readKey();
  if (!key) return { hasKey: false, connections: [] };
  const params = new URLSearchParams({ user_ids: userOf(bot.id), limit: "100" });
  const data = await call(key, `/connected_accounts?${params}`);
  return { hasKey: true, connections: (data?.items ?? []).map(connectionOf) };
};

// El link para iniciar sesión en una app. El navegador lo abre; la conexión queda «pending» hasta que terminas.
export const connectComposioApp = async (botId, app) => {
  const slug = String(app ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_]{2,60}$/.test(slug)) throw new ComposioError("Esa app no es válida.");
  const key = requireKey();
  const bot = botOf(botId);
  const sessionId = await ensureSession(key, bot);
  const link = await call(key, `/tool_router/session/${encodeURIComponent(sessionId)}/link`, { method: "POST", body: { toolkit: slug } });
  if (!link?.redirect_url) throw new ComposioError("Composio no dio el link para conectar.", 502);
  return { url: link.redirect_url, accountId: link.connected_account_id ?? null };
};

export const composioConnection = async (botId, accountId) => {
  botOf(botId);
  return connectionOf(await call(requireKey(), `/connected_accounts/${encodeURIComponent(accountId)}`));
};

// Desconectar solo cuentas de este bot: se comprueba que la cuenta sea de su usuario en Composio.
export const disconnectComposioApp = async (botId, accountId) => {
  const bot = botOf(botId);
  const key = requireKey();
  const account = await call(key, `/connected_accounts/${encodeURIComponent(accountId)}`);
  if (account?.user_id && account.user_id !== userOf(bot.id)) throw new ComposioError("Esa conexión no es de este bot.", 403);
  await call(key, `/connected_accounts/${encodeURIComponent(accountId)}`, { method: "DELETE" });
  return botComposio(botId);
};
