import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";

// Modo lite, cached from the appearance store: the Mochi loop and the live answer ask on every frame.
let isLite = useAppearanceStore.getState().values.lite === "on";
useAppearanceStore.subscribe((state) => {
  isLite = state.values.lite === "on";
});

export const isLiteMode = () => isLite;
