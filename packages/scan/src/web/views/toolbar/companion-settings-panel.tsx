import { COMPANION_EMOTE_DELAY_MS } from "~web/constants";
import {
  type CompanionCharacter,
  type IslandMode,
  previewCompanionState,
  setCompanionCharacter,
  setCompanionSound,
  setBottomBarShown,
  setCompanionShown,
  setIslandMode,
  setIslandNotice,
  type IslandNotice,
  setWaterReminder,
  signalWaterReminder,
  type WaterReminderMinutes,
  simulateIslandView,
  signalCompanionCharacter,
  signalCompanionSound,
  signalIsBottomBarShown,
  signalIsCompanionShown,
  signalIslandMode,
  signalIslandNotice,
} from "~web/utils/companion-settings";
import { signalLocalCompanion, triggerCompanionEmote } from "~web/utils/local-companion";
import { AgentAvatarsSettings } from "./agent-avatars-settings";
import { SettingRow, SettingStack, SettingsGroup, Switch } from "./agentation-settings";

const ISLAND_MODES: Array<{ id: IslandMode; label: string }> = [
  { id: "always", label: "Siempre" },
  { id: "requests", label: "Con pedidos" },
  { id: "never", label: "Nunca" },
];

const IRIS_STATES = ["idle", "working", "waiting", "queued", "done"];

const STATE_LABELS: Record<string, string> = {
  idle: "Reposo",
  working: "Trabajando",
  thinking: "Pensando",
  searching: "Buscando",
  approval: "Pide permiso",
  question: "Pregunta",
  waiting: "Pregunta",
  queued: "En cola",
  error: "Error",
  finished: "Terminó",
  done: "Terminó",
  ratelimit: "Sin cupo",
  sleeping: "Durmiendo",
  dizzy: "Mareado",
};

const SIMULATIONS: Array<{ view: string; label: string }> = [
  { view: "offer", label: "Anotación nueva" },
  { view: "water", label: "Tomar agua" },
  { view: "overview", label: "Trabajando" },
  { view: "question", label: "Te pregunta" },
  { view: "finished", label: "Terminó" },
  { view: "mockup", label: "Mockup listo" },
  { view: "error", label: "Error" },
  { view: "empty", label: "Nada corriendo" },
  { view: "searching", label: "Pedido enviado" },
  { view: "confused", label: "Mareado" },
];

const ISLAND_NOTICES: Array<{ id: IslandNotice; label: string }> = [
  { id: "full", label: "Completo" },
  { id: "compact", label: "Compacto" },
];

const WATER_OPTIONS: Array<{ minutes: WaterReminderMinutes; label: string }> = [
  { minutes: 0, label: "Apagado" },
  { minutes: 30, label: "Cada 30 min" },
  { minutes: 60, label: "Cada 1 hora" },
];

const EMOTES: Array<{ id: string; label: string }> = [
  { id: "love", label: "Cariño" },
  { id: "happy", label: "Feliz" },
  { id: "proud", label: "Orgullo" },
  { id: "wink", label: "Guiño" },
  { id: "surprised", label: "Sorpresa" },
  { id: "yawn", label: "Bostezo" },
  { id: "annoyed", label: "Molesto" },
];

const ChoiceButton = ({
  isSelected,
  isDisabled,
  label,
  onSelect,
}: {
  isSelected: boolean;
  isDisabled?: boolean;
  label: string;
  onSelect: () => void;
}) => (
  <button
    type="button"
    aria-pressed={isSelected}
    disabled={isDisabled}
    onClick={onSelect}
    className="ws-chip"
  >
    {label}
  </button>
);

// One choice among a few (segmented control) or a row of actions (chips).
const Section = ({
  title,
  hint,
  isSegmented,
  children,
}: {
  title: string;
  hint?: string;
  isSegmented?: boolean;
  children: preact.ComponentChildren;
}) => (
  <SettingStack title={title} hint={hint}>
    <div className={isSegmented ? "ws-seg" : "ws-chips"}>{children}</div>
  </SettingStack>
);

export const CompanionSettingsPanel = () => {
  const localCompanion = signalLocalCompanion.value;
  const character = signalCompanionCharacter.value;
  const isLocalActive = character === "local" && localCompanion !== null;
  const stateNames = isLocalActive ? localCompanion.stateNames : IRIS_STATES;
  const sound = signalCompanionSound.value;

  const selectCharacter = (nextCharacter: CompanionCharacter) =>
    setCompanionCharacter(nextCharacter);

  // An emote needs the character on screen, so a hidden island shows up for the preview first.
  const playEmote = (emote: string) => {
    previewCompanionState("idle");
    window.setTimeout(() => triggerCompanionEmote(emote), COMPANION_EMOTE_DELAY_MS);
  };

  return (
    <div>
      <SettingsGroup title="Dónde aparece">
        <SettingRow
          title="Mostrar el compañero"
          hint="La isla de arriba con el personaje. Prendido, la música también va ahí en vez de la barrita de abajo."
        >
          <Switch
            label="Mostrar el compañero"
            isChecked={signalIsCompanionShown.value}
            onToggle={() => setCompanionShown(!signalIsCompanionShown.peek())}
          />
        </SettingRow>
        <SettingRow
          title="Barra de abajo"
          hint="Con el compañero prendido, la barra del lens se oculta y aparece solo al abrir algo desde la isla."
        >
          <Switch
            label="Mostrar la barra de abajo"
            isChecked={signalIsBottomBarShown.value}
            isDisabled={!signalIsCompanionShown.value}
            onToggle={() => setBottomBarShown(!signalIsBottomBarShown.peek())}
          />
        </SettingRow>
        <Section
          title="Isla"
          hint="Arriba de la página, con lo que Claude hace con tus pedidos. Se arrastra."
          isSegmented
        >
          {ISLAND_MODES.map((islandMode) => (
            <ChoiceButton
              key={islandMode.id}
              label={islandMode.label}
              isSelected={signalIslandMode.value === islandMode.id}
              onSelect={() => setIslandMode(islandMode.id)}
            />
          ))}
        </Section>

        <Section
          title="Avisos"
          hint="Cuando Claude termina, pregunta o falla. Completo abre la isla con el detalle; compacto la deja cerrada y te lo dice la cara del personaje (tócalo para ver el detalle)."
          isSegmented
        >
          {ISLAND_NOTICES.map((notice) => (
            <ChoiceButton
              key={notice.id}
              label={notice.label}
              isSelected={signalIslandNotice.value === notice.id}
              onSelect={() => setIslandNotice(notice.id)}
            />
          ))}
        </Section>
      </SettingsGroup>

      <SettingsGroup title="Recordatorios">
        <SettingStack
          title="Recordatorio de agua"
          hint="La isla se abre y te avisa que tomes agua. No interrumpe si Claude te pregunta algo."
        >
          <div className="flex items-center gap-1.5">
            <div className="ws-seg flex-1">
              {WATER_OPTIONS.map((option) => (
                <ChoiceButton
                  key={option.minutes}
                  label={option.label}
                  isSelected={signalWaterReminder.value === option.minutes}
                  onSelect={() => setWaterReminder(option.minutes)}
                />
              ))}
            </div>
            <ChoiceButton
              label="Probar"
              isSelected={false}
              onSelect={() => simulateIslandView("water")}
            />
          </div>
        </SettingStack>
      </SettingsGroup>

      <SettingsGroup title="Probar">
        <Section title="Simular" hint="Abre la isla en esa vista con datos de ejemplo, 10 segundos.">
          {SIMULATIONS.map((simulation) => (
            <ChoiceButton
              key={simulation.view}
              label={simulation.label}
              isSelected={false}
              onSelect={() => simulateIslandView(simulation.view)}
            />
          ))}
        </Section>
      </SettingsGroup>

      <SettingsGroup title="Agentes">
        <AgentAvatarsSettings />
      </SettingsGroup>

      <SettingsGroup title="Personaje">
        <Section
          title="Personaje"
          hint={
            localCompanion
              ? "El local vive en tu máquina (~/.config/react-scan-lens) y no se sube al repo."
              : "Sin personaje local: guarda uno en ~/.config/react-scan-lens/companion.mjs."
          }
          isSegmented
        >
          <ChoiceButton
            label="Local"
            isSelected={isLocalActive}
            isDisabled={!localCompanion}
            onSelect={() => selectCharacter("local")}
          />
          <ChoiceButton
            label="Iris"
            isSelected={!isLocalActive}
            onSelect={() => selectCharacter("iris")}
          />
        </Section>

        <Section title="Estados" hint="Tócalos para verlos unos segundos en la isla.">
          {stateNames.map((stateName) => (
            <ChoiceButton
              key={stateName}
              label={STATE_LABELS[stateName] ?? stateName}
              isSelected={false}
              onSelect={() => previewCompanionState(stateName)}
            />
          ))}
        </Section>

        {isLocalActive && (
          <Section title="Emotes" hint="Reacciones cortas encima del estado que tenga.">
            {EMOTES.map((emote) => (
              <ChoiceButton
                key={emote.id}
                label={emote.label}
                isSelected={false}
                onSelect={() => playEmote(emote.id)}
              />
            ))}
          </Section>
        )}

        {isLocalActive && localCompanion.sound && (
          <SettingRow title="Sonido" hint="Los sonidos del personaje al cambiar de estado">
            <Switch
              label="Sonido del personaje"
              isChecked={sound.isEnabled}
              onToggle={() => setCompanionSound({ ...sound, isEnabled: !sound.isEnabled })}
            />
          </SettingRow>
        )}
        {isLocalActive && localCompanion.sound && (
          <div className={sound.isEnabled ? "ws-stack" : "ws-stack ws-off"}>
            <div className="ws-vol">
              <span>Volumen</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={sound.volume}
                disabled={!sound.isEnabled}
                aria-label="Volumen del personaje"
                onInput={(event) =>
                  setCompanionSound({ ...sound, volume: Number(event.currentTarget.value) })
                }
                className="ws-range"
                style={{ "--val": `${sound.volume * 100}%` }}
              />
              <span className="ws-num">{Math.round(sound.volume * 100)}%</span>
            </div>
          </div>
        )}
      </SettingsGroup>
    </div>
  );
};
