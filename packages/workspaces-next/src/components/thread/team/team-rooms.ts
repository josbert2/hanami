import { TEAM_OFFICE_ROOMS } from "./team-office-map";

// The rooms of the team office (team-office-map.ts), in map pixels: their names, what they do and where "Tú" is.
export type TeamRoomKind = "team" | "desk" | "meeting" | "focus" | "kitchen" | "library" | "office";

export interface TeamRoom {
  kind: TeamRoomKind;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export const TEAM_ROOMS: readonly TeamRoom[] = TEAM_OFFICE_ROOMS;

export const roomAt = (rooms: readonly TeamRoom[], x: number, y: number) =>
  rooms.find((room) => x >= room.left && x <= room.left + room.width && y >= room.top && y <= room.top + room.height) ?? null;
