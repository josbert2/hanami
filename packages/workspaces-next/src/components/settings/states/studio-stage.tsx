import { LOADER_STATES, PIN_RING_PX, PIN_RING_RADIUS, STORY_FRAMES } from "./states-constants";
import type { StateSettings } from "./states-types";
import { SampleRow } from "./sample-row";
import { StudioIsland } from "./studio-island";
import { StudioLoader } from "./studio-loader";
import { animLabel } from "./utils/anim-label";
import { loaderTitle } from "./utils/loader-options";
import { mochiAnimOf } from "./utils/mochi-anim-of";
import { studioLoaderOf } from "./utils/studio-loader-of";

interface StudioStageProps {
  prefix: string;
  draft: StateSettings;
}

const WorkspaceHead = ({ name, color, meta }: { name: string; color: string; meta: string }) => (
  <div className="st-ws" style={{ "--w": color }}>
    <i></i>
    {name}
    <small>{meta}</small>
  </div>
);

const PIN_CENTER = PIN_RING_PX / 2;

// The preview: a sidebar with a session in every state, the island and a thread, all drawn with the draft.
export const StudioStage = ({ prefix, draft }: StudioStageProps) => (
  <>
    <div className="st-stage" aria-label="Vista previa">
      <div className="st-side">
        <WorkspaceHead name="Lens-Mochi" color="#ff8d97" meta="4" />
        <div className="st-list">
          <SampleRow stateKey="working" isCurrent />
          <SampleRow stateKey="subagent" />
          <SampleRow stateKey="unread" />
          <SampleRow stateKey="idle" />
        </div>
        <WorkspaceHead name="Wasin" color="#DEDAF4" meta="master" />
        <div className="st-list">
          <SampleRow stateKey="approval" />
          <SampleRow stateKey="question" />
        </div>
        <WorkspaceHead name="ERP" color="#4da3ff" meta="rediseno" />
        <div className="st-list">
          <SampleRow stateKey="done" />
          <SampleRow stateKey="error" />
        </div>
      </div>
      <div className="st-main">
        <div className="st-top">
          <StudioIsland stateKey="working" activity="Leyendo island-motion.js" prefix={prefix} draft={draft} />
        </div>
        <div className="st-body">
          <span className="st-pin" data-k="working">
            <svg width={PIN_RING_PX} height={PIN_RING_PX} viewBox={`0 0 ${PIN_RING_PX} ${PIN_RING_PX}`} aria-hidden="true">
              <circle className="st-trk" cx={PIN_CENTER} cy={PIN_CENTER} r={PIN_RING_RADIUS}></circle>
              <circle className="st-fil" cx={PIN_CENTER} cy={PIN_CENTER} r={PIN_RING_RADIUS} strokeDasharray="30 76"></circle>
            </svg>
            <span>
              <b>Personalización de colores de estados y carga</b>
              <small>2 de 5 · Detectar estados de la app</small>
            </span>
          </span>
          <div className="st-msg">Haz un mockup de la configuración y detecta qué estados existen en la app.</div>
          <div className="st-tool" data-k="subagent">
            <StudioLoader loaderId={studioLoaderOf(draft, "subagent")} stateKey="subagent" loaderColor={draft.loaderColor} />
            Agent<span>explorador · inventario de estados</span>
            <em>Subagente · 3 pasos</em>
          </div>
          <div className="st-thinking">
            <StudioLoader loaderId={draft.loader} stateKey="working" loaderColor={draft.loaderColor} />
            Pensando
          </div>
        </div>
      </div>
    </div>
    <div className="st-story" aria-label="Una corrida, paso a paso">
      {STORY_FRAMES.map(([key, label, when, activity]) => (
        <div className="st-frame" key={key}>
          <div className="st-frame-k">
            <b>{label}</b>
            <span>{when}</span>
          </div>
          <StudioIsland stateKey={key} activity={activity} prefix={prefix} draft={draft} />
          <p>
            Mochi: <span>{animLabel(mochiAnimOf(draft, key))}</span>
            {LOADER_STATES.includes(key) ? (
              <>
                {" · Loader: "}
                <span>{loaderTitle(studioLoaderOf(draft, key))}</span>
              </>
            ) : null}
          </p>
        </div>
      ))}
    </div>
  </>
);
