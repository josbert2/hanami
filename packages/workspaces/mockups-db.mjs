// Lens Mockups' own data in SQLite (~/.config/react-scan-lens/mockups.db): the app's preferences, the mockup being
// made, and each mockup's status (archived, deleted). The mockups themselves stay on disk, where agents write them.
import { existsSync, mkdirSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const DATABASE_FILE = join(CONFIG_DIRECTORY, "mockups.db");
const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const TRASH_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups-papelera");
const MOCKUP_ID_PATTERN = /^[\w-]+$/;
const PREF_KEY_PATTERN = /^[\w.-]{1,64}$/;
const PREF_VALUE_MAX = 20_000;

let database = null;
const db = () => {
  if (database) return database;
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  database = new DatabaseSync(DATABASE_FILE);
  database.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS prefs (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS mockup_status (id TEXT PRIMARY KEY, archived_at INTEGER, deleted_at INTEGER, trash_path TEXT);
    CREATE TABLE IF NOT EXISTS design_systems (workspace_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
  `);
  return database;
};

export const readMockupPrefs = () => Object.fromEntries(db().prepare("SELECT key, value FROM prefs").all().map((row) => [row.key, JSON.parse(row.value)]));

export const writeMockupPrefs = (changes) => {
  const upsert = db().prepare("INSERT INTO prefs (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at");
  const remove = db().prepare("DELETE FROM prefs WHERE key = ?");
  for (const [key, value] of Object.entries(changes ?? {})) {
    if (!PREF_KEY_PATTERN.test(key)) continue;
    if (value === null || value === undefined) remove.run(key);
    else {
      const text = JSON.stringify(value);
      if (text.length <= PREF_VALUE_MAX) upsert.run(key, text, Date.now());
    }
  }
  return readMockupPrefs();
};

// Archived and deleted ids, to filter the list read from disk.
export const mockupStatuses = () => new Map(db().prepare("SELECT id, archived_at, deleted_at FROM mockup_status").all().map((row) => [row.id, { archivedAt: row.archived_at, deletedAt: row.deleted_at }]));

export const setMockupArchived = (mockupId, isArchived) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId)) throw new Error("Mockup inválido");
  db()
    .prepare("INSERT INTO mockup_status (id, archived_at) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET archived_at = excluded.archived_at")
    .run(mockupId, isArchived ? Date.now() : null);
  return { id: mockupId, archived: Boolean(isArchived) };
};

// Deleting moves the folder to a trash next to the mockups (recoverable by hand), never rm.
export const deleteMockup = (mockupId) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId)) throw new Error("Mockup inválido");
  const source = join(MOCKUPS_DIRECTORY, mockupId);
  if (!existsSync(source)) throw new Error("No existe ese mockup");
  mkdirSync(TRASH_DIRECTORY, { recursive: true });
  const target = join(TRASH_DIRECTORY, `${mockupId}-${Date.now()}`);
  renameSync(source, target);
  db()
    .prepare("INSERT INTO mockup_status (id, deleted_at, trash_path) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET deleted_at = excluded.deleted_at, trash_path = excluded.trash_path")
    .run(mockupId, Date.now(), target);
  return { id: mockupId, deleted: true, trashPath: target };
};

// Each workspace's design system (fonts, colors, radius, rules), read from its project by Mochi.
export const readDesignSystem = (workspaceId) => {
  const row = db().prepare("SELECT data, updated_at FROM design_systems WHERE workspace_id = ?").get(workspaceId);
  return row ? { ...JSON.parse(row.data), updatedAt: row.updated_at } : null;
};

export const writeDesignSystem = (workspaceId, system) => {
  db()
    .prepare("INSERT INTO design_systems (workspace_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(workspace_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
    .run(workspaceId, JSON.stringify(system), Date.now());
  return readDesignSystem(workspaceId);
};

export const deleteDesignSystem = (workspaceId) => {
  db().prepare("DELETE FROM design_systems WHERE workspace_id = ?").run(workspaceId);
};
