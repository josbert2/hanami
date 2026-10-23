import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { canStandAt, isTypingTarget, useOfficeWalker } from "./use-office-walker";
import { useWalkingAgents } from "./use-walking-agents";
import { roomAt, type TeamRoom } from "./team-rooms";
import { REACTIONS, type Reaction, TeamBottomBar } from "./team-bottom-bar";
import { useTeamFocusStore } from "./team-focus-store";
import { TeamOfficePlan } from "./team-office-plan";
import { TeamOfficeAside } from "./team-office-aside";
import { TeamOfficeTemplates } from "./team-office-templates";
import { blockedOutsideOpen, useStudioPlan, useStudioTiles, useTeamStudioStore } from "./team-studio";
import { useOfficeStudio } from "./team-studio-layer";
import { useOfficePets } from "./use-office-pets";
import { useAgentLife } from "./use-agent-life";
import { playEffect, playStep, startMusic, stopMusic } from "./office-sounds";
import { useOfficePresence } from "./use-office-presence";
import { type OfficeGame, TeamOfficeGame } from "./team-office-games";
import { TeamMeeting } from "./team-office-reports";
import { TeamOfficeBoards } from "./team-office-boards";
import { TEAM_OFFICE_BOARD_SPOTS, TEAM_OFFICE_PONG_SPOTS, TEAM_OFFICE_PROPS } from "./team-office-map";
import type { WorldThing, WorldThingKind } from "./agent-idle";
import { useRunsStore } from "@/live/runs-store";
import { useChecklistStore } from "@/components/thread/checklist/checklist-store";
import { CAR_HEIGHT_PX, CAR_SPRITES, CAR_WIDTH_PX, useVehicleStore } from "./team-vehicles";
import { gatherUrl } from "@/components/views/office/gather-images";
import { avatarOnMap, type CharacterFacing, type CharacterRef, useMyCharacter, useMyCharacterStore } from "./team-characters";
import { useGoToView } from "@/hooks/use-go-to-view";
import { agentFace, agentName } from "./team-names";
import { useTeamOfficeStore } from "./team-office-store";
import { createPortal } from "react-dom";
import type { TeamAgent, TeamSnapshot } from "@/api/team";
import "@/styles/team-chat.css";
import { TeamChat, type TeamChatTab } from "./team-chat";
import "@/styles/team-office.css";
import { LENS_LAYOUT_ID, type OfficeLayout, useOfficeLayout } from "./team-office-layout";

const LOUNGE_TAG_OFFSET_PX = 24;
const DESK_AVATAR_OFFSET_PX = 36;
const DESK_TAG_OFFSET_PX = 52;

interface Seat {
  who: CharacterRef;
  facing: CharacterFacing;
  avatarLeft: number;
  avatarTop: number;
  tagLeft: number;
  tagTop: number;
  isAtDesk: boolean;
}

const isBusy = (agent: TeamAgent) => agent.state !== "idle" || Boolean(agent.waitingFor);

// Working agents sit at their desk (facing it); free ones wait on the lounge couch. A Gather template has no known
// desks: each agent keeps its own spot beside "Tú" and the tag tells its state.
const seatOf = (layout: OfficeLayout, agent: TeamAgent, freeIndex: number): Seat => {
  const who = agentFace(agent);
  const isWorking = isBusy(agent) || agent.lastState === "error";
  if (isWorking || !layout.hasDesks) {
    const spot = layout.deskSpots[(agent.number - 1) % layout.deskSpots.length] ?? { left: 0, top: 0 };
    return { who, facing: isWorking && layout.hasDesks ? "up" : "down", avatarLeft: spot.left, avatarTop: spot.top, tagLeft: spot.left + 32, tagTop: spot.top - (layout.hasDesks ? DESK_TAG_OFFSET_PX + DESK_AVATAR_OFFSET_PX : LOUNGE_TAG_OFFSET_PX), isAtDesk: true };
  }
  const seat = layout.loungeSpots[freeIndex % layout.loungeSpots.length] ?? { left: 0, top: 0 };
  return { who, facing: "down", avatarLeft: seat.left, avatarTop: seat.top, tagLeft: seat.left + 32, tagTop: seat.top - LOUNGE_TAG_OFFSET_PX, isAtDesk: false };
};

// The state on the tag, the same signals as the tabs: arc working, shield/? waiting for you, diamond failed, dot free.
const TagSignal = ({ agent }: { agent: TeamAgent }) => {
  if (agent.waitingFor || agent.state === "approval" || agent.state === "question") return <i className="sg wait" />;
  if (agent.state === "error" || agent.lastState === "error") return <i className="sg dia" />;
  if (agent.state === "working") return <i className="sg arc" />;
  return <i className="sg dot" />;
};

const tagTitle = (agent: TeamAgent) => {
  if (agent.waitingFor) return `Espera a ${agent.waitingFor.label}: ${agent.waitingFor.file.split("/").pop() ?? ""}`;
  if (agent.state === "approval") return "Espera tu permiso";
  if (agent.state === "question") return "Te hizo una pregunta";
  if (agent.state === "working") return agent.task ?? "Trabajando";
  return "Libre";
};

const CHAT_WIDTH_PX = 376;
const CHAT_GAP_PX = 12;
const PAGE_PAD_X_PX = 24;
const PAGE_PAD_Y_PX = 24;
const TALK_DISTANCE_PX = 96;
const ME_TAG_OFFSET_PX = 34;

const ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 1.8, 2.2];
// Gather's default: close enough that a desk reads at ~1.3× its sprite, the camera following you.
const DEFAULT_ZOOM = 1.3;
const MINIMAP_WIDTH_PX = 184;
const AVATAR_CENTER_PX = 32;
const AVATAR_SIZE_PX = 64;
const BUBBLE_ABOVE_TAG_PX = 34;
const VISIT_GAP_PX = 64;
const STEP_SOUND_MS = 300;
const GAME_REACH_PX = 56;
const GAME_PATTERN = /pong|ping|table_pool|pool_table|arcade/i;
const THING_PATTERNS: readonly (readonly [WorldThingKind, RegExp])[] = [
  ["arcade", /arcade/i],
  ["play", /pong|ping|table_pool|pool_table/i],
  ["coffee", /coffee|espresso|kettle|fridge|vending|cooler|microwave/i],
  ["read", /book|shelf|library/i],
  ["board", /whiteboard|chalkboard/i],
  ["water", /plant|tree|fern|flower|cactus|monstera|bush/i],
  ["rest", /couch|sofa|armchair|beanbag|bench/i],
];
const ZONE_THINGS: Partial<Record<string, WorldThingKind>> = { kitchen: "coffee", library: "read", focus: "rest", meeting: "board" };
const ZONE_THING_PX = 64;

// The light through the windows: warm in the morning, orange at dusk, a blue dark at night.
const lightOfHour = (hour: number) => (hour >= 21 || hour < 6 ? "night" : hour >= 18 ? "dusk" : hour < 9 ? "morning" : null);
const FEET_FROM_TOP_PX = 56;
const CAR_WHEELS_BELOW_FEET_PX = 8;
const DESK_SIT_PX = 56;
const DESK_WIDTH_PX = 128;
const DESK_HOVER_ABOVE_PX = 64;
const DESK_HOVER_BELOW_PX = 136;
const DESK_TIP_ABOVE_PX = 60;
const REACTION_MS = 2600;
const ROOMS_WITH_PANEL = new Set(["meeting", "focus", "library"]);

const stageSize = (area: { width: number; height: number }, isChatOpen: boolean) => ({
  width: Math.max(320, area.width - PAGE_PAD_X_PX - (isChatOpen ? CHAT_WIDTH_PX + CHAT_GAP_PX : 0)),
  height: Math.max(240, area.height - PAGE_PAD_Y_PX),
});

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The camera keeps "Tú" centred, stopping at the office's edges; a map smaller than the stage sits centred in it.
const cameraAxis = (center: number, view: number, size: number) => (size <= view ? (size - view) / 2 : clamp(center - view / 2, 0, size - view));

interface TeamOfficeProps {
  workspaceId: string;
  workspaceName: string;
  sessionId: string;
  title: string;
  team: TeamSnapshot;
  onOpenAgent: (agent: TeamAgent) => void;
  onResize: (size: number) => void;
  onClose: () => void;
}

// Oficina del equipo, as its own screen over the session: the agents at their desks while they work and on the
// lounge couch when free, the team chat beside it, and "Tú" walking the office with the arrows (Enter talks to the
// agent you're next to). «Volver al chat» or Esc goes back to the session.
export const TeamOffice = ({ workspaceId, workspaceName, sessionId, title, team, onOpenAgent, onResize, onClose }: TeamOfficeProps) => {
  const agents = team.agents;
  const [isChatOpen, setIsChatOpen] = useState(true);
  const focusAgentNumber = useTeamOfficeStore((state) => state.focusAgent);
  const [tab, setTab] = useState<TeamChatTab>(focusAgentNumber ?? "team");
  // A notice's «Ver» while the office is already open: jump to that agent's chat.
  useEffect(() => {
    if (focusAgentNumber) setTab(focusAgentNumber);
  }, [focusAgentNumber]);
  const [area, setArea] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const pageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const baseLayout = useOfficeLayout(workspaceId);
  // What you build in the Estudio belongs to this office's plan: another template keeps its own.
  const studioKey = baseLayout.id === LENS_LAYOUT_ID ? workspaceId : `${workspaceId}@${baseLayout.id}`;
  const studioPlan = useStudioPlan(studioKey);
  const studioTiles = useStudioTiles(studioKey);
  // Zones marked in the Estudio are rooms too, and an agent's marked seat is its desk.
  const layout: OfficeLayout = {
    ...baseLayout,
    rooms: [...baseLayout.rooms, ...studioPlan.zones],
    deskSpots: baseLayout.deskSpots.map((spot, index) => studioPlan.seats[index + 1] ?? spot),
    hasDesks: baseLayout.hasDesks || Object.keys(studioPlan.seats).length > 0,
    // «Abrir paso» overrides the plan's own walls there (a template's guessed mask gets things wrong).
    isBlocked: (left, top, width, height) => blockedOutsideOpen(studioTiles, baseLayout.isBlocked, left, top, width, height),
  };
  const minimapScale = MINIMAP_WIDTH_PX / layout.width;
  // The desk hover tips belong to Lens' own desks.
  const deskLefts = baseLayout.hasDesks ? baseLayout.deskSpots.map((spot) => spot.left - 32) : [];
  const stage = stageSize(area, isChatOpen);
  const fit = Math.min(stage.width / layout.width, stage.height / layout.height);
  // A number zooms the map; "fit" shows all of it; "plan" (one more step out) is Gather's flat plan of the office.
  const [zoom, setZoom] = useState<number | "fit" | "plan">(DEFAULT_ZOOM);
  const isPlan = zoom === "plan";
  const scale = typeof zoom === "number" ? Math.max(fit, zoom) : fit;
  const zoomBy = (direction: 1 | -1) =>
    setZoom((current) => {
      if (current === "plan") return direction > 0 ? "fit" : "plan";
      if (current === "fit" && direction < 0) return layout.mapHtml ? "plan" : "fit";
      const next = direction > 0 ? ZOOM_STEPS.find((step) => step > scale + 0.01) : [...ZOOM_STEPS].reverse().find((step) => step < scale - 0.01);
      if (next === undefined) return direction > 0 ? ZOOM_STEPS.at(-1) ?? scale : "fit";
      return next <= fit ? "fit" : next;
    });
  useLayoutEffect(() => {
    // The area beside the office's own sidebar: map and chat share it.
    const body = bodyRef.current;
    if (!body) return;
    const observer = new ResizeObserver(() => {
      setArea({ width: body.clientWidth, height: body.clientHeight });
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, []);
  const studio = useOfficeStudio(studioKey, baseLayout);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const me = useOfficeWalker(layout, studio.solids);
  const myLook = avatarOnMap(useMyCharacter(), me.facing);
  const vehicle = useVehicleStore((state) => state.vehicle);
  const { pets, nearbyPet, petIt } = useOfficePets(studio.items, me, studio.isOpen);
  const myCharacter = useMyCharacterStore((state) => state.character);
  const visitors = useOfficePresence(workspaceId, layout.id, me, myCharacter);
  const [game, setGame] = useState<OfficeGame | null>(null);
  // A ping-pong table (the map's, or one you placed) or an arcade within reach: X plays.
  const meCenterX = me.x + 32;
  const meFeetY = me.y + 56;
  const reaches = (left: number, top: number, width: number, height: number) =>
    meCenterX > left - GAME_REACH_PX && meCenterX < left + width + GAME_REACH_PX && meFeetY > top - GAME_REACH_PX && meFeetY < top + height + GAME_REACH_PX;
  const nearbyGameItem = studio.items.find((item) => GAME_PATTERN.test(item.file) && reaches(item.left, item.top, item.width, item.height));
  const isNearMapPong = Boolean(layout.mapHtml) && TEAM_OFFICE_PONG_SPOTS.some((spot) => reaches(spot.left, spot.top, spot.width, spot.height));
  const nearbyGame: OfficeGame | null = isNearMapPong ? "pong" : nearbyGameItem ? (/arcade/i.test(nearbyGameItem.file) ? "snake" : "pong") : null;
  // Soft steps while you walk; lo-fi while you're in the focus room.
  useEffect(() => {
    if (!me.isMoving || vehicle !== "walk") return;
    playStep();
    const timer = window.setInterval(playStep, STEP_SOUND_MS);
    return () => window.clearInterval(timer);
  }, [me.isMoving, vehicle]);
  const selectTab = useCallback((next: TeamChatTab) => setTab(next), []);
  const focusAgent = (agent: TeamAgent) => {
    setIsChatOpen(true);
    setTab(agent.number);
  };
  // From the people list: open its chat and walk over to it.
  const visitAgent = (agent: TeamAgent) => {
    focusAgent(agent);
    const target = agentPositions.current.get(agent.number);
    if (target) me.goTo(target.x - VISIT_GAP_PX, target.y);
  };

  let freeIndex = 0;
  const [isMeeting, setIsMeeting] = useState(false);
  const agentPositions = useRef(new Map<number, { x: number; y: number }>());
  const runs = useRunsStore((state) => state.runs);
  const liveActivity = (agent: TeamAgent) => (agent.runId ? runs[agent.runId]?.activity : undefined) ?? agent.activity ?? null;
  // Everything idle agents can use: the Lens map's own things, what you placed with the Estudio, and marked zones.
  const world: WorldThing[] = [
    ...(layout.mapHtml ? TEAM_OFFICE_PROPS : []),
    ...(layout.mapHtml ? TEAM_OFFICE_BOARD_SPOTS.map((spot) => ({ kind: "board" as const, ...spot })) : []),
    ...(layout.mapHtml ? TEAM_OFFICE_PONG_SPOTS.map((spot) => ({ kind: "play" as const, ...spot })) : []),
    ...studio.items.flatMap((item): WorldThing[] => {
      const kind = THING_PATTERNS.find(([, pattern]) => pattern.test(item.file))?.[0];
      return kind ? [{ kind, left: item.left, top: item.top, width: item.width, height: item.height }] : [];
    }),
    ...studioPlan.zones.flatMap((zone): WorldThing[] => {
      const kind = ZONE_THINGS[zone.kind];
      return kind ? [{ kind, left: zone.left + zone.width / 2 - ZONE_THING_PX / 2, top: zone.top + zone.height / 2 - ZONE_THING_PX / 2, width: ZONE_THING_PX, height: ZONE_THING_PX }] : [];
    }),
  ];
  const lives = useAgentLife({
    agents,
    log: team.log,
    me,
    rooms: layout.rooms,
    liveActivity,
    canStand: (x, y) => canStandAt(layout, studio.solids, x, y),
    isMeeting,
    world,
    onNeedsYou: () => playEffect("needs-you"),
    onDone: () => playEffect("done"),
    positionOf: (number) => {
      const position = agentPositions.current.get(number);
      return position ? { left: position.x, top: position.y } : null;
    },
  });
  // Where each agent goes: its own errand (to you, a meeting, a stroll) or its desk / the couch.
  const seats = agents.map((agent) => {
    const seat = seatOf(layout, agent, isBusy(agent) || agent.lastState === "error" ? 0 : freeIndex++);
    const errand = lives.get(agent.number)?.spot;
    const facing = lives.get(agent.number)?.facing ?? "down";
    return { agent, seat: errand ? { ...seat, avatarLeft: errand.left, avatarTop: errand.top, tagLeft: errand.left + 32, tagTop: errand.top - 24, facing, isAtDesk: true } : seat };
  });
  const freeSeats = seats.filter(({ seat }) => !seat.isAtDesk);
  const nearby = seats
    .map((entry) => ({ ...entry, distance: Math.hypot(entry.seat.avatarLeft - me.x, entry.seat.avatarTop - me.y) }))
    .filter((entry) => entry.distance < TALK_DISTANCE_PX)
    .sort((first, second) => first.distance - second.distance)[0];
  const nearbyAgent = nearby?.agent ?? null;
  const goToView = useGoToView();
  const room = roomAt(layout.rooms, me.x + AVATAR_CENTER_PX, me.y + AVATAR_CENTER_PX);
  const isInFocusRoom = room?.kind === "focus";
  useEffect(() => {
    if (isInFocusRoom) startMusic();
    else stopMusic();
  }, [isInFocusRoom]);
  useEffect(() => () => stopMusic(), []);
  const [hoveredRoom, setHoveredRoom] = useState<TeamRoom | null>(null);
  const [hoveredDesk, setHoveredDesk] = useState<number | null>(null);
  const [reaction, setReaction] = useState<{ id: Reaction; at: number } | null>(null);
  const presence = useTeamOfficeStore((state) => state.presence);
  const isFocusing = useTeamFocusStore((state) => state.endsAt !== null);
  const shownPresence = isFocusing ? "focus" : presence;
  useEffect(() => {
    if (!reaction) return;
    const timer = window.setTimeout(() => setReaction(null), REACTION_MS);
    return () => window.clearTimeout(timer);
  }, [reaction]);
  const customizeDesk = (number: number) => {
    setIsChatOpen(true);
    setTab(number);
    useTeamOfficeStore.getState().customize(number);
  };
  // Dragging the map looks around (Gather-style); walking brings the camera back to you.
  const [pan, setPan] = useState<{ x: number; y: number } | null>(null);
  const panDragRef = useRef<{ clientX: number; clientY: number; cameraX: number; cameraY: number } | null>(null);
  useEffect(() => {
    if (me.isMoving) setPan(null);
  }, [me.isMoving]);
  const cameraX = pan ? cameraAxis(pan.x + stage.width / scale / 2, stage.width / scale, layout.width) : cameraAxis(me.x + AVATAR_CENTER_PX, stage.width / scale, layout.width);
  const cameraY = pan ? cameraAxis(pan.y + stage.height / scale / 2, stage.height / scale, layout.height) : cameraAxis(me.y + AVATAR_CENTER_PX, stage.height / scale, layout.height);
  const [isPanning, setIsPanning] = useState(false);
  useEffect(() => {
    if (!isPanning) return;
    const onMove = (event: MouseEvent) => {
      const drag = panDragRef.current;
      if (!drag) return;
      setPan({ x: drag.cameraX - (event.clientX - drag.clientX) / scale, y: drag.cameraY - (event.clientY - drag.clientY) / scale });
    };
    const onUp = () => {
      panDragRef.current = null;
      setIsPanning(false);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isPanning, scale]);
  // Sitting at an agent's desk (empty or not) opens its chat beside the map.
  const deskAgent = layout.hasDesks
    ? team.agents.find((agent) => {
        const spot = layout.deskSpots[(agent.number - 1) % layout.deskSpots.length];
        return spot ? Math.hypot(spot.left - me.x, spot.top - me.y) < DESK_SIT_PX : false;
      })
    : undefined;
  useEffect(() => {
    if (!deskAgent) return;
    setIsChatOpen(true);
    setTab(deskAgent.number);
  }, [deskAgent?.number]);

  const releaseTyping = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== pageRef.current && active.closest("input, textarea, select, [contenteditable='true']")) active.blur();
    pageRef.current?.focus({ preventScroll: true });
  };
  // The composer behind keeps the focus otherwise: the office takes it so the arrows and Enter land here.
  useEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !active.closest(".tof-page")) active.blur();
    pageRef.current?.focus({ preventScroll: true });
  }, []);
  const walks = useWalkingAgents(
    seats.map(({ agent, seat }) => ({ number: agent.number, left: seat.avatarLeft, top: seat.avatarTop })),
    (x, y) => canStandAt(layout, studio.solids, x, y),
    layout.width,
    layout.height,
  );
  // The couch's shared tag lists who's already sitting there (one still walking has its own tag).
  const couchSeats = freeSeats.filter(({ agent }) => !walks.has(agent.number));

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Esc in the chat (or any field of the office) gives the arrows back to walking instead of closing the office.
      if (event.key === "Escape" && isTypingTarget(event.target)) {
        event.preventDefault();
        releaseTyping();
        return;
      }
      if (isTypingTarget(event.target)) return;
      const studioState = useTeamStudioStore.getState();
      const { selection } = studioState;
      if (selection && (event.key === "Delete" || event.key === "Backspace")) {
        event.preventDefault();
        if (selection.kind === "object") studioState.remove(studioKey, selection.id);
        else if (selection.kind === "zone") studioState.removeZone(studioKey, selection.id);
        else studioState.clearCells(studioKey, selection.layer, selection.cells);
        return;
      }
      if (event.key === "Escape" && (studioState.pick || studioState.tool || selection)) {
        studioState.choose(null);
        return;
      }
      if (event.key === "Escape" && studioState.isOpen) {
        studioState.close();
        return;
      }
      if (event.key === "Escape") onClose();
      if ((event.key === "x" || event.key === "X") && nearbyPet && !studioState.isOpen) {
        event.preventDefault();
        petIt(nearbyPet.id);
        return;
      }
      if ((event.key === "x" || event.key === "X") && nearbyGame && !studioState.isOpen) {
        event.preventDefault();
        setGame(nearbyGame);
        return;
      }
      if (event.key === "Enter" && nearbyAgent) {
        event.preventDefault();
        setIsChatOpen(true);
        setTab(nearbyAgent.number);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [nearbyAgent, nearbyPet, nearbyGame, petIt, onClose, studioKey]);

  const toMap = (event: ReactMouseEvent) => {
    const stageElement = event.currentTarget.closest(".tof-stage");
    const bounds = (stageElement ?? event.currentTarget).getBoundingClientRect();
    return { mapX: (event.clientX - bounds.left) / scale + cameraX, mapY: (event.clientY - bounds.top) / scale + cameraY };
  };

  return createPortal(
    <div className="tof-page" tabIndex={-1} ref={pageRef} role="region" aria-label={`Oficina del equipo de ${workspaceName}`}>
      <TeamOfficeAside
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        team={team}
        isChatOpen={isChatOpen}
        isPanelOpen={isPanelOpen}
        onTogglePanel={() => setIsPanelOpen((open) => !open)}
        onToggleChat={() => setIsChatOpen((open) => !open)}
        onFocusAgent={visitAgent}
        visitors={visitors}
        onResize={onResize}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        studioKey={studioKey}
        onClose={onClose}
      />
      <div className="tof-body" ref={bodyRef}>
        <div
          className={`tof tof-stage${isPanning ? " is-panning" : ""}${studio.isOpen ? " is-studio" : ""}${studio.pick ? " is-placing" : ""}${studio.tool ? " is-painting" : ""}`}
          style={{ width: stage.width, height: stage.height }}
          onWheel={(event) => zoomBy(event.deltaY < 0 ? 1 : -1)}
          onMouseMove={(event) => {
            const { mapX, mapY } = toMap(event);
            if (studio.onMouseMove({ mapX, mapY })) return;
            const next = roomAt(layout.rooms, mapX, mapY);
            if (next !== hoveredRoom) setHoveredRoom(next);
            const deskIndex = deskLefts.findIndex((deskLeft) => mapX >= deskLeft && mapX <= deskLeft + DESK_WIDTH_PX && mapY >= layout.deskTop - DESK_HOVER_ABOVE_PX && mapY <= layout.deskTop + DESK_HOVER_BELOW_PX);
            const desk = deskIndex >= 0 && deskIndex < team.agents.length ? deskIndex + 1 : null;
            if (desk !== hoveredDesk) setHoveredDesk(desk);
          }}
          onMouseDown={(event) => {
            // Back from the chat: a click on the map lets go of the composer, so the arrows walk again (dragging
            // prevents the default focus change, so it's done by hand).
            releaseTyping();
            if (event.target instanceof HTMLElement && event.target.closest("button, .tof-zoom, .tof-mini, .tsb, .tof-bar, select")) return;
            // A double click walks you there (the second press of it; dragging would swallow the dblclick event).
            if (event.button === 0 && event.detail === 2 && !studio.isOpen) {
              const { mapX, mapY } = toMap(event);
              setPan(null);
              me.goTo(mapX - AVATAR_CENTER_PX, mapY - FEET_FROM_TOP_PX);
              return;
            }
            // Left button pans while you're not building; the middle button pans always.
            if (event.button === 1 || (event.button === 0 && !studio.isOpen)) {
              event.preventDefault();
              panDragRef.current = { clientX: event.clientX, clientY: event.clientY, cameraX, cameraY };
              setIsPanning(true);
              return;
            }
            studio.onMouseDown(toMap(event));
          }}
          onClick={(event) => {
            if (event.target instanceof HTMLElement && event.target.closest("button, .tof-zoom, .tof-mini, .tsb")) return;
            studio.onClick(toMap(event));
          }}
          onMouseUp={() => studio.onMouseUp()}
          onMouseLeave={() => {
            studio.onMouseLeave();
            setHoveredRoom(null);
            setHoveredDesk(null);
          }}
        >
          <div
            className={isPlan ? "map is-plan" : "map"}
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${scale}) translate(${-cameraX}px, ${-cameraY}px)`,
            }}
          >
            {room && ROOMS_WITH_PANEL.has(room.kind) ? (
              <svg className="tof-dim" width={layout.width} height={layout.height} aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d={`M0 0H${layout.width}V${layout.height}H0Z M${room.left} ${room.top}h${room.width}v${room.height}h-${room.width}Z`}
                />
              </svg>
            ) : null}
            {hoveredRoom ? (
              <span className="tof-room-outline" style={{ left: hoveredRoom.left, top: hoveredRoom.top, width: hoveredRoom.width, height: hoveredRoom.height }} aria-hidden="true">
                <span className="tof-room-name">{hoveredRoom.name}</span>
              </span>
            ) : null}
            {isPlan && layout.mapHtml ? (
              <TeamOfficePlan seats={seats.map(({ agent, seat }) => ({ agent, left: seat.avatarLeft, top: seat.avatarTop }))} me={me} hoveredRoom={hoveredRoom} />
            ) : null}
            {layout.mapHtml ? (
              <div style={{ display: isPlan ? "none" : "contents" }} dangerouslySetInnerHTML={{ __html: layout.mapHtml }} />
            ) : null}
            {layout.mapHtml && !isPlan ? <TeamOfficeBoards workspaceId={workspaceId} onOpenPlan={() => {
              onClose();
              useChecklistStore.getState().openPanel(sessionId);
            }} /> : null}
            {lightOfHour(new Date().getHours()) && !isPlan ? <i className={`tof-light is-${lightOfHour(new Date().getHours())}`} style={{ width: layout.width, height: layout.height }} aria-hidden="true" /> : null}
            {isPlan ? null : visitors.map((visitor) => {
              const look = avatarOnMap(visitor.character ?? "me", visitor.facing);
              return (
                <span key={visitor.clientId} style={{ display: "contents" }}>
                  <i className={`sp is-visitor ${look.className}${visitor.isMoving ? " is-walking" : ""}`} style={{ left: visitor.x, top: visitor.y, zIndex: 13, ...look.style }} aria-hidden="true" />
                  <span className="mtag is-visitor" style={{ left: visitor.x + 32, top: visitor.y - ME_TAG_OFFSET_PX, zIndex: 60 }}>
                    <i className="tof-presence is-available" />
                    <span>{visitor.name || "Visita"}</span>
                  </span>
                </span>
              );
            })}
            {layout.mapHtml ? null : (
              <img className="tof-template" src={layout.imageUrl ?? ""} alt="" draggable={false} style={{ width: layout.width, height: layout.height }} />
            )}
            {studio.mapLayer(toMap)}
            {couchSeats.length ? (
              <span className="mtag" style={{ left: layout.loungeTag.left, top: layout.loungeTag.top, zIndex: 60 }}>
                <i className="sg dot" />
                {couchSeats.map(({ agent }, index) => (
                  <button key={agent.number} type="button" className={`tof-name${tab === agent.number ? " is-on" : ""}`} title="Libre" onClick={() => focusAgent(agent)}>
                    {agentName(agent)}
                    {index < couchSeats.length - 1 ? "," : ""}
                  </button>
                ))}
              </span>
            ) : null}
            {seats.map(({ agent, seat }) => (
              <div key={agent.number} style={{ display: "contents" }}>
                {(() => {
                  const walk = walks.get(agent.number);
                  const life = lives.get(agent.number);
                  const left = walk?.x ?? seat.avatarLeft;
                  const top = walk?.y ?? seat.avatarTop;
                  agentPositions.current.set(agent.number, { x: left, y: top });
                  const look = avatarOnMap(seat.who, walk ? walk.facing : seat.facing, !walk && Boolean(life?.isDancing));
                  const isWorkingAtDesk = agent.state === "working" && !walk && !life?.spot && layout.hasDesks && seat.facing === "up";
                  return (
                    <>
                      {isWorkingAtDesk ? <i className="tof-screen-glow" style={{ left: left - 16, top: top - 58 }} aria-hidden="true" /> : null}
                      <i className={`sp is-agent ${look.className}${walk ? " is-walking" : ""}`} style={{ left, top, zIndex: walk ? 14 : 12, ...look.style }} aria-hidden="true" />
                      {life?.rally && !walk && !walks.has(life.partner ?? -1) ? (
                        <i className="tof-rally" style={{ left: life.rally.left + 18, top: life.rally.top + life.rally.height / 2 - 16, width: life.rally.width - 36 }} aria-hidden="true">
                          <b />
                        </i>
                      ) : null}
                      {life?.bubble && !(walk && (life.bubble.kind === "idle" || life.bubble.kind === "talk")) ? (
                        <button type="button" className={`tof-bubble is-${life.bubble.kind}`} style={{ left: left + 32, top: (walk ? top - 24 : seat.tagTop) - BUBBLE_ABOVE_TAG_PX }} onClick={() => focusAgent(agent)} title={life.bubble.text}>
                          <span>{life.bubble.text}</span>
                          {life.bubble.kind === "needs-you" ? <b>Responder</b> : null}
                        </button>
                      ) : null}
                    </>
                  );
                })()}
                {seat.isAtDesk || walks.has(agent.number) ? (
                  <button type="button" className={`mtag is-agent${tab === agent.number ? " is-on" : ""}`} style={{ left: walks.get(agent.number) ? (walks.get(agent.number)?.x ?? 0) + 32 : seat.tagLeft, top: walks.get(agent.number) ? (walks.get(agent.number)?.y ?? 0) - 24 : seat.tagTop, zIndex: 60 }} title={tagTitle(agent)} onClick={() => focusAgent(agent)}>
                    <TagSignal agent={agent} />
                    <span>{agentName(agent)}</span>
                  </button>
                ) : null}
                {agent.state === "working" && !agent.waitingFor && seat.isAtDesk && !walks.has(agent.number) ? (
                  <span className="typing" style={{ left: seat.tagLeft + 52, top: seat.tagTop + 2 }}>
                    <i />
                    <i />
                    <i />
                  </span>
                ) : null}
              </div>
            ))}
            {vehicle === "car" ? (
              <img
                className={`tof-car${me.isMoving ? " is-driving" : ""}${me.facing === "right" ? " is-mirrored" : ""}`}
                src={gatherUrl(me.facing === "left" || me.facing === "right" ? CAR_SPRITES.side : CAR_SPRITES.front)}
                alt=""
                draggable={false}
                style={{ left: me.x + AVATAR_CENTER_PX - CAR_WIDTH_PX / 2, top: me.y + AVATAR_SIZE_PX - CAR_HEIGHT_PX + CAR_WHEELS_BELOW_FEET_PX, width: CAR_WIDTH_PX, height: CAR_HEIGHT_PX }}
              />
            ) : (
              <i className={`sp ${myLook.className}${me.isMoving ? (vehicle === "skates" ? " is-gliding" : " is-walking") : ""}${vehicle === "skates" ? " on-skates" : ""}`} style={{ left: me.x, top: me.y, zIndex: 14, ...myLook.style }} aria-hidden="true" />
            )}
            <span className="mtag is-me" style={{ left: me.x + 32, top: me.y - ME_TAG_OFFSET_PX, zIndex: 61 }}>
              <i className={`tof-presence is-${shownPresence}`} />
              <span>Tú</span>
            </span>
            {reaction ? (
              <span key={reaction.at} className="tof-reaction" style={{ left: me.x + 32, top: me.y - ME_TAG_OFFSET_PX - 40 }}>
                {REACTIONS.find((option) => option.id === reaction.id)?.bubble}
              </span>
            ) : null}
            {hoveredDesk !== null ? (
              <span className="tof-desk-tip" style={{ left: (deskLefts[hoveredDesk - 1] ?? 0) + DESK_WIDTH_PX / 2, top: layout.deskTop - DESK_TIP_ABOVE_PX }}>
                <span>Escritorio de {agentName(team.agents[hoveredDesk - 1] ?? { number: hoveredDesk })}</span>
                <button type="button" onClick={() => customizeDesk(hoveredDesk)}>
                  Personalizar puesto
                </button>
              </span>
            ) : null}
            {studio.isOpen
              ? null
              : pets.map((pet) => (
                  <span key={pet.id} style={{ display: "contents" }}>
                    <img
                      className={`tof-pet${pet.isMoving ? " is-moving" : ""}${pet.facesLeft ? " is-left" : ""}`}
                      src={gatherUrl(pet.file)}
                      alt=""
                      draggable={false}
                      style={{ left: pet.x, top: pet.y, zIndex: 13 }}
                    />
                    {pet.heartAt ? (
                      <span key={pet.heartAt} className="tof-pet-heart" style={{ left: pet.x + 32, top: pet.y - 6 }} aria-hidden="true">
                        ♥
                      </span>
                    ) : null}
                  </span>
                ))}
            {nearbyGame && !nearbyPet && !studio.isOpen ? (
              <button type="button" className="tof-talk" style={{ left: me.x + 32, top: me.y + (nearbyAgent ? 100 : 70) }} onClick={() => setGame(nearbyGame)}>
                <kbd>X</kbd> {nearbyGame === "pong" ? "jugar ping-pong" : "jugar en el arcade"}
              </button>
            ) : null}
            {nearbyPet && !studio.isOpen ? (
              <button type="button" className="tof-talk" style={{ left: me.x + 32, top: me.y + (nearbyAgent ? 100 : 70) }} onClick={() => petIt(nearbyPet.id)}>
                <kbd>X</kbd> {nearbyPet.isFollowing ? "que se quede aquí" : "acariciar al michi"}
              </button>
            ) : null}
            {nearbyAgent ? (
              <button type="button" className="tof-talk" style={{ left: me.x + 32, top: me.y + 70 }} onClick={() => focusAgent(nearbyAgent)}>
                <kbd>Enter</kbd> hablar con {agentName(nearbyAgent)}
              </button>
            ) : null}
          </div>
          <div className="tof-mini" hidden={isPlan} style={{ width: MINIMAP_WIDTH_PX, height: layout.height * minimapScale }} aria-hidden="true">
            {layout.mapHtml ? (
              <div className="map" style={{ width: layout.width, height: layout.height, transform: `scale(${minimapScale})` }} dangerouslySetInnerHTML={{ __html: layout.mapHtml }} />
            ) : (
              <img className="tof-template" src={layout.imageUrl ?? ""} alt="" style={{ width: MINIMAP_WIDTH_PX, height: layout.height * minimapScale }} />
            )}
            {seats.map(({ agent, seat }) => (
              <i key={agent.number} className="tof-mini-dot" style={{ left: (seat.avatarLeft + AVATAR_CENTER_PX) * minimapScale, top: (seat.avatarTop + AVATAR_CENTER_PX) * minimapScale }} />
            ))}
            <i className="tof-mini-dot is-me" style={{ left: (me.x + AVATAR_CENTER_PX) * minimapScale, top: (me.y + AVATAR_CENTER_PX) * minimapScale }} />
            <i
              className="tof-mini-view"
              style={{
                left: Math.max(0, cameraX) * minimapScale,
                top: Math.max(0, cameraY) * minimapScale,
                width: Math.min(layout.width, stage.width / scale) * minimapScale,
                height: Math.min(layout.height, stage.height / scale) * minimapScale,
              }}
            />
          </div>
          {studio.toolbar({ cameraX, cameraY, scale })}
          <TeamBottomBar onReact={(id) => setReaction({ id, at: Date.now() })} isMeeting={isMeeting} onMeeting={() => setIsMeeting((current) => !current)} />
          {isMeeting ? <TeamMeeting team={team} onFocusAgent={focusAgent} onClose={() => setIsMeeting(false)} /> : null}
          <div className="tof-zoom">
            <button type="button" aria-label="Acercar" onClick={() => zoomBy(1)}>
              +
            </button>
            <button type="button" aria-label="Alejar" onClick={() => zoomBy(-1)}>
              −
            </button>
            <button type="button" aria-label="Ver toda la oficina" title="Ver toda la oficina" className={zoom === "fit" ? "is-on" : ""} onClick={() => setZoom("fit")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
            </button>
            {layout.mapHtml ? (
            <button type="button" aria-label="Plano de la oficina" title="Plano de la oficina" className={isPlan ? "is-on" : ""} onClick={() => setZoom(isPlan ? "fit" : "plan")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 5h7v6H3zM14 5h7v14h-7zM3 15h7v4H3z" />
              </svg>
            </button>
            ) : null}
          </div>
        </div>
        {isChatOpen ? (
          <div className="tof-chat" style={{ height: stage.height }}>
            <TeamChat
              room={room}
              onOpenContext={() => {
                onClose();
                void goToView("knowledge");
              }}
              team={team}
              tab={tab} sessionId={sessionId} workspaceId={workspaceId} title={title} onTab={selectTab} onOpenSession={onOpenAgent} />
          </div>
        ) : null}
      </div>
      {game ? <TeamOfficeGame game={game} onClose={() => setGame(null)} /> : null}
      {isTemplatesOpen ? <TeamOfficeTemplates workspaceId={workspaceId} onClose={() => setIsTemplatesOpen(false)} /> : null}
    </div>,
    document.body,
  );
};
