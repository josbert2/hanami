import { useEffect, useRef, useState } from "react";
import type { TeamSnapshot } from "@/api/team";
import { notify } from "@/components/notify/notify";
import { useTeamOfficeStore } from "./team-office-store";
import { agentName, nameOfNumber } from "./team-names";

const SEEN_KEY_PREFIX = "lens-team-seen:";
const REPLY_BODY_CHARS = 160;

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const readSeen = (sessionId: string) => Number(localStorage.getItem(`${SEEN_KEY_PREFIX}${sessionId}`)) || 0;

// So you know when an agent answers: a notice (with «Ver», which opens its chat in the office) when one finishes,
// fails or needs you, and the count of replies you haven't looked at, cleared while the office is open.
export const useTeamNotices = (sessionId: string | null, team: TeamSnapshot | null) => {
  const isOfficeOpen = useTeamOfficeStore((state) => state.isOpen);
  const [seenAt, setSeenAt] = useState(() => (sessionId ? readSeen(sessionId) : 0));
  const notifiedUntil = useRef<number | null>(null);
  const lastStates = useRef(new Map<number, string>());

  useEffect(() => {
    setSeenAt(sessionId ? readSeen(sessionId) : 0);
    notifiedUntil.current = null;
    lastStates.current = new Map();
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || !isOfficeOpen) return;
    const now = Date.now();
    localStorage.setItem(`${SEEN_KEY_PREFIX}${sessionId}`, String(now));
    setSeenAt(now);
  }, [sessionId, isOfficeOpen, team?.log?.length]);

  useEffect(() => {
    if (!sessionId || !team) return;
    const log = team.log ?? [];
    // What was there before this page loaded is history, not news.
    if (notifiedUntil.current === null) notifiedUntil.current = log.at(-1)?.at ?? 0;
    const view = (agent: number) => ({ label: "Ver", tone: "primary" as const, run: () => useTeamOfficeStore.getState().open(agent) });
    for (const entry of log) {
      if (entry.at <= notifiedUntil.current || !entry.agent || (entry.kind !== "done" && entry.kind !== "failed")) continue;
      const reply = entry.reply ? escapeHtml(entry.reply.length > REPLY_BODY_CHARS ? `${entry.reply.slice(0, REPLY_BODY_CHARS)}…` : entry.reply) : escapeHtml(`«${entry.text}»`);
      if (!isOfficeOpen) {
        notify({ id: `team-${entry.id}`, kind: entry.kind === "done" ? "finished" : "error", title: entry.kind === "done" ? `${nameOfNumber(team, entry.agent)} terminó` : `${nameOfNumber(team, entry.agent)} se trabó`, body: reply, actions: [view(entry.agent)], onOpen: () => useTeamOfficeStore.getState().open(entry.agent) });
      }
    }
    notifiedUntil.current = Math.max(notifiedUntil.current, log.at(-1)?.at ?? 0);
    for (const agent of team.agents) {
      const before = lastStates.current.get(agent.number);
      lastStates.current.set(agent.number, agent.state);
      if (before === undefined || before === agent.state || isOfficeOpen) continue;
      if (agent.state === "approval" || agent.state === "question") {
        notify({ id: `team-wait-${sessionId}-${agent.number}`, kind: agent.state, title: agent.state === "approval" ? `${agentName(agent)} espera tu permiso` : `${agentName(agent)} te hizo una pregunta`, body: escapeHtml(agent.task ?? ""), actions: [view(agent.number)], onOpen: () => useTeamOfficeStore.getState().open(agent.number) });
      }
    }
  }, [sessionId, team, isOfficeOpen]);

  const unread = (team?.log ?? []).filter((entry) => entry.at > seenAt && (entry.kind === "done" || entry.kind === "failed")).length;
  const waiting = team?.agents.filter((agent) => agent.state === "approval" || agent.state === "question" || agent.waitingFor).length ?? 0;
  return { unread, waiting };
};
