// GitHub for a workspace, through the user's own `gh` CLI (its login and scopes): the repo, the PR of the current
// branch with its checks, open PRs, issues assigned to the user and recent Actions runs. Read-only, cached briefly.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const GH_TIMEOUT_MS = 15_000;
const CACHE_MS = 45_000;
const LIST_LIMIT = "10";
const LOG_MAX_CHARS = 12_000;
const DIFF_MAX_CHARS = 60_000;
const cache = new Map();

const gh = async (cwd, args) => {
  const { stdout } = await run("gh", args, { cwd, timeout: GH_TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024 });
  return stdout;
};
const ghJson = async (cwd, args) => JSON.parse(await gh(cwd, args));
const quietly = (promise) => promise.catch(() => null);

// One word for a PR's checks: every check passed, one failed, or some still run.
const summarizeChecks = (rollup = []) => {
  if (!rollup.length) return null;
  const states = rollup.map((check) => (check.conclusion || check.state || check.status || "").toUpperCase());
  if (states.some((state) => ["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED"].includes(state))) return "failure";
  if (states.some((state) => ["PENDING", "IN_PROGRESS", "QUEUED", "EXPECTED", "WAITING", ""].includes(state))) return "pending";
  return "success";
};

export const readGithub = async (workspacePath, { fresh = false } = {}) => {
  const cached = cache.get(workspacePath);
  if (!fresh && cached && Date.now() - cached.at < CACHE_MS) return cached.data;
  const repo = await quietly(ghJson(workspacePath, ["repo", "view", "--json", "nameWithOwner,url,defaultBranchRef"]));
  if (!repo) {
    const data = { available: false };
    cache.set(workspacePath, { at: Date.now(), data });
    return data;
  }
  const [pr, prs, issues, runs] = await Promise.all([
    quietly(ghJson(workspacePath, ["pr", "view", "--json", "number,title,state,isDraft,url,headRefName,statusCheckRollup"])),
    quietly(ghJson(workspacePath, ["pr", "list", "--limit", LIST_LIMIT, "--json", "number,title,url,isDraft,author,updatedAt,headRefName"])),
    quietly(ghJson(workspacePath, ["issue", "list", "--assignee", "@me", "--limit", LIST_LIMIT, "--json", "number,title,url,labels,updatedAt"])),
    quietly(ghJson(workspacePath, ["run", "list", "--limit", "8", "--json", "databaseId,name,displayTitle,status,conclusion,url,headBranch,createdAt,event"])),
  ]);
  // Line comments left in reviews of the branch's PR: what "Atender comentarios" hands to Claude.
  const reviewComments = pr
    ? await quietly(ghJson(workspacePath, ["api", `repos/{owner}/{repo}/pulls/${pr.number}/comments`, "--paginate"]))
    : null;
  const data = {
    available: true,
    repo: { name: repo.nameWithOwner, url: repo.url, defaultBranch: repo.defaultBranchRef?.name ?? "" },
    pr: pr
      ? {
          number: pr.number,
          title: pr.title,
          state: pr.isDraft ? "DRAFT" : pr.state,
          url: pr.url,
          branch: pr.headRefName,
          checks: summarizeChecks(pr.statusCheckRollup),
          reviewComments: (reviewComments ?? []).length,
        }
      : null,
    prs: (prs ?? []).map((item) => ({ number: item.number, title: item.title, url: item.url, isDraft: item.isDraft, author: item.author?.login ?? "", updatedAt: item.updatedAt, branch: item.headRefName })),
    issues: (issues ?? []).map((item) => ({ number: item.number, title: item.title, url: item.url, labels: (item.labels ?? []).map((label) => label.name), updatedAt: item.updatedAt })),
    runs: (runs ?? []).map((item) => ({ id: item.databaseId, name: item.name, title: item.displayTitle, status: item.status, conclusion: item.conclusion, url: item.url, branch: item.headBranch, createdAt: item.createdAt, event: item.event })),
  };
  cache.set(workspacePath, { at: Date.now(), data });
  return data;
};

const clip = (text) => (text.length > LOG_MAX_CHARS ? `…${text.slice(-LOG_MAX_CHARS)}` : text);

// The prompt for "Arreglar con Claude": the issue (with its comments) or the failed run's log, ready to work on.
export const buildFixPrompt = async (workspacePath, { kind, id }) => {
  if (kind === "issue") {
    const issue = await ghJson(workspacePath, ["issue", "view", String(id), "--json", "number,title,body,url,comments"]);
    const comments = (issue.comments ?? []).map((comment) => `- ${comment.author?.login ?? "?"}: ${comment.body}`).join("\n");
    return [
      `Arregla el issue #${issue.number} de GitHub: ${issue.title}`,
      issue.url,
      "",
      issue.body?.trim() || "(sin descripción)",
      comments ? `\nComentarios:\n${comments}` : "",
      "\nEntiende el problema, encuentra la causa en el código, arréglalo y verifícalo. No hagas commit ni push: lo reviso yo.",
    ].join("\n");
  }
  if (kind === "run") {
    const failedLog = await gh(workspacePath, ["run", "view", String(id), "--log-failed"]).catch(() => "");
    const summary = await ghJson(workspacePath, ["run", "view", String(id), "--json", "name,displayTitle,headBranch,url,conclusion,jobs"]);
    // Old runs lose their logs (GitHub answers 410); the failed jobs and steps still say where to look.
    const failedSteps = (summary.jobs ?? [])
      .filter((job) => job.conclusion === "failure")
      .flatMap((job) => [`- Job "${job.name}"`, ...(job.steps ?? []).filter((step) => step.conclusion === "failure").map((step) => `  - Paso ${step.number}: ${step.name}`)])
      .join("\n");
    return [
      `Falló el workflow "${summary.name}" de GitHub Actions (${summary.displayTitle}, rama ${summary.headBranch}).`,
      summary.url,
      "",
      failedSteps ? `Lo que falló:\n${failedSteps}\n` : "",
      "Log de los pasos que fallaron:",
      "```",
      clip(failedLog.trim() || "(GitHub ya no guarda el log de esta corrida: revisa el workflow y el paso que falló en local)"),
      "```",
      "\nEncuentra por qué falla, arréglalo y corre lo mismo en local para comprobarlo. No hagas commit ni push, ni despliegues ni te conectes a servidores (SSH, deploy): lo reviso yo.",
    ].join("\n");
  }
  if (kind === "review-pr") {
    const pr = await ghJson(workspacePath, ["pr", "view", String(id), "--json", "number,title,body,url,headRefName,baseRefName,author"]);
    const diff = await gh(workspacePath, ["pr", "diff", String(id)]);
    return [
      `Revisa el PR #${pr.number} de GitHub: ${pr.title} (de ${pr.author?.login ?? "?"}, ${pr.headRefName} → ${pr.baseRefName}).`,
      pr.url,
      "",
      pr.body?.trim() ? `Descripción:\n${pr.body.trim()}\n` : "",
      "Diff:",
      "```diff",
      diff.length > DIFF_MAX_CHARS ? `${diff.slice(0, DIFF_MAX_CHARS)}\n… (diff recortado; mira el resto con \`gh pr diff ${pr.number}\`)` : diff,
      "```",
      "\nHaz una revisión de código: bugs y casos que se rompen primero (con archivo:línea), después riesgos y lo que se puede simplificar. Lee el código alrededor si hace falta. No publiques nada en GitHub ni cambies archivos: déjame la revisión aquí.",
    ].join("\n");
  }
  if (kind === "pr-comments") {
    const pr = await ghJson(workspacePath, ["pr", "view", String(id), "--json", "number,title,url,headRefName"]);
    const comments = await ghJson(workspacePath, ["api", `repos/{owner}/{repo}/pulls/${pr.number}/comments`, "--paginate"]);
    const lines = comments.map((comment) => `- ${comment.path}:${comment.line ?? comment.original_line ?? "?"} — ${comment.user?.login ?? "?"}: ${comment.body.trim()}`);
    return [
      `Atiende los comentarios de revisión del PR #${pr.number} (${pr.title}, rama ${pr.headRefName}).`,
      pr.url,
      "",
      lines.length ? lines.join("\n") : "(no hay comentarios de línea)",
      "\nResuelve cada uno en el código; si alguno no conviene, explícame por qué en vez de cambiarlo. No hagas commit, push ni respondas en GitHub: lo reviso yo.",
    ].join("\n");
  }
  throw new Error("Tipo desconocido");
};

// Branches whose PR was merged or closed, so the sessions that worked on them can archive themselves.
const DONE_BRANCHES_TTL_MS = 5 * 60 * 1000;
const doneBranchesCache = new Map();
export const readDoneBranches = async (workspacePath) => {
  const cached = doneBranchesCache.get(workspacePath);
  if (cached && Date.now() - cached.at < DONE_BRANCHES_TTL_MS) return cached.branches;
  const prs = await quietly(ghJson(workspacePath, ["pr", "list", "--state", "all", "--limit", "60", "--json", "headRefName,state"]));
  const branches = (prs ?? []).filter((pr) => ["MERGED", "CLOSED"].includes(pr.state)).map((pr) => pr.headRefName);
  doneBranchesCache.set(workspacePath, { at: Date.now(), branches });
  return branches;
};
