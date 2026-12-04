// The workspace's environment at a glance (the "Entorno" panel at the top right): which machine and folder, whether
// it's a git worktree, the branch, what's left to push and the uncommitted diff; plus opening the folder in an
// editor, switching branch and creating a worktree. Switching branch and creating a worktree only run when the UI
// sends them after the user confirms in a dialog.
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { IS_WINDOWS, onPath } from "./platform.mjs";
import { promisify } from "node:util";

const run = promisify(execFile);
const GIT_TIMEOUT_MS = 8000;
const WORKTREE_TIMEOUT_MS = 60_000;
const BRANCH_LIMIT = 200;
const WSL_DISTRO = process.env.WSL_DISTRO_NAME || null;

const git = async (cwd, args, timeout = GIT_TIMEOUT_MS) => (await run("git", ["-C", cwd, ...args], { timeout, maxBuffer: 8 * 1024 * 1024 })).stdout;
const quietly = (promise) => promise.catch(() => null);
const gitError = (error) => String(error.stderr || error.message).trim().split("\n").slice(-6).join("\n");

export class EnvironmentError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Editors and file managers the folder can open in. On WSL the Windows `code`/`cursor` wrappers already open a
// Linux folder through Remote - WSL, so the plain path is the right argument; the file explorer needs a Windows path.
const EDITORS = [
  { id: "vscode", label: "VS Code", command: "code" },
  { id: "cursor", label: "Cursor", command: "cursor" },
  { id: "windsurf", label: "Windsurf", command: "windsurf" },
  { id: "zed", label: "Zed", command: "zed" },
  { id: "files", label: WSL_DISTRO || IS_WINDOWS ? "Explorador de archivos" : "Carpeta", command: WSL_DISTRO || IS_WINDOWS ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open" },
  { id: "terminal", label: "Terminal", command: WSL_DISTRO || IS_WINDOWS ? "wt.exe" : process.platform === "darwin" ? "open" : "x-terminal-emulator" },
];

// Revisar el PATH es síncrono y en WSL cruza a /mnt/c (unos 0,8 s que congelaban el servidor entero en cada pedido
// del entorno): se calcula una vez y se guarda diez minutos.
const EDITORS_TTL_MS = 10 * 60 * 1000;
let editorsCache = null;
const availableEditors = () => {
  if (!editorsCache || Date.now() - editorsCache.at > EDITORS_TTL_MS) {
    editorsCache = { at: Date.now(), list: EDITORS.map(({ id, label, command }) => ({ id, label, available: onPath(command) })) };
  }
  return editorsCache.list;
};

const launchArgs = async (editorId, path) => {
  if (editorId === "files") {
    if (WSL_DISTRO) return ["explorer.exe", [(await run("wslpath", ["-w", path])).stdout.trim()]];
    return [EDITORS.find((editor) => editor.id === "files").command, [path]];
  }
  if (editorId === "terminal") {
    if (WSL_DISTRO) return ["wt.exe", ["-w", "0", "new-tab", "wsl.exe", "-d", WSL_DISTRO, "--cd", path]];
    if (IS_WINDOWS) return ["wt.exe", ["-w", "0", "new-tab", "-d", path]];
    if (process.platform === "darwin") return ["open", ["-a", "Terminal", path]];
    return ["x-terminal-emulator", ["--working-directory", path]];
  }
  const editor = EDITORS.find((candidate) => candidate.id === editorId);
  return [editor.command, [path]];
};

// Detached and without a shell: the editor outlives the request (and the server), and the path is never parsed.
const launch = (command, args, cwd) =>
  new Promise((resolvePromise, reject) => {
    // On Windows `code`, `cursor`… are .cmd wrappers, which only start through the shell (args quoted for it).
    const viaShell = IS_WINDOWS && !command.endsWith(".exe");
    const child = viaShell
      ? spawn(command, args.map((arg) => `"${arg}"`), { cwd, detached: true, stdio: "ignore", shell: true, windowsHide: true })
      : spawn(command, args, { cwd, detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolvePromise();
    });
  });

// The worktrees of the repo the folder belongs to (the main checkout first), with the branch each one has out.
const listWorktrees = async (cwd) => {
  const porcelain = await quietly(git(cwd, ["worktree", "list", "--porcelain"]));
  if (!porcelain) return [];
  return porcelain
    .split("\n\n")
    .filter(Boolean)
    .map((block, index) => {
      const fields = Object.fromEntries(block.split("\n").map((line) => [line.split(" ")[0], line.slice(line.indexOf(" ") + 1)]));
      return {
        path: fields.worktree,
        branch: fields.branch ? fields.branch.replace(/^refs\/heads\//, "") : null,
        detached: "detached" in fields,
        isMain: index === 0,
      };
    })
    .filter((worktree) => worktree.path);
};

const readChanges = async (cwd) => {
  // A repo without commits has no HEAD to diff against: what's staged is the whole change.
  const numstat = (await quietly(git(cwd, ["diff", "--numstat", "HEAD"]))) ?? (await quietly(git(cwd, ["diff", "--numstat", "--cached"]))) ?? "";
  let added = 0;
  let removed = 0;
  let files = 0;
  for (const line of numstat.split("\n").filter(Boolean)) {
    const [plus, minus] = line.split("\t");
    added += Number(plus) || 0;
    removed += Number(minus) || 0;
    files += 1;
  }
  // Counted like the composer's "N sin commit" (git status entries: a new folder is one entry), so both agree.
  const status = ((await quietly(git(cwd, ["status", "--porcelain"]))) ?? "").split("\n").filter(Boolean);
  const untracked = status.filter((line) => line.startsWith("??")).length;
  return { files: status.length, tracked: files, untracked, added, removed };
};

const readPushState = async (cwd, { detached, hasRemote }) => {
  if (detached) return { upstream: null, ahead: 0, behind: 0, canPush: false, reason: "En HEAD desacoplado no hay rama que empujar" };
  if (!hasRemote) return { upstream: null, ahead: 0, behind: 0, canPush: false, reason: "El repo no tiene remoto" };
  const upstream = (await quietly(git(cwd, ["rev-parse", "--abbrev-ref", "@{u}"])))?.trim() || null;
  if (upstream) {
    // Local counts only: the panel opens instantly; the composer's branch chip is the one that fetches.
    const [behind = "0", ahead = "0"] = ((await quietly(git(cwd, ["rev-list", "--left-right", "--count", "@{u}...HEAD"]))) ?? "0 0").trim().split(/\s+/);
    return { upstream, ahead: Number(ahead), behind: Number(behind), canPush: Number(ahead) > 0, reason: Number(ahead) ? null : "No hay commits por empujar" };
  }
  // A branch never pushed: the commits no remote has yet.
  const ahead = Number(((await quietly(git(cwd, ["rev-list", "--count", "HEAD", "--not", "--remotes"]))) ?? "0").trim()) || 0;
  return { upstream: null, ahead, behind: 0, canPush: ahead > 0, reason: ahead ? null : "No hay commits por empujar" };
};

export const readEnvironment = async (cwd) => {
  const base = { machine: hostname(), wsl: WSL_DISTRO, path: cwd, folder: basename(cwd), editors: availableEditors() };
  const root = (await quietly(git(cwd, ["rev-parse", "--show-toplevel"])))?.trim();
  if (!root) return { ...base, isGit: false };
  const [gitDir, commonDir, symbolic, head, remotes] = await Promise.all([
    quietly(git(cwd, ["rev-parse", "--absolute-git-dir"])),
    quietly(git(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"])),
    quietly(git(cwd, ["symbolic-ref", "-q", "--short", "HEAD"])),
    quietly(git(cwd, ["rev-parse", "--short", "HEAD"])),
    quietly(git(cwd, ["remote"])),
  ]);
  const isWorktree = Boolean(gitDir && commonDir && resolve(gitDir.trim()) !== resolve(commonDir.trim()));
  const mainRoot = commonDir && basename(commonDir.trim()) === ".git" ? dirname(commonDir.trim()) : root;
  const branch = symbolic?.trim() || null;
  const detached = !branch;
  const hasRemote = Boolean(remotes?.trim());
  const [changes, push] = await Promise.all([readChanges(cwd), readPushState(cwd, { detached, hasRemote })]);
  return {
    ...base,
    isGit: true,
    root,
    repo: basename(mainRoot),
    worktree: isWorktree ? { name: basename(root), mainPath: mainRoot } : null,
    branch,
    detached,
    head: head?.trim() || null,
    hasRemote,
    push,
    changes,
  };
};

export const listBranches = async (cwd) => {
  const format = ["%(refname:short)", "%(committerdate:unix)", "%(upstream:short)", "%(worktreepath)", "%(HEAD)"].join("%1f");
  const output = await git(cwd, ["for-each-ref", "--sort=-committerdate", `--count=${BRANCH_LIMIT}`, `--format=${format}`, "refs/heads"]).catch((error) => {
    throw new EnvironmentError(400, gitError(error));
  });
  const here = resolve((await quietly(git(cwd, ["rev-parse", "--show-toplevel"])))?.trim() ?? cwd);
  const branches = output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, time, upstream, worktreePath, headMark] = line.split("\x1f");
      const isCurrent = headMark === "*";
      // Checked out in another worktree: git won't switch to it here.
      const elsewhere = worktreePath && resolve(worktreePath) !== here ? worktreePath : null;
      return { name, at: Number(time) * 1000 || null, upstream: upstream || null, isCurrent, worktreePath: elsewhere };
    });
  return { branches, worktrees: await listWorktrees(cwd) };
};

export const checkoutBranch = async (cwd, { branch, allowDirty = false }) => {
  const name = String(branch ?? "").trim();
  if (!name || name.startsWith("-")) throw new EnvironmentError(400, "Elige una rama");
  const { branches } = await listBranches(cwd);
  const target = branches.find((candidate) => candidate.name === name);
  if (!target) throw new EnvironmentError(404, `La rama ${name} no existe en este repo`);
  if (target.isCurrent) return { branch: name, output: "Ya estabas en esa rama" };
  if (target.worktreePath) throw new EnvironmentError(409, `La rama ${name} está abierta en otro worktree (${target.worktreePath})`);
  const dirty = ((await quietly(git(cwd, ["status", "--porcelain"]))) ?? "").split("\n").filter(Boolean).length;
  if (dirty && !allowDirty) throw new EnvironmentError(409, `Hay ${dirty} archivo${dirty === 1 ? "" : "s"} sin commitear`, { dirty });
  try {
    const { stderr, stdout } = await run("git", ["-C", cwd, "switch", name], { timeout: WORKTREE_TIMEOUT_MS });
    return { branch: name, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    throw new EnvironmentError(409, gitError(error));
  }
};

const worktreeFolder = (mainRoot, branch) => join(dirname(mainRoot), `${basename(mainRoot)}-worktrees`, branch.replace(/[^\w.-]+/g, "-"));

// A name for a new worktree that's free both as a branch and as a folder.
export const suggestWorktree = async (cwd) => {
  const environment = await readEnvironment(cwd);
  if (!environment.isGit) throw new EnvironmentError(400, "No es un repositorio git");
  const mainRoot = environment.worktree?.mainPath ?? environment.root;
  const { branches } = await listBranches(cwd);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const branch = `wt/${Math.random().toString(16).slice(2, 8)}`;
    const path = worktreeFolder(mainRoot, branch);
    if (!branches.some((candidate) => candidate.name === branch) && !existsSync(path)) return { branch, path, from: environment.branch ?? environment.head };
  }
  throw new EnvironmentError(500, "No encontré un nombre libre para el worktree");
};

// `git worktree add -b <branch> <folder> <from>`: a new branch from where you are (or the branch you pick), in a
// folder next to the repo.
export const createWorktree = async (cwd, { branch, from }) => {
  const name = String(branch ?? "").trim();
  if (!name || name.startsWith("-")) throw new EnvironmentError(400, "Ponle nombre a la rama del worktree");
  await git(cwd, ["check-ref-format", "--branch", name]).catch(() => {
    throw new EnvironmentError(400, `«${name}» no sirve como nombre de rama`);
  });
  const environment = await readEnvironment(cwd);
  if (!environment.isGit) throw new EnvironmentError(400, "No es un repositorio git");
  const mainRoot = environment.worktree?.mainPath ?? environment.root;
  const path = worktreeFolder(mainRoot, name);
  if (existsSync(path)) throw new EnvironmentError(409, `Ya existe la carpeta ${path}`);
  const start = String(from ?? "").trim() || "HEAD";
  if (start.startsWith("-") || !(await quietly(git(cwd, ["rev-parse", "--verify", "--quiet", `${start}^{commit}`])))) throw new EnvironmentError(400, `No encontré la rama ${start}`);
  try {
    const { stdout, stderr } = await run("git", ["-C", cwd, "worktree", "add", "-b", name, path, start], { timeout: WORKTREE_TIMEOUT_MS });
    return { branch: name, path, repo: basename(mainRoot), mainPath: mainRoot, from: start === "HEAD" ? environment.branch ?? environment.head : start, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    throw new EnvironmentError(409, gitError(error));
  }
};

// A worktree against the branch it came from: commits ahead and behind, and the lines it adds and removes since they
// split (commits plus what's not committed yet, new files included), like Orca shows next to each branch.
const UNTRACKED_LIMIT = 200;
const UNTRACKED_MAX_BYTES = 1024 * 1024;
export const worktreeStatus = async (cwd, base) => {
  const mergeBase = (await quietly(git(cwd, ["merge-base", base, "HEAD"])))?.trim();
  const [counts, numstat, untracked, porcelain] = await Promise.all([
    quietly(git(cwd, ["rev-list", "--left-right", "--count", `HEAD...${base}`])),
    quietly(git(cwd, ["diff", "--numstat", mergeBase || "HEAD"])),
    quietly(git(cwd, ["ls-files", "--others", "--exclude-standard", "-z"])),
    quietly(git(cwd, ["status", "--porcelain"])),
  ]);
  const [ahead = "0", behind = "0"] = (counts ?? "0 0").trim().split(/\s+/);
  let added = 0;
  let removed = 0;
  for (const line of (numstat ?? "").split("\n").filter(Boolean)) {
    const [plus, minus] = line.split("\t");
    added += Number(plus) || 0;
    removed += Number(minus) || 0;
  }
  for (const file of (untracked ?? "").split("\0").filter(Boolean).slice(0, UNTRACKED_LIMIT)) {
    const text = await readFile(join(cwd, file)).catch(() => null);
    if (text && text.length <= UNTRACKED_MAX_BYTES && !text.includes(0)) added += text.toString("utf8").split("\n").length - (text.at(-1) === 10 ? 1 : 0);
  }
  return { base, ahead: Number(ahead) || 0, behind: Number(behind) || 0, added, removed, dirty: Boolean(porcelain?.trim()), hasBase: Boolean(mergeBase) };
};

// «Fusionar a <base>»: a merge commit in the main checkout, only if it's on that branch and clean, and only if the
// worktree has nothing uncommitted (it would stay behind). A conflict aborts the merge and leaves everything as it was.
export const mergeWorktree = async ({ path, branch, base, mainPath }) => {
  if ((await git(path, ["status", "--porcelain"])).trim()) throw new EnvironmentError(409, "El worktree tiene cambios sin commitear. Pídele a Claude que los commitee antes de fusionar.");
  const current = (await quietly(git(mainPath, ["symbolic-ref", "-q", "--short", "HEAD"])))?.trim();
  if (current !== base) throw new EnvironmentError(409, `La carpeta principal está en ${current ?? "un commit suelto"}, no en ${base}. Cámbiala a ${base} para fusionar.`);
  if ((await git(mainPath, ["status", "--porcelain", "--untracked-files=no"])).trim()) throw new EnvironmentError(409, `${base} tiene cambios sin commitear en la carpeta principal. Guárdalos antes de fusionar.`);
  try {
    const { stdout, stderr } = await run("git", ["-C", mainPath, "merge", "--no-ff", "--no-edit", branch], { timeout: WORKTREE_TIMEOUT_MS });
    return { output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    await quietly(git(mainPath, ["merge", "--abort"]));
    throw new EnvironmentError(409, `Hay conflictos al fusionar ${branch} en ${base}; dejé todo como estaba.\n${gitError(error)}`);
  }
};

// «Abrir PR»: pushes the branch and opens the pull request with gh (its title and body from the commits).
export const openWorktreePr = async ({ path, branch, base }) => {
  if (!(await quietly(git(path, ["remote"])))?.trim()) throw new EnvironmentError(409, "El repo no tiene remoto");
  try {
    await run("git", ["-C", path, "push", "-u", "origin", branch], { timeout: WORKTREE_TIMEOUT_MS });
  } catch (error) {
    throw new EnvironmentError(409, `No pude empujar ${branch}.\n${gitError(error)}`);
  }
  try {
    const { stdout } = await run("gh", ["pr", "create", "--fill", "--head", branch, "--base", base], { cwd: path, timeout: WORKTREE_TIMEOUT_MS });
    return { url: stdout.trim().split("\n").at(-1) };
  } catch (error) {
    const existing = await run("gh", ["pr", "view", branch, "--json", "url", "-q", ".url"], { cwd: path, timeout: GIT_TIMEOUT_MS }).catch(() => null);
    if (existing?.stdout.trim()) return { url: existing.stdout.trim(), existing: true };
    throw new EnvironmentError(409, `gh no pudo abrir el PR.\n${gitError(error)}`);
  }
};

// «Borrar worktree»: removes the folder (with --force only if you accepted losing what's uncommitted) and the branch
// if it's already merged; an unmerged branch stays, so its commits aren't lost.
export const removeWorktree = async ({ path, branch, mainPath, force }) => {
  if (existsSync(path)) {
    if (!force && (await quietly(git(path, ["status", "--porcelain"])))?.trim()) throw new EnvironmentError(409, "dirty");
    try {
      await run("git", ["-C", mainPath, "worktree", "remove", ...(force ? ["--force"] : []), path], { timeout: WORKTREE_TIMEOUT_MS });
    } catch (error) {
      throw new EnvironmentError(409, gitError(error));
    }
  } else await quietly(git(mainPath, ["worktree", "prune"]));
  const branchDeleted = Boolean(await quietly(git(mainPath, ["branch", "-d", branch])));
  return { branchDeleted };
};

// Opens the workspace's folder, or another worktree of the same repo, in an editor, the file explorer or a terminal.
export const openEnvironment = async (cwd, { editor, path }) => {
  const known = EDITORS.find((candidate) => candidate.id === editor);
  if (!known) throw new EnvironmentError(400, "Editor desconocido");
  let target = cwd;
  if (path && resolve(path) !== resolve(cwd)) {
    const worktrees = await listWorktrees(cwd);
    if (!worktrees.some((worktree) => resolve(worktree.path) === resolve(path))) throw new EnvironmentError(400, "Esa carpeta no es un worktree de este repo");
    target = resolve(path);
  }
  if (!onPath(known.command)) throw new EnvironmentError(409, `${known.label} no está instalado (no encontré \`${known.command}\`)`);
  const [command, args] = await launchArgs(known.id, target);
  await launch(command, args, existsSync(target) ? target : homedir()).catch((error) => {
    throw new EnvironmentError(500, `No pude abrir ${known.label}: ${error.message}`);
  });
  return { ok: true, editor: known.id, path: target };
};
