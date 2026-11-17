import { useState } from "react";
import type { Run } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { evidenceUrl, type PotetoEvidence, type PotetoQaRound, type PotetoState, savePotetoVerify, setPotetoPreset, setPotetoQaOnRelease, startPotetoQa } from "./poteto-queries";
import { CardHead, CloseIcon, errorText, isLiveState, runOptions, since, SwitchRow } from "./poteto-shared";
import { usePotetoSuggestions } from "./use-poteto-suggestions";

// The rest of the talk next to the rules: ready-made bans for where agents fail most, every change tried in the
// browser with captures and video, and QA rounds where agents use the app like a person and fix what they find.

interface CardProps {
  state: PotetoState;
  onSaved: (next: PotetoState) => void;
}

const saveFailed = () => notify({ kind: "error", title: "No pude guardar el ajuste" });

export const PresetsCard = ({ state, onSaved }: CardProps) => {
  const toggle = (presetId: string, isOn: boolean) => void setPotetoPreset(state.workspaceId, presetId, isOn).then(onSaved, saveFailed);
  return (
    <section className="pt-card">
      <CardHead
        icon={
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m5.6 5.6 12.8 12.8" />
          </>
        }
        title="Reglas base"
        detail="Lo que más rompen los agentes, prohibido desde el principio. Se suman a Mis reglas y llegan a todos tus proyectos."
      />
      <div className="pt-presets">
        {state.presets.map((preset) => (
          <button key={preset.id} type="button" className="pt-preset" role="switch" aria-checked={preset.isOn} onClick={() => toggle(preset.id, !preset.isOn)}>
            <span className="pt-preset-top">
              <b>{preset.title}</b>
              <span className="pt-switch" aria-hidden="true" />
            </span>
            <span className="pt-dim">{preset.detail}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

const folderLabel = (folder: string) => {
  const match = folder.match(/^(\d{8})-?(\d{4})?-(.+)$/);
  return (match?.[3] ?? folder).replace(/[-_]+/g, " ");
};

const EvidenceFolder = ({ workspaceId, evidence }: { workspaceId: string; evidence: PotetoEvidence }) => (
  <li className="pt-evidence">
    <div className="pt-evidence-head">
      <b>{folderLabel(evidence.folder)}</b>
      <span className="pt-dim">
        {evidence.count} {evidence.count === 1 ? "archivo" : "archivos"} · {since(evidence.at)}
      </span>
    </div>
    <div className="pt-thumbs">
      {evidence.files.map((file) => {
        const url = evidenceUrl(workspaceId, evidence.folder, file.name);
        return (
          <a key={file.name} className="pt-thumb" href={url} target="_blank" rel="noreferrer" title={file.name}>
            {file.kind === "video" ? <video src={url} muted preload="metadata" /> : <img src={url} alt={file.name} loading="lazy" />}
            {file.kind === "video" ? (
              <span className="pt-thumb-play" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14">
                  <path d="M8 5.5v13l10-6.5-10-6.5Z" />
                </svg>
              </span>
            ) : null}
          </a>
        );
      })}
    </div>
  </li>
);

export const VerifyCard = ({ state, onSaved }: CardProps) => {
  const { verify, evidence } = state;
  const save = (body: { enabled?: boolean; appUrl?: string }) => void savePotetoVerify(state.workspaceId, body).then(onSaved, saveFailed);
  return (
    <section className="pt-card">
      <CardHead
        icon={
          <>
            <rect x="3" y="4" width="18" height="14" rx="3" />
            <path d="M3 8h18M8 21h8" />
          </>
        }
        title="Probar en el navegador"
        detail="El agente levanta la app, prueba su cambio como usuario y deja capturas y video. Revisas eso en vez del diff."
      />
      <SwitchRow isOn={verify.enabled} title="Probar cada cambio de la app" detail="En todos tus proyectos. Los cambios de docs o configuración no se prueban." onToggle={() => save({ enabled: !verify.enabled })} />
      <label className="pt-command">
        <span>URL de la app</span>
        <input
          key={`${state.workspaceId}:${verify.appUrl}`}
          defaultValue={verify.appUrl}
          placeholder="Vacío: la levanta con el script de dev"
          spellCheck={false}
          autoComplete="off"
          onBlur={(event) => event.target.value.trim() !== verify.appUrl && save({ appUrl: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      {evidence.length ? (
        <ul className="pt-evidence-list">
          {evidence.map((item) => (
            <EvidenceFolder key={item.folder} workspaceId={state.workspaceId} evidence={item} />
          ))}
        </ul>
      ) : (
        <div className="pt-evidence-empty">
          <div className="pt-thumbs" aria-hidden="true">
            <i className="pt-thumb is-ghost" />
            <i className="pt-thumb is-ghost" />
            <i className="pt-thumb is-ghost" />
          </div>
          <span className="pt-dim">Las capturas y videos aparecen aquí cuando un agente pruebe un cambio.</span>
        </div>
      )}
    </section>
  );
};

const roundResult = (round: PotetoQaRound) => {
  if (isLiveState(round.runState)) {
    return (
      <span className="pt-pill is-run">
        <i className="pt-spin" aria-hidden="true" />
        Probando la app
      </span>
    );
  }
  if (round.found === null) return <span className="pt-pill is-warn">Sin resultado reportado</span>;
  if (!round.found) return <span className="pt-pill is-ok">Sin bugs</span>;
  const isAllFixed = (round.fixed ?? 0) >= round.found;
  return (
    <span className={isAllFixed ? "pt-pill is-ok" : "pt-pill is-warn"}>
      {round.found} {round.found === 1 ? "bug" : "bugs"} · {round.fixed ?? 0} {round.fixed === 1 ? "corregido" : "corregidos"}
    </span>
  );
};

export const QaCard = ({ state, onSaved, onRun, onOpen }: CardProps & { onRun: (run: Run) => void; onOpen: (sessionId: string) => void }) => {
  const [isStarting, setIsStarting] = useState(false);
  const { qa } = state;
  const isBusy = qa.rounds.some((round) => isLiveState(round.runState));
  const start = async () => {
    setIsStarting(true);
    try {
      onRun(await startPotetoQa(state.workspaceId, runOptions()));
    } catch (failure) {
      notify({ kind: "error", title: "No pude abrir la ronda de QA", body: errorText(failure) });
    } finally {
      setIsStarting(false);
    }
  };
  const toggleRelease = () => void setPotetoQaOnRelease(state.workspaceId, !qa.onRelease).then(onSaved, saveFailed);
  return (
    <section className="pt-card">
      <CardHead
        icon={
          <>
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            <rect x="6" y="9" width="12" height="11" rx="5" />
            <path d="M12 13v3M3 13h3M18 13h3M4 19l2.5-1.5M20 19l-2.5-1.5" />
          </>
        }
        title="Ronda de QA"
        detail="Un agente usa la app como una persona, encuentra bugs, los anota en Tareas, los corrige y agrega el test que los atrapa."
      >
        <button type="button" className="pt-btn is-pri" disabled={isStarting || isBusy} onClick={() => void start()}>
          {isStarting ? "Abriendo sesión…" : isBusy ? "Ronda en curso" : "Correr ronda"}
        </button>
      </CardHead>
      {qa.rounds.length ? (
        <ul className="pt-entries">
          {qa.rounds.map((round) => (
            <li key={round.id} className="pt-entry" data-working={isLiveState(round.runState) || undefined}>
              <div className="pt-entry-main">
                <p className="pt-entry-error">{round.tag ? `Release ${round.tag}` : "Ronda manual"}</p>
                <div className="pt-entry-meta">
                  {roundResult(round)}
                  <span className="pt-when">{since(round.createdAt)}</span>
                </div>
              </div>
              {round.sessionId ? (
                <div className="pt-entry-actions">
                  <button type="button" className="pt-btn is-sm" onClick={() => round.sessionId && onOpen(round.sessionId)}>
                    Ver sesión
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="pt-entries is-empty">
          <li className="pt-entry">
            <div className="pt-entry-main">
              <p className="pt-entry-error pt-dim">Todavía no hay rondas. Corre una ahora o deja que salgan solas con cada release.</p>
            </div>
          </li>
        </ul>
      )}
      <SwitchRow
        isOn={qa.onRelease}
        title="Después de cada release"
        detail={`Cuando el repo tenga un tag de git nuevo, sale una ronda sola.${qa.lastTag ? ` Último tag: ${qa.lastTag}.` : ""}`}
        onToggle={toggleRelease}
      />
    </section>
  );
};

// Corrections caught in the chat, waiting to be accepted as rules.
export const SuggestionsCard = ({ state, onOpen }: { state: PotetoState; onOpen: (sessionId: string) => void }) => {
  const { busyId, accept, dismiss } = usePotetoSuggestions(state.workspaceId);
  return (
    <section className="pt-card pt-suggestions">
      <CardHead
        isAccent
        icon={
          <>
            <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6L12 3Z" />
            <path d="M12 8v4M12 15.5v.01" />
          </>
        }
        title={`${state.suggestions.length} ${state.suggestions.length === 1 ? "corrección para convertir" : "correcciones para convertir"}`}
        detail="Mensajes donde corregiste a un agente. Al aceptar, una sesión lee esa conversación y escribe la regla."
      />
      <ul className="pt-entries">
        {state.suggestions.map((suggestion) => (
          <li key={suggestion.id} className="pt-entry">
            <div className="pt-entry-main">
              <p className="pt-entry-error pt-quote">{suggestion.text}</p>
              <div className="pt-entry-meta">
                <button type="button" className="pt-link" onClick={() => onOpen(suggestion.sessionId)}>
                  Ver conversación
                </button>
                <span className="pt-when">{since(suggestion.createdAt)}</span>
              </div>
            </div>
            <div className="pt-entry-actions is-shown">
              <button type="button" className="pt-btn is-sm is-pri" disabled={busyId === suggestion.id} onClick={() => void accept(suggestion)}>
                {busyId === suggestion.id ? "Abriendo…" : "Convertir"}
              </button>
              <button type="button" className="pt-icon" aria-label="Descartar" title="Descartar" onClick={() => dismiss(suggestion)}>
                <CloseIcon />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
