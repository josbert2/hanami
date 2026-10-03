import { useSignal } from "@preact/signals";
import { signalIsAgentationUnreachable } from "~web/utils/agentation-status";
import { cn } from "~web/utils/helpers";
import { signalKits } from "~web/utils/lens-kits";
import { AgentationSettings, type SettingsTabId } from "./agentation-settings";

// Iconsax outline-rounded (mobbin-clone-pro), drawn with currentColor.
const SECTION_ICON_PATHS: Record<SettingsTabId, Array<string>> = {
  annotation: [
    "M15 22.75H9C3.57 22.75 1.25 20.43 1.25 15V9C1.25 3.57 3.57 1.25 9 1.25H11C11.41 1.25 11.75 1.59 11.75 2C11.75 2.41 11.41 2.75 11 2.75H9C4.39 2.75 2.75 4.39 2.75 9V15C2.75 19.61 4.39 21.25 9 21.25H15C19.61 21.25 21.25 19.61 21.25 15V13C21.25 12.59 21.59 12.25 22 12.25C22.41 12.25 22.75 12.59 22.75 13V15C22.75 20.43 20.43 22.75 15 22.75Z",
    "M8.5 17.69C7.89 17.69 7.33 17.47 6.92 17.07C6.43 16.58 6.22 15.87 6.33 15.12L6.76 12.11C6.84 11.53 7.22 10.78 7.63 10.37L15.51 2.49C17.5 0.5 19.52 0.5 21.51 2.49C22.6 3.58 23.09 4.69 22.99 5.8C22.9 6.7 22.42 7.58 21.51 8.48L13.63 16.36C13.22 16.77 12.47 17.15 11.89 17.23L8.88 17.66C8.75 17.69 8.62 17.69 8.5 17.69ZM16.57 3.55L8.69 11.43C8.5 11.62 8.28 12.06 8.24 12.32L7.81 15.33C7.77 15.62 7.83 15.86 7.98 16.01C8.13 16.16 8.37 16.22 8.66 16.18L11.67 15.75C11.93 15.71 12.38 15.49 12.56 15.3L20.44 7.42C21.09 6.77 21.43 6.19 21.48 5.65C21.54 5 21.2 4.31 20.44 3.54C18.84 1.94 17.74 2.39 16.57 3.55Z",
  ],
  kits: [
    "M12 13.3C11.87 13.3 11.74 13.27 11.62 13.2L2.79 8.09C2.43 7.88 2.31 7.42 2.52 7.06C2.73 6.7 3.18 6.58 3.55 6.79L12 11.68L20.4 6.82C20.76 6.61 21.22 6.74 21.43 7.09C21.64 7.45 21.51 7.91 21.16 8.12L12.39 13.2C12.26 13.26 12.13 13.3 12 13.3Z",
    "M12 22.36C11.59 22.36 11.25 22.02 11.25 21.61V12.54C11.25 12.13 11.59 11.79 12 11.79C12.41 11.79 12.75 12.13 12.75 12.54V21.61C12.75 22.02 12.41 22.36 12 22.36Z",
    "M12 22.75C11.12 22.75 10.25 22.56 9.56 22.18L4.22 19.21C2.77 18.41 1.64 16.48 1.64 14.82V9.17C1.64 7.51 2.77 5.59 4.22 4.78L9.56 1.82C10.93 1.06 13.07 1.06 14.44 1.82L19.78 4.79C21.23 5.59 22.36 7.52 22.36 9.18V14.83C22.36 16.49 21.23 18.41 19.78 19.22L14.44 22.18C13.75 22.56 12.88 22.75 12 22.75ZM12 2.75C11.37 2.75 10.75 2.88 10.29 3.13L4.95 6.1C3.99 6.64 3.14 8.07 3.14 9.18V14.83C3.14 15.93 3.99 17.37 4.95 17.91L10.29 20.88C11.2 21.39 12.8 21.39 13.71 20.88L19.05 17.91C20.01 17.37 20.86 15.94 20.86 14.83V9.18C20.86 8.08 20.01 6.64 19.05 6.1L13.71 3.13C13.25 2.88 12.63 2.75 12 2.75Z",
  ],
  design: [
    "M15.26 14.44C13.79 14.44 12.36 13.87 11.28 12.79C9.68 11.19 9.2 8.81 10.03 6.72L11.12 4C11.68 2.6 13.29 1.85 14.72 2.33C18.02 3.43 20.64 6.05 21.74 9.35C22.22 10.78 21.47 12.4 20.07 12.95L17.35 14.04C16.68 14.31 15.97 14.44 15.26 14.44ZM13.84 3.68C13.28 3.68 12.73 4.02 12.52 4.55L11.43 7.27C10.82 8.81 11.17 10.56 12.35 11.73C13.52 12.9 15.27 13.26 16.81 12.65L19.53 11.56C20.19 11.3 20.56 10.5 20.34 9.82C19.39 6.97 17.12 4.7 14.27 3.75C14.12 3.7 13.98 3.68 13.84 3.68Z",
    "M4.6 21.82C4 21.82 3.39 21.59 2.93 21.13C2.48 20.68 2.24 20.09 2.24 19.46C2.24 18.83 2.49 18.24 2.93 17.79L8.16 12.56C8.37 12.35 8.69 12.28 8.96 12.39C9.24 12.5 9.42 12.76 9.44 13.06C9.45 13.27 9.53 13.46 9.68 13.61L10.44 14.37C10.59 14.52 10.79 14.61 10.99 14.61C11.29 14.62 11.55 14.81 11.66 15.09C11.77 15.37 11.7 15.68 11.49 15.89L6.26 21.12C5.81 21.59 5.21 21.82 4.6 21.82Z",
  ],
  loader: [
    "M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z",
    "M15.89 17.19H13.67C13.37 17.19 13.09 17.01 12.98 16.73C12.86 16.45 12.93 16.13 13.14 15.91L15.35 13.69C16.56 12.42 16.56 10.42 15.34 9.15C14.88 8.67 14.26 8.37 13.59 8.3C13.18 8.26 12.88 7.89 12.92 7.48C12.96 7.07 13.33 6.77 13.74 6.81C14.75 6.92 15.7 7.38 16.41 8.11C18.19 9.97 18.19 12.88 16.41 14.74L15.46 15.69H15.88C16.29 15.69 16.63 16.03 16.63 16.44C16.63 16.85 16.29 17.19 15.88 17.19H15.89Z",
    "M10.33 17.19C10.33 17.19 10.28 17.19 10.25 17.19C9.24 17.08 8.29 16.62 7.58 15.89C5.8 14.03 5.8 11.12 7.58 9.26L8.53 8.31H8.11C7.7 8.31 7.36 7.97 7.36 7.56C7.36 7.15 7.7 6.81 8.11 6.81H10.33C10.63 6.81 10.91 6.99 11.02 7.27C11.14 7.55 11.07 7.87 10.86 8.09L8.65 10.31C7.44 11.58 7.44 13.58 8.66 14.85C9.12 15.33 9.74 15.63 10.41 15.7C10.82 15.74 11.12 16.11 11.08 16.52C11.04 16.91 10.71 17.19 10.33 17.19Z",
  ],
  sounds: [
    "M12.55 20.59C11.76 20.59 10.89 20.31 10.02 19.76L7.1 17.93C6.9 17.81 6.67 17.74 6.44 17.74H5C2.58 17.74 1.25 16.41 1.25 13.99V9.99C1.25 7.57 2.58 6.24 5 6.24H6.43C6.66 6.24 6.89 6.17 7.09 6.05L10.01 4.22C11.47 3.31 12.89 3.14 14.01 3.76C15.13 4.38 15.74 5.67 15.74 7.4V16.57C15.74 18.29 15.12 19.59 14.01 20.21C13.57 20.47 13.07 20.59 12.55 20.59ZM5 7.75C3.42 7.75 2.75 8.42 2.75 10V14C2.75 15.58 3.42 16.25 5 16.25H6.43C6.95 16.25 7.45 16.39 7.89 16.67L10.81 18.5C11.77 19.1 12.68 19.26 13.29 18.92C13.9 18.58 14.25 17.73 14.25 16.6V7.41C14.25 6.27 13.9 5.42 13.29 5.09C12.68 4.75 11.77 4.9 10.81 5.51L7.88 7.33C7.45 7.61 6.94 7.75 6.43 7.75H5Z",
    "M18 16.75C17.84 16.75 17.69 16.7 17.55 16.6C17.22 16.35 17.15 15.88 17.4 15.55C18.97 13.46 18.97 10.54 17.4 8.45C17.15 8.12 17.22 7.65 17.55 7.4C17.88 7.15 18.35 7.22 18.6 7.55C20.56 10.17 20.56 13.83 18.6 16.45C18.45 16.65 18.23 16.75 18 16.75Z",
  ],
  companion: [
    "M15 22.75H9C3.57 22.75 1.25 20.43 1.25 15V9C1.25 3.57 3.57 1.25 9 1.25H15C20.43 1.25 22.75 3.57 22.75 9V15C22.75 20.43 20.43 22.75 15 22.75ZM9 2.75C4.39 2.75 2.75 4.39 2.75 9V15C2.75 19.61 4.39 21.25 9 21.25H15C19.61 21.25 21.25 19.61 21.25 15V9C21.25 4.39 19.61 2.75 15 2.75H9Z",
    "M15.5 10.5C14.26 10.5 13.25 9.49 13.25 8.25C13.25 7.01 14.26 6 15.5 6C16.74 6 17.75 7.01 17.75 8.25C17.75 9.49 16.74 10.5 15.5 10.5ZM8.5 10.5C7.26 10.5 6.25 9.49 6.25 8.25C6.25 7.01 7.26 6 8.5 6C9.74 6 10.75 7.01 10.75 8.25C10.75 9.49 9.74 10.5 8.5 10.5Z",
    "M12 19.45C9.1 19.45 6.75 17.09 6.75 14.2C6.75 13.29 7.49 12.55 8.4 12.55H15.6C16.51 12.55 17.25 13.29 17.25 14.2C17.25 17.09 14.9 19.45 12 19.45ZM8.4 14.05C8.32 14.05 8.25 14.12 8.25 14.2C8.25 16.27 9.93 17.95 12 17.95C14.07 17.95 15.75 16.27 15.75 14.2C15.75 14.12 15.68 14.05 15.6 14.05H8.4Z",
  ],
};

const SECTIONS: Array<{ id: SettingsTabId; label: string }> = [
  { id: "annotation", label: "Anotación" },
  { id: "kits", label: "Kits" },
  { id: "design", label: "Diseño" },
  { id: "loader", label: "Loader" },
  { id: "sounds", label: "Sonidos" },
  { id: "companion", label: "Compañero" },
];

// Room at the top of the sidebar where the island's own character lands (its layout centers it there).
export const SETTINGS_CHARACTER_SLOT_PX = 44;

// The lens's settings inside the island: a sidebar headed by the character and the section's panel beside it.
export const IslandSettingsPanel = () => {
  const section = useSignal<SettingsTabId>("annotation");
  const kitCount = signalKits.value.length;
  return (
    <div className="grid h-full gap-2.5" style={{ gridTemplateColumns: "196px minmax(0, 1fr)" }}>
      <nav
        aria-label="Secciones de ajustes"
        className="flex flex-col gap-1 p-2.5 rounded-[18px] bg-[#1b1c20]"
        style={{ border: "1px solid rgba(255, 255, 255, 0.06)" }}
      >
        <div
          className="flex flex-col justify-center mb-1.5 pb-2.5"
          style={{
            minHeight: SETTINGS_CHARACTER_SLOT_PX,
            paddingLeft: SETTINGS_CHARACTER_SLOT_PX + 8,
            borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
          }}
        >
          <b className="text-[13px] font-semibold text-[#F5F6F8]">Ajustes</b>
          <span className="text-[11.5px] text-[#9398A1]">Cómo trabajo contigo</span>
        </div>
        {SECTIONS.map((settingsSection) => {
          const isOn = section.value === settingsSection.id;
          return (
            <button
              key={settingsSection.id}
              type="button"
              aria-current={isOn ? "page" : undefined}
              onClick={(event) => {
                event.stopPropagation();
                section.value = settingsSection.id;
              }}
              className={cn(
                "flex items-center gap-2.5 h-9 px-2.5 rounded-xl text-[13px] text-left transition-colors",
                isOn
                  ? "bg-white/[0.09] text-white font-medium"
                  : "text-[#C9CCD1] hover:bg-white/[0.05] hover:text-white",
              )}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="shrink-0"
              >
                {SECTION_ICON_PATHS[settingsSection.id].map((path) => (
                  <path key={path} d={path} fill="currentColor" />
                ))}
              </svg>
              {settingsSection.label}
              {settingsSection.id === "kits" && kitCount > 0 && (
                <em className="ml-auto not-italic text-[11.5px] text-[#6b7079] tabular-nums">
                  {kitCount}
                </em>
              )}
            </button>
          );
        })}
      </nav>
      <div
        className="lens-island-settings min-h-0 overflow-y-auto overscroll-contain rounded-[18px] bg-[#1b1c20] text-white"
        style={{ border: "1px solid rgba(255, 255, 255, 0.06)" }}
      >
        <AgentationSettings
          isServerAvailable={!signalIsAgentationUnreachable.value}
          tab={section.value}
        />
      </div>
    </div>
  );
};
