import type { TeamAgent, TeamSnapshot } from "@/api/team";
import type { CharacterRef } from "./team-characters";

// A slot shows its role's name (from the Agentes library) once it has one, and the face you picked for it.
export const agentName = (agent: Pick<TeamAgent, "number" | "profile">) => agent.profile?.name ?? `Agente ${agent.number}`;
export const agentFace = (agent: Pick<TeamAgent, "number" | "face" | "character">): CharacterRef => agent.character ?? agent.face ?? agent.number;

export const nameOfNumber = (team: TeamSnapshot, number: number) => {
  const agent = team.agents.find((candidate) => candidate.number === number);
  return agent ? agentName(agent) : `Agente ${number}`;
};

export const faceOfNumber = (team: TeamSnapshot, number: number): CharacterRef => {
  const agent = team.agents.find((candidate) => candidate.number === number);
  return agent ? agentFace(agent) : number;
};

const slug = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// «@2», «@agente 2», «@tester» or «@Diseñador UI» at the start of a message: the slot it's for, and the rest.
export const parseMention = (team: TeamSnapshot, raw: string): { agent: number | null; text: string } => {
  const match = /^\s*@(\S+(?:\s\S+)?)/.exec(raw);
  if (!match) return { agent: null, text: raw.trim() };
  const numbered = /^(?:agente\s*)?(\d)\b/i.exec(match[1] ?? "");
  if (numbered) return { agent: Number(numbered[1]), text: raw.slice(match[0].length).replace(/^[\s,:]+/, "").trim() };
  for (const words of [match[1] ?? "", (match[1] ?? "").split(/\s/)[0] ?? ""]) {
    const wanted = slug(words);
    const agent = team.agents.find((candidate) => candidate.profile && (slug(candidate.profile.name) === wanted || slug(candidate.profile.label) === wanted || slug(candidate.profile.name).startsWith(wanted)));
    if (agent && wanted) return { agent: agent.number, text: raw.slice(raw.indexOf(words) + words.length).replace(/^[\s,:]+/, "").trim() };
  }
  return { agent: null, text: raw.trim() };
};
