import type { ComponentChildren } from "preact";
import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { cn } from "~web/utils/helpers";
import {
  fetchKitCatalog,
  type KitCatalog,
  type KitMode,
  type LensKit,
  loadKits,
  saveKit,
  setKitMode,
  signalKitMode,
  signalKits,
  signalKitsError,
} from "~web/utils/lens-kits";

const KIT_MODES: Array<{ value: KitMode; label: string }> = [
  { value: "defecto", label: "Usar el kit del tipo" },
  { value: "preguntar", label: "Preguntarme cuál" },
];

const Chip = (props: {
  isOn: boolean;
  title?: string;
  onClick: () => void;
  children: ComponentChildren;
}) => (
  <button
    type="button"
    aria-pressed={props.isOn}
    title={props.title}
    onClick={props.onClick}
    className={cn(
      "h-6 px-2 rounded transition-colors",
      props.isOn
        ? "bg-[#8e61e3]/20 text-[#cdb8ff]"
        : "text-[#aaa] hover:text-white hover:bg-[#1e1e1e]",
    )}
    style={{ border: `1px solid ${props.isOn ? "rgba(142, 97, 227, 0.45)" : "#222"}` }}
  >
    {props.children}
  </button>
);

const Block = (props: { title: string; hint?: string; children: ComponentChildren }) => (
  <div className="px-3 py-2.5" style={{ borderTop: "1px solid #1a1a1a" }}>
    <div className="text-white">{props.title}</div>
    {props.hint && <div className="text-[10.5px] leading-4 text-[#666]">{props.hint}</div>}
    <div className="flex flex-col gap-1.5 mt-1.5">{props.children}</div>
  </div>
);

const toggle = (list: Array<string>, item: string) =>
  list.includes(item) ? list.filter((listItem) => listItem !== item) : [...list, item];

// Kits: per kind of request, which skills, commands, agent, icons and base prompt go to the session with it.
export const KitsSettings = () => {
  const catalog = useSignal<KitCatalog | null>(null);
  const selectedKitId = useSignal<string | null>(null);

  useEffect(() => {
    void loadKits();
    fetchKitCatalog().then(
      (loadedCatalog) => {
        catalog.value = loadedCatalog;
      },
      () => {},
    );
  }, []);

  const kits = signalKits.value;
  if (signalKitsError.value && !kits.length) {
    return (
      <div className="px-3 py-3 text-[11px] leading-4 text-[#fca5a5]">{signalKitsError.value}</div>
    );
  }
  const kit = kits.find((candidate) => candidate.id === selectedKitId.value) ?? kits[0];
  if (!kit) return <div className="px-3 py-3 text-[#666]">Cargando kits…</div>;

  const update = (changes: Partial<LensKit>) => void saveKit({ ...kit, ...changes });
  const skillsByCategory = new Map<string, NonNullable<KitCatalog["skills"]>>();
  for (const skill of catalog.value?.skills ?? []) {
    const category = skill.category ?? "Otras";
    skillsByCategory.set(category, [...(skillsByCategory.get(category) ?? []), skill]);
  }

  return (
    <div>
      <Block
        title="Al enviar un pedido"
        hint="El kit viaja con el pedido y la sesión lo carga sola."
      >
        <div className="flex flex-wrap gap-1">
          {KIT_MODES.map((kitMode) => (
            <Chip
              key={kitMode.value}
              isOn={signalKitMode.value === kitMode.value}
              onClick={() => void setKitMode(kitMode.value)}
            >
              {kitMode.label}
            </Chip>
          ))}
        </div>
      </Block>

      <Block title="Kit">
        <div className="flex flex-wrap gap-1">
          {kits.map((candidate) => (
            <Chip
              key={candidate.id}
              isOn={candidate.id === kit.id}
              onClick={() => {
                selectedKitId.value = candidate.id;
              }}
            >
              {candidate.nombre}
            </Chip>
          ))}
        </div>
      </Block>

      <Block title="Skills" hint="Se cargan con la herramienta Skill antes de empezar.">
        {catalog.value ? (
          [...skillsByCategory].map(([category, skills]) => (
            <div key={category} className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wide text-[#666]">{category}</span>
              <div className="flex flex-wrap gap-1">
                {skills.map((skill) => (
                  <Chip
                    key={skill.name}
                    isOn={kit.skills.includes(skill.name)}
                    title={skill.description}
                    onClick={() => update({ skills: toggle(kit.skills, skill.name) })}
                  >
                    {skill.name}
                  </Chip>
                ))}
              </div>
            </div>
          ))
        ) : (
          <span className="text-[#666]">Leyendo tus skills…</span>
        )}
      </Block>

      <Block title="Comandos">
        <div className="flex flex-wrap gap-1">
          {(catalog.value?.comandos ?? []).map((command) => (
            <Chip
              key={command.name}
              isOn={kit.comandos.includes(command.name)}
              title={command.description}
              onClick={() => update({ comandos: toggle(kit.comandos, command.name) })}
            >
              /{command.name}
            </Chip>
          ))}
        </div>
      </Block>

      <Block title="Agente" hint="Si eliges uno, la sesión le delega el trabajo.">
        <div className="flex flex-wrap gap-1">
          <Chip isOn={!kit.agente} onClick={() => update({ agente: "" })}>
            Ninguno
          </Chip>
          {(catalog.value?.agentes ?? []).map((agent) => (
            <Chip
              key={agent.name}
              isOn={kit.agente === agent.name}
              title={agent.description}
              onClick={() => update({ agente: agent.name })}
            >
              {agent.name}
            </Chip>
          ))}
        </div>
      </Block>

      <Block title="Íconos">
        <input
          key={`iconos-${kit.id}`}
          defaultValue={kit.iconos}
          placeholder="Iconsax (set `iconsax`, estilo `outline-rounded`)"
          onBlur={(event) => {
            if (event.currentTarget.value !== kit.iconos)
              update({ iconos: event.currentTarget.value });
          }}
          className="box-border w-full h-7 px-2 rounded bg-[#141414] text-[11px] text-white outline-none focus:border-[#8e61e3]"
          style={{ border: "1px solid #222" }}
        />
      </Block>

      <Block title="Indicaciones" hint="Cómo quieres que lo haga; va tal cual en el pedido.">
        <textarea
          key={`prompt-${kit.id}`}
          defaultValue={kit.prompt}
          rows={3}
          placeholder="Ej.: tokens semánticos, cards rounded-3xl, botones de lib/botones.ts…"
          onBlur={(event) => {
            if (event.currentTarget.value !== kit.prompt)
              update({ prompt: event.currentTarget.value });
          }}
          className="box-border w-full p-2 rounded bg-[#141414] text-[11px] leading-4 text-white resize-none outline-none focus:border-[#8e61e3]"
          style={{ border: "1px solid #222" }}
        />
      </Block>
    </div>
  );
};
