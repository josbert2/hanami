import { Icon } from "~web/components/icon";
import { placePopupMenu, type PopupMenuPosition } from "~web/utils/place-popup-menu";
import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
  RECORDING_MICROPHONE_KEY,
  RECORDING_TIMER_TICK_MS,
} from "~web/constants";
import { readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import {
  createWorkspace,
  fetchWorkspaces,
  setActiveWorkspace,
  signalActiveWorkspace,
} from "~web/utils/recording-workspaces";
import {
  type RecordingSource,
  signalScreenRecording,
  startScreenRecording,
  stopScreenRecording,
} from "~web/utils/screen-recording";

const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;

const formatElapsed = (elapsedMs: number) => {
  const totalSeconds = Math.floor(elapsedMs / MILLISECONDS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

export const RecordingTimer = ({ startedAt }: { startedAt: number }) => {
  const now = useSignal(Date.now());
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      now.value = Date.now();
    }, RECORDING_TIMER_TICK_MS);
    return () => window.clearInterval(intervalId);
  }, []);
  return <span className="tabular-nums text-[11px]">{formatElapsed(now.value - startedAt)}</span>;
};

interface SourceOption {
  value: RecordingSource;
  label: string;
  description: string;
  icon: string;
  shortcut: string;
}

// «Esta pestaña» is the main action (lime, like «Dibujar encima» in the capture menu).
const SOURCE_OPTIONS: Array<SourceOption> = [
  { value: "esta", label: "Esta pestaña", description: "Con pasos y zoom en los clics", icon: "icon-record", shortcut: "T" },
  {
    value: "otra",
    label: "Otra pestaña o ventana",
    description: "Pestaña, ventana o pantalla",
    icon: "icon-monitor",
    shortcut: "O",
  },
];

const MENU_GAP_PX = 8;
const MENU_WIDTH_PX = 300;

// `isCompact` is the island's round button; the toolbar keeps the full-height one.
export const RecordButton = (props: { isCompact?: boolean }) => {
  const isMenuOpen = useSignal(false);
  const isMicrophoneOn = useSignal(readLocalStorage<boolean>(RECORDING_MICROPHONE_KEY) ?? false);
  const workspaces = useSignal<Array<string>>([]);
  const newWorkspaceName = useSignal<string | null>(null);
  const workspaceError = useSignal<string | null>(null);
  const menuPosition = useSignal<PopupMenuPosition | null>(null);
  const refContainer = useRef<HTMLDivElement>(null);
  const refMenu = useRef<HTMLDivElement>(null);
  const recordingState = signalScreenRecording.value;
  const isRecording = recordingState.status === "recording";

  useEffect(() => {
    if (!isMenuOpen.value) return;
    fetchWorkspaces().then(
      (workspaceNames) => {
        workspaces.value = workspaceNames;
      },
      () => {
        workspaces.value = [];
      },
    );
  }, [isMenuOpen.value]);

  const saveNewWorkspace = () => {
    const workspaceName = (newWorkspaceName.value ?? "").trim();
    if (!workspaceName) {
      newWorkspaceName.value = null;
      return;
    }
    createWorkspace(workspaceName).then(
      (workspaceNames) => {
        workspaces.value = workspaceNames;
        newWorkspaceName.value = null;
        workspaceError.value = null;
      },
      (error: unknown) => {
        workspaceError.value = error instanceof Error ? error.message : "No se pudo crear";
      },
    );
  };

  useEffect(() => {
    if (!isMenuOpen.value) return;
    const handlePointerDown = (event: PointerEvent) => {
      const eventPath = event.composedPath();
      const isInside = [refContainer.current, refMenu.current].some(
        (insideElement) => insideElement && eventPath.includes(insideElement),
      );
      if (!isInside) isMenuOpen.value = false;
    };
    // With the menu open (and not typing a new workspace), T and O start each recording and Escape closes it.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || newWorkspaceName.value !== null) return;
      if (event.key === "Escape") {
        isMenuOpen.value = false;
        return;
      }
      const option = SOURCE_OPTIONS.find((sourceOption) => sourceOption.shortcut === event.key.toUpperCase());
      if (!option) return;
      event.preventDefault();
      event.stopPropagation();
      startRecording(option);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isMenuOpen.value]);

  const startRecording = (sourceOption: SourceOption) => {
    isMenuOpen.value = false;
    void startScreenRecording(sourceOption.value, isMicrophoneOn.value);
  };

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  return (
    <div ref={refContainer} className="h-full flex items-center justify-center">
      <button
        type="button"
        id={props.isCompact ? undefined : "react-scan-record"}
        title={isRecording ? "Terminar la grabación" : "Grabar pantalla para Claude"}
        aria-haspopup={isRecording ? undefined : "menu"}
        aria-expanded={isRecording ? undefined : isMenuOpen.value}
        onClick={(event) => {
          if (isRecording) {
            stopScreenRecording();
            return;
          }
          const buttonRect = event.currentTarget.getBoundingClientRect();
          menuPosition.value = placePopupMenu(buttonRect, MENU_GAP_PX, MENU_WIDTH_PX);
          isMenuOpen.value = !isMenuOpen.value;
        }}
        className={
          props.isCompact
            ? "flex items-center justify-center gap-1.5 h-7 min-w-7 px-1.5 rounded-full hover:bg-white/10"
            : "button flex items-center justify-center gap-1.5 h-full pl-2.5 pr-2.5"
        }
        style={{ color: isRecording ? "#f87171" : isMenuOpen.value ? "#8e61e3" : "#999" }}
      >
        {isRecording ? (
          <>
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#f87171]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#f87171] animate-pulse" />
            <span className="text-[11px] text-white">
              Grabando{signalActiveWorkspace.value ? ` · ${signalActiveWorkspace.value}` : ""}
            </span>
            <RecordingTimer startedAt={recordingState.startedAt} />
          </>
        ) : (
          <Icon name="icon-record" size={16} />
        )}
      </button>
      {isMenuOpen.value &&
        !isRecording &&
        menuPosition.value &&
        shadowRoot &&
        createPortal(
          <div
            ref={refMenu}
            role="menu"
            className="fixed flex flex-col gap-1.5 p-2 rounded-3xl bg-[#121212] text-[#f5f5f4] shadow-2xl"
            style={{
              left: `${menuPosition.value.left}px`,
              top: menuPosition.value.top,
              bottom: menuPosition.value.bottom,
              width: MENU_WIDTH_PX,
              transform: "translateX(-50%)",
              zIndex: OUTPUT_PREVIEW_Z_INDEX,
              border: "1px solid rgba(255,255,255,0.08)",
              fontFamily: "Inter, system-ui, sans-serif",
            }}
          >
            <div className="flex flex-col gap-1.5 px-1 pt-1 pb-0.5">
              <span className="px-1 text-[11px] font-medium text-[#f5f5f4]/55">Espacio de trabajo</span>
              {newWorkspaceName.value === null ? (
                <div className="flex gap-1.5">
                  <label className="flex flex-1 min-w-0 items-center gap-2 h-9 pl-3 pr-2 rounded-2xl bg-[#1c1c1c] text-[#f5f5f4]/55 hover:bg-[#262626]">
                    <Icon name="icon-folder-2" size={16} />
                    <select
                      value={signalActiveWorkspace.value}
                      onChange={(event) => setActiveWorkspace(event.currentTarget.value)}
                      className="flex-1 min-w-0 h-full bg-transparent text-[13px] text-[#f5f5f4] outline-none cursor-pointer"
                    >
                      <option value="">Sin espacio</option>
                      {Array.from(new Set([...workspaces.value, signalActiveWorkspace.value].filter(Boolean))).map(
                        (workspaceName) => (
                          <option key={workspaceName} value={workspaceName}>
                            {workspaceName}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <button
                    type="button"
                    title="Nuevo espacio"
                    aria-label="Nuevo espacio"
                    onClick={() => {
                      newWorkspaceName.value = "";
                    }}
                    className="flex items-center justify-center w-9 h-9 shrink-0 rounded-2xl bg-[#1c1c1c] text-[#f5f5f4]/55 hover:bg-[#262626] hover:text-[#f5f5f4]"
                  >
                    <Icon name="icon-add" size={18} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={newWorkspaceName.value}
                    onInput={(event) => {
                      newWorkspaceName.value = event.currentTarget.value;
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") saveNewWorkspace();
                      if (event.key === "Escape") {
                        event.stopPropagation();
                        newWorkspaceName.value = null;
                      }
                    }}
                    placeholder="Meta review"
                    className="box-border flex-1 min-w-0 h-9 px-3 rounded-2xl bg-[#1c1c1c] text-[13px] text-[#f5f5f4] placeholder:text-[#f5f5f4]/35 outline-none border border-transparent focus:border-[#d4f36b]/60"
                  />
                  <button
                    type="button"
                    onClick={saveNewWorkspace}
                    className="h-9 px-3.5 shrink-0 rounded-2xl bg-[#d4f36b] text-[#1a1f05] text-[13px] font-semibold hover:bg-[#ddf683]"
                  >
                    Crear
                  </button>
                </div>
              )}
              {workspaceError.value && <span className="px-1 text-[11px] text-[#f87171]">{workspaceError.value}</span>}
            </div>
            {SOURCE_OPTIONS.map((sourceOption, index) => (
              <button
                key={sourceOption.value}
                type="button"
                role="menuitem"
                onClick={() => startRecording(sourceOption)}
                className={
                  index === 0
                    ? "flex items-center gap-2.5 min-h-11 px-3.5 py-2 rounded-2xl bg-[#d4f36b] text-[#1a1f05] text-left hover:bg-[#ddf683]"
                    : "group flex items-center gap-2.5 min-h-11 px-3.5 py-2 rounded-2xl bg-[#1c1c1c] text-left hover:bg-[#262626]"
                }
              >
                <span className={index === 0 ? "" : "text-[#f5f5f4]/55 group-hover:text-[#f5f5f4]"}>
                  <Icon name={sourceOption.icon} size={18} />
                </span>
                <span className="flex flex-col gap-0.5 min-w-0">
                  <span className={index === 0 ? "text-[14px] font-semibold" : "text-[13px] font-medium"}>
                    {sourceOption.label}
                  </span>
                  <span className={index === 0 ? "text-[11px] text-[#1a1f05]/65" : "text-[11px] text-[#f5f5f4]/55"}>
                    {sourceOption.description}
                  </span>
                </span>
                <kbd
                  className={
                    index === 0
                      ? "ml-auto px-1.5 rounded-md border border-[#1a1f05]/20 text-[11px] font-medium font-sans"
                      : "ml-auto px-1.5 rounded-md border border-white/10 text-[11px] font-medium font-sans text-[#f5f5f4]/55"
                  }
                >
                  {sourceOption.shortcut}
                </kbd>
              </button>
            ))}
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={isMicrophoneOn.value}
              onClick={() => {
                isMicrophoneOn.value = !isMicrophoneOn.value;
                saveLocalStorage(RECORDING_MICROPHONE_KEY, isMicrophoneOn.value);
              }}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl text-left hover:bg-[#1c1c1c]"
            >
              <span style={{ color: isMicrophoneOn.value ? "#d4f36b" : "rgba(245,245,244,0.55)" }}>
                <Icon name="icon-microphone-2" size={18} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[13px] font-medium">Micrófono</span>
                <span className="text-[11px] text-[#f5f5f4]/55">
                  {isMicrophoneOn.value ? "Graba tu voz y queda en el MP4" : "Sin audio"}
                </span>
              </span>
              <span
                className="ml-auto flex items-center w-8 h-5 shrink-0 rounded-full transition-colors"
                style={{ background: isMicrophoneOn.value ? "#d4f36b" : "#333", padding: "2px" }}
              >
                <span
                  className="w-4 h-4 rounded-full transition-transform"
                  style={{
                    background: isMicrophoneOn.value ? "#1a1f05" : "#f5f5f4",
                    transform: isMicrophoneOn.value ? "translateX(12px)" : "none",
                  }}
                />
              </span>
            </button>
          </div>,
          shadowRoot,
        )}
    </div>
  );
};
