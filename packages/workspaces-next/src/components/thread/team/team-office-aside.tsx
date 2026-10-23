import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import type { TeamAgent, TeamSnapshot } from "@/api/team";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { agentFace, agentName } from "./team-names";
import { useTeamOfficeStore } from "./team-office-store";
import { useTeamStudioStore } from "./team-studio";
import { faceStyle, useMyCharacter, useMyCharacterStore } from "./team-characters";
import { TeamCharacterPicker } from "./team-character-picker";
import { TeamDayBoard } from "./team-office-reports";
import { type OfficeVisitor, useMyNameStore } from "./use-office-presence";
import { TeamStudioPanel } from "./team-studio-panel";

const TEAM_MAX_SIZE = 4;
const PRESENCE_WORDS = { available: "Disponible", focus: "En foco", away: "Ausente" } as const;

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);

const ICONS = {
  back: "M15 6l-6 6 6 6",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  chat: "M5 5h14v10H9l-4 4z",
  templates: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  board: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  studio: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9M10.3 20a1.9 1.9 0 0 0 3.4 0",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  floor: "M4 18h4v-4h4v-4h4V6h4",
  panel: "M4 5h16v14H4zM9 5v14",
  add: "M12 5v14M5 12h14",
  remove: "M5 12h14",
};

const agentStatus = (agent: TeamAgent) => {
  if (agent.waitingFor || agent.state === "approval" || agent.state === "question") return { tone: "wait", text: "Te espera" };
  if (agent.state === "error" || agent.lastState === "error") return { tone: "err", text: "Se trabó" };
  if (agent.state === "working") return { tone: "work", text: agent.task ?? "Trabajando" };
  return { tone: "free", text: "Libre" };
};

interface TeamOfficeAsideProps {
  workspaceId: string;
  workspaceName: string;
  team: TeamSnapshot;
  isChatOpen: boolean;
  isPanelOpen: boolean;
  onTogglePanel: () => void;
  onToggleChat: () => void;
  onFocusAgent: (agent: TeamAgent) => void;
  onResize: (size: number) => void;
  onOpenTemplates: () => void;
  studioKey: string;
  visitors: readonly OfficeVisitor[];
  onClose: () => void;
}

// The office's own sidebar, like Gather's: a rail (back, map, chat, notices, settings) and a panel with the workspace
// as the «floor» (switching floors opens another workspace's office), the team card, a people search and who's in.
export const TeamOfficeAside = ({ workspaceId, team, isChatOpen, isPanelOpen, onTogglePanel, onToggleChat, onFocusAgent, onResize, onOpenTemplates, studioKey, visitors, onClose }: TeamOfficeAsideProps) => {
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const openWorkspace = useOpenWorkspace();
  const presence = useTeamOfficeStore((state) => state.presence);
  const [query, setQuery] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isStudioOpen = useTeamStudioStore((state) => state.isOpen);
  const myCharacter = useMyCharacter();
  const [isPickingMine, setIsPickingMine] = useState(false);
  const [isBoardOpen, setIsBoardOpen] = useState(false);
  const myName = useMyNameStore((state) => state.name);
  const waiting = team.agents.filter((agent) => agent.waitingFor || agent.state === "approval" || agent.state === "question").length;
  const normalized = query.trim().toLowerCase();
  const people = team.agents.filter((agent) => !normalized || agentName(agent).toLowerCase().includes(normalized));
  const showsMe = !normalized || "tú".includes(normalized);

  return (
    <aside className="toa" aria-label="Oficina">
      <nav className="toa-rail" aria-label="Oficina">
        <button type="button" className="toa-rail-btn is-back" aria-label="Volver a Workspaces" data-tip="Volver a Workspaces" onClick={onClose}>
          <Icon path={ICONS.back} />
        </button>
        <span className="toa-rail-sep" />
        <button type="button" className={`toa-rail-btn${isStudioOpen ? "" : " is-on"}`} aria-label="Mapa" data-tip="Mapa" onClick={() => {
            useTeamStudioStore.getState().close();
            if (!isPanelOpen) onTogglePanel();
          }}>
          <Icon path={ICONS.map} />
        </button>
        <button
          type="button"
          className={`toa-rail-btn${isBoardOpen && !isStudioOpen ? " is-on" : ""}`}
          aria-label="Tablero del día"
          data-tip="Tablero del día"
          onClick={() => {
            useTeamStudioStore.getState().close();
            setIsBoardOpen((open) => !open);
            if (!isPanelOpen) onTogglePanel();
          }}
        >
          <Icon path={ICONS.board} />
        </button>
        <button type="button" className="toa-rail-btn" aria-label="Plantillas de oficina" data-tip="Plantillas de oficina" onClick={onOpenTemplates}>
          <Icon path={ICONS.templates} />
        </button>
        <button
          type="button"
          className={`toa-rail-btn${isStudioOpen ? " is-on" : ""}`}
          aria-label={isStudioOpen ? "Cerrar el estudio" : "Estudio"}
          data-tip="Estudio: pon salas y objetos"
          onClick={() => {
            const studio = useTeamStudioStore.getState();
            if (studio.isOpen) studio.close();
            else {
              studio.open();
              if (!isPanelOpen) onTogglePanel();
            }
          }}
        >
          <Icon path={ICONS.studio} />
        </button>
        <button type="button" className={`toa-rail-btn${isChatOpen ? " is-on" : ""}`} aria-label={isChatOpen ? "Ocultar chat" : "Mostrar chat"} data-tip="Chat del equipo" onClick={onToggleChat}>
          <Icon path={ICONS.chat} />
        </button>
        <button type="button" className="toa-rail-btn" aria-label="Avisos" data-tip={waiting ? `${waiting} te esperan` : "Sin avisos"} onClick={onToggleChat}>
          <Icon path={ICONS.bell} />
          {waiting ? <span className="toa-badge">{waiting}</span> : null}
        </button>
        <span className="toa-rail-grow" />
        <button type="button" className={`toa-rail-btn${isSettingsOpen ? " is-on" : ""}`} aria-label="Ajustes del equipo" data-tip="Ajustes del equipo" onClick={() => setIsSettingsOpen((open) => !open)}>
          <Icon path={ICONS.settings} />
        </button>
      </nav>
      {isPanelOpen && isStudioOpen ? <TeamStudioPanel studioKey={studioKey} onOpenTemplates={onOpenTemplates} /> : null}
      {isPanelOpen && !isStudioOpen && isBoardOpen ? (
        <div className="toa-panel">
          <div className="toa-head">
            <b className="toa-title">Tablero del día</b>
            <button type="button" className="toa-icon" aria-label="Cerrar el tablero" onClick={() => setIsBoardOpen(false)}>
              <Icon path={ICONS.panel} />
            </button>
          </div>
          <TeamDayBoard team={team} />
        </div>
      ) : null}
      {isPanelOpen && !isStudioOpen && !isBoardOpen ? (
        <div className="toa-panel">
          <div className="toa-head">
            <b className="toa-title">Oficina</b>
            <button type="button" className="toa-icon" aria-label="Ocultar el panel" onClick={onTogglePanel}>
              <Icon path={ICONS.panel} />
            </button>
          </div>
          <label className="toa-floor">
            <Icon path={ICONS.floor} />
            <select value={workspaceId} aria-label="Oficina de otro workspace" onChange={(event) => void openWorkspace(event.target.value)}>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>
          {isSettingsOpen ? (
            <div className="toa-card">
              <b>Tamaño del equipo</b>
              <span className="toa-size">
                <button type="button" aria-label="Un agente menos" disabled={team.size <= 1} onClick={() => onResize(team.size - 1)}>
                  <Icon path={ICONS.remove} />
                </button>
                {team.size} {team.size === 1 ? "agente" : "agentes"}
                <button type="button" aria-label="Un agente más" disabled={team.size >= TEAM_MAX_SIZE} onClick={() => onResize(team.size + 1)}>
                  <Icon path={ICONS.add} />
                </button>
              </span>
              <label className="toa-name">
                <span>Tu nombre para los demás</span>
                <input className="toa-search" value={myName} placeholder="Cómo te ven en la oficina" maxLength={40} onChange={(event) => useMyNameStore.getState().setName(event.target.value)} />
              </label>
              <span className="toa-muted">Camina con las flechas o WASD · Enter habla con quien tengas al lado · X para acariciar o jugar.</span>
            </div>
          ) : (
            <div className="toa-card">
              <b>Arma tu equipo</b>
              <span className="toa-muted">Hasta {TEAM_MAX_SIZE} agentes trabajando en paralelo, cada uno con su rol.</span>
              <span className="toa-faces">
                {team.agents.map((agent) => (
                  <span key={agent.number} className="toa-face" style={faceStyle(agentFace(agent))} />
                ))}
              </span>
              <button type="button" className="toa-primary" disabled={team.size >= TEAM_MAX_SIZE} onClick={() => onResize(team.size + 1)}>
                <Icon path={ICONS.add} />
                {team.size >= TEAM_MAX_SIZE ? "Equipo completo" : "Sumar un agente"}
              </button>
            </div>
          )}
          <input className="toa-search" value={query} placeholder="Buscar personas" onChange={(event) => setQuery(event.target.value)} />
          <div className="toa-section">En la oficina ({team.agents.length + 1 + visitors.length})</div>
          <div className="toa-people">
            {showsMe ? (
              <>
              <button type="button" className="toa-person" aria-expanded={isPickingMine} title="Cambiar tu personaje" onClick={() => setIsPickingMine((open) => !open)}>
                <span className="toa-avatar" style={faceStyle(myCharacter)}>
                  <i className={`toa-dot is-${presence}`} />
                </span>
                <span className="toa-person-text">
                  <b>Tú</b>
                  <span>{isPickingMine ? "Elige tu personaje" : PRESENCE_WORDS[presence]}</span>
                </span>
              </button>
              {isPickingMine ? (
                <div className="toa-picker">
                  <TeamCharacterPicker
                    value={myCharacter}
                    classics={["me"]}
                    onPick={(who) => useMyCharacterStore.getState().setCharacter(typeof who === "string" && who !== "me" ? who : null)}
                  />
                </div>
              ) : null}
              </>
            ) : null}
            {visitors.map((visitor) => (
              <div key={visitor.clientId} className="toa-person">
                <span className="toa-avatar" style={visitor.character ? faceStyle(visitor.character) : faceStyle("me")}>
                  <i className="toa-dot is-available" />
                </span>
                <span className="toa-person-text">
                  <b>{visitor.name || "Visita"}</b>
                  <span>En otra ventana</span>
                </span>
              </div>
            ))}
            {people.map((agent) => {
              const status = agentStatus(agent);
              return (
                <button key={agent.number} type="button" className="toa-person" onClick={() => onFocusAgent(agent)}>
                  <span className="toa-avatar" style={faceStyle(agentFace(agent))}>
                    <i className={`toa-dot is-${status.tone}`} />
                  </span>
                  <span className="toa-person-text">
                    <b>{agentName(agent)}</b>
                    <span className={`is-${status.tone}`}>{status.text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </aside>
  );
};
