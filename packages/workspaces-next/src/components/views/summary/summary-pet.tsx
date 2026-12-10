import { useEffect, useRef } from "react";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { readPetOutfits } from "@/utils/read-pet-outfits";
import { SummaryCard } from "./summary-card";
import { SUMMARY_PET_MOCHI_PX } from "./summary-constants";
import { HeartIcon } from "./summary-icons";
import { loadMochiPet } from "@/utils/mochi-scripts";

// «Mochi mascota» (mochi-pet.js, the same widget as the showcase): its mood follows today's runs, errors and stops,
// plus the petting and cookies you give it. Off in Ajustes → Mochi.
export const SummaryPet = () => {
  const isOn = useAppearanceStore((state) => state.values.mochiPet !== "off");
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!isOn || !host) return;
    let isCurrent = true;
    let pet: MochiPetInstance | null = null;
    void loadMochiPet()
      .then(() => {
        if (!isCurrent || !window.MochiPet || !window.MochiEngine) return;
        pet = window.MochiPet.mount(host, { api: "/api", size: SUMMARY_PET_MOCHI_PX, outfits: readPetOutfits(useAppearanceStore.getState().values) });
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
      pet?.destroy();
    };
  }, [isOn]);
  if (!isOn) return null;
  return (
    <SummaryCard icon={<HeartIcon />} title="Mochi mascota">
      <div ref={hostRef}></div>
    </SummaryCard>
  );
};
