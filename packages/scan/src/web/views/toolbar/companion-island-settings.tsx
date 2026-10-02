import type { ComponentChildren } from "preact";
import {
  type IslandMode,
  setCompanionSound,
  setIslandMode,
  setWaterReminder,
  signalCompanionSound,
  signalIslandMode,
  signalWaterReminder,
  type WaterReminderMinutes,
} from "~web/utils/companion-settings";
import { cn } from "~web/utils/helpers";
import {
  setPerformanceAlarmEnabled,
  signalPerformanceAlarmEnabled,
} from "~web/utils/performance-alarm";

const ISLAND_MODES: Array<{ value: IslandMode; label: string }> = [
  { value: "always", label: "Siempre" },
  { value: "requests", label: "Con pedidos" },
  { value: "never", label: "Nunca" },
];

const WATER_OPTIONS: Array<{ value: WaterReminderMinutes; label: string }> = [
  { value: 0, label: "Apagado" },
  { value: 30, label: "30 min" },
  { value: 60, label: "1 hora" },
];

const Chip = (props: { isOn: boolean; onClick: () => void; children: ComponentChildren }) => (
  <button
    type="button"
    aria-pressed={props.isOn}
    onClick={(event) => {
      event.stopPropagation();
      props.onClick();
    }}
    className={cn(
      "inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[12px] whitespace-nowrap transition-colors active:scale-95",
      props.isOn ? "bg-white text-black" : "bg-white/[0.09] text-[#C9CCD1] hover:bg-white/[0.16]",
    )}
  >
    {props.children}
  </button>
);

const SettingLine = (props: { label: string; children: ComponentChildren }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="w-[86px] shrink-0 text-[12.5px] text-[#9398A1]">{props.label}</span>
    <div className="flex flex-wrap items-center gap-1.5">{props.children}</div>
  </div>
);

// The island's own settings, so the usual ones are a click away without opening the lens menu.
export const IslandSettingsPanel = () => {
  const sound = signalCompanionSound.value;
  return (
    <div className="flex flex-col gap-2">
      <SettingLine label="Isla">
        {ISLAND_MODES.map((islandMode) => (
          <Chip
            key={islandMode.value}
            isOn={signalIslandMode.value === islandMode.value}
            onClick={() => setIslandMode(islandMode.value)}
          >
            {islandMode.label}
          </Chip>
        ))}
      </SettingLine>
      <SettingLine label="Tomar agua">
        {WATER_OPTIONS.map((waterOption) => (
          <Chip
            key={waterOption.value}
            isOn={signalWaterReminder.value === waterOption.value}
            onClick={() => setWaterReminder(waterOption.value)}
          >
            {waterOption.label}
          </Chip>
        ))}
      </SettingLine>
      <SettingLine label="Avisos">
        <Chip
          isOn={sound.isEnabled}
          onClick={() => setCompanionSound({ ...sound, isEnabled: !sound.isEnabled })}
        >
          Sonido del personaje
        </Chip>
        <Chip
          isOn={signalPerformanceAlarmEnabled.value}
          onClick={() => setPerformanceAlarmEnabled(!signalPerformanceAlarmEnabled.peek())}
        >
          Render lento
        </Chip>
      </SettingLine>
    </div>
  );
};
