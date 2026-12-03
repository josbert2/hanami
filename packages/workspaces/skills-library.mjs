// Biblioteca de skills: every skill Claude Code can load on this PC, yours (~/.claude/skills) and the ones the installed
// plugins bring, with their description, where they live and how to call them. Read-only: the view lists and opens them.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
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

// ── Skills per workspace (the composer's «Skills» button) ─────────────────────────────────────────────────────────────
// Every skill a session could use: the project's own (.claude/skills), yours, the plugins' and every other project's.
// A workspace without a choice runs as always; with one, the run only sees the chosen ones (the SDK's `skills` filter),
// and the ones Claude Code wouldn't load there (other projects', and yours in a bot) come in through a local plugin,
// «prestadas», whose skills are links to their folders.
const BRIDGE_PLUGIN = "prestadas";
const BRIDGE_ROOT = join(homedir(), ".local", "share", "lens-workspaces", "skill-bridge");

const skillsIn = (folder, toSkill) => safeReaddir(folder).map((entry) => skillAt(join(folder, entry), {})).filter(Boolean).map(toSkill);

// ── Mobbin (mobbin.josbert.dev/skills) ──────────────────────────────────────────────────────────────────────────────
// The user's own skill library online, ~1300 skills with their categories. The list is fetched with a calco_ token
// (~/.config/react-scan-lens/mobbin-skills-token or MOBBIN_SKILLS_TOKEN) and kept in memory; the SKILL.md of each
// chosen one is downloaded to MOBBIN_CACHE, and from there it reaches the run like other projects' skills.
const MOBBIN_URL = (process.env.MOBBIN_SKILLS_URL ?? "https://mobbin.josbert.dev").replace(/\/$/, "");
const MOBBIN_TOKEN_FILE = join(homedir(), ".config", "react-scan-lens", "mobbin-skills-token");
const MOBBIN_CACHE = join(homedir(), ".local", "share", "lens-workspaces", "mobbin-skills");
const MOBBIN_TTL_MS = 10 * 60_000;
const MOBBIN_TIMEOUT_MS = 8000;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,159}$/i;
let mobbin = { at: 0, skills: [], categories: [], loading: null };

const mobbinToken = () => process.env.MOBBIN_SKILLS_TOKEN || (existsSync(MOBBIN_TOKEN_FILE) ? readFileSync(MOBBIN_TOKEN_FILE, "utf8").trim() : "");

const mobbinFetch = async (path) => {
  const token = mobbinToken();
  if (!token) return null;
  const response = await fetch(`${MOBBIN_URL}${path}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(MOBBIN_TIMEOUT_MS) });
  if (!response.ok) throw new SkillsError(response.status === 404 ? 404 : 502, `Mobbin respondió ${response.status}`);
  return response.json();
};

/** Refreshes the in-memory list when it's older than MOBBIN_TTL_MS; a failure keeps the last one. */
export const loadMobbinSkills = async () => {
  if (Date.now() - mobbin.at < MOBBIN_TTL_MS) return;
  mobbin.loading ??= mobbinFetch("/api/skills")
    .then((data) => {
      if (data) mobbin = { ...mobbin, at: Date.now(), skills: data.skills ?? [], categories: data.categories ?? [] };
    })
    .catch(() => {
      mobbin.at = Date.now() - MOBBIN_TTL_MS + 60_000;
    })
    .finally(() => {
      mobbin.loading = null;
    });
  await mobbin.loading;
};

export const mobbinCategories = () => mobbin.categories;

const mobbinFolder = (slug) => join(MOBBIN_CACHE, slug);

/** Downloads the SKILL.md of the chosen Mobbin skills that aren't on disk yet. */
export const downloadMobbinSkills = async (ids) => {
  const slugs = (ids ?? []).filter((id) => id.startsWith("mobbin:")).map((id) => id.slice(7)).filter((slug) => SLUG_PATTERN.test(slug) && !existsSync(join(mobbinFolder(slug), "SKILL.md")));
  await Promise.all(
    slugs.map(async (slug) => {
      const doc = await mobbinFetch(`/api/skills/${encodeURIComponent(slug)}`).catch(() => null);
      if (!doc?.skillMd) return;
      mkdirSync(mobbinFolder(slug), { recursive: true });
      writeFileSync(join(mobbinFolder(slug), "SKILL.md"), doc.skillMd);
    }),
  );
};

const mobbinSkillList = () =>
  mobbin.skills
    .filter((skill) => SLUG_PATTERN.test(skill.slug))
    .map((skill) => ({
      id: `mobbin:${skill.slug}`,
      name: skill.slug,
      description: (skill.description ?? "").slice(0, DESCRIPTION_MAX),
      origin: "mobbin",
      project: null,
      projectId: null,
      isDefault: false,
      plugin: null,
      category: skill.category ?? "otras",
      categoryLabel: skill.categoryLabel ?? skill.category ?? "Otras",
      collection: skill.collection ?? null,
      path: mobbinFolder(skill.slug),
    }));

/** The skills a workspace can pick from, its own first. `isBot`: bots don't load your user skills by themselves. */
export const listWorkspaceSkills = (workspace, workspaces) => {
  const library = listSkillLibrary();
  const ownFolder = join(workspace.path, ".claude", "skills");
  const own = skillsIn(ownFolder, (skill) => ({ ...skill, id: `proyecto:${skill.name}`, origin: "proyecto", project: workspace.name, projectId: workspace.id, isDefault: true }));
  const yours = library.skills.filter((skill) => skill.source === "tuya").map((skill) => ({ ...skill, id: `tuya:${skill.name}`, origin: "tuya", project: null, isDefault: !workspace.bot }));
  const fromPlugins = library.skills.filter((skill) => skill.source === "plugin").map((skill) => ({ ...skill, origin: "plugin", project: null, isDefault: skill.enabled }));
  const seen = new Set([ownFolder, USER_SKILLS]);
  const others = workspaces.flatMap((other) => {
    const folder = join(other.path, ".claude", "skills");
    if (other.id === workspace.id || seen.has(folder)) return [];
    seen.add(folder);
    return skillsIn(folder, (skill) => ({ ...skill, id: `otro:${other.id}:${skill.name}`, origin: "otro", project: other.name, projectId: other.id, isDefault: false }));
  });
  const local = [...own, ...yours, ...fromPlugins, ...others].map(({ id, name, description, origin, project, projectId, isDefault, plugin, path }) => ({ id, name, description, origin, project, projectId: projectId ?? null, isDefault, plugin, path }));
  return [...local, ...mobbinSkillList()];
};

const isBorrowed = (skill, workspace) => skill.origin === "otro" || skill.origin === "mobbin" || (skill.origin === "tuya" && Boolean(workspace.bot));

/** What the composer shows as on: the saved choice, or the ones that load by default. */
export const activeSkillIds = (workspace, skills) => (Array.isArray(workspace.skills) ? workspace.skills : skills.filter((skill) => skill.isDefault).map((skill) => skill.id));

/** The query options for a workspace's choice ({} when there is none: everything as always). */
export const skillRunOptions = (workspace, workspaces) => {
  if (!Array.isArray(workspace.skills)) return {};
  const chosen = new Set(workspace.skills);
  // A Mobbin skill whose SKILL.md isn't downloaded yet (offline when it was chosen) is left out rather than linked empty.
  const skills = listWorkspaceSkills(workspace, workspaces).filter((skill) => chosen.has(skill.id) && (skill.origin !== "mobbin" || existsSync(join(skill.path, "SKILL.md"))));
  const bridge = join(BRIDGE_ROOT, workspace.id);
  rmSync(bridge, { recursive: true, force: true });
  const borrowed = new Map();
  for (const skill of skills.filter((candidate) => isBorrowed(candidate, workspace))) if (!borrowed.has(skill.name)) borrowed.set(skill.name, skill.path);
  if (borrowed.size) {
    mkdirSync(join(bridge, ".claude-plugin"), { recursive: true });
    mkdirSync(join(bridge, "skills"), { recursive: true });
    writeFileSync(join(bridge, ".claude-plugin", "plugin.json"), JSON.stringify({ name: BRIDGE_PLUGIN, description: "Skills de otros proyectos elegidas en Workspaces" }));
    for (const [name, path] of borrowed) symlinkSync(path, join(bridge, "skills", name));
  }
  const names = skills.map((skill) => (isBorrowed(skill, workspace) ? `${BRIDGE_PLUGIN}:${skill.name}` : skill.origin === "plugin" ? `${skill.plugin}:${skill.name}` : skill.name));
  return { skills: [...new Set(names)], ...(borrowed.size ? { plugins: [{ type: "local", path: bridge }] } : {}) };
};

// How often this project's sessions called each skill lately (the Skill tool in its Claude Code transcripts), so the
// composer can show which ones are actually in use. Keys are what the Skill tool got: "anti-slop", "plugin:name"…
const USAGE_DAYS = 14;
const USAGE_PATTERN = /"name":"Skill","input":\{"skill":"([^"]{1,200})"/g;
export const skillUsage = (workspace) => {
  const folder = join(CLAUDE_DIR, "projects", workspace.path.replace(/[^a-zA-Z0-9]/g, "-"));
  const since = Date.now() - USAGE_DAYS * 86_400_000;
  const usage = {};
  for (const entry of safeReaddir(folder)) {
    if (!entry.endsWith(".jsonl")) continue;
    const file = join(folder, entry);
    const modifiedAt = statSync(file).mtimeMs;
    if (modifiedAt < since) continue;
    for (const [, name] of readFileSync(file, "utf8").matchAll(USAGE_PATTERN)) {
      const current = (usage[name] ??= { count: 0, lastAt: 0 });
      current.count += 1;
      current.lastAt = Math.max(current.lastAt, modifiedAt);
    }
  }
  return usage;
};

/** One of the workspace's skills with its SKILL.md, for the composer's detail pane. */
export const readWorkspaceSkill = async (workspace, workspaces, id) => {
  const skill = listWorkspaceSkills(workspace, workspaces).find((candidate) => candidate.id === id);
  if (!skill) throw new SkillsError(404, "Esa skill no existe");
  const { path, ...rest } = skill;
  if (skill.origin === "mobbin" && !existsSync(join(path, "SKILL.md"))) {
    const doc = await mobbinFetch(`/api/skills/${encodeURIComponent(skill.name)}`);
    if (!doc) throw new SkillsError(404, "Falta el token de Mobbin");
    return { ...rest, body: doc.body ?? "", files: ["SKILL.md"] };
  }
  return { ...rest, body: bodyOf(readFileSync(join(path, "SKILL.md"), "utf8")), files: listFiles(path).sort() };
};
