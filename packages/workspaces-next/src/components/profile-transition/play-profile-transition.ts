import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { COVER_MS, PRECOVER_ID, PROFILE_TRANSITION_STORAGE_KEY, REVEAL_MS } from "./profile-transition-constants";
import { type TransitionTarget, useProfileTransitionStore } from "./profile-transition-store";

const settings = () => {
  const values = useAppearanceStore.getState().values;
  return { variant: appearanceText(values, "profileTransition"), fill: appearanceText(values, "profileTransitionFill") };
};

// Switching profile reloads the page, so the transition plays in two halves: it covers the screen, the page reloads
// under it, and the new page uncovers itself (resumeProfileTransition). With it off, the reload happens right away.
export const playProfileTransition = (target: TransitionTarget, reload: () => void) => {
  const { variant, fill } = settings();
  if (variant === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return reload();
  useProfileTransitionStore.getState().setRun({ phase: "cover", target, variant, fill, key: Date.now() });
  window.setTimeout(() => {
    try {
      sessionStorage.setItem(PROFILE_TRANSITION_STORAGE_KEY, JSON.stringify({ target, variant, fill }));
    } catch {}
    reload();
  }, COVER_MS);
};

export const resumeProfileTransition = () => {
  let saved: { target: TransitionTarget; variant: string; fill: string } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(PROFILE_TRANSITION_STORAGE_KEY) || "null");
    sessionStorage.removeItem(PROFILE_TRANSITION_STORAGE_KEY);
  } catch {}
  if (!saved?.target) return;
  const { setRun } = useProfileTransitionStore.getState();
  setRun({ phase: "reveal", ...saved, key: Date.now() });
  // The solid cover painted by index.html goes away once the overlay has had a frame to paint under it.
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(PRECOVER_ID)?.remove()));
  window.setTimeout(() => setRun(null), REVEAL_MS);
};

// «Probar» in Ajustes: both halves in a row, without reloading.
export const previewProfileTransition = (target: TransitionTarget) => {
  const { variant, fill } = settings();
  if (variant === "off") return;
  const { setRun } = useProfileTransitionStore.getState();
  setRun({ phase: "cover", target, variant, fill, key: Date.now() });
  window.setTimeout(() => setRun({ phase: "reveal", target, variant, fill, key: Date.now() }), COVER_MS + 250);
  window.setTimeout(() => setRun(null), COVER_MS + 250 + REVEAL_MS);
};
