import { useEffect } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { WORKSPACE_MOCHI_TINT } from "@/constants";
import { mixWithWhite } from "@/utils/mix-with-white";
import { resumeProfileTransition } from "./play-profile-transition";
import { TRANSITION_MOCHI_PX } from "./profile-transition-constants";
import { useProfileTransitionStore } from "./profile-transition-store";
import { TransitionFill } from "./transition-fill";

// Mochi carrying you to another profile (docs/mockups/20261007-transicion-perfil.html): salto, portal or mudanza,
// over the profile's color or a background from Fondos.
export const ProfileTransition = () => {
  const run = useProfileTransitionStore((state) => state.run);
  useEffect(() => resumeProfileTransition(), []);
  if (!run) return null;
  return (
    <div key={run.key} className={`pt-overlay is-${run.variant} is-${run.phase}`} style={{ "--pt-color": run.target.color }} aria-live="polite">
      <TransitionFill fill={run.fill} color={run.target.color} />
      <div className="pt-mochi">
        <Mochi sizePx={TRANSITION_MOCHI_PX} state={run.phase === "reveal" ? "finished" : "working"} color={mixWithWhite(run.target.color, WORKSPACE_MOCHI_TINT)} />
      </div>
      <div className="pt-label">
        <b>{run.target.name}</b>
        <small>{run.target.detail}</small>
      </div>
    </div>
  );
};
