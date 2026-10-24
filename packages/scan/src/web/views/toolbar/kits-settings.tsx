import type { ComponentChildren } from "preact";
import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { cn } from "~web/utils/helpers";
import { SettingStack, SettingsGroup, SettingsNotice } from "./agentation-settings";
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
    className="ws-chip"
  >
    {props.children}
  </button>
);

const Block = (props: { title: string; hint?: string; children: ComponentChildren }) => (
  <SettingStack title={props.title} hint={props.hint}>
    <div className="flex flex-col gap-1.5">{props.children}</div>
  </SettingStack>
);

const ScreenThumb = (props: { screen: KitScreen; isPicked: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-pressed={props.isPicked}
    title={`${props.screen.app} · ${props.screen.titulo}${props.isPicked ? " (quitar)" : ""}`}
    onClick={props.onClick}
    className="ws-thumb"
  >
    <img
      src={buildLensApiUrl(props.screen.miniatura)}
      alt=""
      loading="lazy"
      className="w-full h-full object-cover object-top"
    />
    {props.isPicked && (
      <i>✓</i>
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
        <pre className="ws-pre">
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
      <div>
        <SettingsNotice title="No se pudieron leer tus kits">{signalKitsError.value}</SettingsNotice>
      </div>
    );
  }
  const kit = kits.find((candidate) => candidate.id === selectedKitId.value) ?? kits[0];
  if (!kit) {
    return (
      <div aria-busy="true">
        <div className="ws-grp-t lens-shimmer-text">Cargando kits…</div>
        <div className="ws-card">
          <div className="ws-stack">
            <span className="ws-sk" style={{ width: "40%" }} />
            <span className="ws-sk" style={{ width: "75%" }} />
            <div className="ws-chips">
              <span className="ws-sk is-btn" style={{ width: 84 }} />
              <span className="ws-sk is-btn" style={{ width: 70 }} />
              <span className="ws-sk is-btn" style={{ width: 96 }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const update = (changes: Partial<LensKit>) => void saveKit({ ...kit, ...changes });
  const skillsByCategory = new Map<string, NonNullable<KitCatalog["skills"]>>();
  for (const skill of catalog.value?.skills ?? []) {
    const category = skill.category ?? "Otras";
    skillsByCategory.set(category, [...(skillsByCategory.get(category) ?? []), skill]);
  }

  return (
    <div>
      <SettingsGroup title="General">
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
      </SettingsGroup>

      <SettingsGroup title="Kit">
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
              className="ws-input flex-1"
            />
            <button type="submit" className="ws-chip is-pri">Crear</button>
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
            className="ws-input flex-1"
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
            className={cn("ws-chip", confirmingDelete.value === kit.id && "is-danger")}
          >
            {confirmingDelete.value === kit.id ? "¿Borrar? Sí" : "Borrar"}
          </button>
        </div>
      </Block>
      </SettingsGroup>

      <SettingsGroup title="Este proyecto">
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
          <span className="ws-hint lens-shimmer-text">Leyendo tus skills…</span>
        )}
      </Block>
      </SettingsGroup>

      <SettingsGroup title="Contenido del kit">
      <KitPromptPreview kitId={kit.id} />

      <Block title="Skills" hint="Se cargan con la herramienta Skill antes de empezar.">
        {catalog.value ? (
          [...skillsByCategory].map(([category, skills]) => (
            <div key={category} className="flex flex-col gap-1">
              <span className="ws-sub">{category}</span>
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
          <span className="ws-hint lens-shimmer-text">Leyendo tus skills…</span>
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
          <span className="ws-hint">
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
            className="ws-input flex-1"
          />
          <Chip isOn={false} onClick={searchScreens}>
            {screenSearchState.value === "searching" ? "Buscando…" : "Buscar"}
          </Chip>
        </div>
        {screenSearchState.value !== "idle" && screenSearchState.value !== "searching" && (
          <span className="ws-hint">{screenSearchState.value}</span>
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
          className="ws-input"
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
          className="ws-input"
        />
      </Block>
      </SettingsGroup>
    </div>
  );
};
