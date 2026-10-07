import type { Ref } from "react";
import { PANEL_MOCHI_PX, PANEL_MOCHI_RESOLUTION_PX } from "./island-constants";
import { IslandCanvas } from "./island-canvas";
import type { IslandModel } from "./utils/build-island-model";

interface IslandPanelProps {
  panelRef: Ref<HTMLDivElement>;
  model: IslandModel | null;
  onOpen: () => void;
  onStop: () => void;
  onOpenOther: (runId: string) => void;
}

const PANEL_MOCHI_STYLE = { width: PANEL_MOCHI_PX, height: PANEL_MOCHI_PX };

// The expanded island (Coucou's open island): big Mochi, what it's doing, and a way into that session.
export const IslandPanel = ({ panelRef, model, onOpen, onStop, onOpenOther }: IslandPanelProps) => (
  <div className="island-panel" id="island-panel" ref={panelRef}>
    <span className="island-panel-glow" aria-hidden="true"></span>
    <IslandCanvas id="island-panel-mochi" state={model?.mochi ?? "idle"} color={model?.mochiColor ?? ""} emote={model?.mochiEmote ?? ""} outfit={model?.mochiOutfit ?? ""} stage="island" resolutionPx={PANEL_MOCHI_RESOLUTION_PX} style={PANEL_MOCHI_STYLE} />
    <div className="island-panel-body">
      <div className="island-panel-title">
        <i className="island-panel-dot" id="island-panel-dot" style={{ background: model?.panelColor ?? "var(--dim)" }}></i>
        <strong id="island-panel-ws">{model?.panelWorkspace}</strong>
        <span id="island-panel-what">{model?.panelWhat}</span>
      </div>
      <div className="island-panel-activity" id="island-panel-activity">
        {model?.panelActivity}
      </div>
      <div className="island-panel-actions">
        <button
          type="button"
          className="island-panel-open"
          id="island-panel-open"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          Ver panel de trabajo
        </button>
        <button
          type="button"
          className="island-panel-stop"
          id="island-panel-stop"
          hidden={!model?.isFeaturedLive}
          onClick={(event) => {
            event.stopPropagation();
            onStop();
          }}
        >
          Detener
        </button>
      </div>
      <div className="island-panel-others" id="island-panel-others">
        {model?.others.map((other) => (
          <button
            type="button"
            className="island-panel-other"
            data-island-run={other.runId}
            key={other.runId}
            onClick={(event) => {
              event.stopPropagation();
              onOpenOther(other.runId);
            }}
          >
            <i style={{ background: other.color }}></i>
            <strong>{other.name}</strong>
            <span>{other.activity}</span>
          </button>
        ))}
      </div>
    </div>
  </div>
);
