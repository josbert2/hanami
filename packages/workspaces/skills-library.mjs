// Biblioteca de skills: every skill Claude Code can load on this PC, yours (~/.claude/skills) and the ones the installed
// plugins bring, with their description, where they live and how to call them. Read-only: the view lists and opens them.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative } from "node:path";

const CLAUDE_DIR = join(homedir(), ".claude");
const USER_SKILLS = join(CLAUDE_DIR, "skills");
const PLUGIN_CACHE = join(CLAUDE_DIR, "plugins", "cache");
const DESCRIPTION_MAX = 400;
const FILES_MAX = 60;

export class SkillsError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};

const safeReaddir = (directory) => {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
};

const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

// The frontmatter's simple fields; descriptions can be folded (">" or "|") over several indented lines.
const frontmatterOf = (text) => {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  const fields = {};
  let key = null;
  for (const line of block.split(/\r?\n/)) {
    const match = /^([\w-]+):\s*(.*)$/.exec(line);
    if (match) {
      key = match[1];
      fields[key] = match[2].replace(/^[>|][-+]?\s*$/, "").replace(/^["']|["']$/g, "");
    } else if (key && /^\s+\S/.test(line)) fields[key] = `${fields[key]} ${line.trim()}`.trim();
  }
  return fields;
};

const bodyOf = (text) => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

const versionKey = (version) => version.split(".").map((part) => part.padStart(6, "0")).join(".");

/** Installed plugins as Claude Code loads them: enabled in settings, newest cached version. */
const plugins = () => {
  const enabled = readJson(join(CLAUDE_DIR, "settings.json"))?.enabledPlugins ?? {};
  return Object.entries(enabled).flatMap(([id, isOn]) => {
    const [plugin, marketplace] = id.split("@");
    const base = join(PLUGIN_CACHE, marketplace ?? "", plugin ?? "");
    const versions = safeReaddir(base).filter((name) => isDirectory(join(base, name))).sort((first, second) => versionKey(second).localeCompare(versionKey(first)));
    return versions.length ? [{ id, plugin, marketplace, enabled: Boolean(isOn), root: join(base, versions[0]), version: versions[0] }] : [];
  });
};

const skillAt = (folder, source) => {
  const file = join(folder, "SKILL.md");
  if (!existsSync(file)) return null;
  const fields = frontmatterOf(readFileSync(file, "utf8"));
  const name = fields.name || folder.split("/").pop();
  const command = source.plugin ? `/${source.plugin}:${name}` : `/${name}`;
  return {
    id: source.plugin ? `${source.plugin}:${name}` : name,
    name,
    description: (fields.description ?? "").slice(0, DESCRIPTION_MAX),
    argumentHint: fields["argument-hint"] ?? null,
    command,
    source: source.plugin ? "plugin" : "tuya",
    plugin: source.plugin ?? null,
    version: source.version ?? null,
    enabled: source.enabled ?? true,
    path: folder,
    updatedAt: statSync(file).mtimeMs,
  };
};

/** Every skill: yours first, then each plugin's. */
export const listSkillLibrary = () => {
  const own = safeReaddir(USER_SKILLS).map((entry) => skillAt(join(USER_SKILLS, entry), {}));
  const fromPlugins = plugins().flatMap((plugin) => safeReaddir(join(plugin.root, "skills")).map((entry) => skillAt(join(plugin.root, "skills", entry), plugin)));
  return {
    skills: [...own, ...fromPlugins].filter(Boolean).sort((first, second) => first.name.localeCompare(second.name, "es")),
    plugins: plugins().map(({ id, plugin, marketplace, enabled, version }) => ({ id, plugin, marketplace, enabled, version })),
  };
};

const listFiles = (folder, base = folder, found = []) => {
  for (const entry of safeReaddir(folder)) {
    if (found.length >= FILES_MAX || entry.startsWith(".") || entry === "node_modules") continue;
    const path = join(folder, entry);
    if (isDirectory(path)) listFiles(path, base, found);
    else found.push(relative(base, path));
  }
  return found;
};

/** One skill with its SKILL.md and the files around it (scripts, references…). */
export const readSkill = (id) => {
  const skill = listSkillLibrary().skills.find((candidate) => candidate.id === id);
  if (!skill) throw new SkillsError(404, "Esa skill no existe");
  const text = readFileSync(join(skill.path, "SKILL.md"), "utf8");
  return { ...skill, body: bodyOf(text), files: listFiles(skill.path).sort() };
};
