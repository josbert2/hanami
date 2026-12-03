import { useMemo } from "react";
import { PlusIcon } from "./icons";
import { Popover, usePopover } from "./popover";
import { OptionList } from "./select-menu";
import { PaletteChip, PowerChip } from "./style-pack-ui";
import { STATUS_PALETTE_ID, toggleIn, usePalettes, useSuperpowers } from "./style-packs";
import type { MenuOption } from "./types";

// For one request: the workspace's superpowers and palette come already set, and here they change only for it.

export const SuperpowersPicker = ({ value, projectIds, onChange, side = "bottom" }: { value: string[]; projectIds: string[]; onChange: (ids: string[]) => void; side?: "top" | "bottom" }) => {
  const powers = useSuperpowers();
  const control = usePopover();
  const options = useMemo<MenuOption[]>(() => powers.map((power) => ({ id: power.id, label: projectIds.includes(power.id) ? `${power.name} · del proyecto` : power.name, hint: power.skills.join(" · ") })), [powers, projectIds]);
  const chosen = powers.filter((power) => value.includes(power.id));
  return (
    <div className="skills">
      {chosen.map((power) => (
        <PowerChip key={power.id} power={power} isFromProject={projectIds.includes(power.id)} onRemove={() => onChange(toggleIn(value, power.id))} />
      ))}
      <button ref={control.triggerRef} type="button" className="skill-add" aria-haspopup="listbox" aria-expanded={control.isOpen} aria-controls={control.isOpen ? control.panelId : undefined} onClick={control.toggle}>
        <PlusIcon size={13} />
        {chosen.length ? "Sumar" : "Elegir superpowers"}
      </button>
      <Popover control={control} label="Superpowers" side={side} align="start" className="popover-skills">
        <OptionList label="Superpowers" options={options} isSelected={(id) => value.includes(id)} onPick={(id) => onChange(toggleIn(value, id))} isMultiple hasSearch searchPlaceholder="Buscar superpower" emptyText="Ningún superpower coincide." />
        <p className="popover-foot">Solo para este pedido · los del proyecto se cambian en Superpowers</p>
      </Popover>
    </div>
  );
};

const NO_PALETTE = "";

export const PalettePicker = ({ value, projectId, onChange, side = "bottom" }: { value: string | null; projectId: string | null; onChange: (id: string | null) => void; side?: "top" | "bottom" }) => {
  const palettes = usePalettes();
  const control = usePopover();
  const options = useMemo<MenuOption[]>(
    () => [
      { id: NO_PALETTE, label: "Sin paleta", hint: "Los colores del proyecto o los que decida Mochi" },
      ...palettes.filter((palette) => palette.id !== STATUS_PALETTE_ID).map((palette) => ({ id: palette.id, label: palette.id === projectId ? `${palette.name} · del proyecto` : palette.name, hint: palette.source })),
    ],
    [palettes, projectId],
  );
  const chosen = palettes.find((palette) => palette.id === value);
  return (
    <div className="skills">
      {chosen ? <PaletteChip palette={chosen} isFromProject={chosen.id === projectId} /> : null}
      <button ref={control.triggerRef} type="button" className="skill-add" aria-haspopup="listbox" aria-expanded={control.isOpen} aria-controls={control.isOpen ? control.panelId : undefined} onClick={control.toggle}>
        {chosen ? "Cambiar" : (<><PlusIcon size={13} />Elegir paleta</>)}
      </button>
      <Popover control={control} label="Paleta" side={side} align="start" className="popover-skills">
        <OptionList
          label="Paletas"
          options={options}
          isSelected={(id) => (value ?? NO_PALETTE) === id}
          onPick={(id) => {
            onChange(id || null);
            control.close();
          }}
          hasSearch
          searchPlaceholder="Buscar paleta"
          emptyText="Ninguna paleta coincide."
        />
        <p className="popover-foot">Una por pedido · las pastillas de Estados van siempre</p>
      </Popover>
    </div>
  );
};
