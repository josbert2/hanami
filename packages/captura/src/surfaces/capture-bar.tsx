import { emit } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  AppWindow,
  Camera,
  Globe,
  Mic,
  MicOff,
  Monitor,
  ScanText,
  ScrollText,
  SlidersHorizontal,
  SquareDashed,
  Timer,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/api";
import { HudButton } from "@/components/hud-button";
import { Toggle } from "@/components/toggle";
import { BAR_HEIGHT_PX, BAR_POPOVER_GAP_PX, HISTORY_RETENTION_OPTIONS, QUICK_DISMISS_OPTIONS, TIMER_OPTIONS, WEB_DEVICES } from "@/constants";
import { useSettings } from "@/hooks/use-settings";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import { SegmentedControl } from "@/components/segmented-control";
import type { CaptureMethod, CaptureMode, WebDevice } from "@/types";
import { cn } from "@/utils/cn";

type Popover = "timer" | "options" | null;

const METHODS: Array<{ id: CaptureMethod; label: string; icon: React.ReactNode }> = [
  { id: "display", label: "Pantalla", icon: <Monitor /> },
  { id: "window", label: "Ventana", icon: <AppWindow /> },
  { id: "area", label: "Área", icon: <SquareDashed /> },
];

const MODES: Array<{ id: CaptureMode; label: string; icon: React.ReactNode; isAvailable: boolean }> = [
  { id: "screenshot", label: "Captura", icon: <Camera />, isAvailable: true },
  { id: "record", label: "Grabación", icon: <Video />, isAvailable: true },
  { id: "webpage", label: "Web", icon: <Globe />, isAvailable: true },
];

const Divider = () => <span className="mx-1 h-8 w-px shrink-0 bg-white/10" />;

export const CaptureBar = () => {
  const { settings, updateSettings } = useSettings();
  const [method, setMethod] = useState<CaptureMethod>("area");
  const [hasSelection, setHasSelection] = useState(false);
  const [openPopover, setOpenPopover] = useState<Popover>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void api.getSettings().then((current) => setWebUrl(current.webUrl));
    void api.getSession().then((session) => {
      if (session) setMethod(session.method);
      const currentWindow = getCurrentWindow();
      void currentWindow.show().then(() => currentWindow.setFocus());
    });
  }, []);

  useLayoutEffect(() => {
    const popoverHeight = popoverRef.current?.offsetHeight ?? 0;
    void api.barResize(openPopover ? BAR_HEIGHT_PX + BAR_POPOVER_GAP_PX + popoverHeight : BAR_HEIGHT_PX);
  }, [openPopover]);

  useTauriEvent<CaptureMethod>("session-method", (nextMethod) => {
    setMethod(nextMethod);
    setHasSelection(false);
  });
  useTauriEvent<boolean>("selection-changed", setHasSelection);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (openPopover) setOpenPopover(null);
        else void api.cancelCapture();
      }
      if (event.key === "Enter") void emit("capture-now");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openPopover]);

  const togglePopover = (popover: Popover) => setOpenPopover((current) => (current === popover ? null : popover));
  const chooseMethod = (nextMethod: CaptureMethod) => {
    setMethod(nextMethod);
    void api.setMethod(nextMethod);
  };
  const timerSeconds = settings?.timer ?? 0;
  const mode = settings?.mode ?? "screenshot";
  const isRecordMode = mode === "record";
  const isWebMode = mode === "webpage";
  const [webUrl, setWebUrl] = useState("");
  const [webError, setWebError] = useState<string | null>(null);
  const captureWebpage = () => {
    if (!settings || !webUrl.trim()) {
      setWebError("Escribe la dirección de la página");
      return;
    }
    updateSettings({ webUrl });
    void api.captureWebpage({
      url: webUrl,
      device: settings.webDevice,
      isDark: settings.webDarkMode,
      hidesChatWidgets: settings.webHidesChatWidgets,
      hidesCookieBanners: settings.webHidesCookieBanners,
      isFullPage: settings.webFullPage,
    });
  };
  const canCapture = method === "display" || (method === "area" && hasSelection);
  const toggleCamera = () => {
    const isOn = !settings?.recordCamera;
    updateSettings({ recordCamera: isOn });
    void api.setCameraPreview(isOn);
  };

  return (
    <div className="flex h-full flex-col justify-end">
      {openPopover && settings && (
        <div ref={popoverRef} className="flex justify-end pr-[150px]" style={{ marginBottom: BAR_POPOVER_GAP_PX }}>
          <div className="hud animate-pop-in w-[300px] rounded-xxlarge p-2 text-body">
            {openPopover === "timer" &&
              TIMER_OPTIONS.map((option) => (
                <button
                  key={option.seconds}
                  type="button"
                  onClick={() => {
                    void api.setTimer(option.seconds);
                    setOpenPopover(null);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-medium px-2 py-1.5 hover:bg-white/5",
                    timerSeconds === option.seconds && "text-sky-400",
                  )}
                >
                  {option.label}
                  {timerSeconds === option.seconds && <span>✓</span>}
                </button>
              ))}
            {openPopover === "options" && isWebMode && (
              <div className="flex flex-col gap-0.5">
                <p className="px-2 pt-1 pb-1 text-callout font-semibold text-zinc-400">Página web</p>
                <Toggle label="Página completa" isOn={settings.webFullPage} onChange={(isOn) => updateSettings({ webFullPage: isOn })} />
                <Toggle label="Modo oscuro" isOn={settings.webDarkMode} onChange={(isOn) => updateSettings({ webDarkMode: isOn })} />
                <Toggle label="Ocultar chats de ayuda" isOn={settings.webHidesChatWidgets} onChange={(isOn) => updateSettings({ webHidesChatWidgets: isOn })} />
                <Toggle
                  label="Ocultar avisos de cookies"
                  isOn={settings.webHidesCookieBanners}
                  onChange={(isOn) => updateSettings({ webHidesCookieBanners: isOn })}
                />
              </div>
            )}
            {openPopover === "options" && !isRecordMode && !isWebMode && (
              <div className="flex flex-col gap-0.5">
                <p className="px-2 pt-1 pb-1 text-callout font-semibold text-zinc-400">Al capturar</p>
                <Toggle label="Congelar pantalla" isOn={settings.freezeScreen} onChange={(isOn) => updateSettings({ freezeScreen: isOn })} />
                <Toggle
                  label="Capturar al soltar el mouse"
                  isOn={settings.captureOnMouseRelease}
                  onChange={(isOn) => updateSettings({ captureOnMouseRelease: isOn })}
                />
                <p className="px-2 pt-2 pb-1 text-callout font-semibold text-zinc-400">Después de capturar</p>
                <Toggle label="Copiar al portapapeles" isOn={settings.copyToClipboard} onChange={(isOn) => updateSettings({ copyToClipboard: isOn })} />
                <Toggle label="Mostrar acceso rápido" isOn={settings.showQuickAccess} onChange={(isOn) => updateSettings({ showQuickAccess: isOn })} />
                <Toggle label="Fijar en pantalla" isOn={settings.pinAfterCapture} onChange={(isOn) => updateSettings({ pinAfterCapture: isOn })} />
                <Toggle label="Sonidos" isOn={settings.sounds} onChange={(isOn) => updateSettings({ sounds: isOn })} />
                <label className="flex items-center justify-between gap-3 px-2 py-1.5">
                  <span>Cerrar acceso rápido</span>
                  <select
                    value={settings.quickAccessDismiss}
                    onChange={(event) => updateSettings({ quickAccessDismiss: event.target.value })}
                    className="rounded-medium bg-zinc-800 px-2 py-1 text-callout outline-none"
                  >
                    {QUICK_DISMISS_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-3 px-2 py-1.5">
                  <span>Guardar en la bandeja</span>
                  <select
                    value={settings.historyRetention}
                    onChange={(event) => updateSettings({ historyRetention: event.target.value })}
                    className="rounded-medium bg-zinc-800 px-2 py-1 text-callout outline-none"
                  >
                    {HISTORY_RETENTION_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void api.pickSaveFolder()}
                  className="mt-1 flex flex-col items-start rounded-medium px-2 py-1.5 text-left hover:bg-white/5"
                >
                  <span>Guardar capturas en…</span>
                  <span className="w-full truncate text-callout text-zinc-400">{settings.saveFolder ?? "Imágenes\\Captura"}</span>
                </button>
              </div>
            )}
            {openPopover === "options" && isRecordMode && (
              <div className="flex flex-col gap-0.5">
                <p className="px-2 pt-1 pb-1 text-callout font-semibold text-zinc-400">Grabación</p>
                <label className="flex items-center justify-between gap-3 px-2 py-1.5">
                  <span>Calidad</span>
                  <SegmentedControl
                    className="w-[150px]"
                    isOnDarkSurface
                    options={[
                      { id: "high", label: "Alta" },
                      { id: "standard", label: "Media" },
                    ]}
                    value={settings.recordingQuality}
                    onChange={(recordingQuality) => updateSettings({ recordingQuality })}
                  />
                </label>
                <label className="flex items-center justify-between gap-3 px-2 py-1.5">
                  <span>Cuadros por segundo</span>
                  <SegmentedControl
                    className="w-[150px]"
                    isOnDarkSurface
                    options={[
                      { id: "30", label: "30 FPS" },
                      { id: "60", label: "60 FPS" },
                    ]}
                    value={String(settings.recordingFps)}
                    onChange={(fps) => updateSettings({ recordingFps: Number(fps) })}
                  />
                </label>
                <Toggle label="Mostrar el cursor" isOn={settings.recordingShowsCursor} onChange={(isOn) => updateSettings({ recordingShowsCursor: isOn })} />
                <Toggle
                  label="Empezar al soltar el mouse"
                  isOn={settings.startRecordingOnMouseRelease}
                  onChange={(isOn) => updateSettings({ startRecordingOnMouseRelease: isOn })}
                />
                <p className="px-2 pt-2 pb-1 text-callout font-semibold text-zinc-400">Después de grabar</p>
                <Toggle
                  label="Mostrar acceso rápido"
                  isOn={settings.showRecordingQuickAccess}
                  onChange={(isOn) => updateSettings({ showRecordingQuickAccess: isOn })}
                />
                <Toggle
                  label="Copiar al portapapeles"
                  isOn={settings.copyRecordingToClipboard}
                  onChange={(isOn) => updateSettings({ copyRecordingToClipboard: isOn })}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <div className="hud flex shrink-0 items-center gap-0.5 rounded-[18px] px-2" style={{ height: BAR_HEIGHT_PX }}>
        <HudButton label="Cerrar" icon={<X />} showLabel={false} onClick={() => void api.cancelCapture()} />
        <Divider />
        {MODES.map((modeItem) => (
          <HudButton
            key={modeItem.id}
            label={modeItem.label}
            icon={modeItem.icon}
            isActive={modeItem.id === mode}
            isDisabled={!modeItem.isAvailable}
            hint={modeItem.isAvailable ? modeItem.label : `${modeItem.label} · Próximamente`}
            onClick={() => void api.setMode(modeItem.id)}
          />
        ))}
        <Divider />
        {isWebMode ? (
          <>
            <label className="mx-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xlarge bg-white/8 px-3 text-zinc-400 [&>svg]:size-4 [&>svg]:shrink-0">
              <Globe />
              <input
                autoFocus
                value={webUrl}
                placeholder="Escribe o pega una URL…"
                onChange={(event) => {
                  setWebUrl(event.target.value);
                  setWebError(null);
                }}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Enter") captureWebpage();
                  if (event.key === "Escape") void api.cancelCapture();
                }}
                className="w-full bg-transparent text-body text-white outline-none placeholder:text-zinc-500"
              />
            </label>
            <select
              value={settings?.webDevice ?? "desktop"}
              title="Dispositivo"
              onChange={(event) => updateSettings({ webDevice: event.target.value as WebDevice })}
              className="h-9 rounded-xlarge bg-white/8 px-2 text-callout text-zinc-200 outline-none"
            >
              {WEB_DEVICES.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.label}
                </option>
              ))}
            </select>
            <HudButton label="Opciones" icon={<SlidersHorizontal />} isActive={openPopover === "options"} onClick={() => togglePopover("options")} />
          </>
        ) : (
          <>
        {method === "text" ? (
          <HudButton label="Texto" icon={<ScanText />} isActive onClick={() => undefined} />
        ) : (
          METHODS.map((item) => (
            <HudButton key={item.id} label={item.label} icon={item.icon} isActive={method === item.id} onClick={() => chooseMethod(item.id)} />
          ))
        )}
        <Divider />
        {isRecordMode ? (
          <>
            <HudButton
              label="Cámara"
              icon={settings?.recordCamera ? <Video /> : <VideoOff />}
              isActive={settings?.recordCamera}
              onClick={toggleCamera}
            />
            <HudButton
              label="Micrófono"
              icon={settings?.recordMicrophone ? <Mic /> : <MicOff />}
              isActive={settings?.recordMicrophone}
              onClick={() => updateSettings({ recordMicrophone: !settings?.recordMicrophone })}
            />
            <HudButton
              label="Audio"
              hint="Audio del sistema"
              icon={settings?.recordSystemAudio ? <Volume2 /> : <VolumeX />}
              isActive={settings?.recordSystemAudio}
              onClick={() => updateSettings({ recordSystemAudio: !settings?.recordSystemAudio })}
            />
          </>
        ) : (
          <HudButton
            label="Scroll"
            icon={<ScrollText />}
            hint="Captura con scroll: después de elegir, la página baja sola y se une en una imagen larga"
            isActive={settings?.scrollCapture}
            onClick={() => updateSettings({ scrollCapture: !settings?.scrollCapture })}
          />
        )}
        <HudButton
          hint="Temporizador"
          label={timerSeconds ? `${timerSeconds} s` : "Tiempo"}
          icon={<Timer />}
          isActive={openPopover === "timer" || timerSeconds > 0}
          onClick={() => togglePopover("timer")}
        />
        <HudButton label="Opciones" icon={<SlidersHorizontal />} isActive={openPopover === "options"} onClick={() => togglePopover("options")} />
          </>
        )}
        {!isWebMode && <span className="flex-1" />}
        {webError && <span className="px-1 text-callout whitespace-nowrap text-red-400">{webError}</span>}
        <button
          type="button"
          disabled={!canCapture && !isWebMode}
          onClick={() => (isWebMode ? captureWebpage() : void emit("capture-now"))}
          title={canCapture ? `${isRecordMode ? "Grabar" : "Capturar"} (Enter)` : method === "window" ? "Haz clic en una ventana" : "Dibuja un área primero"}
          className={cn(
            "h-9 rounded-xlarge px-4 text-body font-semibold text-white transition-colors disabled:bg-white/10 disabled:text-zinc-400",
            isRecordMode ? "bg-red-500 hover:bg-red-400" : "bg-primary hover:bg-primary-hover",
          )}
        >
          {isRecordMode ? "Grabar" : "Capturar"}
        </button>
      </div>
    </div>
  );
};
