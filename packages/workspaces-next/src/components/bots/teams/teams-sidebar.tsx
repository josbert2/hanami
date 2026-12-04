import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { AddIcon, CloseIcon } from "../bot-icons";
import { BOT_DEFAULT_COLOR, botImage, botsQuery } from "../bots-query";
import { useProjectIcon, WorkspaceCombobox } from "./workspace-combobox";
import { type BotTeam, botTeamsQuery, type TeamTask, useActiveTeamStore, useTeamMutations } from "./teams-query";
import "@/styles/bot-equipos.css";

// «Equipos» en la barra lateral, debajo de los bots: cada equipo con sus caras y cómo va su última tarea.

export const teamColor = (team: BotTeam, colors: Record<string, string | undefined>) => colors[team.categories.flatMap((category) => category.bots)[0] ?? ""] ?? BOT_DEFAULT_COLOR;

// El sello del equipo: el favicon de su proyecto; sin proyecto o sin favicon, la inicial en el color de su primer bot.
export const TeamSeal = ({ team, colors, isBig = false }: { team: BotTeam; colors: Record<string, string | undefined>; isBig?: boolean }) => {
  const project = (useQuery(workspacesQuery).data ?? []).find((workspace) => workspace.id === team.workspaceId);
  const icon = useProjectIcon(team.workspaceId ?? "none");
  const className = `team-seal${isBig ? " is-big" : ""}`;
  if (project && icon && project.icon !== "letter") {
    return (
      <span className={`${className} ${icon.isWide ? "is-logo" : "is-favicon"}`} aria-hidden="true">
        <img src={icon.url} alt="" />
      </span>
    );
  }
  return (
    <span className={className} style={{ "--team": teamColor(team, colors) } as CSSProperties} aria-hidden="true">
      {team.name.trim().charAt(0).toUpperCase()}
    </span>
  );
};

const taskStatus = (task: TeamTask | undefined) => {
  if (!task) return "Sin tareas";
  const done = task.runs.filter((run) => run.state === "finished").length;
  const isLive = task.runs.some((run) => run.state === "working" || run.state === "approval");
  return isLive ? `1 tarea · ${done} de ${task.runs.length}` : `Última: ${done} de ${task.runs.length} listos`;
};

export const NewTeamDialog = ({ onClose, onCreated }: { onClose: () => void; onCreated: (team: BotTeam) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Arriba los que tienes abiertos en pestañas; después el resto, también los archivados.
  const workspaces = (useQuery(workspacesQuery).data ?? []).filter((workspace) => !workspace.bot);
  const tabs = useSessionTabsStore((state) => state.tabs);
  const tabWorkspaceIds = tabs.map((tab) => tab.workspaceId);
  const isOpen = (id: string) => tabWorkspaceIds.includes(id);
  const byName = (left: { name: string }, right: { name: string }) => left.name.localeCompare(right.name, "es");
  const open = workspaces.filter((workspace) => isOpen(workspace.id)).sort(byName);
  const others = workspaces.filter((workspace) => !isOpen(workspace.id) && !workspace.archived).sort(byName);
  const archived = workspaces.filter((workspace) => !isOpen(workspace.id) && workspace.archived).sort(byName);
  const { create } = useTeamMutations();
  const [name, setName] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  return (
    <dialog ref={dialogRef} className="team-dialog" onClose={onClose} aria-labelledby="team-dialog-title">
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          create.mutate({ name: name.trim(), workspaceId: workspaceId || null }, { onSuccess: ({ team }) => (dialogRef.current?.close(), onCreated(team)) });
        }}
      >
        <header>
          <h2 id="team-dialog-title">Nuevo equipo</h2>
          <button type="button" className="team-icon-btn" aria-label="Cerrar" onClick={() => dialogRef.current?.close()}>
            <CloseIcon />
          </button>
        </header>
        <label className="team-field">
          <span>Nombre</span>
          <input autoFocus value={name} placeholder="Wasin" maxLength={60} onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="team-field">
          <span>Proyecto en que trabaja</span>
          <WorkspaceCombobox
            value={workspaceId}
            onChange={setWorkspaceId}
            noneLabel="Ninguno (cada bot en su carpeta)"
            groups={[
              { label: "Abiertos en pestañas", list: open },
              { label: "Otros", list: others },
              { label: "Archivados", list: archived },
            ]}
          />
        </div>
        <p className="team-hint">Empieza con la categoría «Diseño»; después creas las demás y les asignas bots.</p>
        {create.error ? <p className="team-error">{create.error.message}</p> : null}
        <footer>
          <button type="button" className="team-btn is-ghost" onClick={() => dialogRef.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="team-btn is-primary" disabled={!name.trim() || create.isPending}>
            Crear equipo
          </button>
        </footer>
      </form>
    </dialog>
  );
};

export const TeamsSidebar = () => {
  const queryClient = useQueryClient();
  useLiveEvent("bot-equipos", () => void queryClient.invalidateQueries({ queryKey: botTeamsQuery.queryKey }));
  const data = useQuery(botTeamsQuery).data;
  const bots = useQuery(botsQuery).data?.bots ?? [];
  const goToView = useGoToView();
  const isTeamsView = useCurrentView() === "equipos";
  const { teamId, setTeamId } = useActiveTeamStore();
  const [isCreating, setIsCreating] = useState(false);
  const teams = data?.teams ?? [];
  const colors = Object.fromEntries(bots.map((bot) => [bot.id, bot.color]));
  const open = (id: string) => {
    setTeamId(id);
    void goToView("equipos");
  };
  return (
    <>
      <div className="bots-strip-label is-teams">
        <span>Equipos</span>
        <button type="button" className="bots-strip-options" aria-label="Nuevo equipo" data-tip="Nuevo equipo" onClick={() => setIsCreating(true)}>
          <AddIcon />
        </button>
      </div>
      {teams.length ? (
        <ul className="eq-rows">
          {teams.map((team) => {
            const task = data?.tasks.find((entry) => entry.teamId === team.id);
            const isLive = task?.runs.some((run) => run.state === "working" || run.state === "approval");
            const faces = [...new Set(team.categories.flatMap((category) => category.bots))].flatMap((id) => bots.filter((bot) => bot.id === id));
            return (
              <li key={team.id}>
                <button type="button" className="eq-row" aria-current={isTeamsView && teamId === team.id ? "page" : undefined} onClick={() => open(team.id)}>
                  <TeamSeal team={team} colors={colors} />
                  <span className="eq-row-text">
                    <b>{team.name}</b>
                    <small>
                      {isLive ? <i className="team-live" aria-hidden="true" /> : null}
                      {taskStatus(task)}
                    </small>
                  </span>
                  <span className="eq-faces" aria-hidden="true">
                    {faces.slice(0, 3).map((bot) => (
                      <img key={bot.id} src={botImage(bot)} alt="" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <button type="button" className="team-empty" onClick={() => setIsCreating(true)}>
          Arma un equipo con tus bots
        </button>
      )}
      {isCreating ? <NewTeamDialog onClose={() => setIsCreating(false)} onCreated={(team) => open(team.id)} /> : null}
    </>
  );
};
