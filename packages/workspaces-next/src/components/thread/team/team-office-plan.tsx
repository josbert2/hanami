import type { TeamAgent } from "@/api/team";
import { faceStyle, useMyCharacter } from "./team-characters";
import { agentFace, agentName } from "./team-names";
import { TEAM_OFFICE_ALL_DESK_LEFTS_PX, TEAM_OFFICE_DESK_TOP_PX, TEAM_OFFICE_HEIGHT_PX, TEAM_OFFICE_WIDTH_PX } from "./team-office-map";
import { TEAM_ROOMS, type TeamRoom, type TeamRoomKind } from "./team-rooms";

const ROOM_ICONS: Partial<Record<TeamRoomKind, string>> = {
  meeting: "M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15M4 20h16M14 12h.01",
  focus: "M4 13v-2a2 2 0 0 1 4 0v1h8v-1a2 2 0 0 1 4 0v2a2 2 0 0 1-1 1.7V18H5v-3.3A2 2 0 0 1 4 13z",
  library: "M5 4h4v16H5zM10 4h4v16h-4zM15.5 5l3.6-.8 3 15.6-3.6.8z",
  kitchen: "M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9zM16 10h1.5a2.5 2.5 0 0 1 0 5H16",
  desk: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0",
  office: "M4 8h16v11H4zM9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16",
};

const DESK_SEAT_PX = 128;

interface PlanSeat {
  agent: TeamAgent;
  left: number;
  top: number;
}

// Gather's zoomed-out plan: flat rooms coloured by what they're for with an icon, the team zones as pills, the desks as
// dots and everyone as a round face; the room name comes up on hover (the map's room outline).
export const TeamOfficePlan = ({ seats, me, hoveredRoom }: { seats: PlanSeat[]; me: { x: number; y: number }; hoveredRoom: TeamRoom | null }) => {
  const myCharacter = useMyCharacter();
  return (
  <div className="tof-plan" style={{ width: TEAM_OFFICE_WIDTH_PX, height: TEAM_OFFICE_HEIGHT_PX }}>
    {TEAM_ROOMS.map((room) => (
      <div key={room.name} className={`tof-plan-room is-${room.kind}${hoveredRoom === room ? " is-hover" : ""}`} style={{ left: room.left, top: room.top, width: room.width, height: room.height }}>
        {room.kind === "team" || (room.kind === "office" && room.name.startsWith("Escritorios")) ? (
          <span className="tof-plan-zone">Equipo</span>
        ) : ROOM_ICONS[room.kind] ? (
          <span className="tof-plan-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ROOM_ICONS[room.kind]} />
            </svg>
          </span>
        ) : null}
      </div>
    ))}
    {TEAM_OFFICE_ALL_DESK_LEFTS_PX.map((deskLeft) => (
      <span key={deskLeft} className="tof-plan-desk" style={{ left: deskLeft, top: TEAM_OFFICE_DESK_TOP_PX, width: DESK_SEAT_PX }}>
        <i />
        <i />
      </span>
    ))}
    {seats.map(({ agent, left, top }) => (
      <span key={agent.number} className="tof-plan-person" style={{ left: left + 32, top: top + 32 }} title={agentName(agent)}>
        <span className="tof-plan-face" style={faceStyle(agentFace(agent))} />
      </span>
    ))}
    <span className="tof-plan-person is-me" style={{ left: me.x + 32, top: me.y + 32 }}>
      <span className="tof-plan-name">Tú</span>
      <span className="tof-plan-face" style={faceStyle(myCharacter)} />
    </span>
    {hoveredRoom ? (
      <span className="tof-plan-tip" style={{ left: hoveredRoom.left + hoveredRoom.width / 2, top: hoveredRoom.top + 14 }}>
        {hoveredRoom.name}
      </span>
    ) : null}
  </div>
);
};
