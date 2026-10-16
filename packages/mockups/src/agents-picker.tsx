import { useMemo } from "react";
import { useAgents } from "./api";
import { isDesignAgent } from "./constants";
import { CloseIcon, PlusIcon } from "./icons";
import { Popover, usePopover } from "./popover";
import { OptionList } from "./select-menu";
import type { MenuOption } from "./types";

interface AgentsPickerProps {
  value: string[];
  onChange: (agentIds: string[]) => void;
  side?: "top" | "bottom";
}

// The Workspaces agents for this request, as removable chips plus a searchable list (design agents first).
export const AgentsPicker = ({ value, onChange, side = "bottom" }: AgentsPickerProps) => {
  const agents = useAgents();
  const control = usePopover();
  const options = useMemo<MenuOption[]>(
    () =>
      [...(agents.data ?? [])]
        .sort((first, second) => Number(isDesignAgent(second.id)) - Number(isDesignAgent(first.id)) || first.name.localeCompare(second.name))
        .map((agent) => ({ id: agent.id, label: agent.name, hint: agent.description, meta: agent.label })),
    [agents.data],
  );
  const nameOf = (agentId: string) => agents.data?.find((agent) => agent.id === agentId)?.name ?? agentId;
  const toggle = (agentId: string) => onChange(value.includes(agentId) ? value.filter((item) => item !== agentId) : [...value, agentId]);

  return (
    <div className="skills agents">
      {value.length ? (
        <ul className="skill-chips" aria-label="Agentes elegidos">
          {value.map((agentId) => (
            <li key={agentId} className="skill-chip agent-chip">
              <span>{nameOf(agentId)}</span>
              <button type="button" aria-label={`Quitar ${nameOf(agentId)}`} onClick={() => toggle(agentId)}>
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button ref={control.triggerRef} type="button" className="skill-add" aria-haspopup="listbox" aria-expanded={control.isOpen} aria-controls={control.isOpen ? control.panelId : undefined} onClick={control.toggle}>
        <PlusIcon size={13} />
        {value.length ? "Añadir agente" : "Elegir agentes"}
      </button>
      <Popover control={control} label="Agentes" side={side} align="start" className="popover-skills">
        <OptionList
          label="Agentes de Workspaces"
          options={options}
          isSelected={(id) => value.includes(id)}
          onPick={toggle}
          isMultiple
          hasSearch
          searchPlaceholder="Buscar agente"
          emptyText={agents.data?.length ? "Ningún agente coincide." : "No hay agentes."}
          isLoading={!agents.data && !agents.error}
          error={agents.error ? "No se pudieron leer los agentes. ¿Está corriendo Workspaces?" : null}
        />
        <p className="popover-foot">
          <span className="num">{value.length}</span> {value.length === 1 ? "elegido" : "elegidos"} · Enter marca o desmarca
        </p>
      </Popover>
    </div>
  );
};
