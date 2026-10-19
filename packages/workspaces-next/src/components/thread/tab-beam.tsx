import { BorderBeam } from "border-beam";
import { lazy, Suspense } from "react";
import { useShallow } from "zustand/react/shallow";
import { beamLook, type BeamState } from "@/components/composer/composer-beam";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import type { SessionTabStatus } from "./use-session-tab-statuses";

// The composer's iridescent cloud (canvas): loaded only when a tab first finishes in «Degradado fluido» mode.
const FeralGradient = lazy(() => import("@/components/composer/feral-gradient"));

const STATE_OF: Record<SessionTabStatus, BeamState> = { working: "working", approval: "approval", question: "approval", unread: "done", error: "error", idle: "idle" };

// Ajustes → Movimiento → Borde animado de las pestañas: the composer's beam on a tab, following its run — your colors
// while it works, gold while it waits, green once it finished (until you open it), red on an error. Idle tabs (and Modo
// lite) draw nothing. It sits inside the tab as a layer, so the strip's layout and dragging don't change.
export const TabBeam = ({ status, isCalm = false }: { status: SessionTabStatus; isCalm?: boolean }) => {
  const { isOn, finishMode, colors, isLite, scheme } = useAppearanceStore(
    useShallow((state) => ({
      isOn: appearanceText(state.values, "tabsBeam") === "on",
      finishMode: appearanceText(state.values, "tabsFinish"),
      colors: appearanceText(state.values, "composerBeamColors"),
      isLite: state.values.lite === "on",
      scheme: state.values.scheme,
    })),
  );
  if (isLite || status === "idle") return null;
  // Finished and unseen for 30 s: the glow around the tab calms down to the «Línea abajo» beam along its bottom.
  if (status === "unread" && isCalm)
    return (
      <BorderBeam className="tab-beam is-line" aria-hidden="true" {...beamLook({ style: "line", colors, isReacting: true, scheme, state: "done" })} glowSize={1.3}>
        <span className="tab-beam-fill" />
      </BorderBeam>
    );
  // Finished and unseen, in «Degradado fluido» mode: the fluid gradient crosses the tab left to right until you open it.
  if (status === "unread" && finishMode === "fluid") {
    return (
      <span className="tab-fluid" aria-hidden="true">
        <Suspense fallback={null}>
          <FeralGradient speed={70} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", aspectRatio: "auto" }} />
        </Suspense>
      </span>
    );
  }
  // Finished and unseen in «Brillo del borde» mode: the green beam, even with the running-tab beam off; in «Verde» or
  // «Ninguno» the tab's own CSS (or nothing) shows it.
  if (status === "unread") return finishMode === "beam" ? <BorderBeam className="tab-beam" aria-hidden="true" {...beamLook({ style: "md", colors, isReacting: true, scheme, state: "done" })} glowSize={1.3}><span className="tab-beam-fill" /></BorderBeam> : null;
  if (!isOn) return null;
  return (
    <BorderBeam className="tab-beam" aria-hidden="true" {...beamLook({ style: "md", colors, isReacting: true, scheme, state: STATE_OF[status] })} glowSize={1.3}>
      <span className="tab-beam-fill" />
    </BorderBeam>
  );
};
