import { ISLAND_MOCHI_PX, ISLAND_REST_MOCHI_PX, LOADER_STATES } from "./states-constants";
import type { StateSettings } from "./states-types";
import { StudioLoader } from "./studio-loader";
import { StudioMochi } from "./studio-mochi";
import { studioLoaderOf } from "./utils/studio-loader-of";

interface StudioIslandProps {
  stateKey: string;
  activity: string;
  prefix: string;
  draft: StateSettings;
}

export const StudioIsland = ({ stateKey, activity, prefix, draft }: StudioIslandProps) => {
  if (stateKey === "idle") {
    return (
      <span className="st-island is-rest" data-k="idle">
        <StudioMochi name={`${prefix}-idle`} sizePx={ISLAND_REST_MOCHI_PX} />
      </span>
    );
  }
  const loaderId = studioLoaderOf(draft, stateKey);
  return (
    <span className="st-island" data-k={stateKey}>
      <StudioMochi name={`${prefix}-${stateKey}`} sizePx={ISLAND_MOCHI_PX} />
      <span className="st-it">
        <b>Lens-Mochi</b>
        <span>{activity}</span>
      </span>
      {LOADER_STATES.includes(stateKey) && loaderId !== "none" ? <StudioLoader loaderId={loaderId} stateKey={stateKey} loaderColor={draft.loaderColor} /> : null}
    </span>
  );
};
