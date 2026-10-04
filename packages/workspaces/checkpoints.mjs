// Checkpoints: before each request Workspaces snapshots the whole working tree (uncommitted and new files too)
// as a git commit object kept under refs/lens/checkpoints/, without touching the index, HEAD or the user's commits.
// "Volver a antes de esto" puts the files back as they were; commits made since stay in history.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const GIT_TIMEOUT_MS = 30_000;
const CHECKPOINTS_FILE = join(homedir(), ".config", "react-scan-lens", "checkpoints.json");
const CHECKPOINTS_MAX = 300;
const TEXT_KEY_CHARS = 160;

const git = async (cwd, args, env) =>
  (await run("git", args, { cwd, timeout: GIT_TIMEOUT_MS, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, ...env } })).stdout;

const readAll = () => {
  try {
    return JSON.parse(readFileSync(CHECKPOINTS_FILE, "utf8"));
  } catch {
    return [];
  }
};
const writeAll = (checkpoints) => {
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(CHECKPOINTS_FILE, `${JSON.stringify(checkpoints.slice(-CHECKPOINTS_MAX), null, 2)}\n`);
};

export const textKey = (text) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, TEXT_KEY_CHARS);

// The working tree as a tree object, through a throwaway index so the user's staging area is never touched.
const snapshotTree = async (cwd) => {
  const indexFile = join(tmpdir(), `lens-checkpoint-${process.pid}-${Date.now()}.index`);
  const env = { GIT_INDEX_FILE: indexFile };
  try {
    await git(cwd, ["read-tree", "HEAD"], env).catch(() => git(cwd, ["read-tree", "--empty"], env));
    await git(cwd, ["add", "-A"], env);
    return (await git(cwd, ["write-tree"], env)).trim();
  } finally {
    if (existsSync(indexFile)) unlinkSync(indexFile);
  }
};

export const isGitRepo = async (cwd) => Boolean(await git(cwd, ["rev-parse", "--is-inside-work-tree"]).catch(() => ""));

export const createCheckpoint = async (cwd, { workspaceId, runId, sessionId, text }) => {
  if (!(await isGitRepo(cwd))) return null;
  const tree = await snapshotTree(cwd);
  const parent = (await git(cwd, ["rev-parse", "HEAD"]).catch(() => "")).trim();
  const sha = (await git(cwd, ["commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", `Lens checkpoint antes de: ${textKey(text)}`])).trim();
  await git(cwd, ["update-ref", `refs/lens/checkpoints/${runId}`, sha]);
  const checkpoint = { id: runId, workspaceId, sessionId: sessionId ?? null, sha, text: textKey(text), createdAt: Date.now() };
  writeAll([...readAll(), checkpoint]);
  return checkpoint;
};

// A run starts without a session; once Claude names it, its checkpoint is filed under that session.
export const attachSession = (runId, sessionId) => {
  const checkpoints = readAll();
  const checkpoint = checkpoints.find((candidate) => candidate.id === runId);
  if (!checkpoint || checkpoint.sessionId) return;
  checkpoint.sessionId = sessionId;
  writeAll(checkpoints);
};

export const listCheckpoints = (workspaceId, sessionId) =>
  readAll().filter((checkpoint) => checkpoint.workspaceId === workspaceId && (!sessionId || checkpoint.sessionId === sessionId));

const findCheckpoint = (checkpointId) => {
  const checkpoint = readAll().find((candidate) => candidate.id === checkpointId);
  if (!checkpoint) throw new Error("No encontré ese punto de restauración");
  return checkpoint;
};

// What going back would do: files to restore and files created since, which would be deleted.
export const previewRestore = async (cwd, checkpointId) => {
  const checkpoint = findCheckpoint(checkpointId);
  const currentTree = await snapshotTree(cwd);
  const lines = (await git(cwd, ["diff", "--name-status", "--no-renames", checkpoint.sha, currentTree])).split("\n").filter(Boolean);
  const changes = lines.map((line) => {
    const [status, ...pathParts] = line.split("\t");
    return { status, path: pathParts.join("\t") };
  });
  return { checkpoint, changes };
};

export const restoreCheckpoint = async (cwd, checkpointId) => {
  const { changes } = await previewRestore(cwd, checkpointId);
  const { sha } = findCheckpoint(checkpointId);
  const created = changes.filter((change) => change.status === "A").map((change) => change.path);
  const restored = changes.filter((change) => change.status !== "A").map((change) => change.path);
  for (const filePath of created) rmSync(join(cwd, filePath), { force: true });
  // In batches, so a long list never overflows the command line.
  for (let index = 0; index < restored.length; index += 200) {
    await git(cwd, ["restore", `--source=${sha}`, "--worktree", "--", ...restored.slice(index, index + 200)]);
  }
  return { restored: restored.length, deleted: created.length };
};
