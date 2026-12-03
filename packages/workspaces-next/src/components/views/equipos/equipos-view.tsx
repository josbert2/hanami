import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { AddIcon, CategoryIcon, CloseIcon, SendIcon, TimerIcon, TrashIcon } from "@/components/bots/bot-icons";
import { type Bot, BOT_DEFAULT_COLOR, botImage, botsQuery, openBotPanel } from "@/components/bots/bots-query";
import { NewTeamDialog, teamColor } from "@/components/bots/teams/teams-sidebar";
import { type BotLevel, type BotTeam, botTeamsQuery, type LaneState, type TeamCategory, type TeamTask, type TeamTaskRun, useActiveTeamStore, useLiveTaskRun, useTeamMutations } from "@/components/bots/teams/teams-query";
import "@/styles/bot-equipos.css";

// Equipos de bots, variante 2 del mockup manual-20261203-1930-equipos-de-bots: a la izquierda el árbol de categorías
// con sus bots (y su nivel), al centro el hilo de tareas con un carril por bot en el tiempo, y abajo el compositor que
// elige a qué categorías va la tarea.

const LANE_LABEL: Record<LaneState, string> = { cola: "En cola", trabaja: "Trabajando", espera: "Te necesita", listo: "Listo", fallo: "Falló" };
const MIN_SPAN_MS = 8 * 60_000;
const TICKS = 5;
const TASKS_SHOWN = 6;

const newCategoryId = (name: string, taken: string[]) => {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "categoria";
  let id = base;
  for (let index = 2; taken.includes(id); index += 1) id = `${base}-${index}`;
  return id;
};

const Face = ({ bot, size = 24, lane }: { bot: Bot; size?: number; lane?: LaneState }) => (
  <span className="team-face" data-lane={lane} style={{ "--size": `${size}px`, background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
    <img src={botImage(bot)} alt="" />
  </span>
);

const LanePill = ({ lane }: { lane: LaneState }) => (
  <span className="team-pill" data-lane={lane}>
    <i aria-hidden="true" />
    {LANE_LABEL[lane]}
  </span>
);

const LevelBadge = ({ level }: { level: BotLevel | undefined }) => {
  if (!level) return null;
  const progress = level.to > level.from ? (level.xp - level.from) / (level.to - level.from) : 1;
  return (
    <span className="team-level" title={`Nivel ${level.level} · ${level.xp} de experiencia (${level.learned} datos aprendidos, ${level.tasks} tareas de equipo). Faltan ${level.to - level.xp} para el ${level.level + 1}.`}>
      Nv {level.level}
      <i style={{ "--progress": progress } as CSSProperties} aria-hidden="true" />
    </span>
  );
};

// Un segundo de reloj mientras alguna corrida sigue viva, para que los carriles crezcan.
const useNow = (isLive: boolean) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isLive]);
  return now;
};

const CategoryTree = ({ team, bots, levels }: { team: BotTeam; bots: Bot[]; levels: Record<string, BotLevel> }) => {
  const { update } = useTeamMutations();
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const save = (categories: TeamCategory[]) => update.mutate({ id: team.id, categories });
  const change = (categoryId: string, edit: (category: TeamCategory) => TeamCategory) => save(team.categories.map((category) => (category.id === categoryId ? edit(category) : category)));
  const addCategory = () => {
    const name = newName.trim();
    if (!name) return;
    save([...team.categories, { id: newCategoryId(name, team.categories.map((category) => category.id)), name, bots: [] }]);
    setNewName("");
  };
  const botOf = (id: string) => bots.find((bot) => bot.id === id);
  return (
    <nav className="team-tree" aria-label="Categorías del equipo">
      <p className="team-tree-title">Categorías</p>
      {team.categories.map((category) => (
        <section key={category.id} className="team-tree-cat">
          <header>
            <CategoryIcon />
            {renaming === category.id ? (
              <input
                className="team-inline-input"
                autoFocus
                defaultValue={category.name}
                aria-label="Nombre de la categoría"
                onBlur={(event) => {
                  const name = event.target.value.trim();
                  if (name && name !== category.name) change(category.id, (entry) => ({ ...entry, name }));
                  setRenaming(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") setRenaming(null);
                }}
              />
            ) : (
              <button type="button" className="team-tree-name" title="Cambiar el nombre" onClick={() => setRenaming(category.id)}>
                {category.name}
              </button>
            )}
            <em>{category.bots.length}</em>
            <button
              type="button"
              className="team-icon-btn is-quiet"
              aria-label={`Borrar ${category.name}`}
              onClick={() => void confirmAction({ title: `¿Borrar la categoría ${category.name}?`, detail: "Los bots siguen existiendo; solo salen de esta categoría.", confirmLabel: "Borrar" }).then((isOk) => isOk && save(team.categories.filter((entry) => entry.id !== category.id)))}
            >
              <TrashIcon />
            </button>
          </header>
          {category.bots.map((id) => {
            const bot = botOf(id);
            if (!bot) return null;
            return (
              <div key={id} className="team-tree-bot">
                <button type="button" className="team-tree-bot-main" title={`Abrir a ${bot.name}`} onClick={() => openBotPanel(bot.id, "aprendizaje")}>
                  <Face bot={bot} size={20} />
                  <span>{bot.name}</span>
                  <LevelBadge level={levels[id]} />
                </button>
                <button type="button" className="team-icon-btn is-quiet" aria-label={`Sacar a ${bot.name} de ${category.name}`} onClick={() => change(category.id, (entry) => ({ ...entry, bots: entry.bots.filter((botId) => botId !== id) }))}>
                  <CloseIcon />
                </button>
              </div>
            );
          })}
          {assigning === category.id ? (
            <div className="team-assign" role="listbox" aria-label={`Bots para ${category.name}`}>
              {bots.filter((bot) => !category.bots.includes(bot.id)).length ? (
                bots
                  .filter((bot) => !category.bots.includes(bot.id))
                  .map((bot) => (
                    <button key={bot.id} type="button" role="option" aria-selected={false} onClick={() => (change(category.id, (entry) => ({ ...entry, bots: [...entry.bots, bot.id] })), setAssigning(null))}>
                      <Face bot={bot} size={20} />
                      <span>{bot.name}</span>
                      <LevelBadge level={levels[bot.id]} />
                    </button>
                  ))
              ) : (
                <p>Ya están todos tus bots.</p>
              )}
              <button type="button" className="team-assign-close" onClick={() => setAssigning(null)}>
                Listo
              </button>
            </div>
          ) : (
            <button type="button" className="team-tree-add" onClick={() => setAssigning(category.id)}>
              <AddIcon />
              Asignar bot
            </button>
          )}
        </section>
      ))}
      <form
        className="team-tree-new"
        onSubmit={(event) => {
          event.preventDefault();
          addCategory();
        }}
      >
        <input value={newName} maxLength={40} placeholder="Nueva categoría" aria-label="Nueva categoría" onChange={(event) => setNewName(event.target.value)} />
        <button type="submit" className="team-icon-btn" aria-label="Crear categoría" disabled={!newName.trim()}>
          <AddIcon />
        </button>
      </form>
    </nav>
  );
};

const Lane = ({ run, bot, t0, span, now, onOpen }: { run: TeamTaskRun; bot: Bot | undefined; t0: number; span: number; now: number; onOpen: (run: TeamTaskRun, sessionId: string | null) => void }) => {
  const live = useLiveTaskRun(run);
  const end = live.endedAt ?? now;
  const left = Math.max(0, (run.startedAt - t0) / span);
  const width = Math.max(0.012, Math.min(1 - left, (end - run.startedAt) / span));
  const note = live.lane === "listo" || live.lane === "fallo" ? (run.result?.replace(/^Resultado:\s*/i, "").split("\n").find((line) => line.trim()) ?? (live.lane === "fallo" ? "Se detuvo" : "Terminó")) : (live.activity ?? (live.lane === "espera" ? "Espera tu respuesta" : "Trabajando"));
  return (
    <div className="team-lane" data-lane={live.lane}>
      <button type="button" className="team-lane-who" title={`Abrir la sesión de ${bot?.name ?? run.botId}`} onClick={() => onOpen(run, live.sessionId)}>
        {bot ? <Face bot={bot} size={24} lane={live.lane} /> : null}
        <b>{bot?.name ?? run.botId}</b>
      </button>
      <span className="team-lane-track">
        {live.lane === "cola" ? (
          <span className="team-lane-queue" style={{ left: `${left * 100}%` }}>
            <TimerIcon /> en cola
          </span>
        ) : (
          <span className="team-lane-bar" data-lane={live.lane} style={{ left: `${left * 100}%`, width: `${width * 100}%` }} />
        )}
      </span>
      <span className="team-lane-note">
        <LanePill lane={live.lane} />
        <small>{note}</small>
      </span>
    </div>
  );
};

const TaskCard = ({ task, bots, onOpen }: { task: TeamTask; bots: Bot[]; onOpen: (run: TeamTaskRun, sessionId: string | null) => void }) => {
  const isLive = task.runs.some((run) => run.state === "working" || run.state === "approval");
  const now = useNow(isLive);
  const lastEnd = Math.max(task.createdAt, ...task.runs.map((run) => run.endedAt ?? (isLive ? now : run.startedAt)));
  const span = Math.max(MIN_SPAN_MS, Math.ceil((lastEnd - task.createdAt) / (TICKS - 1) / 60_000) * (TICKS - 1) * 60_000);
  const isDone = !isLive && task.runs.length > 0;
  const results = task.runs.filter((run) => run.result?.trim());
  return (
    <article className="team-task">
      <p className="team-task-ask">{task.text}</p>
      <div className="team-lanes">
        <div className="team-lanes-axis" aria-hidden="true">
          <span />
          <div>
            {Array.from({ length: TICKS }, (_, index) => (
              <em key={index}>{Math.round(((span / 60_000) * index) / (TICKS - 1))} min</em>
            ))}
          </div>
        </div>
        {task.runs.map((run) => (
          <Lane key={`${run.botId}-${run.runId}`} run={run} bot={bots.find((bot) => bot.id === run.botId)} t0={task.createdAt} span={span} now={now} onOpen={onOpen} />
        ))}
        {isLive ? <span className="team-lanes-now" style={{ "--at": Math.min(1, (now - task.createdAt) / span) } as CSSProperties} aria-hidden="true" /> : null}
      </div>
      {isDone && results.length ? (
        <details className="team-summary">
          <summary>
            Resumen del equipo · {task.runs.filter((run) => run.state === "finished").length} de {task.runs.length} listos
          </summary>
          {results.map((run) => {
            const bot = bots.find((entry) => entry.id === run.botId);
            return (
              <section key={run.botId}>
                <b>
                  {bot ? <Face bot={bot} size={18} /> : null}
                  {bot?.name ?? run.botId}
                </b>
                <p>{run.result}</p>
              </section>
            );
          })}
        </details>
      ) : null}
    </article>
  );
};

const Composer = ({ team, bots }: { team: BotTeam; bots: Bot[] }) => {
  const { launch } = useTeamMutations();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[] | null>(null);
  const withBots = team.categories.filter((category) => category.bots.length);
  const chosen = picked ?? withBots.map((category) => category.id);
  const count = new Set(team.categories.filter((category) => chosen.includes(category.id)).flatMap((category) => category.bots)).size;
  const canSend = Boolean(text.trim()) && count > 0 && !launch.isPending;
  const send = () => {
    if (!canSend) return;
    launch.mutate({ id: team.id, text: text.trim(), categoryIds: chosen }, { onSuccess: () => setText("") });
  };
  const names = [...new Set(team.categories.filter((category) => chosen.includes(category.id)).flatMap((category) => category.bots))].map((id) => bots.find((bot) => bot.id === id)?.name).filter(Boolean);
  return (
    <div className="team-composer">
      <div className="team-composer-to">
        <span>Para</span>
        {team.categories.map((category) => {
          const isOn = chosen.includes(category.id);
          return (
            <button key={category.id} type="button" className="team-chip" aria-pressed={isOn} disabled={!category.bots.length} title={category.bots.length ? undefined : "Asígnale bots primero"} onClick={() => setPicked(isOn ? chosen.filter((id) => id !== category.id) : [...chosen, category.id])}>
              {category.name}
              <em>{category.bots.length}</em>
            </button>
          );
        })}
      </div>
      <div className="team-composer-field">
        <textarea
          rows={2}
          value={text}
          placeholder={count ? `Escribe la tarea para ${count} ${count === 1 ? "bot" : "bots"}…` : "Elige una categoría con bots"}
          aria-label="Tarea para el equipo"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
        />
        <button type="button" className="team-send" aria-label="Lanzar la tarea" disabled={!canSend} onClick={send}>
          <SendIcon />
        </button>
      </div>
      <p className="team-composer-foot" data-error={launch.error ? true : undefined}>
        {launch.error ? launch.error.message : count ? `${count} en paralelo, cada uno en su sesión: ${names.join(", ")}` : "Ninguna categoría elegida tiene bots"}
      </p>
    </div>
  );
};

const ApprovalNotices = ({ tasks, bots, onOpen }: { tasks: TeamTask[]; bots: Bot[]; onOpen: (run: TeamTaskRun, sessionId: string | null) => void }) => (
  <>
    {tasks.flatMap((task) => task.runs).map((run) => (
      <ApprovalNotice key={`${run.runId}`} run={run} bot={bots.find((bot) => bot.id === run.botId)} onOpen={onOpen} />
    ))}
  </>
);

const ApprovalNotice = ({ run, bot, onOpen }: { run: TeamTaskRun; bot: Bot | undefined; onOpen: (run: TeamTaskRun, sessionId: string | null) => void }) => {
  const live = useLiveTaskRun(run);
  if (live.lane !== "espera") return null;
  return (
    <div className="team-approval" role="status">
      {bot ? <Face bot={bot} size={28} lane="espera" /> : null}
      <span>
        <b>{bot?.name ?? run.botId} te necesita</b>
        <small>{live.activity ?? "Espera tu respuesta en su sesión"}</small>
      </span>
      <button type="button" className="team-btn is-warn" onClick={() => onOpen(run, live.sessionId)}>
        Responder
      </button>
    </div>
  );
};

export const EquiposView = () => {
  const navigate = useNavigate();
  const data = useQuery(botTeamsQuery).data;
  const bots = useQuery(botsQuery).data?.bots ?? [];
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const { teamId, setTeamId } = useActiveTeamStore();
  const { remove } = useTeamMutations();
  const [isCreating, setIsCreating] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const teams = data?.teams ?? [];
  const team = teams.find((entry) => entry.id === teamId) ?? teams[0];
  const tasks = (data?.tasks ?? []).filter((task) => task.teamId === team?.id).slice(0, TASKS_SHOWN).reverse();
  const lastTaskId = tasks.at(-1)?.id;
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [lastTaskId]);
  const openRun = (run: TeamTaskRun, sessionId: string | null) => {
    if (!run.workspaceId) return;
    void (sessionId ? navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: run.workspaceId, sessionId } }) : navigate({ to: "/w/$workspaceId", params: { workspaceId: run.workspaceId } }));
  };
  if (!data) return <div className="team-view is-loading" aria-busy="true" />;
  if (!team)
    return (
      <div className="team-view">
        <nav className="team-tree is-empty" aria-hidden="true">
          <p className="team-tree-title">Categorías</p>
          {["Diseño", "Frontend", "Calidad"].map((name) => (
            <span key={name} className="team-ghost-row">
              {name}
            </span>
          ))}
        </nav>
        <section className="team-main team-empty-main">
          <h2>Arma tu primer equipo</h2>
          <p>Un equipo trabaja en un proyecto. Le creas categorías (Diseño, Frontend…), pones bots en cada una y le pasas tareas: los bots de las categorías que elijas corren en paralelo y, con lo que aprenden, suben de nivel.</p>
          <button type="button" className="team-btn is-primary" onClick={() => setIsCreating(true)}>
            <AddIcon />
            Nuevo equipo
          </button>
        </section>
        {isCreating ? <NewTeamDialog onClose={() => setIsCreating(false)} onCreated={(created) => setTeamId(created.id)} /> : null}
      </div>
    );
  const project = workspaces.find((workspace) => workspace.id === team.workspaceId);
  const botCount = new Set(team.categories.flatMap((category) => category.bots)).size;
  const colors = Object.fromEntries(bots.map((bot) => [bot.id, bot.color]));
  return (
    <div className="team-view">
      <CategoryTree team={team} bots={bots} levels={data.levels} />
      <section className="team-main">
        <header className="team-head">
          <span className="team-seal is-big" style={{ "--team": teamColor(team, colors) } as CSSProperties}>
            {team.name.trim().charAt(0).toUpperCase()}
          </span>
          <span className="team-head-text">
            <h2>Equipo {team.name}</h2>
            <small>
              {project?.name ?? "Sin proyecto"} · {team.categories.length} {team.categories.length === 1 ? "categoría" : "categorías"} · {botCount} {botCount === 1 ? "bot" : "bots"}
            </small>
          </span>
          {teams.length > 1 ? (
            <select className="team-switch" value={team.id} aria-label="Equipo" onChange={(event) => setTeamId(event.target.value)}>
              {teams.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            className="team-icon-btn"
            aria-label={`Borrar el equipo ${team.name}`}
            onClick={() => void confirmAction({ title: `¿Borrar el equipo ${team.name}?`, detail: "Se borran sus categorías y su historial de tareas. Los bots y sus sesiones quedan.", confirmLabel: "Borrar" }).then((isOk) => isOk && remove.mutate(team.id))}
          >
            <TrashIcon />
          </button>
        </header>
        <div className="team-thread" ref={threadRef}>
          {tasks.length ? (
            tasks.map((task) => <TaskCard key={task.id} task={task} bots={bots} onOpen={openRun} />)
          ) : (
            <div className="team-task is-empty">
              <p className="team-task-ask is-ghost">Tu primera tarea aparece aquí</p>
              <div className="team-lanes">
                {team.categories
                  .flatMap((category) => category.bots)
                  .slice(0, 4)
                  .map((id) => {
                    const bot = bots.find((entry) => entry.id === id);
                    return bot ? (
                      <div key={id} className="team-lane is-ghost">
                        <span className="team-lane-who">
                          <Face bot={bot} size={24} />
                          <b>{bot.name}</b>
                        </span>
                        <span className="team-lane-track" />
                      </div>
                    ) : null;
                  })}
              </div>
            </div>
          )}
        </div>
        <ApprovalNotices tasks={tasks} bots={bots} onOpen={openRun} />
        <Composer key={team.id} team={team} bots={bots} />
      </section>
    </div>
  );
};
