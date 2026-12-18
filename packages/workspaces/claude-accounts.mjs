import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { prepareAccountDir, activeProfile } from './profiles.mjs';

const root = join(homedir(), '.config', 'react-scan-lens', 'claude-accounts');
const file = join(root, 'accounts.json');
const read = (path, fallback = null) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; } };
const store = () => read(file, { activeId: 'profile', accounts: [] });
const write = (data) => { mkdirSync(root, { recursive: true, mode: 0o700 }); const tmp = `${file}.${process.pid}.tmp`; writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 }); renameSync(tmp, file); };
const dirFor = (id) => join(root, id);
const metadata = (dir) => {
  const account = read(dir ? join(dir, '.claude.json') : join(homedir(), '.claude.json'))?.oauthAccount;
  const credentials = read(join(dir ?? join(homedir(), '.claude'), '.credentials.json'))?.claudeAiOauth;
  return { signedIn: Boolean(credentials?.accessToken), email: account?.emailAddress ?? null, name: account?.displayName ?? null };
};
export const selectedAccountDir = () => {
  const data = store();
  return data.accounts.some((a) => a.id === data.activeId) ? dirFor(data.activeId) : null;
};
export const selectedAccountEnv = () => { const dir = selectedAccountDir(); return dir ? { CLAUDE_CONFIG_DIR: dir } : {}; };
export const accountEntries = () => {
  const data = store();
  const profileDir = activeProfile()?.configDir ?? null;
  const entries = [{ id: 'profile', label: 'Cuenta del perfil', dir: profileDir, ...metadata(profileDir) }, ...data.accounts.map((a) => ({ id: a.id, label: a.label, dir: dirFor(a.id), ...metadata(dirFor(a.id)), loginCommand: `CLAUDE_CONFIG_DIR="${dirFor(a.id)}" claude auth login --claudeai` }))];
  return { activeId: data.activeId, entries };
};
export const createAccount = () => {
  const data = store(); const id = randomUUID(); const dir = dirFor(id);
  mkdirSync(root, { recursive: true, mode: 0o700 }); mkdirSync(dir, { mode: 0o700 }); prepareAccountDir(dir);
  data.accounts.push({ id, label: `Cuenta ${data.accounts.length + 2}` }); write(data);
  return { id, command: `CLAUDE_CONFIG_DIR="${dir}" claude auth login --claudeai` };
};
export const selectAccount = (id) => {
  const data = store();
  if (id !== 'profile') {
    if (!data.accounts.some((a) => a.id === id)) throw new Error('Cuenta no encontrada');
    if (!metadata(dirFor(id)).signedIn) throw new Error('Primero inicia sesión en esta cuenta');
  }
  data.activeId = id; write(data);
};

// Remove only the selector entry. The separate login folder is left untouched.
export const removeAccount = (id) => {
  if (id === 'profile') throw new Error('La cuenta del perfil no se puede quitar aquí');
  const data = store();
  if (!data.accounts.some((account) => account.id === id)) throw new Error('Cuenta no encontrada');
  data.accounts = data.accounts.filter((account) => account.id !== id);
  if (data.activeId === id) data.activeId = 'profile';
  write(data);
};
