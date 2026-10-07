import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";

// Ajustes → Notificaciones → Mochi: what the Mochi loop reads every frame, cached from the appearance store.
export interface MochiPrefs {
  outfits: boolean;
  dance: boolean;
  upload: boolean;
  greeting: boolean;
}

const read = (values: Record<string, string | number>): MochiPrefs => ({
  outfits: values.mochiOutfits !== "off",
  dance: values.mochiDance !== "off",
  upload: values.mochiUpload !== "off",
  greeting: values.mochiGreeting !== "off",
});

let prefs = read(useAppearanceStore.getState().values);
useAppearanceStore.subscribe((state) => (prefs = read(state.values)));

export const mochiPrefs = () => prefs;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
export const prefersReducedMotion = () => reducedMotion.matches;
