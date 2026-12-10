import { useEffect, useMemo, useRef } from "react";
import { MochiOutfitPicker } from "@/components/dialogs/mochi-outfit-picker";
import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { readPetOutfits } from "@/utils/read-pet-outfits";
import { loadMochiPet } from "@/utils/mochi-scripts";

const PET_MOCHI_PX = 170;
const PET_THUMB_COLOR = "#e3e4e8";

// Ajustes → Mochi: the pet itself (mochi-pet.js, the same widget as the Resumen and the new tab), live, with its
// switch and its wardrobe: what you put on here it wears everywhere it shows up.
export const MochiPetCard = ({ isSectionShown }: AppearanceGroupProps) => {
  const isOn = useAppearanceStore((state) => state.values.mochiPet !== "off");
  // The selector returns the saved string (stable); a fresh array from it would re-render forever.
  const outfitKey = useAppearanceStore((state) => String(state.values.mochiPetOutfits ?? ""));
  const outfits = useMemo(() => readPetOutfits({ mochiPetOutfits: outfitKey }), [outfitKey]);
  const setAppearance = useAppearanceStore((state) => state.setAppearance);
  const isShown = isSectionShown("mochi");
  const hostRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<MochiPetInstance | null>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!isOn || !isShown || !host) return;
    let isCurrent = true;
    let pet: MochiPetInstance | null = null;
    void loadMochiPet()
      .then(() => {
        if (!isCurrent || !window.MochiPet || !window.MochiEngine) return;
        pet = window.MochiPet.mount(host, { api: "/api", size: PET_MOCHI_PX, outfits: readPetOutfits(useAppearanceStore.getState().values) });
        petRef.current = pet;
      })
      .catch(() => {});
    return () => {
      isCurrent = false;
      petRef.current = null;
      pet?.destroy();
    };
  }, [isOn, isShown]);
  useEffect(() => petRef.current?.setOutfits(outfitKey ? outfitKey.split(",") : []), [outfitKey]);
  return (
    <section className="settings-group" data-settings-section="mochi" hidden={!isShown}>
      <h2>Mochi mascota</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Mochi mascota" hint="Su ánimo sube con las corridas que terminas hoy y baja con errores y paradas. Aparece en el Resumen del día y en la nueva pestaña." />
          <SwitchButton id="pref-mochiPet-card" label="Mochi mascota" isOn={isOn} onToggle={() => setAppearance({ mochiPet: isOn ? "off" : "on" })} />
        </div>
        {isOn ? (
          <>
            <div className="settings-pet" ref={hostRef}></div>
            <div className="settings-row settings-pet-wardrobe">
              <SettingsRowText label="Ropero" hint="Haz clic para ponerle o sacarle un accesorio. Uno por lugar: cabeza, cara, cuello y cuerpo." />
            </div>
            <div className="settings-pet-outfits">
              <MochiOutfitPicker outfits={outfits} color={PET_THUMB_COLOR} onChange={(next) => setAppearance({ mochiPetOutfits: next.join(",") })} />
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
};
