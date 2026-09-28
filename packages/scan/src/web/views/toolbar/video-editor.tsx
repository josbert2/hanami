import { signal, useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  CAPTURE_EDITOR_MAX_WIDTH_PX,
  LIBRARY_URL,
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
  VIDEO_EXPORT_ENDPOINT,
  VIDEO_FONTS_ENDPOINT,
  VIDEO_STEP_SUBTITLE_SECONDS,
  VIDEO_SUBTITLE_DEFAULT_SECONDS,
} from "~web/constants";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { cn } from "~web/utils/helpers";
import {
  CAPTURE_BACKGROUNDS,
  type CaptureFrame,
  type CaptureStyle,
  readCompositionLayout,
  renderCaptureComposition,
} from "~web/utils/render-capture-composition";
import type { RecordingResult } from "~web/utils/screen-recording";
import { readVideoZoomState, type VideoZoomPoint } from "~web/utils/video-zoom";
import { ChoiceButton, RangeField, SectionTitle } from "./editor-controls";

interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

interface SubtitleStyle {
  font: string;
  size: number;
  color: string;
  background: string;
  backgroundOpacity: number;
  position: "abajo" | "arriba" | "centro";
  isBold: boolean;
}

interface ClickZoom extends VideoZoomPoint {
  id: string;
  isEnabled: boolean;
  label: string;
}

interface ExportResult {
  url: string;
  path: string;
}

interface VideoEditorDialogProps {
  recording: RecordingResult;
}

export const signalVideoEditorRecording = /* @__PURE__ */ signal<RecordingResult | null>(null);

const SPEED_OPTIONS = [1, 1.25, 1.5, 2];
const POSITION_OPTIONS: Array<{ value: SubtitleStyle["position"]; label: string }> = [
  { value: "abajo", label: "Abajo" },
  { value: "centro", label: "Centro" },
  { value: "arriba", label: "Arriba" },
];
const FRAME_OPTIONS: Array<{ value: CaptureFrame; label: string }> = [
  { value: "ninguno", label: "Sin marco" },
  { value: "navegador", label: "Navegador" },
  { value: "borde", label: "Borde" },
];
const DEFAULT_VIDEO_WIDTH = 1280;
const DEFAULT_VIDEO_HEIGHT = 720;
const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  font: "DejaVu Sans",
  size: 44,
  color: "#ffffff",
  background: "#000000",
  backgroundOpacity: 0.6,
  position: "abajo",
  isBold: true,
};
const DEFAULT_VIDEO_STYLE: CaptureStyle = {
  background: CAPTURE_BACKGROUNDS[1],
  paddingPercent: 6,
  cornerRadiusPx: 10,
  shadowStrength: 45,
  frame: "navegador",
  watermark: "",
};
const SUBTITLE_ALIGN_ITEMS: Record<SubtitleStyle["position"], string> = {
  abajo: "flex-end",
  centro: "center",
  arriba: "flex-start",
};

const closeVideoEditor = () => {
  signalVideoEditorRecording.value = null;
};

const formatSeconds = (totalSeconds: number) => {
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${(totalSeconds % 60).toFixed(1).padStart(4, "0")}`;
};

const hexToRgba = (hexColor: string, opacity: number) => {
  const channels = [1, 3, 5].map(
    (offset) => Number.parseInt(hexColor.slice(offset, offset + 2), 16) || 0,
  );
  return `rgba(${channels.join(", ")}, ${opacity})`;
};

const parseViewportWidth = (viewport: string) =>
  Number(viewport.split("×")[0]) || DEFAULT_VIDEO_WIDTH;

const buildMaskDataUrl = (
  videoWidth: number,
  videoHeight: number,
  style: CaptureStyle,
  unit: number,
) => {
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = videoWidth;
  maskCanvas.height = videoHeight;
  const context = maskCanvas.getContext("2d");
  if (!context) return "";
  context.fillStyle = "#000";
  context.fillRect(0, 0, videoWidth, videoHeight);
  const radius = style.cornerRadiusPx * unit * 0.5;
  const topRadius = style.frame === "navegador" ? 0 : radius;
  context.fillStyle = "#fff";
  context.beginPath();
  context.roundRect(0, 0, videoWidth, videoHeight, [topRadius, topRadius, radius, radius]);
  context.fill();
  return maskCanvas.toDataURL("image/png");
};

const VideoEditorDialog = ({ recording }: VideoEditorDialogProps) => {
  const videoSize = useSignal({ width: DEFAULT_VIDEO_WIDTH, height: DEFAULT_VIDEO_HEIGHT });
  const currentSeconds = useSignal(0);
  const isPlaying = useSignal(false);
  const trimStart = useSignal(0);
  const trimEnd = useSignal(recording.durationSeconds);
  const speed = useSignal(1);
  const isAutoZoomOn = useSignal(true);
  const zoomLevel = useSignal(1.8);
  const videoStyle = useSignal<CaptureStyle>(DEFAULT_VIDEO_STYLE);
  const subtitles = useSignal<Array<SubtitleCue>>([]);
  const subtitleStyle = useSignal<SubtitleStyle>(DEFAULT_SUBTITLE_STYLE);
  const fonts = useSignal<Array<string>>([DEFAULT_SUBTITLE_STYLE.font]);
  const exportStatus = useSignal<string | null>(null);
  const exportResult = useSignal<ExportResult | null>(null);
  const isExporting = useSignal(false);
  const stageSize = useSignal({ width: 800, height: 450 });
  const clickZooms = useSignal<Array<ClickZoom>>([]);
  const refStage = useRef<HTMLDivElement>(null);
  const refBackground = useRef<HTMLCanvasElement>(null);
  const refVideo = useRef<HTMLVideoElement>(null);
  const refSubtitle = useRef<HTMLDivElement>(null);

  const duration = Math.max(0.1, recording.durationSeconds);
  const layout = readCompositionLayout(
    videoSize.value.width,
    videoSize.value.height,
    videoStyle.value,
  );
  const displayScale = Math.min(
    stageSize.value.width / layout.width,
    stageSize.value.height / layout.height,
  );
  const cornerRadius = videoStyle.value.cornerRadiusPx * layout.unit * 0.5 * displayScale;

  useEffect(() => {
    fetch(buildLensApiUrl(VIDEO_FONTS_ENDPOINT))
      .then((response) => response.json())
      .then((fontResponse: { fonts?: Array<string> }) => {
        if (fontResponse.fonts?.length) fonts.value = fontResponse.fonts;
      })
      .catch(() => {});
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeVideoEditor();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    const measureStage = () => {
      if (refStage.current) {
        stageSize.value = {
          width: Math.max(320, refStage.current.clientWidth - 48),
          height: Math.max(180, refStage.current.clientHeight - 48),
        };
      }
    };
    measureStage();
    window.addEventListener("resize", measureStage);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", measureStage);
    };
  }, []);

  useEffect(() => {
    const scaleToVideo = videoSize.value.width / parseViewportWidth(recording.viewport);
    clickZooms.value = recording.steps
      .filter((step) => step.x !== undefined && step.y !== undefined)
      .map((step, stepIndex) => ({
        id: `clic-${stepIndex}`,
        seconds: step.seconds,
        x: (step.x ?? 0) * scaleToVideo,
        y: (step.y ?? 0) * scaleToVideo,
        isEnabled: true,
        label: step.text,
      }));
  }, [videoSize.value.width]);

  useEffect(() => {
    if (!refBackground.current) return;
    const placeholder = document.createElement("canvas");
    placeholder.width = videoSize.value.width;
    placeholder.height = videoSize.value.height;
    renderCaptureComposition(refBackground.current, placeholder, videoStyle.value, []);
  }, [videoStyle.value, videoSize.value]);

  useEffect(() => {
    let frameId = 0;
    const tick = () => {
      const videoElement = refVideo.current;
      if (videoElement) {
        if (videoElement.currentTime < trimStart.peek() - 0.05)
          videoElement.currentTime = trimStart.peek();
        if (videoElement.currentTime > trimEnd.peek()) {
          videoElement.currentTime = trimStart.peek();
        }
        const seconds = videoElement.currentTime;
        currentSeconds.value = seconds;
        const activeZooms = isAutoZoomOn.peek()
          ? clickZooms.peek().filter((clickZoom) => clickZoom.isEnabled)
          : [];
        const zoomState = readVideoZoomState(
          seconds,
          activeZooms,
          zoomLevel.peek(),
          videoSize.peek().width / 2,
          videoSize.peek().height / 2,
        );
        const boxWidth = videoElement.clientWidth;
        const boxHeight = videoElement.clientHeight;
        const pixelScale = boxWidth / videoSize.peek().width;
        const translateX = Math.min(
          0,
          Math.max(
            boxWidth - boxWidth * zoomState.zoom,
            boxWidth / 2 - zoomState.focusX * pixelScale * zoomState.zoom,
          ),
        );
        const translateY = Math.min(
          0,
          Math.max(
            boxHeight - boxHeight * zoomState.zoom,
            boxHeight / 2 - zoomState.focusY * pixelScale * zoomState.zoom,
          ),
        );
        videoElement.style.transform = `translate(${translateX}px, ${translateY}px) scale(${zoomState.zoom})`;
        const activeCue = subtitles
          .peek()
          .find((cue) => seconds >= cue.start && seconds <= cue.end);
        if (refSubtitle.current) {
          refSubtitle.current.textContent = activeCue?.text ?? "";
          refSubtitle.current.style.display = activeCue?.text ? "block" : "none";
        }
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (refVideo.current) refVideo.current.playbackRate = speed.value;
  }, [speed.value]);

  const togglePlay = () => {
    const videoElement = refVideo.current;
    if (!videoElement) return;
    if (videoElement.paused) {
      void videoElement.play();
      isPlaying.value = true;
    } else {
      videoElement.pause();
      isPlaying.value = false;
    }
  };

  const seek = (seconds: number) => {
    if (refVideo.current) refVideo.current.currentTime = Math.min(duration, Math.max(0, seconds));
  };

  const updateStyle = (styleChanges: Partial<CaptureStyle>) => {
    videoStyle.value = { ...videoStyle.value, ...styleChanges };
  };

  const updateSubtitleStyle = (styleChanges: Partial<SubtitleStyle>) => {
    subtitleStyle.value = { ...subtitleStyle.value, ...styleChanges };
  };

  const updateCue = (cueId: string, cueChanges: Partial<SubtitleCue>) => {
    subtitles.value = subtitles.value.map((cue) =>
      cue.id === cueId ? { ...cue, ...cueChanges } : cue,
    );
  };

  const addCueAtPlayhead = () => {
    const start = currentSeconds.value;
    subtitles.value = [
      ...subtitles.value,
      {
        id: `cue-${Date.now()}`,
        start,
        end: Math.min(duration, start + VIDEO_SUBTITLE_DEFAULT_SECONDS),
        text: "",
      },
    ].sort((first, second) => first.start - second.start);
  };

  const createCuesFromSteps = () => {
    subtitles.value = recording.steps.map((step, stepIndex) => ({
      id: `paso-${stepIndex}`,
      start: step.seconds,
      end: Math.min(duration, step.seconds + VIDEO_STEP_SUBTITLE_SECONDS),
      text: step.text,
    }));
  };

  const exportVideo = async (format: "mp4" | "gif") => {
    if (isExporting.value) return;
    isExporting.value = true;
    exportResult.value = null;
    exportStatus.value = format === "gif" ? "Generando el GIF…" : "Generando el video…";
    try {
      const style = videoStyle.value;
      const hasTemplate =
        Boolean(style.background.fill) || style.frame !== "ninguno" || style.cornerRadiusPx > 0;
      const placeholder = document.createElement("canvas");
      placeholder.width = videoSize.value.width;
      placeholder.height = videoSize.value.height;
      const templateCanvas = document.createElement("canvas");
      const exportLayout = renderCaptureComposition(templateCanvas, placeholder, style, []);
      const response = await fetch(buildLensApiUrl(VIDEO_EXPORT_ENDPOINT), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: recording.id,
          trimStart: trimStart.value,
          trimEnd: trimEnd.value,
          speed: speed.value,
          zoomLevel: zoomLevel.value,
          zooms: isAutoZoomOn.value
            ? clickZooms.value.filter((clickZoom) => clickZoom.isEnabled)
            : [],
          format,
          videoWidth: videoSize.value.width,
          videoHeight: videoSize.value.height,
          canvasWidth: exportLayout.width,
          canvasHeight: exportLayout.height,
          videoX: exportLayout.imageX,
          videoY: exportLayout.imageY,
          ...(hasTemplate && {
            backgroundPng: templateCanvas.toDataURL("image/png"),
            maskPng: buildMaskDataUrl(
              videoSize.value.width,
              videoSize.value.height,
              style,
              exportLayout.unit,
            ),
          }),
          subtitles: subtitles.value.filter((cue) => cue.text.trim()),
          subtitleStyle: subtitleStyle.value,
        }),
      });
      const payload: ExportResult & { error?: string } = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No se pudo exportar");
      exportResult.value = payload;
      exportStatus.value = `${format === "gif" ? "GIF" : "Video"} listo y guardado en la biblioteca`;
    } catch (error) {
      exportStatus.value = error instanceof Error ? error.message : "No se pudo exportar";
    } finally {
      isExporting.value = false;
    }
  };

  const toPercent = (seconds: number) =>
    `${(Math.min(duration, Math.max(0, seconds)) / duration) * 100}%`;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/70"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editor de video"
        className="box-border flex flex-col w-full h-[92vh] overflow-hidden rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ maxWidth: CAPTURE_EDITOR_MAX_WIDTH_PX + 120, border: "1px solid #262626" }}
      >
        <div
          className="flex items-center gap-2"
          style={{ padding: "12px 16px", borderBottom: "1px solid #1f1f1f" }}
        >
          <span className="font-medium">Editor de video</span>
          <span className="text-[11px] text-[#666]">
            {videoSize.value.width}×{videoSize.value.height} ·{" "}
            {formatSeconds(trimEnd.value - trimStart.value)} recortado
          </span>
          <a
            href={buildLensApiUrl(LIBRARY_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-[11px] text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
          >
            Biblioteca
          </a>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeVideoEditor}
            className="flex items-center justify-center w-8 h-8 rounded-md text-[#999] hover:text-white hover:bg-[#1a1a1a]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="flex flex-col flex-1 min-w-0">
            <div
              ref={refStage}
              className="flex flex-1 min-h-0 items-center justify-center overflow-hidden bg-[#050505]"
              style={{ padding: "24px" }}
            >
              <div
                className="relative shrink-0"
                style={{
                  width: `${layout.width * displayScale}px`,
                  height: `${layout.height * displayScale}px`,
                }}
              >
                <canvas ref={refBackground} className="absolute inset-0 w-full h-full" />
                <div
                  className="absolute overflow-hidden bg-black"
                  style={{
                    left: `${layout.imageX * displayScale}px`,
                    top: `${layout.imageY * displayScale}px`,
                    width: `${layout.imageWidth * displayScale}px`,
                    height: `${layout.imageHeight * displayScale}px`,
                    borderRadius:
                      videoStyle.value.frame === "navegador"
                        ? `0 0 ${cornerRadius}px ${cornerRadius}px`
                        : `${cornerRadius}px`,
                  }}
                >
                  <video
                    ref={refVideo}
                    src={recording.videoUrl}
                    playsInline
                    onLoadedMetadata={(event) => {
                      const videoElement = event.currentTarget;
                      if (videoElement.videoWidth && videoElement.videoHeight) {
                        videoSize.value = {
                          width: videoElement.videoWidth,
                          height: videoElement.videoHeight,
                        };
                      }
                    }}
                    onEnded={() => {
                      isPlaying.value = false;
                    }}
                    className="block w-full h-full"
                    style={{ transformOrigin: "0 0", objectFit: "fill" }}
                  />
                </div>
                <div
                  className="absolute inset-0 flex justify-center pointer-events-none"
                  style={{
                    alignItems: SUBTITLE_ALIGN_ITEMS[subtitleStyle.value.position],
                    padding: `${layout.height * 0.06 * displayScale}px ${layout.width * 0.06 * displayScale}px`,
                  }}
                >
                  <div
                    ref={refSubtitle}
                    className="text-center whitespace-pre-wrap"
                    style={{
                      display: "none",
                      fontFamily: `"${subtitleStyle.value.font}", sans-serif`,
                      fontSize: `${subtitleStyle.value.size * displayScale}px`,
                      fontWeight: subtitleStyle.value.isBold ? 700 : 400,
                      lineHeight: 1.25,
                      color: subtitleStyle.value.color,
                      background: hexToRgba(
                        subtitleStyle.value.background,
                        subtitleStyle.value.backgroundOpacity,
                      ),
                      padding: `${subtitleStyle.value.size * 0.25 * displayScale}px ${subtitleStyle.value.size * 0.4 * displayScale}px`,
                      borderRadius: `${subtitleStyle.value.size * 0.12 * displayScale}px`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              className="flex flex-col gap-2"
              style={{ padding: "12px 16px 16px", borderTop: "1px solid #1f1f1f" }}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={isPlaying.value ? "Pausar" : "Reproducir"}
                  onClick={togglePlay}
                  className="flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-[#8e61e3] text-white hover:opacity-90"
                >
                  <Icon name={isPlaying.value ? "icon-pause" : "icon-play"} size={14} />
                </button>
                <span className="tabular-nums text-[11px] text-[#bbb]">
                  {formatSeconds(currentSeconds.value)} / {formatSeconds(duration)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    trimStart.value = Math.min(currentSeconds.value, trimEnd.value - 0.2);
                  }}
                  className="h-7 px-2 rounded text-[11px] text-[#bbb] bg-[#141414] hover:text-white"
                  style={{ border: "1px solid #262626" }}
                >
                  Inicio aquí
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trimEnd.value = Math.max(currentSeconds.value, trimStart.value + 0.2);
                  }}
                  className="h-7 px-2 rounded text-[11px] text-[#bbb] bg-[#141414] hover:text-white"
                  style={{ border: "1px solid #262626" }}
                >
                  Fin aquí
                </button>
                <button
                  type="button"
                  onClick={addCueAtPlayhead}
                  className="h-7 px-2 ml-auto rounded text-[11px] text-[#cdb8ff] bg-[#1a1426] hover:bg-[#221a33]"
                  style={{ border: "1px solid #3a2a5c" }}
                >
                  + Subtítulo aquí
                </button>
              </div>

              <div
                className="relative h-11 rounded-md bg-[#141414] cursor-pointer"
                style={{ border: "1px solid #222" }}
                onPointerDown={(event) => {
                  const timelineRect = event.currentTarget.getBoundingClientRect();
                  seek(((event.clientX - timelineRect.left) / timelineRect.width) * duration);
                }}
              >
                <div
                  className="absolute top-0 bottom-0 rounded-md bg-[#8e61e3]/15"
                  style={{
                    left: toPercent(trimStart.value),
                    width: `calc(${toPercent(trimEnd.value)} - ${toPercent(trimStart.value)})`,
                    border: "1px solid #8e61e3",
                  }}
                />
                {subtitles.value.map((cue) => (
                  <div
                    key={cue.id}
                    className="absolute bottom-1 h-1.5 rounded-full bg-[#f5b544]/80"
                    style={{
                      left: toPercent(cue.start),
                      width: `calc(${toPercent(cue.end)} - ${toPercent(cue.start)})`,
                    }}
                  />
                ))}
                {clickZooms.value.map((clickZoom) => (
                  <button
                    key={clickZoom.id}
                    type="button"
                    title={`${clickZoom.isEnabled ? "Zoom activado" : "Zoom apagado"} · ${clickZoom.label}`}
                    aria-pressed={clickZoom.isEnabled}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => {
                      clickZooms.value = clickZooms.value.map((candidate) =>
                        candidate.id === clickZoom.id
                          ? { ...candidate, isEnabled: !candidate.isEnabled }
                          : candidate,
                      );
                    }}
                    className="absolute top-1.5 w-3 h-3 -ml-1.5 rounded-full"
                    style={{
                      left: toPercent(clickZoom.seconds),
                      background: clickZoom.isEnabled ? "#cdb8ff" : "#333",
                      border: "2px solid #0a0a0a",
                    }}
                  />
                ))}
                <div
                  className="absolute top-0 bottom-0 w-0.5 -ml-px bg-white pointer-events-none"
                  style={{ left: toPercent(currentSeconds.value) }}
                />
              </div>
              <div className="text-[10px] text-[#555]">
                Clic en la barra para moverte · puntos = clics con zoom (clic para apagar) ·
                amarillo = subtítulos
              </div>
            </div>
          </div>

          <aside
            className="box-border flex flex-col gap-4 w-[320px] shrink-0 overflow-y-auto"
            style={{ padding: "16px", borderLeft: "1px solid #1f1f1f" }}
          >
            <div className="flex flex-col gap-2">
              <SectionTitle>Recorte y velocidad</SectionTitle>
              <RangeField
                label="Inicio (s)"
                value={Number(trimStart.value.toFixed(1))}
                min={0}
                max={Number(duration.toFixed(1))}
                step={0.1}
                onChange={(value) => {
                  trimStart.value = Math.min(value, trimEnd.value - 0.2);
                  seek(trimStart.value);
                }}
              />
              <RangeField
                label="Fin (s)"
                value={Number(trimEnd.value.toFixed(1))}
                min={0}
                max={Number(duration.toFixed(1))}
                step={0.1}
                onChange={(value) => {
                  trimEnd.value = Math.max(value, trimStart.value + 0.2);
                }}
              />
              <div className="grid grid-cols-4 gap-1">
                {SPEED_OPTIONS.map((speedOption) => (
                  <ChoiceButton
                    key={speedOption}
                    isActive={speed.value === speedOption}
                    onClick={() => {
                      speed.value = speedOption;
                    }}
                  >
                    {`${speedOption}x`}
                  </ChoiceButton>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <SectionTitle>Zoom en los clics</SectionTitle>
              <div className="grid grid-cols-2 gap-1">
                <ChoiceButton
                  isActive={isAutoZoomOn.value}
                  onClick={() => {
                    isAutoZoomOn.value = true;
                  }}
                >
                  Automático
                </ChoiceButton>
                <ChoiceButton
                  isActive={!isAutoZoomOn.value}
                  onClick={() => {
                    isAutoZoomOn.value = false;
                  }}
                >
                  Apagado
                </ChoiceButton>
              </div>
              <RangeField
                label="Acercamiento"
                value={Number(zoomLevel.value.toFixed(1))}
                min={1.2}
                max={2.5}
                step={0.1}
                onChange={(value) => {
                  zoomLevel.value = value;
                }}
              />
              <div className="text-[10.5px] text-[#666]">
                {clickZooms.value.filter((clickZoom) => clickZoom.isEnabled).length} de{" "}
                {clickZooms.value.length} clics con zoom
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <SectionTitle>Fondo y marco</SectionTitle>
              <div className="grid grid-cols-4 gap-1.5">
                {CAPTURE_BACKGROUNDS.map((backgroundOption) => (
                  <button
                    key={backgroundOption.id}
                    type="button"
                    title={backgroundOption.label}
                    aria-label={backgroundOption.label}
                    aria-pressed={videoStyle.value.background.id === backgroundOption.id}
                    onClick={() => updateStyle({ background: backgroundOption })}
                    className="h-8 rounded-md"
                    style={{
                      background: backgroundOption.stops
                        ? `linear-gradient(135deg, ${backgroundOption.stops.join(", ")})`
                        : (backgroundOption.fill ??
                          "repeating-conic-gradient(#222 0% 25%, #111 0% 50%) 50% / 10px 10px"),
                      boxShadow:
                        videoStyle.value.background.id === backgroundOption.id
                          ? "0 0 0 2px #0a0a0a, 0 0 0 3.5px #8e61e3"
                          : "0 0 0 1px #262626",
                    }}
                  />
                ))}
              </div>
              <RangeField
                label="Espacio"
                value={videoStyle.value.paddingPercent}
                max={20}
                onChange={(paddingPercent) => updateStyle({ paddingPercent })}
              />
              <RangeField
                label="Esquinas"
                value={videoStyle.value.cornerRadiusPx}
                max={32}
                onChange={(cornerRadiusPx) => updateStyle({ cornerRadiusPx })}
              />
              <RangeField
                label="Sombra"
                value={videoStyle.value.shadowStrength}
                max={100}
                onChange={(shadowStrength) => updateStyle({ shadowStrength })}
              />
              <div className="grid grid-cols-3 gap-1">
                {FRAME_OPTIONS.map((frameOption) => (
                  <ChoiceButton
                    key={frameOption.value}
                    isActive={videoStyle.value.frame === frameOption.value}
                    onClick={() => updateStyle({ frame: frameOption.value })}
                  >
                    {frameOption.label}
                  </ChoiceButton>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <SectionTitle>Subtítulos</SectionTitle>
              <div className="grid grid-cols-2 gap-1">
                <ChoiceButton isActive={false} onClick={addCueAtPlayhead}>
                  + En el momento
                </ChoiceButton>
                <ChoiceButton isActive={false} onClick={createCuesFromSteps}>
                  Desde los pasos
                </ChoiceButton>
              </div>
              {subtitles.value.map((cue) => (
                <div
                  key={cue.id}
                  className="flex flex-col gap-1 p-2 rounded bg-[#101010]"
                  style={{ border: "1px solid #1c1c1c" }}
                >
                  <textarea
                    value={cue.text}
                    onInput={(event) => updateCue(cue.id, { text: event.currentTarget.value })}
                    rows={2}
                    placeholder="Texto del subtítulo"
                    className="box-border w-full p-1.5 rounded bg-[#141414] text-[11.5px] leading-4 text-white resize-none outline-none focus:border-[#8e61e3]"
                    style={{ border: "1px solid #262626" }}
                  />
                  <div className="flex items-center gap-1.5 text-[10.5px] text-[#888]">
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={cue.start.toFixed(1)}
                      onInput={(event) =>
                        updateCue(cue.id, { start: Number(event.currentTarget.value) })
                      }
                      className="box-border w-14 h-6 px-1 rounded bg-[#141414] text-white outline-none"
                      style={{ border: "1px solid #262626" }}
                    />
                    →
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={cue.end.toFixed(1)}
                      onInput={(event) =>
                        updateCue(cue.id, { end: Number(event.currentTarget.value) })
                      }
                      className="box-border w-14 h-6 px-1 rounded bg-[#141414] text-white outline-none"
                      style={{ border: "1px solid #262626" }}
                    />
                    s
                    <button
                      type="button"
                      onClick={() => seek(cue.start)}
                      className="ml-auto text-[#b8a2f0] hover:text-[#cdb8ff]"
                    >
                      Ir
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        subtitles.value = subtitles.value.filter(
                          (candidate) => candidate.id !== cue.id,
                        );
                      }}
                      className="text-[#f87171] hover:text-[#fca5a5]"
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              ))}
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[#bbb]">Fuente</span>
                <select
                  value={subtitleStyle.value.font}
                  onChange={(event) => updateSubtitleStyle({ font: event.currentTarget.value })}
                  className="box-border h-8 px-2 rounded bg-[#141414] text-white outline-none"
                  style={{ border: "1px solid #262626", fontFamily: subtitleStyle.value.font }}
                >
                  {fonts.value.map((fontFamily) => (
                    <option key={fontFamily} value={fontFamily}>
                      {fontFamily}
                    </option>
                  ))}
                </select>
              </label>
              <RangeField
                label="Tamaño"
                value={subtitleStyle.value.size}
                min={16}
                max={120}
                onChange={(size) => updateSubtitleStyle({ size })}
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-[11px] text-[#bbb]">
                  <input
                    type="color"
                    value={subtitleStyle.value.color}
                    onInput={(event) => updateSubtitleStyle({ color: event.currentTarget.value })}
                    className="w-8 h-7 p-0 bg-transparent border-0"
                  />
                  Texto
                </label>
                <label className="flex items-center gap-2 text-[11px] text-[#bbb]">
                  <input
                    type="color"
                    value={subtitleStyle.value.background}
                    onInput={(event) =>
                      updateSubtitleStyle({ background: event.currentTarget.value })
                    }
                    className="w-8 h-7 p-0 bg-transparent border-0"
                  />
                  Fondo
                </label>
              </div>
              <RangeField
                label="Opacidad del fondo (%)"
                value={Math.round(subtitleStyle.value.backgroundOpacity * 100)}
                max={100}
                onChange={(opacityPercent) =>
                  updateSubtitleStyle({ backgroundOpacity: opacityPercent / 100 })
                }
              />
              <div className="grid grid-cols-4 gap-1">
                {POSITION_OPTIONS.map((positionOption) => (
                  <ChoiceButton
                    key={positionOption.value}
                    isActive={subtitleStyle.value.position === positionOption.value}
                    onClick={() => updateSubtitleStyle({ position: positionOption.value })}
                  >
                    {positionOption.label}
                  </ChoiceButton>
                ))}
                <ChoiceButton
                  isActive={subtitleStyle.value.isBold}
                  onClick={() => updateSubtitleStyle({ isBold: !subtitleStyle.value.isBold })}
                >
                  Negrita
                </ChoiceButton>
              </div>
            </div>

            <div
              className="flex flex-col gap-2 mt-auto pt-3"
              style={{ borderTop: "1px solid #1f1f1f" }}
            >
              <SectionTitle>Exportar</SectionTitle>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isExporting.value}
                  onClick={() => void exportVideo("mp4")}
                  className="flex items-center justify-center gap-1.5 h-9 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Icon name="icon-download" size={13} />
                  MP4
                </button>
                <button
                  type="button"
                  disabled={isExporting.value}
                  onClick={() => void exportVideo("gif")}
                  className="flex items-center justify-center gap-1.5 h-9 rounded bg-[#141414] text-white hover:bg-[#1a1a1a] disabled:opacity-50"
                  style={{ border: "1px solid #262626" }}
                >
                  GIF
                </button>
              </div>
              {exportStatus.value && (
                <div
                  className={cn(
                    "text-[11px] leading-4",
                    isExporting.value ? "lens-shimmer-text" : "text-[#b8a2f0]",
                  )}
                >
                  {exportStatus.value}
                </div>
              )}
              {exportResult.value && (
                <div className="flex gap-2 text-[11px]">
                  <a
                    href={exportResult.value.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#cdb8ff] no-underline hover:underline"
                  >
                    Abrir
                  </a>
                  <a
                    href={exportResult.value.url}
                    download
                    className="text-[#cdb8ff] no-underline hover:underline"
                  >
                    Descargar
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void navigator.clipboard.writeText(exportResult.value?.url ?? "")
                    }
                    className="text-[#cdb8ff] hover:underline"
                  >
                    Copiar link
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export const VideoEditor = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const recording = signalVideoEditorRecording.value;
  if (!shadowRoot || !recording) return null;
  return createPortal(<VideoEditorDialog recording={recording} />, shadowRoot);
};
