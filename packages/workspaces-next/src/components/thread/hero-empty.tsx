import type { Workspace } from "@/api/types";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { PlainMochi } from "./plain-mochi";
import { HERO_MOCHI_RESOLUTION_PX } from "./thread-constants";

// A fresh session gets the welcome: big Mochi, a question, the composer in the middle.
export const HeroEmpty = ({ workspace }: { workspace: Workspace }) => (
  <div className="hero-empty" style={{ "--ws": workspace.color }}>
    <div className="hero-stage">
      <span className="hero-glow" aria-hidden="true" />
      <PlainMochi className="hero-mochi" state="idle" color={mochiColorFor(workspace)} emote={workspace.mochiEmote ?? ""} hasColorAttributes resolutionPx={HERO_MOCHI_RESOLUTION_PX} />
      <div className="hero-bubble" id="hero-bubble" role="status" aria-live="polite" hidden />
    </div>
    <h2>
      ¿Qué hacemos en <em>{workspace.name}</em>?
    </h2>
    <p>Pídele algo, adjunta una captura o escribe / para tus comandos.</p>
  </div>
);
