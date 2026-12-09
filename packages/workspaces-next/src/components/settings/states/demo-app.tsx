import type { ReactNode } from "react";
import {
  DEMO_CARD_MOCHI_PX,
  DEMO_ERROR_STEP,
  DEMO_FRAMES,
  DEMO_ISLAND_LABEL,
  DEMO_ISLAND_MOCHI_PX,
  DEMO_ISLAND_STATE,
  DEMO_PIN_RADIUS,
  DEMO_PIN_RING_PX,
  DEMO_PIN_STATUS,
  DEMO_PIN_TOP_PX,
  DEMO_REST_MOCHI_PX,
  DEMO_RUNNING_KEYS,
  DEMO_TASK_COUNT,
  DEMO_TASKS,
  LOADER_STATES,
} from "./states-constants";
import type { StateSettings } from "./states-types";
import { StudioLoader } from "./studio-loader";
import { StudioMochi } from "./studio-mochi";
import { studioLoaderOf } from "./utils/studio-loader-of";

interface DemoAppProps {
  frameIndex: number;
  prefix: string;
  draft: StateSettings;
  onNext: () => void;
}

interface DemoRowProps {
  title: string;
  when: string;
  node: string;
  sub: ReactNode;
  isCurrent?: boolean;
  isUnread?: boolean;
}

const SESSION_NODE: Record<string, string> = { working: " is-live", subagent: " is-live is-sub", approval: " is-approval", question: " is-approval is-question" };
const FINISHED_MESSAGE = "Listo. Dejé la sección Estados con las paletas, los colores por estado, los loaders y Mochi.";
const PIN_CENTER = DEMO_PIN_RING_PX / 2;
const PIN_RING = 2 * Math.PI * DEMO_PIN_RADIUS;

const DemoRow = ({ title, when, node, sub, isCurrent = false, isUnread = false }: DemoRowProps) => (
  <div className={`session-row is-two-line is-node${isUnread ? " is-unread" : ""}`} aria-current={isCurrent}>
    <span className={`session-node${node}`} aria-hidden="true"></span>
    <span className="session-title">{title}</span>
    <span className="session-when">{when}</span>
    <span className="session-sub">{sub}</span>
  </div>
);

const PinNow = ({ stateKey, step, task }: { stateKey: string; step: number; task: string }) => {
  if (stateKey === "working") {
    return (
      <>
        <b>{task}</b>
        <span>{` · ${step} de 5`}</span>
      </>
    );
  }
  const waiting: Record<string, string> = { subagent: "Un subagente revisa los estados", approval: "Esperando tu permiso", question: "Esperando tu respuesta" };
  if (waiting[stateKey]) {
    return (
      <>
        <b>{waiting[stateKey]}</b>
        <span> · 5 de 5</span>
      </>
    );
  }
  if (stateKey === "error") {
    return (
      <>
        Claude paró<span> · 4 de 5</span>
      </>
    );
  }
  return <>5 tareas listas en 3 min 18 s</>;
};

// The fake app of Estados a pantalla completa, drawn with the real CSS: a sidebar, the island, the pinned ask and a
// thread, in the state of the current frame. Nothing here talks to the server.
export const DemoApp = ({ frameIndex, prefix, draft, onNext }: DemoAppProps) => {
  const frame = DEMO_FRAMES[frameIndex] ?? DEMO_FRAMES[0];
  if (!frame) return null;
  const key = frame.key;
  const step = frame.step ?? DEMO_TASK_COUNT;
  const isRunning = DEMO_RUNNING_KEYS.includes(key);
  const mochiName = (name: string) => `${prefix}-${name}`;
  const loaderOf = (name: string) => <StudioLoader loaderId={studioLoaderOf(draft, name)} stateKey={name} loaderColor={draft.loaderColor} />;
  const sessionSubs: Record<string, ReactNode> = {
    working: <span className="session-activity">{frame.activity}</span>,
    subagent: <span className="session-activity is-sub">{frame.activity}</span>,
    approval: <span className="session-activity is-approval">Esperando tu permiso</span>,
    question: <span className="session-activity is-approval is-question">Te pregunta</span>,
  };
  const workspaceSubs: Record<string, ReactNode> = {
    working: (
      <span className="workspace-sub is-live">
        {loaderOf("working")}
        Trabajando
      </span>
    ),
    subagent: (
      <span className="workspace-sub is-live">
        {loaderOf("subagent")}
        Trabajando
      </span>
    ),
    approval: <span className="workspace-sub is-approval">Esperando tu permiso</span>,
    question: <span className="workspace-sub is-approval">Te pregunta</span>,
    done: <span className="workspace-sub is-done">Listo</span>,
    error: <span className="workspace-sub is-error">Se detuvo con un error</span>,
  };
  const islandState = DEMO_ISLAND_STATE[key] ?? "rest";
  const pinStatus = DEMO_PIN_STATUS[key] ?? "working";
  const share = key === "error" ? DEMO_ERROR_STEP / DEMO_TASK_COUNT : step / DEMO_TASK_COUNT;
  const doneCount = key === "working" ? step - 1 : key === "error" ? DEMO_ERROR_STEP : DEMO_TASK_COUNT;
  const finished = (
    <div className="message-assistant">
      <p>{FINISHED_MESSAGE}</p>
    </div>
  );
  const lives: Record<string, ReactNode> = {
    working: (
      <div className="thinking sd-thinking">
        <span className="thinking-pill">
          {loaderOf("working")}
          <span className="shimmer">Pensando</span>
        </span>
      </div>
    ),
    approval: (
      <div className="permission perm-card sd-card">
        <div className="perm-head">
          <StudioMochi name={mochiName("approval")} sizePx={DEMO_CARD_MOCHI_PX} />
          <div className="perm-what">
            <b>Mochi quiere usar Bash</b>
            <span>Necesita tu permiso para seguir</span>
          </div>
          <span className="perm-chip is-tool">Bash</span>
        </div>
        <pre className="perm-detail">npm run build --workspace lens</pre>
        <div className="perm-foot">
          <span className="perm-cwd">
            <span>~/root/personal/react-scan-lens</span>
          </span>
          <button type="button" className="perm-btn is-ghost" data-sd-next="" onClick={onNext}>
            Rechazar
          </button>
          <button type="button" className="perm-btn is-primary" data-sd-next="" onClick={onNext}>
            Permitir
          </button>
        </div>
      </div>
    ),
    subagent: (
      <div className="st-tool" data-k="subagent">
        {loaderOf("subagent")}
        Agent<span>explorador · inventario de estados</span>
        <em>Subagente · 3 pasos</em>
      </div>
    ),
    question: (
      <div className="permission perm-card sd-card sd-question">
        <div className="perm-head">
          <StudioMochi name={mochiName("question")} sizePx={DEMO_CARD_MOCHI_PX} />
          <div className="perm-what">
            <b>Mochi te pregunta</b>
            <span>¿Qué paleta dejo por defecto?</span>
          </div>
        </div>
        <div className="perm-foot">
          <button type="button" className="perm-btn is-ghost" data-sd-next="" onClick={onNext}>
            Neón
          </button>
          <button type="button" className="perm-btn is-primary" data-sd-next="" onClick={onNext}>
            Grafito
          </button>
        </div>
      </div>
    ),
    done: finished,
    error: (
      <div className="message-assistant sd-error" data-k="error">
        <p>
          El build falló: <code>styles.css:5712</code> tiene una llave de más. Lo reviso cuando me digas.
        </p>
      </div>
    ),
    unread: (
      <>
        {finished}
        <p className="sd-note" data-k="unread">
          <i></i>«Soporte multiplataforma» terminó mientras mirabas esta sesión.
        </p>
      </>
    ),
    idle: finished,
  };

  return (
    <>
      <aside className="sd-side" aria-label="Sesiones de ejemplo">
        <div className="sd-ws" style={{ "--w": "#ff8d97" }}>
          <i>L</i>
          <span>
            <b>Lens-Mochi</b>
            {workspaceSubs[key] ?? <span className="workspace-sub">hace 2 min</span>}
          </span>
        </div>
        <div className="session-sublist is-timeline">
          <DemoRow title="Personalización de colores" when={isRunning ? "ahora" : "1 min"} node={SESSION_NODE[key] ?? ""} sub={sessionSubs[key] ?? <span>{key === "error" ? "Con error" : "rediseno"}</span>} isCurrent />
          <DemoRow title="Soporte multiplataforma" when="12 min" node={key === "unread" ? " is-new" : ""} sub={<span>{key === "unread" ? "respuesta nueva" : "main"}</span>} isUnread={key === "unread"} />
          <DemoRow title="Lo más pesado" when="2 h" node="" sub={<span>main</span>} />
        </div>
        <div className="sd-ws" style={{ "--w": "#DEDAF4" }}>
          <i>W</i>
          <span>
            <b>Wasin</b>
            <span className="workspace-sub">hace 1 h</span>
          </span>
        </div>
        <div className="session-sublist is-timeline">
          <DemoRow title="Scraper de referencias" when="1 h" node="" sub={<span>master</span>} />
          <DemoRow title="Revisar el onboarding" when="3 h" node="" sub={<span>master</span>} />
        </div>
      </aside>
      <section className="sd-thread" aria-label="Conversación de ejemplo">
        <header className="sd-header">
          <span className="sd-crumb">Lens-Mochi / Personalización de colores</span>
          {islandState === "rest" ? (
            <div className="island is-open sd-island is-rest" data-state="rest">
              <div className="island-inner">
                <StudioMochi name={mochiName("idle")} sizePx={DEMO_REST_MOCHI_PX} />
              </div>
            </div>
          ) : (
            <div className="island is-open sd-island" data-state={islandState} data-attention={key === "question" ? "question" : ""} data-sub={String(key === "subagent")}>
              <div className="island-inner">
                <StudioMochi name={mochiName(key === "unread" ? "done" : key)} sizePx={DEMO_ISLAND_MOCHI_PX} />
                <div className="island-text">
                  <span className="island-title">
                    {`${key === "unread" ? "Soporte multiplataforma" : "Lens-Mochi"} · ${DEMO_ISLAND_LABEL[key] ?? ""}`}
                  </span>
                  <span className="island-activity">{frame.activity}</span>
                </div>
                {LOADER_STATES.includes(key) ? loaderOf(key) : null}
              </div>
            </div>
          )}
        </header>
        {key === "idle" ? null : (
          <div className="pinned-ask-wrap" style={{ top: `${DEMO_PIN_TOP_PX}px` }}>
            <span className="pinned-ask" data-status={pinStatus}>
              <span className="pinned-ask-ring">
                <svg width={DEMO_PIN_RING_PX} height={DEMO_PIN_RING_PX} viewBox={`0 0 ${DEMO_PIN_RING_PX} ${DEMO_PIN_RING_PX}`} aria-hidden="true">
                  <circle cx={PIN_CENTER} cy={PIN_CENTER} r={DEMO_PIN_RADIUS} className="pinned-ask-track"></circle>
                  <circle cx={PIN_CENTER} cy={PIN_CENTER} r={DEMO_PIN_RADIUS} className="pinned-ask-fill" strokeDasharray={`${share * PIN_RING} ${PIN_RING}`}></circle>
                </svg>
                <span className="pinned-ask-mid">
                  {pinStatus === "done" ? (
                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" className="pinned-ask-check">
                      <path d="m6 12.5 4 4 8-9"></path>
                    </svg>
                  ) : (
                    <span>{key === "error" ? DEMO_ERROR_STEP : step}</span>
                  )}
                </span>
              </span>
              <span className="pinned-ask-line">
                <span className="pinned-ask-sum">Personalización de colores de estados</span>
                <span className="pinned-ask-now">
                  <PinNow stateKey={key} step={step} task={frame.task ?? ""} />
                </span>
              </span>
            </span>
          </div>
        )}
        <div className="sd-messages">
          <div className="message-user">Haz la personalización de colores de estados y de carga, con una vista previa.</div>
          <div className="message-assistant">
            <p>Voy por partes: primero leo cómo están armados los estados y después armo la paleta.</p>
          </div>
          <div className="sd-tasks">
            {DEMO_TASKS.map(([task], index) => {
              const isDone = index < doneCount;
              const isNow = key === "working" && index === step - 1;
              return (
                <div key={task} className={`sd-task${isDone ? " is-done" : ""}${isNow ? " is-now" : ""}`} data-k={isDone ? "done" : "working"}>
                  <i></i>
                  {task}
                </div>
              );
            })}
          </div>
          {lives[key]}
        </div>
        <div className="sd-composer">
          <div className="composer-box">
            <div className="composer-field">
              <textarea rows={2} placeholder="Pídele algo a Mochi…" aria-label="Mensaje de ejemplo" disabled></textarea>
            </div>
            <div className="composer-row">
              <span className="spacer"></span>
              <span className="send" data-mode={isRunning ? "stop" : "send"} aria-hidden="true">
                <svg className="icon-send" viewBox="0 0 24 24" width="17" height="17">
                  <path d="m5 12 7-7 7 7M12 19V5"></path>
                </svg>
                <svg className="icon-stop" viewBox="0 0 24 24" width="12" height="12">
                  <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"></rect>
                </svg>
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
