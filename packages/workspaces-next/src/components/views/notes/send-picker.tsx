import { CloseX } from "@/components/icons/close-x";
import { useEffect, useRef, useState } from "react";
import { SEND_FALLBACK_COLOR } from "./notes-constants";
import { SearchIcon } from "./notes-icons";
import type { SendTarget } from "./notes-types";
import { timeLabel } from "./utils/day-label";

export interface PickedTarget {
  workspaceId: string;
  sessionId: string | null;
  label: string;
}

interface SendPickerProps {
  openCount: number;
  noteLabel: string | null;
  targets: SendTarget[] | null;
  onClose: () => void;
  onPick: (target: PickedTarget) => void;
}

const fitsWords = (words: string[], text: string) => words.every((word) => text.toLowerCase().includes(word));

interface SendPickerCardProps {
  noteLabel: string;
  targets: SendTarget[] | null;
  onClose: () => void;
  onPick: (target: PickedTarget) => void;
}

const SendPickerCard = ({ noteLabel, targets, onClose, onPick }: SendPickerCardProps) => {
  const [filter, setFilter] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = (targets ?? [])
    .map((target) => ({
      ...target,
      sessions: target.sessions.filter((session) => fitsWords(words, `${target.workspaceName} ${session.title ?? ""}`)),
      showNew: fitsWords(words, `${target.workspaceName} nueva sesión`),
    }))
    .filter((target) => target.sessions.length || target.showNew);

  const pickButton = (target: PickedTarget, className: string, title: string, detail: string) => (
    <button key={target.sessionId ?? "new"} type="button" className={className} data-nv-send-ws={target.workspaceId} data-nv-send-session={target.sessionId ?? ""} data-nv-send-label={target.label} onClick={() => onPick(target)}>
      <b>{title}</b>
      <small>{detail}</small>
    </button>
  );

  return (
    <div className="nv-send-card" role="dialog" aria-label="Enviar la nota a una sesión">
      <header>
        <strong>Enviar a una sesión</strong>
        <button type="button" data-nv-send-close="" aria-label="Cerrar" onClick={onClose}>
          <CloseX />
        </button>
      </header>
      <p className="nv-send-note">{noteLabel}</p>
      <label className="nv-search">
        <SearchIcon />
        <input ref={searchRef} data-nv-send-search="" placeholder="Buscar workspace o sesión" autoComplete="off" spellCheck={false} value={filter} onChange={(event) => setFilter(event.target.value)} />
      </label>
      <div className="nv-send-list" data-nv-send-list="">
        {targets === null ? (
          <p className="nv-send-empty">Cargando sesiones…</p>
        ) : groups.length ? (
          groups.map((target) => (
            <div key={target.workspaceId} className="nv-send-group">
              <span style={{ "--c": target.color ?? SEND_FALLBACK_COLOR }}>
                <i />
                {target.workspaceName}
              </span>
              {target.sessions.map((session) =>
                pickButton(
                  { workspaceId: target.workspaceId, sessionId: session.sessionId, label: `${target.workspaceName} · ${session.title || "Sesión sin título"}` },
                  "nv-send-item",
                  session.title || "Sesión sin título",
                  session.isBusy ? "Trabajando · se envía cuando termine" : timeLabel(session.lastModified),
                ),
              )}
              {target.showNew ? pickButton({ workspaceId: target.workspaceId, sessionId: null, label: `${target.workspaceName} · sesión nueva` }, "nv-send-item is-new", "+ Nueva sesión", `en ${target.workspaceName}`) : null}
            </div>
          ))
        ) : (
          <p className="nv-send-empty">No hay sesiones con ese nombre.</p>
        )}
      </div>
    </div>
  );
};

// Send to a session: a picker over the view with your workspaces and their recent sessions. Closed, it keeps its last
// card (hidden), like the legacy one; each opening starts a fresh card.
export const SendPicker = ({ openCount, noteLabel, targets, onClose, onPick }: SendPickerProps) => {
  const lastLabel = useRef<string | null>(null);
  if (noteLabel !== null) lastLabel.current = noteLabel;
  return (
    <div className="nv-send" hidden={noteLabel === null} onClick={(event) => event.target === event.currentTarget && onClose()}>
      {lastLabel.current === null ? null : <SendPickerCard key={openCount} noteLabel={lastLabel.current} targets={targets} onClose={onClose} onPick={onPick} />}
    </div>
  );
};
