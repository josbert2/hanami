// The workspace's list history (Listas in the header, kept by the UI in the lens-ws-listas-<workspaceId> pref) also
// lives in the repo: every time it changes, .workspaces/listas.md is written in the workspace folder, readable and
// committable like any other file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LISTS_KEY = /^lens-ws-listas-([\w-]+)$/;
const FOLDER = ".workspaces";
const FILE = "listas.md";
const MARKS = { done: "x", running: "~", pending: " " };
const PHASE_STATES = { done: "lista", running: "en curso", blocked: "bloqueada", pending: "pendiente" };

const day = (time) => (time ? new Date(time).toISOString().slice(0, 10) : "");

const renderList = (list) => {
  const lines = [`### ${list.name || list.title} · ${list.done}/${list.total}`, ""];
  const when = list.completedAt ? `terminada ${day(list.completedAt)}` : `actualizada ${day(list.updatedAt)}`;
  lines.push(`${list.sessionTitle ? `Sesión «${list.sessionTitle}» · ` : ""}${when}`, "");
  for (const phase of list.phases ?? []) {
    if (list.isPhased && phase.title) lines.push(`#### ${phase.title}`, "");
    const meta = phase.meta ?? {};
    const facts = [
      phase.state ? `Estado: ${PHASE_STATES[phase.state] ?? phase.state}${phase.state === "blocked" && meta.blockedReason ? `: ${meta.blockedReason}` : ""}` : null,
      meta.goal ? `Objetivo: ${meta.goal}` : null,
      meta.doneWhen ? `Listo cuando: ${meta.doneWhen}` : null,
      meta.owner ? `Responsable: ${meta.owner}` : null,
      meta.dates ? `Fechas: ${meta.dates}` : null,
    ].filter(Boolean);
    if (list.isPhased && facts.length) lines.push(...facts, "");
    for (const item of phase.items ?? []) lines.push(`${item.depth ? "  " : ""}- [${MARKS[item.status] ?? " "}] ${item.text}`);
    lines.push("");
  }
  return lines;
};

export const renderListsMarkdown = (workspaceName, lists) => {
  const inProgress = lists.filter((list) => !list.completedAt).sort((first, second) => second.updatedAt - first.updatedAt);
  const finished = lists.filter((list) => list.completedAt).sort((first, second) => second.completedAt - first.completedAt);
  const lines = [`# Listas de ${workspaceName}`, "", "Las escribe Workspaces (Listas, en la cabecera) cada vez que cambian: no hace falta editar este archivo.", ""];
  if (inProgress.length) lines.push(`## En curso (${inProgress.length})`, "", ...inProgress.flatMap(renderList));
  if (finished.length) lines.push(`## Terminadas (${finished.length})`, "", ...finished.flatMap(renderList));
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
};

// Called with the prefs that were just saved: the list keys among them are written to their workspace's repo.
export const writeListsToRepos = (prefs, findWorkspace) => {
  for (const [key, value] of Object.entries(prefs ?? {})) {
    const workspaceId = key.match(LISTS_KEY)?.[1];
    const workspace = workspaceId ? findWorkspace(workspaceId) : null;
    if (!workspace?.path || workspace.scratch || !existsSync(workspace.path)) continue;
    let lists;
    try {
      lists = JSON.parse(String(value));
    } catch {
      continue;
    }
    if (!Array.isArray(lists)) continue;
    const folder = join(workspace.path, FOLDER);
    const file = join(folder, FILE);
    if (!lists.length && !existsSync(file)) continue;
    const text = renderListsMarkdown(workspace.name, lists);
    try {
      if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
      mkdirSync(folder, { recursive: true });
      writeFileSync(file, text);
    } catch (error) {
      console.error(`listas: no pude escribir ${file}: ${error.message}`);
    }
  }
};
