import {
  NAP_CHANCE,
  SALAS_FACING_SLACK_PX,
  SALAS_GAP,
  SALAS_MIN_WALK_MS,
  SALAS_ROOM_H,
  SALAS_ROOM_W,
  SALAS_WALK_SPEED_PX_S,
  SALAS_WALK_START_PX,
  SALAS_WALL_H,
  WANDER_MAX_MS,
  WANDER_MIN_MS,
} from "../office-constants";
import type {
  OfficeStatus,
  OfficeWorkspace,
  Point,
  SalasPlan,
  WalkState,
  WanderSpot,
  WanderTarget,
  WorkspaceStatus,
} from "../office-types";

export interface SalasActor {
  workspace: OfficeWorkspace;
  info: WorkspaceStatus;
  position: Point;
  walk: WalkState;
  isWalking: boolean;
  mood: string;
  helper: Point | null;
}

const SPOT_JITTER_X_PX = 12;
const SPOT_JITTER_Y_PX = 6;
const EDGE_MARGIN_PX = 30;
const WALL_MARGIN_PX = 4;

// Idle Mochis stroll: each picks a spot (a window, the coffee machine, between rooms, the rug), walks there, waits a
// bit and picks another; now and then it naps on the sofa. Kept for the app's life, like the legacy.
const wander = new Map<string, WanderTarget>();
const lastPosition = new Map<string, WalkState>();
const randomBetween = (low: number, high: number) => low + Math.random() * (high - low);

const moodOf = (status: OfficeStatus) => (status === "idle" ? "sleeping" : status);

const wanderSpots = (plan: SalasPlan): WanderSpot[] => {
  const spots: WanderSpot[] = [
    { x: plan.ocio.x + 40, y: plan.ocio.y + 96, mood: "idle" },
    { x: plan.ocio.x + plan.ocio.w / 2, y: plan.ocio.y + 250, mood: "idle" },
    { x: plan.me.x - 50, y: plan.me.y - 10, mood: "idle" },
  ];
  for (const room of plan.rooms) {
    spots.push({
      x: room.x + SALAS_ROOM_W / 2,
      y: room.y + SALAS_ROOM_H + SALAS_GAP / 2,
      mood: "idle",
    });
    spots.push({ x: room.x + 40, y: SALAS_WALL_H + 6, mood: "idle" });
    spots.push({ x: room.x + SALAS_ROOM_W - 70, y: room.y + 110, mood: "idle" });
  }
  return spots.map((spot) => ({
    ...spot,
    x: Math.max(EDGE_MARGIN_PX, Math.min(plan.width - EDGE_MARGIN_PX, spot.x)),
    y: Math.max(SALAS_WALL_H + WALL_MARGIN_PX, Math.min(plan.height - EDGE_MARGIN_PX, spot.y)),
  }));
};

const wanderPosition = (workspaceId: string, plan: SalasPlan, seat: Point) => {
  const now = Date.now();
  const current = wander.get(workspaceId);
  if (current && now <= current.until) return current;
  const isNap = Math.random() < NAP_CHANCE;
  const spots = wanderSpots(plan);
  const spot: WanderSpot = isNap
    ? { ...seat, mood: "sleeping" }
    : (spots[Math.floor(Math.random() * spots.length)] ?? { ...seat, mood: "idle" });
  const next = {
    ...spot,
    x: spot.x + randomBetween(-SPOT_JITTER_X_PX, SPOT_JITTER_X_PX),
    y: spot.y + randomBetween(-SPOT_JITTER_Y_PX, SPOT_JITTER_Y_PX),
    until: now + randomBetween(WANDER_MIN_MS, WANDER_MAX_MS) * (isNap ? 2 : 1),
  };
  wander.set(workspaceId, next);
  return next;
};

// Where every Mochi is this second: working ones at their desk, the ones waiting for you at your spot, the idle ones
// strolling or on the sofa. A new spot starts a walk (its length by distance) that later renders keep until it ends.
export const salasActors = (
  plan: SalasPlan,
  statuses: Map<string, WorkspaceStatus>,
): SalasActor[] => {
  const sofaSeats: Point[] = [
    { x: plan.ocio.x + 64, y: plan.ocio.y + 150 },
    { x: plan.ocio.x + plan.ocio.w - 64, y: plan.ocio.y + 150 },
    { x: plan.ocio.x + plan.ocio.w / 2, y: plan.ocio.y + 150 },
    { x: plan.ocio.x + 60, y: plan.ocio.y + 250 },
    { x: plan.ocio.x + plan.ocio.w - 60, y: plan.ocio.y + 250 },
  ];
  let seat = 0;
  return plan.rooms.map((room) => {
    const { workspace } = room;
    const info = statuses.get(workspace.id) ?? { status: "idle", run: null, text: "" };
    if (info.status !== "idle") wander.delete(workspace.id);
    const isWaiting = info.status === "approval" || info.status === "question";
    const idleSpot =
      info.status === "idle"
        ? wanderPosition(workspace.id, plan, sofaSeats[seat++ % sofaSeats.length] ?? plan.me)
        : null;
    const position: Point = isWaiting
      ? { x: plan.me.x + 46, y: plan.me.y - 30 }
      : (idleSpot ?? { x: room.x + 70, y: room.y + 92 });
    const previous = lastPosition.get(workspace.id);
    const distance = previous ? Math.hypot(position.x - previous.x, position.y - previous.y) : 0;
    let walk: WalkState = previous ?? {
      x: position.x,
      y: position.y,
      walkMs: 0,
      arriveAt: 0,
      facesLeft: false,
    };
    if (previous && distance > SALAS_WALK_START_PX) {
      const walkMs = Math.round(
        Math.max(SALAS_MIN_WALK_MS, (distance / SALAS_WALK_SPEED_PX_S) * 1000),
      );
      walk = {
        x: position.x,
        y: position.y,
        walkMs,
        arriveAt: Date.now() + walkMs,
        facesLeft: position.x < previous.x - SALAS_FACING_SLACK_PX,
      };
    }
    lastPosition.set(workspace.id, walk);
    const isWalking = Date.now() < walk.arriveAt;
    const mood =
      info.status === "idle"
        ? idleSpot?.mood === "sleeping" && !isWalking
          ? "sleeping"
          : "idle"
        : moodOf(info.status);
    return {
      workspace,
      info,
      position,
      walk,
      isWalking,
      mood,
      helper: info.hasHelper ? { x: room.x + 190, y: room.y + 120 } : null,
    };
  });
};
