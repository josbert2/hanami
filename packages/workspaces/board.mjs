// The board of a workspace: everything that came in for it, by stage. Pending gathers the project's Agentation
// annotations (sent to it or still unsent on its pages) and the GitHub issues assigned to the user; Working is the
// live runs; To review, the finished runs nobody looked at yet; Done, the ones marked reviewed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const BOARD_FILE = join(homedir(), ".config", "react-scan-lens", "board.json");
const PROJECTS_FILE = join(homedir(), ".config", "agentation", "proyectos.json");
const AGENTATION_ENDPOINT = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const REVIEW_LIMIT = 20;
const DONE_LIMIT = 15;
const PRESENCE_COMMENT = "__presence__";

const readJson = (filePath, fallback) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
};
const readBoardFile = () => readJson(BOARD_FILE, { reviewed: {}, stacks: {} });
const writeBoardFile = (changes) => {
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(BOARD_FILE, `${JSON.stringify({ ...readBoardFile(), ...changes }, null, 2)}\n`);
};
const readReviewed = () => readBoardFile().reviewed ?? {};
const writeReviewed = (reviewed) => writeBoardFile({ reviewed });

// Pilas: pending cards grouped in one, per workspace. An item is { kind, id }; a stack with fewer than two dissolves.
const sameItem = (first, second) => first.kind === second.kind && String(first.id) === String(second.id);
export const listStacks = (workspaceId) => readBoardFile().stacks?.[workspaceId] ?? [];
const saveStacks = (workspaceId, stacks) => {
  const all = readBoardFile().stacks ?? {};
  all[workspaceId] = stacks.filter((stack) => stack.items.length >= 2);
  writeBoardFile({ stacks: all });
  return all[workspaceId];
};
export const stackCards = (workspaceId, target, source) => {
  const stacks = listStacks(workspaceId).map((stack) => ({ ...stack, items: stack.items.filter((item) => !sameItem(item, source)) }));
  const holder = stacks.find((stack) => stack.items.some((item) => sameItem(item, target)));
  if (holder) holder.items.push({ kind: source.kind, id: String(source.id) });
  else stacks.push({ id: Math.random().toString(36).slice(2, 10), items: [{ kind: target.kind, id: String(target.id) }, { kind: source.kind, id: String(source.id) }], createdAt: Date.now() });
  return saveStacks(workspaceId, stacks);
};
export const unstackCard = (workspaceId, stackId, item) =>
  saveStacks(workspaceId, listStacks(workspaceId).map((stack) => (stack.id === stackId ? { ...stack, items: stack.items.filter((candidate) => !sameItem(candidate, item)) } : stack)));
export const dissolveStack = (workspaceId, stackId) => saveStacks(workspaceId, listStacks(workspaceId).filter((stack) => stack.id !== stackId));
export const deleteAnnotation = (annotationId) => agentation(`/annotations/${annotationId}`, { method: "DELETE" });
// Annotations that went into a sent stack leave the board: they travel inside its pedido.
export const markAnnotationStacked = async (annotationId, pedidoNumber) => {
  const annotation = await agentation(`/annotations/${annotationId}`);
  await agentation(`/annotations/${annotationId}`, { method: "PATCH", body: JSON.stringify({ attributes: { ...annotation.attributes, tablero: `#${pedidoNumber}` } }) });
};

const agentation = async (path, init = {}) => {
  const response = await fetch(`${AGENTATION_ENDPOINT}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Agentation ${response.status}`);
  return response.json();
};

const expandHome = (path) => String(path ?? "").replace(/^~(?=\/|$)/, homedir()).replace(/\/+$/, "");

// The project's page origin, from Agentation's projects list, so unsent annotations on its pages show up too.
const projectOriginFor = (workspacePath) => {
  const project = readJson(PROJECTS_FILE, []).find((candidate) => expandHome(candidate.ruta) === workspacePath);
  try {
    return project?.url ? new URL(project.url).origin : null;
  } catch {
    return null;
  }
};

export const readBoard = async ({ workspace, agentName, liveRuns, runLog, issues }) => {
  const origin = projectOriginFor(workspace.path);
  const annotations = await agentation("/pending")
    .then((data) => data.annotations ?? [])
    .catch(() => null);
  const pendingAnnotations = (annotations ?? []).filter((annotation) => {
    if (annotation.comment === PRESENCE_COMMENT || annotation.attributes?.tomadoPor || annotation.attributes?.tablero) return false;
    const destination = annotation.attributes?.destino;
    if (destination) return destination === agentName;
    return Boolean(origin) && String(annotation.url ?? "").startsWith(origin);
  });
  const reviewed = readReviewed();
  const finished = runLog.filter((entry) => entry.workspaceId === workspace.id && ["finished", "error"].includes(entry.state)).reverse();
  return {
    agentationOnline: annotations !== null,
    stacks: listStacks(workspace.id),
    pending: [
      ...pendingAnnotations.map((annotation) => ({
        kind: "annotation",
        id: annotation.id,
        title: annotation.comment || "(sin comentario)",
        meta: [annotation.element, annotation.attributes?.destino ? `para ${annotation.attributes.destino}` : "sin enviar"].filter(Boolean).join(" · "),
        createdAt: Date.parse(annotation.createdAt ?? "") || annotation.timestamp || 0,
      })),
      ...(issues ?? []).map((issue) => ({
        kind: "issue",
        id: issue.number,
        title: `#${issue.number} ${issue.title}`,
        meta: issue.labels.join(" · ") || "issue de GitHub",
        url: issue.url,
        createdAt: Date.parse(issue.updatedAt ?? "") || 0,
      })),
    ],
    working: liveRuns.map((liveRun) => ({ kind: "run", id: liveRun.runId, sessionId: liveRun.sessionId, title: liveRun.title, meta: liveRun.activity, state: liveRun.state })),
    review: finished
      .filter((entry) => !reviewed[entry.runId])
      .slice(0, REVIEW_LIMIT)
      .map((entry) => ({ kind: "run", id: entry.runId, sessionId: entry.sessionId, title: entry.title, state: entry.state, endedAt: entry.endedAt, files: entry.files, add: entry.add, del: entry.del })),
    done: finished
      .filter((entry) => reviewed[entry.runId])
      .slice(0, DONE_LIMIT)
      .map((entry) => ({ kind: "run", id: entry.runId, sessionId: entry.sessionId, title: entry.title, state: entry.state, endedAt: entry.endedAt, files: entry.files, add: entry.add, del: entry.del })),
  };
};

export const setReviewed = (runId, isReviewed) => {
  const reviewed = readReviewed();
  if (isReviewed) reviewed[runId] = Date.now();
  else delete reviewed[runId];
  writeReviewed(reviewed);
};

// Sending an annotation from the board: address it to this workspace so the session's hook claims it.
export const addressAnnotation = async (annotationId, agentName) => {
  const annotation = await agentation(`/annotations/${annotationId}`);
  await agentation(`/annotations/${annotationId}`, {
    method: "PATCH",
    body: JSON.stringify({ attributes: { ...annotation.attributes, destino: agentName, modoEnvio: "ahora", enviadoEn: new Date().toISOString() } }),
  });
};
