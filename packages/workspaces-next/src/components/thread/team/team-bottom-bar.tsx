import { useTeamFocusStore } from "./team-focus-store";
import { useTeamOfficeStore } from "./team-office-store";
import { faceStyle, useMyCharacter } from "./team-characters";
import { useVehicleStore, VEHICLES } from "./team-vehicles";
import { useOfficeSoundStore } from "./office-sounds";

export type Reaction = "wave" | "clap" | "question" | "coffee";

export const REACTIONS: { id: Reaction; label: string; bubble: string; icon: string }[] = [
  { id: "wave", label: "Saludar", bubble: "¡Hola!", icon: "M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9a1.5 1.5 0 0 1 3 0v4.5A6.5 6.5 0 0 1 12.5 20 6 6 0 0 1 7 16l-2.4-3.4a1.4 1.4 0 0 1 2.3-1.6L7 11" },
  { id: "clap", label: "Aplaudir", bubble: "¡Bien hecho!", icon: "M5 13l4 4 10-10M3 7l2-2M8 4V2M12 5l1-2" },
  { id: "question", label: "Tengo una duda", bubble: "¿Una pregunta?", icon: "M9.2 9a3 3 0 1 1 4.3 2.7c-.9.4-1.5 1.2-1.5 2.1V14M12 18h.01" },
  { id: "coffee", label: "Voy por un café", bubble: "Vuelvo en 5", icon: "M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M11 3v3M14 3v3" },
];

const VEHICLE_ICONS: Record<string, string> = {
  walk: "M13 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 22l2-7 3 3v6M9 9l3-2 3 3 3 1M12 7l-2 6-3 1",
  skates: "M6 4h4l1 9h6a3 3 0 0 1 3 3v1H5zM7 21a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM18 21a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12.5 21a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  car: "M5 16l1.5-5A2 2 0 0 1 8.4 9.5h7.2a2 2 0 0 1 1.9 1.5L19 16M4 16h16v3H4zM7 19v2M17 19v2M7.5 13h9",
};

const PRESENCE: { id: "available" | "focus" | "away"; label: string }[] = [
  { id: "available", label: "Disponible" },
  { id: "focus", label: "En foco" },
  { id: "away", label: "Ausente" },
];

// Gather's floating bar: you with your presence, and quick reactions that pop over your head on the map.
export const TeamBottomBar = ({ onReact, isMeeting, onMeeting }: { onReact: (reaction: Reaction) => void; isMeeting: boolean; onMeeting: () => void }) => {
  const myCharacter = useMyCharacter();
  const vehicle = useVehicleStore((state) => state.vehicle);
  const isSoundOn = useOfficeSoundStore((state) => state.isOn);
  const presence = useTeamOfficeStore((state) => state.presence);
  const focusEndsAt = useTeamFocusStore((state) => state.endsAt);
  const shownPresence = focusEndsAt ? "focus" : presence;
  return (
    <div className="tof-bar" role="toolbar" aria-label="Tu estado y reacciones">
      <span className="tof-bar-me">
        <span className="tof-bar-face" style={faceStyle(myCharacter)} aria-hidden="true">
          <i className={`tof-presence is-${shownPresence}`} />
        </span>
        <select value={shownPresence} aria-label="Tu estado" onChange={(event) => {
            const picked = PRESENCE.find((option) => option.id === event.target.value);
            if (picked) useTeamOfficeStore.getState().setPresence(picked.id);
          }}>
          {PRESENCE.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </span>
      <span className="tof-bar-sep" />
      <span className="tof-bar-ride" role="radiogroup" aria-label="Cómo te mueves (Shift para ir más rápido)">
        {VEHICLES.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={vehicle === option.id} className="tof-bar-btn" aria-label={option.name} data-tip={`${option.name} · Shift para ir más rápido`} onClick={() => useVehicleStore.getState().setVehicle(option.id)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={VEHICLE_ICONS[option.id]} />
            </svg>
          </button>
        ))}
      </span>
      <span className="tof-bar-sep" />
      {REACTIONS.map((reaction) => (
        <button key={reaction.id} type="button" className="tof-bar-btn" aria-label={reaction.label} data-tip={reaction.label} onClick={() => onReact(reaction.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={reaction.icon} />
          </svg>
        </button>
      ))}
      <span className="tof-bar-sep" />
      <button type="button" className="tof-bar-btn" aria-pressed={isMeeting} aria-label={isMeeting ? "Terminar la reunión" : "Llamar a reunión"} data-tip={isMeeting ? "Terminar la reunión" : "Llamar a reunión"} onClick={onMeeting}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0" />
        </svg>
      </button>
      <button type="button" className="tof-bar-btn" aria-pressed={isSoundOn} aria-label={isSoundOn ? "Silenciar la oficina" : "Activar el sonido"} data-tip={isSoundOn ? "Silenciar la oficina" : "Activar el sonido"} onClick={() => useOfficeSoundStore.getState().toggle()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={isSoundOn ? "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" : "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"} />
        </svg>
      </button>
    </div>
  );
};
