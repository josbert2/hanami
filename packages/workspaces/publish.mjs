// Publishing from a workspace: commit, push, open a PR and reply to review comments, each one only when the UI
// sends it after the user confirms. Claude only suggests the texts (commit message, PR title and body).
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { query } from "@anthropic-ai/claude-agent-sdk";

const run = promisify(execFile);
const GIT_TIMEOUT_MS = 30_000;
const SUGGEST_DIFF_MAX_CHARS = 30_000;
const SUGGEST_MODEL = "haiku";

const git = async (cwd, args) => (await run("git", args, { cwd, timeout: GIT_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 })).stdout;
const gh = async (cwd, args) => (await run("gh", args, { cwd, timeout: GIT_TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024 })).stdout;
const quietly = (promise) => promise.catch(() => null);

const parseStatus = (porcelain) =>
  porcelain
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ status: line.slice(0, 2).trim() || "M", path: line.slice(3).replace(/^"|"$/g, "") }));

export const readPublishState = async (cwd, defaultBranch) => {
  const branch = (await git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"])).trim();
  const files = parseStatus(await git(cwd, ["status", "--porcelain=v1"]));
  const upstream = (await quietly(git(cwd, ["rev-parse", "--abbrev-ref", "@{u}"])))?.trim() ?? null;
  let ahead = 0;
  let behind = 0;
  if (upstream) {
    const counts = (await quietly(git(cwd, ["rev-list", "--left-right", "--count", "@{u}...HEAD"])))?.trim().split(/\s+/) ?? [];
    behind = Number(counts[0] ?? 0);
    ahead = Number(counts[1] ?? 0);
  } else {
    // A branch never pushed: everything since the default branch is "ahead".
    const base = defaultBranch ? `origin/${defaultBranch}` : null;
    if (base) ahead = Number((await quietly(git(cwd, ["rev-list", "--count", `${base}..HEAD`])))?.trim() ?? 0);
  }
  return { branch, files, upstream, ahead, behind, isDefaultBranch: Boolean(defaultBranch) && branch === defaultBranch };
};

const askClaude = async (cwd, prompt) => {
  let text = "";
  for await (const message of query({
    prompt,
    options: { cwd, model: SUGGEST_MODEL, maxTurns: 1, allowedTools: [], settingSources: [], permissionMode: "default", maxThinkingTokens: 0 },
  })) {
    if (message.type === "result" && message.subtype === "success") text = message.result ?? "";
  }
  return text.trim();
};

const clip = (text) => (text.length > SUGGEST_DIFF_MAX_CHARS ? `${text.slice(0, SUGGEST_DIFF_MAX_CHARS)}\n… (recortado)` : text);

export const suggestCommitMessage = async (cwd) => {
  const status = await git(cwd, ["status", "--short"]);
  const diff = await git(cwd, ["diff", "HEAD"]);
  const recent = await quietly(git(cwd, ["log", "--oneline", "-8"]));
  const text = await askClaude(
    cwd,
    [
      "Escribe el mensaje de commit para estos cambios, en español, con el mismo estilo que los commits recientes del repo.",
      "Una primera línea corta (máximo 72 caracteres) que diga qué cambia para quien lo usa; si hace falta, una línea en blanco y 1-3 líneas con el porqué.",
      "Responde SOLO con el mensaje, sin comillas ni explicación.",
      `\nCommits recientes:\n${recent ?? "(ninguno)"}`,
      `\nArchivos:\n${status}`,
      `\nDiff:\n${clip(diff)}`,
    ].join("\n"),
  );
  return { message: text.replace(/^```\w*\n?|```$/g, "").trim() };
};

export const suggestPullRequest = async (cwd, defaultBranch) => {
  const base = `origin/${defaultBranch}`;
  const commits = await git(cwd, ["log", "--format=- %s", `${base}..HEAD`]);
  const stat = await git(cwd, ["diff", "--stat", `${base}...HEAD`]);
  const text = await askClaude(
    cwd,
    [
      "Escribe el título y la descripción de un pull request para estos commits, en español neutro.",
      'Responde SOLO con JSON: {"title": "...", "body": "..."}. El título, corto. La descripción en markdown: qué cambia, por qué y cómo probarlo, en pocas viñetas.',
      `\nCommits:\n${commits || "(ninguno)"}`,
      `\nArchivos tocados:\n${stat}`,
    ].join("\n"),
  );
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return { title: String(parsed.title ?? ""), body: String(parsed.body ?? "") };
  } catch {
    return { title: commits.split("\n")[0]?.replace(/^- /, "") ?? "", body: text };
  }
};

export const commitAll = async (cwd, message) => {
  if (!message.trim()) throw new Error("Falta el mensaje del commit");
  await git(cwd, ["add", "-A"]);
  await git(cwd, ["commit", "-m", message.trim()]);
  return { sha: (await git(cwd, ["rev-parse", "--short", "HEAD"])).trim() };
};

export const pushBranch = async (cwd) => {
  const hasUpstream = Boolean(await quietly(git(cwd, ["rev-parse", "--abbrev-ref", "@{u}"])));
  const output = hasUpstream ? await git(cwd, ["push"]) : await git(cwd, ["push", "-u", "origin", "HEAD"]);
  return { output: output.trim() };
};

export const createPullRequest = async (cwd, { title, body, base, draft }) => {
  if (!title.trim()) throw new Error("Falta el título del PR");
  const args = ["pr", "create", "--title", title.trim(), "--body", body ?? "", ...(base ? ["--base", base] : []), ...(draft ? ["--draft"] : [])];
  const url = (await gh(cwd, args)).trim().split("\n").at(-1);
  return { url };
};

export const listReviewComments = async (cwd, prNumber) => {
  const comments = JSON.parse(await gh(cwd, ["api", `repos/{owner}/{repo}/pulls/${prNumber}/comments`, "--paginate"]));
  return comments.map((comment) => ({
    id: comment.id,
    path: comment.path,
    line: comment.line ?? comment.original_line ?? null,
    author: comment.user?.login ?? "",
    body: comment.body,
    url: comment.html_url,
    inReplyTo: comment.in_reply_to_id ?? null,
    createdAt: comment.created_at,
  }));
};

export const replyToReviewComment = async (cwd, prNumber, commentId, body) => {
  if (!body.trim()) throw new Error("Escribe la respuesta");
  await gh(cwd, ["api", `repos/{owner}/{repo}/pulls/${prNumber}/comments/${commentId}/replies`, "-f", `body=${body.trim()}`]);
  return { ok: true };
};
