import { type ReactNode, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { ByStatePanel } from "./by-state-panel";
import { LoadersPanel } from "./loaders-panel";
import { MochiPanel } from "./mochi-panel";
import { PalettePanel } from "./palette-panel";
import { registerMochiStates } from "./state-mochis";
import { STATE_KEYS } from "./states-constants";
import { StatesDemo } from "./states-demo";
import { useStatesStudio } from "./states-store";
import type { StudioTab } from "./states-types";
import { StudioBar } from "./studio-bar";
import { StudioStage } from "./studio-stage";
import { StudioTabs } from "./studio-tabs";
import { TemplatesPanel } from "./templates-panel";
import { useAccentHex } from "./use-accent-hex";
import { useDotMatrix } from "./use-dot-matrix";
import { stateColorOf } from "./utils/state-color-of";
import { stateSettingsFrom } from "./utils/state-settings-from";
import { studioChanges } from "./utils/studio-changes";

let draftVersion = 0;

// Ajustes → Estados: the studio (legacy setupStatesStudio/renderStatesStudio). The draft only reaches the preview;
// «Aplicar» saves it in the appearance prefs and recolors the app.
export const StatesGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const studio = useStatesStudio(
    useShallow((state) => ({ draft: state.draft, tab: state.tab, openKey: state.openKey, hexDraft: state.hexDraft, mochiHexDraft: state.mochiHexDraft, family: state.family, isDemoOpen: state.isDemoOpen, demoSpeed: state.demoSpeed, savedVersion: state.savedVersion })),
  );
  const appearanceValues = useAppearanceStore((state) => state.values);
  const saved = useMemo(() => stateSettingsFrom(appearanceValues), [appearanceValues]);
  const accent = useAccentHex();
  const dotMatrix = useDotMatrix();
  const { draft } = studio;
  const draftKey = JSON.stringify(draft);
  // A new prefix whenever the look changes, so every Mochi of the studio switches to the new colors.
  const prefix = useMemo(() => {
    draftVersion += 1;
    const name = `lensdraft${draftVersion}`;
    registerMochiStates(name, draft);
    return name;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, accent, studio.savedVersion]);
  const isUnified = draft.stateUnify !== "off";
  const changes = studioChanges(draft, saved);
  const stateStyle = Object.fromEntries(STATE_KEYS.map((key) => [`--state-${key}`, stateColorOf(draft, key)]));

  const panels: Record<StudioTab, () => ReactNode> = {
    templates: () => <TemplatesPanel prefix={prefix} draft={draft} saved={saved} changes={changes} />,
    palette: () => <PalettePanel draft={draft} />,
    states: () => <ByStatePanel prefix={prefix} draft={draft} openKey={studio.openKey} hexDraft={studio.hexDraft} isUnified={isUnified} />,
    loaders: () => <LoadersPanel draft={draft} family={studio.family} dotMatrix={dotMatrix} />,
    mochi: () => <MochiPanel prefix={prefix} draft={draft} mochiHexDraft={studio.mochiHexDraft} isUnified={isUnified} />,
  };

  return (
    <section className="settings-group" data-settings-section="states" hidden={!isSectionShown("states")}>
      <h2>Estados</h2>
      <div className="states-studio" id="states-studio" data-unify={isUnified ? "on" : "off"} style={stateStyle}>
        <StudioBar changes={changes} />
        <StudioStage prefix={prefix} draft={draft} />
        <StudioTabs tab={studio.tab} isUnified={isUnified} />
        <div className="st-panel" role="tabpanel">
          {panels[studio.tab]()}
        </div>
      </div>
      {studio.isDemoOpen ? <StatesDemo prefix={prefix} draft={draft} changes={changes} speed={studio.demoSpeed} dotMatrix={dotMatrix} /> : null}
    </section>
  );
};
