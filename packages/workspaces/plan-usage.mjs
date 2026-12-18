// Límites de uso de los planes, como la barra de estado de Orca: Claude (ventana de 5 h, semanal y semanal por modelo)
// con el token OAuth de Claude Code, y Codex (5 h y semanal) con el de ~/.codex/auth.json. Se cachea un minuto para
// no pegarle a las APIs cada vez que la barra se refresca.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CACHE_MS = 60_000;
const cache = { at: 0, value: null, running: null };

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

const isoToMs = (value) => (value ? Date.parse(value) || null : null);

export const claudeUsage = async (dir = join(homedir(), ".claude")) => {
  const token = readJson(join(dir, ".credentials.json"))?.claudeAiOauth?.accessToken;
  if (!token) return null;
  const answer = await fetch("https://api.anthropic.com/api/oauth/usage", {
    headers: { authorization: `Bearer ${token}`, "anthropic-beta": "oauth-2025-04-20" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!answer.ok) return { error: `Claude respondió ${answer.status}` };
  const data = await answer.json();
  const windows = [];
  if (data.five_hour) windows.push({ id: "5h", label: "5 h", percent: Math.round(data.five_hour.utilization ?? 0), resetsAt: isoToMs(data.five_hour.resets_at) });
  if (data.seven_day) windows.push({ id: "semana", label: "Semana", percent: Math.round(data.seven_day.utilization ?? 0), resetsAt: isoToMs(data.seven_day.resets_at) });
  for (const limit of data.limits ?? []) {
    const model = limit.scope?.model?.display_name;
    if (limit.kind === "weekly_scoped" && model) windows.push({ id: `semana-${model}`, label: model, percent: Math.round(limit.percent ?? 0), resetsAt: isoToMs(limit.resets_at), isScoped: true });
  }
  return { windows };
};

const codexUsage = async () => {
  const tokens = readJson(join(homedir(), ".codex", "auth.json"))?.tokens;
  if (!tokens?.access_token) return null;
  const answer = await fetch("https://chatgpt.com/backend-api/wham/usage", {
    headers: { authorization: `Bearer ${tokens.access_token}`, "chatgpt-account-id": tokens.account_id ?? "", "user-agent": "codex-cli" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!answer.ok) return { error: `Codex respondió ${answer.status}` };
  const limits = (await answer.json()).rate_limit ?? {};
  const toWindow = (id, label, window) => (window ? { id, label, percent: Math.round(window.used_percent ?? 0), resetsAt: window.reset_at ? window.reset_at * 1000 : null } : null);
  return { windows: [toWindow("5h", "5 h", limits.primary_window), toWindow("semana", "Semana", limits.secondary_window)].filter(Boolean) };
};

const settle = async (read) => {
  try {
    return await read();
  } catch (error) {
    return { error: error?.message ?? String(error) };
  }
};

// La cuenta con la que entró Claude Code (~/.claude.json), para el sobre de la barra.
const claudeAccount = (dir) => {
  const account = readJson(dir === join(homedir(), ".claude") ? join(homedir(), ".claude.json") : join(dir, ".claude.json"))?.oauthAccount;
  return account?.emailAddress ? { email: account.emailAddress, name: account.displayName ?? "", plan: account.planDisplayName ?? "", organization: account.organizationName ?? "" } : null;
};

export const planUsage = async ({ isFresh = false, claudeDir = join(homedir(), ".claude") } = {}) => {
  if (!isFresh && cache.value && cache.dir === claudeDir && Date.now() - cache.at < CACHE_MS) return cache.value;
  return (async () => {
    const [claude, codex] = await Promise.all([settle(() => claudeUsage(claudeDir)), settle(codexUsage)]);
    cache.value = { at: Date.now(), claude, codex, account: claudeAccount(claudeDir) };
    cache.dir = claudeDir;
    cache.at = Date.now();
    return cache.value;
  })();
};
