// Agentes de una sesión (mockup manual-20261022-agentes-oficina, Variante 4): a session gets a small team (Agente 1, 2,
// 3…), each one a sibling Claude session in the same workspace and directory. Tasks from the plan go to the first free
// agent (or to the one you pick) and wait in a queue while everyone is busy. Two agents never edit the same file at
// once: before an edit, the one arriving second waits until the other run ends (holderOfFile + waitForFile).
import { existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const TEAM_DEFAULT_SIZE = 3;
export const TEAM_MAX_SIZE = 4;
const FILE_WAIT_POLL_MS = 1000;
const TEAM_LOG_LIMIT = 120;
const REPLY_PREVIEW_CHARS = 600;
const EDITING_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

const firstTaskPrompt = ({ number, parentTitle, text, profile }) =>
  [
    parentTitle ? `Eres el Agente ${number} del equipo de la sesión «${parentTitle}» en este proyecto.` : `Eres el Agente ${number} del equipo de una sesión de este proyecto.`,
    ...(profile ? [`Tu rol en el equipo: ${profile.name}.`, profile.prompt, ""] : []),
    "Trabajas en paralelo con otros agentes en el mismo directorio: haz solo esta tarea y toca solo los archivos que necesita. No hagas commits ni push.",
    "Si un archivo lo está editando otro agente, el sistema te hace esperar a que lo suelte.",
    "",
    "Tarea:",
    text,
    "",
    "Al terminar, resume en 2 o 3 líneas qué cambiaste y en qué archivos.",
  ].join("\n");

const nextTaskPrompt = (text) => `Nueva tarea del equipo:\n${text}\n\nComo antes: solo esta tarea, sin commits. Al terminar, resume qué cambiaste y en qué archivos.`;

export const editedFileOf = (toolName, input) => (EDITING_TOOLS.has(toolName) ? String(input?.file_path ?? input?.notebook_path ?? "") : "");

/**
 * startAgentRun({ workspaceId, sessionId, text, team }) → liveRun; liveRuns() → the live runs; writeFile(path, text)
 * writes atomically; broadcast(message) tells the UI to refetch.
 */
/** profileOf(id) → { id, name, label, prompt, model } of an agent from the Agentes library, or null. */
export const createTeam = ({ file, startAgentRun, steerAgentRun, profileOf, liveRuns, writeFile, broadcast }) => {
  let teams = {};
  try {
    if (existsSync(file)) teams = JSON.parse(readFileSync(file, "utf8"));
  } catch {}

  const save = () => writeFile(file, `${JSON.stringify(teams, null, 2)}\n`);
  const notify = (parentSessionId) => broadcast({ type: "team", parentSessionId });
  const liveRunById = (runId) => (runId ? liveRuns().find((liveRun) => liveRun.id === runId && !liveRun.ended) : undefined);

  const teamOf = (parentSessionId, workspaceId) => {
    const team = (teams[parentSessionId] ??= { workspaceId, parentTitle: "", size: TEAM_DEFAULT_SIZE, agents: [], queue: [] });
    if (workspaceId) team.workspaceId = workspaceId;
    for (let number = team.agents.length + 1; number <= team.size; number++) team.agents.push({ number, sessionId: null, runId: null, task: null, startedAt: null, lastState: null });
    return team;
  };

  const isFree = (agent) => !liveRunById(agent.runId);

  // The «Equipo» channel: what you asked and what each agent took, finished or got stuck on, kept with the team.
  const note = (team, entry) => {
    team.log = [...(team.log ?? []), { id: randomUUID(), at: Date.now(), ...entry }].slice(-TEAM_LOG_LIMIT);
  };

  const startTask = (parentSessionId, team, agent, item) => {
    const profile = agent.profileId ? profileOf(agent.profileId) : null;
    const text = agent.sessionId ? nextTaskPrompt(item.text) : firstTaskPrompt({ number: agent.number, parentTitle: team.parentTitle, text: item.text, profile });
    const model = profile?.model && profile.model !== "inherit" ? profile.model : undefined;
    const liveRun = startAgentRun({ workspaceId: team.workspaceId, sessionId: agent.sessionId, text, model, team: { parentSessionId, number: agent.number } });
    Object.assign(agent, { runId: liveRun.id, task: item.text, startedAt: Date.now(), lastState: null });
    note(team, { kind: "took", agent: agent.number, text: item.text });
  };

  // Hands queued tasks to free agents, oldest first; a task pinned to a busy agent keeps waiting for that one.
  const pump = (parentSessionId) => {
    const team = teams[parentSessionId];
    if (!team) return;
    for (const item of [...team.queue]) {
      const agent = item.agent ? team.agents.find((candidate) => candidate.number === item.agent && candidate.number <= team.size && isFree(candidate)) : team.agents.find((candidate) => candidate.number <= team.size && isFree(candidate));
      if (!agent) continue;
      try {
        startTask(parentSessionId, team, agent, item);
        team.queue = team.queue.filter((queued) => queued.id !== item.id);
      } catch (error) {
        item.error = error instanceof Error ? error.message : String(error);
        break;
      }
    }
    save();
    notify(parentSessionId);
  };

  const snapshot = (parentSessionId) => {
    const team = teams[parentSessionId];
    // A session without a team yet shows its default agents, all free, so the team is visible before the first task.
    if (!team) {
      const agents = Array.from({ length: TEAM_DEFAULT_SIZE }, (_unused, index) => ({ number: index + 1, sessionId: null, runId: null, task: null, startedAt: null, state: "idle", activity: null, lastState: null, waitingFor: null }));
      return { size: TEAM_DEFAULT_SIZE, agents, queue: [], log: [] };
    }
    return {
      size: team.size,
      agents: team.agents.filter((agent) => agent.number <= team.size).map((agent) => {
        const liveRun = liveRunById(agent.runId);
        const profile = agent.profileId ? profileOf(agent.profileId) : null;
        return {
          number: agent.number,
          profile: profile ? { id: profile.id, name: profile.name, label: profile.label ?? "" } : null,
          face: agent.face ?? null,
          character: agent.character ?? null,
          sessionId: agent.sessionId,
          runId: liveRun ? liveRun.id : null,
          task: agent.task,
          startedAt: agent.startedAt,
          state: liveRun ? liveRun.state : "idle",
          activity: liveRun ? liveRun.activity : null,
          lastState: liveRun ? null : agent.lastState,
          waitingFor: liveRun?.waitingFor ?? null,
        };
      }),
      queue: team.queue.map(({ id, text, agent, at, error }) => ({ id, text, agent: agent ?? null, at, error: error ?? null })),
      log: team.log ?? [],
    };
  };

  return {
    snapshot,
    // Every session's team, for the office.
    all: () => Object.entries(teams).map(([parentSessionId, team]) => ({ parentSessionId, workspaceId: team.workspaceId, ...snapshot(parentSessionId) })),
    assign: ({ parentSessionId, workspaceId, parentTitle, tasks, agent }) => {
      const team = teamOf(parentSessionId, workspaceId);
      if (parentTitle) team.parentTitle = parentTitle;
      for (const text of tasks.map((task) => String(typeof task === "object" && task ? (task.text ?? task.title ?? "") : task).trim()).filter(Boolean)) {
        team.queue.push({ id: randomUUID(), text, agent: Number(agent) || null, at: Date.now() });
        note(team, { kind: "you", agent: Number(agent) || null, text });
      }
      pump(parentSessionId);
      return snapshot(parentSessionId);
    },
    setSize: (parentSessionId, workspaceId, size) => {
      const team = teamOf(parentSessionId, workspaceId);
      team.size = Math.min(TEAM_MAX_SIZE, Math.max(1, Number(size) || TEAM_DEFAULT_SIZE));
      teamOf(parentSessionId, workspaceId);
      pump(parentSessionId);
      return snapshot(parentSessionId);
    },
    // A message for one agent: a correction while it works (steered into its run), or new work in its own session.
    messageAgent: ({ parentSessionId, workspaceId, number, text }) => {
      const team = teamOf(parentSessionId, workspaceId);
      const agent = team.agents.find((candidate) => candidate.number === Number(number));
      const message = String(text ?? "").trim();
      if (!agent || !message) return snapshot(parentSessionId);
      const liveRun = liveRunById(agent.runId);
      note(team, { kind: "you", agent: agent.number, text: message });
      if (liveRun && steerAgentRun(liveRun, message)) {
        save();
        notify(parentSessionId);
        return snapshot(parentSessionId);
      }
      team.queue.push({ id: randomUUID(), text: message, agent: agent.number, at: Date.now() });
      pump(parentSessionId);
      return snapshot(parentSessionId);
    },
    // A slot's role (an agent from the Agentes library) and face. A new role starts a fresh session on its next task,
    // so the old instructions don't linger.
    customize: ({ parentSessionId, workspaceId, number, profileId, face, character }) => {
      const team = teamOf(parentSessionId, workspaceId);
      const agent = team.agents.find((candidate) => candidate.number === Number(number));
      if (!agent) return snapshot(parentSessionId);
      if (profileId !== undefined) {
        const nextProfileId = profileId && profileOf(profileId) ? profileId : null;
        if (nextProfileId !== (agent.profileId ?? null)) {
          agent.profileId = nextProfileId;
          if (isFree(agent)) agent.sessionId = null;
          else agent.resetSession = true;
        }
      }
      if (face !== undefined) {
        agent.face = Number(face) >= 1 && Number(face) <= 4 ? Number(face) : null;
        agent.character = null;
      }
      // A Gather character from the asset bank («avatars/…png»), instead of one of the four classic faces.
      if (character !== undefined) agent.character = typeof character === "string" && /^avatars\/[^/\\]+\.png$/.test(character) ? character : null;
      save();
      notify(parentSessionId);
      return snapshot(parentSessionId);
    },
    removeQueued: (parentSessionId, itemId) => {
      const team = teams[parentSessionId];
      if (team) team.queue = team.queue.filter((item) => item.id !== itemId);
      save();
      notify(parentSessionId);
      return snapshot(parentSessionId);
    },
    onSessionAssigned: (liveRun) => {
      const agent = liveRun.team && teams[liveRun.team.parentSessionId]?.agents.find((candidate) => candidate.number === liveRun.team.number);
      if (!agent || agent.sessionId) return;
      agent.sessionId = liveRun.sessionId;
      save();
      notify(liveRun.team.parentSessionId);
    },
    onRunEnded: (liveRun, finalState) => {
      if (!liveRun.team) return;
      const agent = teams[liveRun.team.parentSessionId]?.agents.find((candidate) => candidate.number === liveRun.team.number);
      const team = teams[liveRun.team.parentSessionId];
      if (agent && agent.runId === liveRun.id) {
        agent.lastState = finalState;
        if (agent.resetSession) {
          agent.sessionId = null;
          delete agent.resetSession;
        }
        const reply = String(liveRun.lastText ?? "").trim().slice(0, REPLY_PREVIEW_CHARS);
        if (team) note(team, { kind: finalState === "finished" ? "done" : finalState === "error" ? "failed" : "stopped", agent: agent.number, text: agent.task ?? "", reply });
      }
      // The run leaves the live list right after this; pump on the next tick so this agent counts as free.
      setTimeout(() => pump(liveRun.team.parentSessionId), 0);
    },
    // The live run (other than this one) already editing the file, if any: an agent's or the session's own.
    holderOfFile: (filePath, selfRunId) => liveRuns().find((liveRun) => liveRun.id !== selfRunId && !liveRun.ended && liveRun.changes?.has(filePath)),
    agentLabelOf: (liveRun) => (liveRun.team ? `Agente ${liveRun.team.number}` : "la sesión principal"),
    isTeamSession: (sessionId) => Object.values(teams).some((team) => team.agents.some((agent) => agent.sessionId === sessionId)),
    filePollMs: FILE_WAIT_POLL_MS,
  };
};
