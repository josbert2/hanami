import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { messageTeamAgent, type TeamSnapshot, teamQueryKey } from "@/api/team";
import { notify } from "@/components/notify/notify";
import { useTeamFocusStore } from "./team-focus-store";
import type { TeamRoom } from "./team-rooms";

const FOCUS_OPTIONS = [25, 50, 90];
const SECOND_MS = 1000;

const MeetingCard = ({ team, sessionId, workspaceId }: { team: TeamSnapshot; sessionId: string; workspaceId: string }) => {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  // Everyone hears it: a correction for whoever is working, a new task for whoever is free.
  const sendToAll = async () => {
    const message = text.trim();
    if (!message) return;
    setIsSending(true);
    try {
      let next: TeamSnapshot | null = null;
      for (const agent of team.agents) next = await messageTeamAgent(sessionId, agent.number, { workspaceId, text: message });
      if (next) queryClient.setQueryData(teamQueryKey(sessionId), next);
      setText("");
    } catch (error) {
      notify({ kind: "error", title: "No pude hablarle al equipo", body: error instanceof Error ? error.message : "" });
    } finally {
      setIsSending(false);
    }
  };
  return (
    <>
      <p className="tc-room-text">Lo que escribas aquí les llega a los {team.agents.length} agentes: a los que trabajan como corrección, a los libres como tarea.</p>
      <div className="tc-room-row">
        <input className="tc-room-input" value={text} placeholder="Algo para todo el equipo…" onChange={(event) => setText(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void sendToAll()} />
        <button type="button" className="tc-btn is-main" disabled={!text.trim() || isSending} onClick={() => void sendToAll()}>
          A todos
        </button>
      </div>
    </>
  );
};

const FocusCard = () => {
  const { endsAt, minutes, start, stop } = useTeamFocusStore();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  useEffect(() => {
    if (!endsAt || now < endsAt) return;
    stop();
    notify({ kind: "finished", title: "Terminó tu bloque de foco", body: `${minutes} minutos. Date un respiro.` });
  }, [endsAt, minutes, now, stop]);
  if (endsAt) {
    const left = Math.max(0, Math.round((endsAt - now) / SECOND_MS));
    return (
      <div className="tc-room-row">
        <span className="tc-focus-time">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
        <span className="tc-room-text">En foco. Los agentes siguen trabajando; los avisos te esperan.</span>
        <button type="button" className="tc-btn is-ghost" onClick={stop}>
          Terminar
        </button>
      </div>
    );
  }
  return (
    <>
      <p className="tc-room-text">Un bloque de foco tipo Pomodoro mientras el equipo trabaja.</p>
      <div className="tc-room-row">
        {FOCUS_OPTIONS.map((option) => (
          <button key={option} type="button" className="tc-btn" onClick={() => start(option)}>
            {option} min
          </button>
        ))}
      </div>
    </>
  );
};

// What the room you're standing in offers (Gather opens a panel per room): meeting, focus, library.
export const TeamRoomCard = ({ room, team, sessionId, workspaceId, onOpenContext }: { room: TeamRoom; team: TeamSnapshot; sessionId: string; workspaceId: string; onOpenContext: () => void }) => {
  if (room.kind === "meeting") {
    return (
      <div className="tc-room">
        <div className="tc-room-head">{room.name} · todo el equipo</div>
        <MeetingCard team={team} sessionId={sessionId} workspaceId={workspaceId} />
      </div>
    );
  }
  if (room.kind === "focus") {
    return (
      <div className="tc-room">
        <div className="tc-room-head">{room.name.split(" · ")[0]} · modo foco</div>
        <FocusCard />
      </div>
    );
  }
  if (room.kind === "library") {
    return (
      <div className="tc-room">
        <div className="tc-room-head">Biblioteca</div>
        <p className="tc-room-text">El contexto del workspace: notas, decisiones y documentos que leen los agentes.</p>
        <div className="tc-room-row">
          <button type="button" className="tc-btn" onClick={onOpenContext}>
            Abrir el contexto
          </button>
        </div>
      </div>
    );
  }
  return null;
};
