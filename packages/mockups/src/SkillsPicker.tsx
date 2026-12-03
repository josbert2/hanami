import { useMemo } from "react";
import { useSkills } from "./api";
import { AUTO_SKILLS } from "./constants";
import { CloseIcon, PlusIcon } from "./icons";
import { Popover, usePopover } from "./popover";
import { OptionList } from "./select-menu";
import type { MenuOption } from "./types";

interface SkillsPickerProps {
  value: string[];
  onChange: (skills: string[]) => void;
  side?: "top" | "bottom";
}

const DESIGN_SKILL = /design|ui|frontend|motion|baseline|accessib|huashu|mobile|tailwind|css|mockup|slop/i;

// The chosen skills as removable chips, plus a searchable popover with every installed one (design ones first).
export const SkillsPicker = ({ value, onChange, side = "bottom" }: SkillsPickerProps) => {
  const skills = useSkills();
  const control = usePopover();
  const options = useMemo<MenuOption[]>(
    () =>
      [...(skills.data ?? [])]
        .sort((first, second) => Number(DESIGN_SKILL.test(second.name)) - Number(DESIGN_SKILL.test(first.name)) || first.name.localeCompare(second.name))
        .map((skill) => ({ id: skill.name, label: skill.name, hint: skill.description, group: DESIGN_SKILL.test(skill.name) ? "Diseño" : "Otras" })),
    [skills.data],
  );
  const toggle = (name: string) => onChange(value.includes(name) ? value.filter((item) => item !== name) : [...value, name]);

  return (
    <div className="skills">
      <button type="button" className="skill-auto" aria-pressed={value.includes(AUTO_SKILLS)} title="Mochi revisa tus skills y carga las que sirvan para este pedido" onClick={() => toggle(AUTO_SKILLS)}>
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
          <path d="M12 3l2.6 5.6L20 11l-5.4 2.4L12 19l-2.6-5.6L4 11l5.4-2.4z" />
        </svg>
        Que decida Mochi
      </button>
      {value.some((name) => name !== AUTO_SKILLS) ? (
        <ul className="skill-chips" aria-label="Skills elegidas">
          {value.filter((name) => name !== AUTO_SKILLS).map((name) => (
            <li key={name} className="skill-chip">
              <span>{name}</span>
              <button type="button" aria-label={`Quitar ${name}`} onClick={() => toggle(name)}>
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button ref={control.triggerRef} type="button" className="skill-add" aria-haspopup="listbox" aria-expanded={control.isOpen} aria-controls={control.isOpen ? control.panelId : undefined} onClick={control.toggle}>
        <PlusIcon size={13} />
        {value.some((name) => name !== AUTO_SKILLS) ? "Añadir skill" : "Elegir skills"}
      </button>
      <Popover control={control} label="Skills" side={side} align="start" className="popover-skills">
        <OptionList
          label="Skills instaladas"
          options={options}
          isSelected={(id) => value.includes(id)}
          onPick={toggle}
          isMultiple
          hasSearch
          searchPlaceholder="Buscar skill"
          emptyText={skills.data?.length ? "Ninguna skill coincide." : "No hay skills instaladas."}
          isLoading={!skills.data && !skills.error}
          error={skills.error ? "No se pudieron leer las skills. ¿Está corriendo Workspaces?" : null}
        />
        <p className="popover-foot">
          <span className="num">{value.length}</span> {value.length === 1 ? "elegida" : "elegidas"} · Enter marca o desmarca
        </p>
      </Popover>
    </div>
  );
};
