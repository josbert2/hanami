import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { BUNKER_STEPS, cloneCommand, isBunkerClone } from "@/components/views/bunker/bunker-constants";
import { readUsedSteps, saveUsedSteps, useBunkerApp, useFinishedSteps } from "./bunker-clone-store";
import { fillPrompt } from "./bunker-fill-prompt";
import "@/styles/bunker-hero.css";

export const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20.91 11.12c0 4.89-3.55 9.47-8.4 10.81a1.9 1.9 0 0 1-1.02 0c-4.85-1.34-8.4-5.92-8.4-10.81V6.73c0-.82.62-1.75 1.39-2.06l5.57-2.28a5.2 5.2 0 0 1 3.91 0l5.57 2.28c.76.31 1.39 1.24 1.39 2.06Z" />
    <path d="M12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 12.5v3" />
  </svg>
);

const tildeOf = (path: string) => path.replace(/^\/home\/[^/]+/, "~");

const StagesBoard = () => (
  <ol className="bunker-hero-steps">
    {BUNKER_STEPS.map((step, index) => (
      <li key={step.id}>
        <button type="button" className="bunker-hero-step" title={`/${step.id} ${step.example}`} onClick={() => fillPrompt(`/${step.id} ${step.example}`)}>
          <span className="bunker-hero-num">{String(index + 1).padStart(2, "0")}</span>
          <span className="bunker-hero-title">{step.title}</span>
          <span className="bunker-hero-summary">{step.summary}</span>
        </button>
      </li>
    ))}
  </ol>
);

// In ~/bunker: name the app and it gets its own folder (~/bunker/<app>) and workspace, where its steps live. The clones
// you already started are listed under it, one click away.
const StartClone = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clones = (useQuery(workspacesQuery).data ?? []).filter((workspace) => isBunkerClone(workspace.path));
  const [draft, setDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const open = (workspaceId: string) => void navigate({ to: "/w/$workspaceId", params: { workspaceId } });

  const start = async () => {
    const app = draft.trim();
    if (!app) return;
    setIsBusy(true);
    setError("");
    try {
      const workspace = await apiRequest<Workspace>("/bunker/clones", { method: "POST", body: { app } });
      await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      open(workspace.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No pude crear la carpeta del clon");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="bunker-clone">
      <form
        className="bunker-clone-form"
        onSubmit={(event) => {
          event.preventDefault();
          void start();
        }}
      >
        <input
          className="bunker-clone-input"
          value={draft}
          placeholder="¿Qué app? Una URL, un nombre o un link de App Store"
          aria-label="App a clonar"
          onChange={(event) => setDraft(event.currentTarget.value)}
        />
        <button type="submit" className="bunker-hero-link is-main" disabled={!draft.trim() || isBusy}>
          {isBusy ? "Creando…" : "Crear el clon"}
        </button>
      </form>
      {error ? <p className="bunker-clone-error">{error}</p> : <p className="bunker-clone-empty">Cada clon va en su propia carpeta, ~/bunker/nombre-de-la-app, con su workspace y sus pasos.</p>}
      {clones.length ? (
        <ul className="bunker-clone-list">
          {clones.map((workspace) => (
            <li key={workspace.id}>
              <button type="button" onClick={() => open(workspace.id)}>
                <span className="bunker-hero-title">{workspace.name}</span>
                <code>{tildeOf(workspace.path)}</code>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

// In a clone's folder: the 11 stages as its steps, in order, aimed at its app. Each writes its command into the
// composer; a step is checked once its file is in replica/ (or you wrote it here), and the next one is marked.
const ClonePlan = ({ workspace, app }: { workspace: Workspace; app: string }) => {
  const [written, setWritten] = useState(() => readUsedSteps(workspace.id));
  const finished = useFinishedSteps(workspace.id, workspace.path);
  const used = [...new Set([...finished, ...written])];
  const update = (next: string[]) => {
    setWritten(next);
    saveUsedSteps(workspace.id, next);
  };
  const nextId = BUNKER_STEPS.find((step) => !used.includes(step.id))?.id;

  return (
    <div className="bunker-clone">
      <div className="bunker-clone-meta">
        <span>
          {used.length} de {BUNKER_STEPS.length} pasos
        </span>
        <button type="button" className="bunker-clone-reset" onClick={() => update([])} disabled={!written.length}>
          Reiniciar pasos
        </button>
      </div>
      <ol className="bunker-clone-steps">
        {BUNKER_STEPS.map((step, index) => {
          const isUsed = used.includes(step.id);
          const command = cloneCommand(step, app);
          return (
            <li key={step.id} className={`bunker-clone-step${isUsed ? " is-used" : ""}${step.id === nextId ? " is-next" : ""}`}>
              <span className="bunker-clone-mark" aria-hidden="true">
                {isUsed ? (
                  <svg viewBox="0 0 24 24">
                    <path d="m7.75 12 2.83 2.83 5.67-5.66" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <div className="bunker-clone-body">
                <span className="bunker-hero-title">{step.title}</span>
                <code>{command}</code>
              </div>
              <button
                type="button"
                className="bunker-clone-go"
                onClick={() => {
                  fillPrompt(command);
                  if (!isUsed) update([...written, step.id]);
                }}
              >
                {isUsed ? "Escribir otra vez" : "Escribir"}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

// A fresh session in Bunker: instead of Mochi, the Replica pipeline. In ~/bunker you read the docs, try a stage or
// start a clone; in a clone's folder (~/bunker/<app>) its 11 steps come first. Nothing is sent until you press Enter.
export const BunkerHero = ({ workspace }: { workspace: Workspace }) => {
  const navigate = useNavigate();
  const isClone = isBunkerClone(workspace.path);
  const app = useBunkerApp(workspace.id, workspace.path);
  const [mode, setMode] = useState<"stages" | "clone">("clone");
  const hasPlan = isClone && Boolean(app);

  return (
    <div className="bunker-hero">
      <div className="bunker-hero-head">
        <span className="bunker-hero-tag">
          <ShieldIcon />
          {isClone ? `Bunker · ${tildeOf(workspace.path)}` : "Bunker · Replica"}
        </span>
        <h2>{hasPlan ? `Clonando ${app}` : "Clona una app en limpio, etapa por etapa"}</h2>
        <p>
          {hasPlan
            ? "Sigue los pasos en orden: cada uno queda escrito abajo y lo envías tú. Todo lo que hagan queda en esta carpeta, en replica/ y el código."
            : "Elige un paso y su comando queda escrito abajo. Cambia lo que quieras y envía. Cada etapa lee lo que dejó la anterior en replica/."}
        </p>
        <div className="bunker-hero-links">
          <div className="bunker-hero-modes" role="tablist" aria-label="Cómo usar Bunker">
            <button type="button" role="tab" aria-selected={mode === "clone"} onClick={() => setMode("clone")}>
              {hasPlan ? "Pasos del clon" : "Clonar una app"}
            </button>
            <button type="button" role="tab" aria-selected={mode === "stages"} onClick={() => setMode("stages")}>
              Etapas sueltas
            </button>
          </div>
          <button type="button" className="bunker-hero-link" onClick={() => void navigate({ to: "/$view", params: { view: "bunker" } })}>
            Leer toda la documentación
          </button>
        </div>
      </div>
      {mode === "stages" ? <StagesBoard /> : hasPlan ? <ClonePlan workspace={workspace} app={app} /> : <StartClone />}
    </div>
  );
};
