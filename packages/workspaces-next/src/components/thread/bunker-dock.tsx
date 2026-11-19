import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { BUNKER_STEPS, cloneCommand, isBunkerClone } from "@/components/views/bunker/bunker-constants";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { useBunkerApp, useFinishedSteps } from "./bunker-clone-store";
import { ShieldIcon } from "./bunker-hero";
import { fillPrompt } from "./bunker-fill-prompt";
import type { ThreadItem } from "./thread-types";
import "@/styles/bunker-hero.css";

const COMMAND_PATTERN = /^\/(replica-[a-z]+)\b\s*([^\s]*)/;

type StepStatus = "done" | "running" | "next" | "pending";

// Reads the session's own messages: which /replica-* commands were sent, in which order, and the app (the Recon
// argument; a clone's own folder names its app in bunker.json, which wins).
const progressOf = (items: ThreadItem[], title: string) => {
  const used: string[] = [];
  let app = "";
  let isLastCommand = true;
  // The session's title is its first message: a command sent before the server read them back still counts.
  const first = COMMAND_PATTERN.exec(title.trim());
  if (first?.[1] && BUNKER_STEPS.some((step) => step.id === first[1])) {
    used.push(first[1]);
    if (first[1] === "replica-recon" && first[2]) app = first[2];
  }
  for (const item of items) {
    if (item.kind !== "text" || item.role !== "user") continue;
    const match = COMMAND_PATTERN.exec(item.text.trim());
    isLastCommand = Boolean(match?.[1] && BUNKER_STEPS.some((step) => step.id === match[1]));
    if (!match?.[1] || !isLastCommand) continue;
    if (used.at(-1) !== match[1]) used.push(match[1]);
    if (match[1] === "replica-recon" && match[2]) app = match[2];
  }
  return { used, app, isLastCommand };
};

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m7.75 12 2.83 2.83 5.67-5.66" />
  </svg>
);

// Iconsax outline rounded: global and monitor.
const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z" />
    <path d="M8.99999 21.75H7.99999C7.58999 21.75 7.24999 21.41 7.24999 21C7.24999 20.59 7.56999 20.26 7.97999 20.25C6.40999 14.89 6.40999 9.11 7.97999 3.75C7.56999 3.74 7.24999 3.41 7.24999 3C7.24999 2.59 7.58999 2.25 7.99999 2.25H8.99999C9.23999 2.25 9.46999 2.37 9.60999 2.56C9.74999 2.76 9.78999 3.01 9.70999 3.24C7.82999 8.89 7.82999 15.11 9.70999 20.77C9.78999 21 9.74999 21.25 9.60999 21.45C9.46999 21.63 9.23999 21.75 8.99999 21.75Z" />
    <path d="M14.9999 21.7507C14.9199 21.7507 14.8399 21.7407 14.7599 21.7107C14.3699 21.5807 14.1499 21.1507 14.2899 20.7607C16.1699 15.1107 16.1699 8.89067 14.2899 3.23067C14.1599 2.84067 14.3699 2.41067 14.7599 2.28067C15.1599 2.15067 15.5799 2.36067 15.7099 2.75067C17.6999 8.71067 17.6999 15.2707 15.7099 21.2207C15.6099 21.5507 15.3099 21.7507 14.9999 21.7507Z" />
    <path d="M12 17.2008C9.21 17.2008 6.43 16.8108 3.75 16.0208C3.74 16.4208 3.41 16.7508 3 16.7508C2.59 16.7508 2.25 16.4108 2.25 16.0008V15.0008C2.25 14.7608 2.37 14.5308 2.56 14.3908C2.76 14.2508 3.01 14.2108 3.24 14.2908C8.89 16.1708 15.12 16.1708 20.77 14.2908C21 14.2108 21.25 14.2508 21.45 14.3908C21.65 14.5308 21.76 14.7608 21.76 15.0008V16.0008C21.76 16.4108 21.42 16.7508 21.01 16.7508C20.6 16.7508 20.27 16.4308 20.26 16.0208C17.57 16.8108 14.79 17.2008 12 17.2008Z" />
    <path d="M21 9.74938C20.92 9.74938 20.84 9.73938 20.76 9.70938C15.11 7.82938 8.88003 7.82938 3.23003 9.70938C2.83003 9.83938 2.41003 9.62937 2.28003 9.23937C2.16003 8.83937 2.37003 8.41938 2.76003 8.28938C8.72003 6.29938 15.28 6.29938 21.23 8.28938C21.62 8.41938 21.84 8.84937 21.7 9.23937C21.61 9.54937 21.31 9.74938 21 9.74938Z" />
  </svg>
);

const MonitorIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M17.56 17.97H6.44C2.46 17.97 1.25 16.76 1.25 12.78V6.44C1.25 2.46 2.46 1.25 6.44 1.25H17.55C21.53 1.25 22.74 2.46 22.74 6.44V12.77C22.75 16.76 21.54 17.97 17.56 17.97ZM6.44 2.75C3.3 2.75 2.75 3.3 2.75 6.44V12.77C2.75 15.91 3.3 16.46 6.44 16.46H17.55C20.69 16.46 21.24 15.91 21.24 12.77V6.44C21.24 3.3 20.69 2.75 17.55 2.75H6.44Z" />
    <path d="M12 22.7507C11.59 22.7507 11.25 22.4107 11.25 22.0007V17.2207C11.25 16.8107 11.59 16.4707 12 16.4707C12.41 16.4707 12.75 16.8107 12.75 17.2207V22.0007C12.75 22.4107 12.41 22.7507 12 22.7507Z" />
    <path d="M22 13.75H2C1.59 13.75 1.25 13.41 1.25 13C1.25 12.59 1.59 12.25 2 12.25H22C22.41 12.25 22.75 12.59 22.75 13C22.75 13.41 22.41 13.75 22 13.75Z" />
    <path d="M16.5 22.75H7.5C7.09 22.75 6.75 22.41 6.75 22C6.75 21.59 7.09 21.25 7.5 21.25H16.5C16.91 21.25 17.25 21.59 17.25 22C17.25 22.41 16.91 22.75 16.5 22.75Z" />
  </svg>
);

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 15 6-6 6 6" />
  </svg>
);

// A Bunker session after the first message: the 11 Replica stages pinned above the composer, as a track. The stage
// running now pulses, the ones already sent here get a check, and the next one is one click from the composer.
export const BunkerDock = ({ workspace, title, items, isRunning }: { workspace: Workspace; title: string; items: ThreadItem[]; isRunning: boolean }) => {
  const [isOpen, setIsOpen] = useState(true);
  const navigate = useNavigate();
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const progress = useMemo(() => progressOf(items, title), [items, title]);
  const folderApp = useBunkerApp(workspace.id, workspace.path);
  const app = folderApp || progress.app;
  const isClone = isBunkerClone(workspace.path);
  // A clone started in ~/bunker itself, before each clone got its folder: point to the folder it lives in now.
  const home = isClone || !app ? undefined : workspaces.find((candidate) => isBunkerClone(candidate.path) && app.toLowerCase().includes(candidate.path.split("/").pop() ?? "\0"));
  // Done is read from the files in replica/: this folder's, or the clone's own folder when it moved there.
  const finished = useFinishedSteps(home?.id ?? workspace.id, home?.path ?? workspace.path);
  const used = useMemo(() => [...new Set([...finished, ...progress.used])], [finished, progress.used]);
  const sent = progress.used;
  if (!used.length && !isClone) return null;

  const last = sent.at(-1) ?? used.at(-1);
  // Running counts for the stage only when your latest message was its command, not a follow-up question.
  const isStageRunning = isRunning && progress.isLastCommand && Boolean(sent.length);
  const lastIndex = Math.max(...used.map((id) => BUNKER_STEPS.findIndex((step) => step.id === id)));
  const next = BUNKER_STEPS.slice(lastIndex + 1).find((step) => !used.includes(step.id));
  const statusOf = (id: string): StepStatus => {
    if (isStageRunning && id === last) return "running";
    if (used.includes(id)) return "done";
    return id === next?.id ? "next" : "pending";
  };
  const doneCount = new Set(used).size - (isStageRunning && last && !finished.includes(last) ? 1 : 0);
  const current = BUNKER_STEPS.find((step) => step.id === last);
  const target = app || "la app";
  const originalUrl = /^https?:\/\//.test(app) ? app : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(app) ? `https://${app}` : "";
  const openClone = () => {
    const panel = useSidePanelStore.getState();
    panel.setOpen(true);
    panel.setSurface("browser");
  };
  const write = (index: number) => {
    const step = BUNKER_STEPS[index];
    if (step) fillPrompt(app ? cloneCommand(step, app) : `/${step.id} ${step.example}`);
  };

  return (
    <div className="bunker-dock" data-open={isOpen || undefined}>
      <div className="bunker-dock-card">
        <div className="bunker-dock-head">
        <button type="button" className="bunker-dock-toggle" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
          <span className="bunker-dock-badge">
            <ShieldIcon />
          </span>
          <span className="bunker-dock-heading">
            <strong>Clonando {target}</strong>
            <span>
              {isStageRunning && current ? `${current.title} en curso` : next ? `Sigue: ${next.title}` : "Las 11 etapas pasaron por aquí"} · {doneCount} de {BUNKER_STEPS.length}
            </span>
          </span>
          <span className="bunker-dock-mini" aria-hidden="true">
            {BUNKER_STEPS.map((step) => (
              <i key={step.id} data-status={statusOf(step.id)} />
            ))}
          </span>
          <span className="bunker-dock-chevron">
            <ChevronIcon />
          </span>
        </button>
          <span className="bunker-dock-browse">
            {originalUrl ? (
              <button type="button" title={`Abre ${originalUrl} en una pestaña nueva: el sitio no deja mostrarse dentro de Lens`} onClick={() => window.open(originalUrl, "_blank", "noopener")}>
                <GlobeIcon />
                Ver original
              </button>
            ) : null}
            <button type="button" title="Abre tu clon en el navegador del panel (toma la URL del servidor que esté corriendo)" onClick={openClone}>
              <MonitorIcon />
              Ver mi clon
            </button>
          </span>
        </div>
        {isOpen ? (
          <>
            <ol className="bunker-dock-track">
              {BUNKER_STEPS.map((step, index) => {
                const status = statusOf(step.id);
                return (
                  <li key={step.id} data-status={status}>
                    <button type="button" title={app ? cloneCommand(step, app) : `/${step.id}`} onClick={() => write(index)}>
                      <span className="bunker-dock-node">{status === "done" ? <CheckIcon /> : index + 1}</span>
                      <span className="bunker-dock-label">{step.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {home ? (
              <div className="bunker-dock-next is-moved">
                <span>
                  <em>Se mudó</em> Este clon ahora vive en {home.path.replace(/^\/home\/[^/]+/, "~")}: sigue ahí, con su replica/.
                </span>
                <button type="button" className="bunker-dock-go" onClick={() => void navigate({ to: "/w/$workspaceId", params: { workspaceId: home.id } })}>
                  Seguir en {home.name}
                </button>
              </div>
            ) : next ? (
              <div className="bunker-dock-next">
                <span>
                  <em>Siguiente</em> {next.summary}
                </span>
                <button type="button" className="bunker-dock-go" disabled={isRunning} onClick={() => write(BUNKER_STEPS.indexOf(next))}>
                  {isRunning ? "Espera a que termine" : `Escribir ${next.title}`}
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};
