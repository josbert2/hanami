import { useEffect, useRef, useState } from "react";
import type { TeamAgent, TeamLogEntry } from "@/api/team";
import type { TeamRoom } from "./team-rooms";
import type { CharacterFacing } from "./team-characters";
import { IDLE_ACTIVITY_MAX_MS, IDLE_ACTIVITY_MIN_MS, IDLE_AFTER_MS, type IdlePlan, pickOne, TALK_LINE_MS, talkLines, THING_LINES, VISIT_LINES, type WorldThing } from "./agent-idle";

// What an agent does on its own in the office, on top of desk (working) and couch (free):
// - needs you (a permission or a question): it walks up to "Tú" and says so;
// - just finished: it dances at its desk and leaves its answer in a bubble, then goes back to the couch;
// - free for 3 minutes: it talks with another agent, plays ping-pong, uses something of the office or asks you for work.
// - meeting: everyone goes to the meeting room.
const CELEBRATE_MS = 3500;
const REPLY_MS = 9000;
const PAIR_GAP_PX = 72;
const PONG_SIDE_PX = 56;
const NEAR_YOU_PX = 76;
const FOLLOW_AGAIN_PX = 220;
const SEARCH_STEP_PX = 16;
const SEARCH_RINGS = 14;
const HANGOUT_KINDS = new Set(["kitchen", "library", "focus"]);
const MEETING_GAP_PX = 72;

export interface Spot {
  left: number;
  top: number;
}

export type AgentBubble = { kind: "needs-you" | "activity" | "reply" | "idle" | "talk"; text: string };

export interface AgentLife {
  spot: Spot | null;
  isDancing: boolean;
  bubble: AgentBubble | null;
  /** Where it looks once there (at the coffee machine, at the one it talks to). */
  facing?: CharacterFacing;
  /** A ping-pong rally: the table it plays on (drawn by the one serving). */
  rally?: WorldThing;
  /** Who it plays or talks with. */
  partner?: number | null;
}

const needsYou = (agent: TeamAgent) => agent.state === "approval" || agent.state === "question";

// The standable spot nearest x, y (rings outward on a 16 px grid).
const standableNear = (x: number, y: number, canStand: (x: number, y: number) => boolean): Spot | null => {
  for (let ring = 0; ring <= SEARCH_RINGS; ring++) {
    for (let deltaX = -ring; deltaX <= ring; deltaX++) {
      for (const deltaY of ring === 0 ? [0] : Math.abs(deltaX) === ring ? Array.from({ length: ring * 2 + 1 }, (_unused, index) => index - ring) : [-ring, ring]) {
        const left = Math.round((x + deltaX * SEARCH_STEP_PX) / SEARCH_STEP_PX) * SEARCH_STEP_PX;
        const top = Math.round((y + deltaY * SEARCH_STEP_PX) / SEARCH_STEP_PX) * SEARCH_STEP_PX;
        if (canStand(left, top)) return { left, top };
      }
    }
  }
  return null;
};

const firstLine = (text: string) => text.split("\n").map((line) => line.trim()).find(Boolean) ?? "";

interface AgentLifeInput {
  agents: readonly TeamAgent[];
  log: readonly TeamLogEntry[];
  me: { x: number; y: number };
  rooms: readonly TeamRoom[];
  liveActivity: (agent: TeamAgent) => string | null;
  canStand: (x: number, y: number) => boolean;
  isMeeting: boolean;
  /** What agents can use when idle: coffee machines, books, plants, couches, whiteboards, ping-pong tables, arcades. */
  world: readonly WorldThing[];
  onNeedsYou: () => void;
  onDone: () => void;
  /** Where an agent is drawn right now (it dances there before walking off). */
  positionOf: (number: number) => Spot | null;
}

export const useAgentLife = ({ agents, log, me, rooms, liveActivity, canStand, isMeeting, world, onNeedsYou, onDone, positionOf }: AgentLifeInput) => {
  const [now, setNow] = useState(() => Date.now());
  const previousState = useRef(new Map<number, string>());
  const celebrating = useRef(new Map<number, { until: number; replyUntil: number; reply: string; at: Spot | null }>());
  const nearYou = useRef(new Map<number, Spot>());
  const idleSince = useRef(new Map<number, number>());
  const idlePlans = useRef(new Map<number, IdlePlan>());
  const callbacks = useRef({ onNeedsYou, onDone, positionOf });
  callbacks.current = { onNeedsYou, onDone, positionOf };

  // A clock for the timed moods (dance, reply bubble, wandering).
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // State changes: finishing starts the dance; needing you rings once.
  const stateKey = agents.map((agent) => `${agent.number}:${agent.state}:${agent.lastState}`).join("|");
  useEffect(() => {
    for (const agent of agents) {
      const before = previousState.current.get(agent.number);
      previousState.current.set(agent.number, agent.state);
      if (before === undefined) continue;
      if (before !== "idle" && agent.state === "idle" && agent.lastState === "finished") {
        const entry = [...log].reverse().find((candidate) => candidate.agent === agent.number && candidate.kind === "done");
        const at = Date.now();
        celebrating.current.set(agent.number, { until: at + CELEBRATE_MS, replyUntil: at + REPLY_MS, reply: firstLine(entry?.reply ?? entry?.text ?? ""), at: callbacks.current.positionOf(agent.number) });
        callbacks.current.onDone();
      }
      if (before !== "approval" && before !== "question" && needsYou(agent)) callbacks.current.onNeedsYou();
      if (!needsYou(agent)) nearYou.current.delete(agent.number);
    }
  }, [stateKey]);

  const hangouts = rooms.filter((room) => HANGOUT_KINDS.has(room.kind));
  const meetingRoom = rooms.find((room) => room.kind === "meeting");

  const lives = new Map<number, AgentLife>();
  const idlers: TeamAgent[] = [];
  let meetingIndex = 0;
  for (const agent of agents) {
    const party = celebrating.current.get(agent.number);
    const isDancing = Boolean(party && party.until > now);
    const replyBubble: AgentBubble | null = party && party.replyUntil > now && party.reply ? { kind: "reply", text: party.reply } : null;
    if (party && party.replyUntil <= now) celebrating.current.delete(agent.number);

    if (needsYou(agent)) {
      // Follow "Tú" only when you've moved away: it walks to you, not after every step.
      const previous = nearYou.current.get(agent.number);
      const isFar = !previous || Math.hypot(previous.left - me.x, previous.top - me.y) > FOLLOW_AGAIN_PX;
      const spot = isFar ? standableNear(me.x + NEAR_YOU_PX, me.y, canStand) ?? standableNear(me.x - NEAR_YOU_PX, me.y, canStand) : previous;
      if (spot) nearYou.current.set(agent.number, spot);
      const what = agent.state === "approval" ? "Necesito tu permiso" : "Tengo una pregunta";
      lives.set(agent.number, { spot: spot ?? null, isDancing: false, bubble: { kind: "needs-you", text: `${what}${liveActivity(agent) ? `: ${liveActivity(agent)}` : ""}` } });
      continue;
    }
    if (isMeeting && meetingRoom) {
      const centerX = meetingRoom.left + meetingRoom.width / 2 - 32;
      const centerY = meetingRoom.top + meetingRoom.height / 2 - 16;
      const offset = (meetingIndex++ - (agents.length - 1) / 2) * MEETING_GAP_PX;
      lives.set(agent.number, { spot: standableNear(centerX + offset, centerY, canStand), isDancing: false, bubble: null });
      continue;
    }
    if (agent.state === "working" && !agent.waitingFor) {
      const activity = liveActivity(agent);
      lives.set(agent.number, { spot: null, isDancing: false, bubble: activity ? { kind: "activity", text: activity } : null });
      continue;
    }
    if (isDancing) {
      lives.set(agent.number, { spot: party?.at ?? null, isDancing: true, bubble: replyBubble });
      continue;
    }
    // Free: the first 3 minutes on the couch; after that, something to do (planned below, pairs together).
    const since = idleSince.current.get(agent.number) ?? now;
    idleSince.current.set(agent.number, since);
    if (now - since < IDLE_AFTER_MS) {
      idlePlans.current.delete(agent.number);
      lives.set(agent.number, { spot: null, isDancing: false, bubble: replyBubble });
      continue;
    }
    idlers.push(agent);
    lives.set(agent.number, { spot: null, isDancing: false, bubble: replyBubble });
  }
  for (const agent of agents) if (!idlers.includes(agent) && !(agent.state === "idle" && !needsYou(agent) && !isMeeting)) idleSince.current.delete(agent.number);

  // Plans run out (or lose their partner): pick the next thing to do.
  const idleNumbers = new Set(idlers.map((agent) => agent.number));
  for (const [number, plan] of idlePlans.current) {
    if (!idleNumbers.has(number) || plan.until <= now || (plan.partner !== null && !idleNumbers.has(plan.partner))) idlePlans.current.delete(number);
  }
  const lastTaskOf = (number: number) => [...log].reverse().find((entry) => entry.agent === number && entry.kind === "done")?.text ?? null;
  for (const agent of idlers) {
    if (idlePlans.current.has(agent.number)) continue;
    const until = now + IDLE_ACTIVITY_MIN_MS + Math.random() * (IDLE_ACTIVITY_MAX_MS - IDLE_ACTIVITY_MIN_MS);
    const partner = idlers.find((other) => other.number !== agent.number && !idlePlans.current.has(other.number));
    const tables = world.filter((thing) => thing.kind === "play");
    const things = world.filter((thing) => thing.kind !== "play");
    const roll = Math.random();
    if (partner && roll < 0.45) {
      const table = tables.length && Math.random() < 0.4 ? pickOne(tables) : undefined;
      if (table) {
        const leftSpot = standableNear(table.left - PONG_SIDE_PX, table.top + table.height / 2 - 40, canStand);
        const rightSpot = standableNear(table.left + table.width - 8, table.top + table.height / 2 - 40, canStand);
        const lines = THING_LINES.play;
        idlePlans.current.set(agent.number, { kind: "play-pair", spot: leftSpot, facing: "right", startedAt: now, until, lines, role: 0, partner: partner.number, thing: table });
        idlePlans.current.set(partner.number, { kind: "play-pair", spot: rightSpot, facing: "left", startedAt: now, until, lines, role: 1, partner: agent.number, thing: table });
        continue;
      }
      // Talk where one of them already is, or in a hangout.
      const hangout = pickOne(hangouts);
      const meetAt = hangout ? standableNear(hangout.left + hangout.width / 2 - 64, hangout.top + hangout.height / 2, canStand) : positionOf(agent.number);
      const otherSpot = meetAt ? standableNear(meetAt.left + PAIR_GAP_PX, meetAt.top, canStand) : null;
      const lines = talkLines(lastTaskOf(agent.number));
      idlePlans.current.set(agent.number, { kind: "talk", spot: meetAt, facing: "right", startedAt: now, until, lines, role: 0, partner: partner.number, thing: null });
      idlePlans.current.set(partner.number, { kind: "talk", spot: otherSpot, facing: "left", startedAt: now, until, lines, role: 1, partner: agent.number, thing: null });
      continue;
    }
    if (roll < 0.53) {
      const spot = standableNear(me.x + NEAR_YOU_PX, me.y + 16, canStand);
      idlePlans.current.set(agent.number, { kind: "visit", spot, facing: "left", startedAt: now, until: now + IDLE_ACTIVITY_MIN_MS / 2, lines: [pickOne(VISIT_LINES) ?? ""], role: 0, partner: null, thing: null });
      continue;
    }
    // A kind first, then one of them: 26 plants shouldn't outvote the only coffee machine.
    const kind = pickOne([...new Set(things.map((candidate) => candidate.kind))]);
    const thing = pickOne(things.filter((candidate) => candidate.kind === kind));
    if (thing) {
      const isSeat = thing.kind === "rest";
      const spot = standableNear(thing.left + thing.width / 2 - 32, thing.top + (isSeat ? thing.height / 2 - 40 : thing.height - 50), canStand);
      idlePlans.current.set(agent.number, { kind: "use", spot, facing: isSeat ? "down" : "up", startedAt: now, until, lines: [pickOne(THING_LINES[thing.kind]) ?? ""], role: 0, partner: null, thing });
      continue;
    }
    const hangout = pickOne(hangouts);
    idlePlans.current.set(agent.number, { kind: "stroll", spot: hangout ? standableNear(hangout.left + hangout.width / 2 - 32, hangout.top + hangout.height / 2, canStand) : null, facing: "down", startedAt: now, until, lines: [], role: 0, partner: null, thing: null });
  }

  // What each idler says and where it stands; a talk alternates lines between the two.
  for (const agent of idlers) {
    const plan = idlePlans.current.get(agent.number);
    const current = lives.get(agent.number);
    if (!plan || !current) continue;
    const lineIndex = Math.floor((now - plan.startedAt) / TALK_LINE_MS);
    let bubble: AgentBubble | null = current.bubble;
    if (!bubble && plan.kind === "talk" && lineIndex % 2 === plan.role) bubble = { kind: "talk", text: plan.lines[lineIndex % plan.lines.length] ?? "" };
    if (!bubble && plan.kind === "play-pair" && lineIndex % 3 === plan.role) bubble = { kind: "talk", text: plan.lines[(lineIndex + plan.role) % plan.lines.length] ?? "" };
    if (!bubble && (plan.kind === "use" || plan.kind === "visit") && plan.lines[0]) bubble = { kind: "idle", text: plan.lines[0] };
    lives.set(agent.number, { spot: plan.spot, isDancing: false, bubble, facing: plan.facing, rally: plan.kind === "play-pair" && plan.role === 0 && plan.thing ? plan.thing : undefined, partner: plan.partner });
  }
  return lives;
};
