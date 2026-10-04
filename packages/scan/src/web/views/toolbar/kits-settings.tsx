import type { ComponentChildren } from "preact";
import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { cn } from "~web/utils/helpers";
import {
  createKit,
  deleteKit,
  fetchProjectSkills,
  saveProjectSkills,
  fetchKitCatalog,
  fetchKitPreview,
  type KitCatalog,
  type KitScreen,
  type KitMode,
  type LensKit,
  loadKits,
  saveKit,
  searchKitScreens,
  setKitMode,
  signalKitMode,
  signalKits,
  signalKitsError,
  signalKitsSavedAt,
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

const ScreenThumb = (props: { screen: KitScreen; isPicked: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-pressed={props.isPicked}
    title={`${props.screen.app} · ${props.screen.titulo}${props.isPicked ? " (quitar)" : ""}`}
    onClick={props.onClick}
    className="relative w-[62px] h-[110px] shrink-0 overflow-hidden rounded bg-[#141414]"
    style={{ border: `2px solid ${props.isPicked ? "#8e61e3" : "#222"}` }}
  >
    <img
      src={buildLensApiUrl(props.screen.miniatura)}
      alt=""
      loading="lazy"
      className="w-full h-full object-cover object-top"
    />
    {props.isPicked && (
      <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#8e61e3] text-[9px] leading-[14px] text-white">
        ✓
      </span>
    )}
  </button>
);

// The exact text a session gets for a request sent with this kit, rendered by the presence hook itself.
const KitPromptPreview = (props: { kitId: string }) => {
  const isOpen = useSignal(false);
  const preview = useSignal<string | null>(null);
  const savedAt = signalKitsSavedAt.value;

  useEffect(() => {
    if (!isOpen.value) return;
    preview.value = null;
    fetchKitPreview(props.kitId).then(
      (text) => {
        preview.value = text;
      },
      (error: unknown) => {
        preview.value = error instanceof Error ? error.message : "No se pudo armar la vista previa";
      },
    );
  }, [isOpen.value, props.kitId, savedAt]);

  return (
    <Block
      title="Así le llega a la sesión"
      hint="El texto exacto que recibe un pedido enviado con este kit."
    >
      <div>
        <Chip
          isOn={isOpen.value}
          onClick={() => {
            isOpen.value = !isOpen.value;
          }}
        >
          {isOpen.value ? "Ocultar" : "Ver el prompt"}
        </Chip>
      </div>
      {isOpen.value && (
        <pre
          className="m-0 max-h-[260px] overflow-auto p-2 rounded bg-[#050505] text-[10.5px] leading-[15px] text-[#cfcfcf] whitespace-pre-wrap break-words"
          style={{ border: "1px solid #1e1e1e" }}
        >
          {preview.value ?? "Armando…"}
        </pre>
      )}
    </Block>
  );
};

const toggle = (list: Array<string>, item: string) =>
  list.includes(item) ? list.filter((listItem) => listItem !== item) : [...list, item];

// Kits: per kind of request, which skills, commands, agent, icons and base prompt go to the session with it.
export const KitsSettings = () => {
  const catalog = useSignal<KitCatalog | null>(null);
  const selectedKitId = useSignal<string | null>(null);
  const screenQuery = useSignal("");
  const screenResults = useSignal<Array<KitScreen>>([]);
  const screenSearchState = useSignal<"idle" | "searching" | string>("idle");
  const newKitName = useSignal<string | null>(null);
  const confirmingDelete = useSignal<string | null>(null);
  const projectSkills = useSignal<Array<string>>([]);
  const projectOrigin = window.location.origin;

  const searchScreens = () => {
    const query = screenQuery.value.trim();
    if (!query) return;
    screenSearchState.value = "searching";
    searchKitScreens(query).then(
      (screens) => {
        screenResults.value = screens;
        screenSearchState.value = screens.length ? "idle" : "Sin resultados";
      },
      (error: unknown) => {
        screenSearchState.value = error instanceof Error ? error.message : "No se pudo buscar";
      },
    );
  };

  useEffect(() => {
    fetchProjectSkills(projectOrigin).then(
      (result) => {
        projectSkills.value = result.skills;
      },
      () => {},
    );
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

      <Block title="Kit" hint="Crea uno por tipo de pedido que repites; el nombre y lo de abajo se guardan solos.">
        <div className="flex flex-wrap gap-1">
          {kits.map((candidate) => (
            <Chip
              key={candidate.id}
              isOn={candidate.id === kit.id}
              onClick={() => {
                selectedKitId.value = candidate.id;
                confirmingDelete.value = null;
              }}
            >
              {candidate.nombre}
            </Chip>
          ))}
          <Chip isOn={newKitName.value !== null} title="Crear un kit nuevo" onClick={() => (newKitName.value = newKitName.value === null ? "" : null)}>
            + Nuevo
          </Chip>
        </div>
        {newKitName.value !== null && (
          <form
            className="flex gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              const name = (newKitName.value ?? "").trim();
              if (!name) return;
              createKit(name).then(
                (created) => {
                  selectedKitId.value = created.id;
                  newKitName.value = null;
                },
                () => {},
              );
            }}
          >
            <input
              autoFocus
              value={newKitName.value}
              onInput={(event) => (newKitName.value = event.currentTarget.value)}
              placeholder="Nombre del kit: Empty state, Copy, Migración…"
              className="flex-1 min-w-0 h-6 px-2 rounded bg-[#141414] text-white placeholder:text-[#555] outline-none"
              style={{ border: "1px solid #2a2a2a" }}
            />
            <button type="submit" className="h-6 px-2 rounded bg-[#8e61e3] text-white">Crear</button>
          </form>
        )}
        <div className="flex gap-1 items-center">
          <input
            key={kit.id}
            defaultValue={kit.nombre}
            aria-label="Nombre del kit"
            onBlur={(event) => {
              const name = event.currentTarget.value.trim();
              if (name && name !== kit.nombre) update({ nombre: name });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="flex-1 min-w-0 h-6 px-2 rounded bg-[#141414] text-white outline-none"
            style={{ border: "1px solid #2a2a2a" }}
          />
          <button
            type="button"
            onClick={() => {
              if (confirmingDelete.value !== kit.id) {
                confirmingDelete.value = kit.id;
                return;
              }
              confirmingDelete.value = null;
              selectedKitId.value = null;
              void deleteKit(kit.id);
            }}
            className={cn("h-6 px-2 rounded transition-colors", confirmingDelete.value === kit.id ? "bg-[#ef4444]/20 text-[#fca5a5]" : "text-[#888] hover:text-white hover:bg-[#1e1e1e]")}
            style={{ border: "1px solid #2a2a2a" }}
          >
            {confirmingDelete.value === kit.id ? "¿Borrar? Sí" : "Borrar"}
          </button>
        </div>
      </Block>

      <Block
        title="Skills de este proyecto"
        hint={`Se suman a todos los pedidos que salen de ${projectOrigin}, sea cual sea el kit.`}
      >
        {catalog.value ? (
          <div className="flex flex-wrap gap-1">
            {(catalog.value.skills ?? []).map((skill) => (
              <Chip
                key={skill.name}
                isOn={projectSkills.value.includes(skill.name)}
                title={skill.description}
                onClick={() => {
                  projectSkills.value = toggle(projectSkills.value, skill.name);
                  void saveProjectSkills(projectOrigin, projectSkills.value);
                }}
              >
                {skill.name}
              </Chip>
            ))}
          </div>
        ) : (
          <span className="text-[#666]">Leyendo tus skills…</span>
        )}
      </Block>

      <KitPromptPreview kitId={kit.id} />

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

      <Block
        title="Pantallas de referencia"
        hint="De mobbin-clone-pro; van con el pedido para que la sesión se inspire en ellas."
      >
        <div className="flex flex-wrap gap-1">
          <Chip isOn={kit.pantallasAuto} onClick={() => update({ pantallasAuto: true })}>
            Que la sesión las busque sola
          </Chip>
          <Chip isOn={!kit.pantallasAuto} onClick={() => update({ pantallasAuto: false })}>
            Solo las que elija
          </Chip>
        </div>
        {kit.pantallasAuto && (
          <span className="text-[10.5px] leading-4 text-[#888]">
            Busca 2 a 4 según cada pedido. Las que elijas abajo van además de esas.
          </span>
        )}
        {kit.pantallas.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {kit.pantallas.map((screen) => (
              <ScreenThumb
                key={screen.id}
                screen={screen}
                isPicked
                onClick={() =>
                  update({ pantallas: kit.pantallas.filter((picked) => picked.id !== screen.id) })
                }
              />
            ))}
          </div>
        )}
        <div className="flex gap-1">
          <input
            value={screenQuery.value}
            placeholder="Buscar: empty state, checkout, onboarding…"
            onInput={(event) => {
              screenQuery.value = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") searchScreens();
            }}
            className="box-border flex-1 min-w-0 h-7 px-2 rounded bg-[#141414] text-[11px] text-white outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
          <Chip isOn={false} onClick={searchScreens}>
            {screenSearchState.value === "searching" ? "Buscando…" : "Buscar"}
          </Chip>
        </div>
        {screenSearchState.value !== "idle" && screenSearchState.value !== "searching" && (
          <span className="text-[10.5px] text-[#888]">{screenSearchState.value}</span>
        )}
        {screenResults.value.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {screenResults.value.map((screen) => {
              const isPicked = kit.pantallas.some((picked) => picked.id === screen.id);
              return (
                <ScreenThumb
                  key={screen.id}
                  screen={screen}
                  isPicked={isPicked}
                  onClick={() =>
                    update({
                      pantallas: isPicked
                        ? kit.pantallas.filter((picked) => picked.id !== screen.id)
                        : [...kit.pantallas, screen],
                    })
                  }
                />
              );
            })}
          </div>
        )}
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
