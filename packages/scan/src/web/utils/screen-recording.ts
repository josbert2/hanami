import { signal } from "@preact/signals";
import {
  RECORDING_CHUNK_MS,
  RECORDING_LOCATION_POLL_MS,
  RECORDING_MAX_STEPS,
  RECORDING_UPLOAD_ENDPOINT,
} from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";
import { recordLensHistory } from "./lens-history";
import { buildWorkspaceQuery } from "./recording-workspaces";
import { describeElement } from "./describe-element";

export interface RecordingStep {
  seconds: number;
  text: string;
  x?: number;
  y?: number;
}

export interface RecordingResult {
  id: string;
  videoUrl: string;
  videoPath: string;
  framePaths: Array<string>;
  steps: Array<RecordingStep>;
  durationSeconds: number;
  viewport: string;
}

export type ScreenRecordingState =
  | { status: "idle" }
  | { status: "recording"; startedAt: number }
  | { status: "uploading" }
  | { status: "ready"; result: RecordingResult }
  | { status: "error"; message: string };

interface LensDisplayMediaOptions extends DisplayMediaStreamOptions {
  preferCurrentTab?: boolean;
  selfBrowserSurface?: "include" | "exclude";
}

interface UploadResponse {
  videoUrl: string;
  videoPath: string;
  framePaths: Array<string>;
}

export const signalScreenRecording = /* @__PURE__ */ signal<ScreenRecordingState>({ status: "idle" });

const OVERLAY_SELECTOR = "#react-scan-root, [data-agentation-portal], [data-feedback-toolbar]";
const PREFERRED_MIME_TYPES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9",
  "video/webm",
];
const ELEMENT_TEXT_MAX_CHARS = 40;
const MILLISECONDS_PER_SECOND = 1000;

let mediaRecorder: MediaRecorder | null = null;
let recordedChunks: Array<Blob> = [];
let recordingSteps: Array<RecordingStep> = [];
let recordingStartedAt = 0;
let stopTracking: (() => void) | null = null;

const secondsSinceStart = () =>
  Math.round(((Date.now() - recordingStartedAt) / MILLISECONDS_PER_SECOND) * 10) / 10;

const addStep = (step: Omit<RecordingStep, "seconds">) => {
  if (recordingSteps.length >= RECORDING_MAX_STEPS) return;
  recordingSteps.push({ seconds: secondsSinceStart(), ...step });
};

const isOverlayEvent = (event: Event) =>
  event
    .composedPath()
    .some((pathNode) => pathNode instanceof Element && pathNode.matches(OVERLAY_SELECTOR));

const describeTarget = (element: Element) => {
  const elementText = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  return elementText
    ? `${describeElement(element)} "${elementText.slice(0, ELEMENT_TEXT_MAX_CHARS)}"`
    : describeElement(element);
};

const describeField = (field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) =>
  field.getAttribute("aria-label") ||
  field.getAttribute("name") ||
  field.getAttribute("placeholder") ||
  describeElement(field);

// Values are never recorded: only which field changed, so passwords and personal data stay out of the log.
const startTrackingSteps = () => {
  let lastLocation = window.location.href;
  const handleClick = (event: MouseEvent) => {
    if (isOverlayEvent(event) || !(event.target instanceof Element)) return;
    const clickable = event.target.closest("a, button, [role='button'], input, select, label") ?? event.target;
    addStep({ text: `Clic en ${describeTarget(clickable)}`, x: event.clientX, y: event.clientY });
  };
  const handleChange = (event: Event) => {
    if (isOverlayEvent(event)) return;
    const field = event.target;
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement ||
      field instanceof HTMLSelectElement
    ) {
      addStep({ text: `Cambió el campo "${describeField(field)}"` });
    }
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (isOverlayEvent(event)) return;
    if (event.key === "Enter" || event.key === "Escape" || event.key === "Tab") {
      addStep({ text: `Tecla ${event.key}` });
    }
  };
  const locationPollId = window.setInterval(() => {
    if (window.location.href === lastLocation) return;
    lastLocation = window.location.href;
    addStep({ text: `Navegó a ${window.location.pathname}${window.location.search}` });
  }, RECORDING_LOCATION_POLL_MS);
  document.addEventListener("click", handleClick, true);
  document.addEventListener("change", handleChange, true);
  document.addEventListener("keydown", handleKeyDown, true);
  return () => {
    window.clearInterval(locationPollId);
    document.removeEventListener("click", handleClick, true);
    document.removeEventListener("change", handleChange, true);
    document.removeEventListener("keydown", handleKeyDown, true);
  };
};

const uploadRecording = async (recordingBlob: Blob, durationSeconds: number) => {
  const recordingId = `grabacion-${Date.now().toString(36)}`;
  const response = await fetch(
    buildLensApiUrl(
      `${RECORDING_UPLOAD_ENDPOINT}?id=${recordingId}&duracion=${durationSeconds}&pagina=${encodeURIComponent(window.location.href)}${buildWorkspaceQuery()}`,
    ),
    { method: "POST", headers: { "Content-Type": "video/webm" }, body: recordingBlob },
  );
  if (!response.ok) throw new Error(`No se pudo guardar la grabación (${response.status})`);
  const uploadResponse: UploadResponse = await response.json();
  return {
    id: recordingId,
    ...uploadResponse,
    steps: recordingSteps,
    durationSeconds,
    viewport: `${window.innerWidth}×${window.innerHeight}`,
  };
};

const finishRecording = () => {
  stopTracking?.();
  stopTracking = null;
  const durationSeconds = secondsSinceStart();
  const recordingBlob = new Blob(recordedChunks, { type: "video/webm" });
  recordedChunks = [];
  mediaRecorder = null;
  signalScreenRecording.value = { status: "uploading" };
  uploadRecording(recordingBlob, durationSeconds).then(
    (result) => {
      signalScreenRecording.value = { status: "ready", result };
      const minutes = Math.floor(result.durationSeconds / 60);
      const seconds = String(Math.round(result.durationSeconds % 60)).padStart(2, "0");
      recordLensHistory({
        kind: "creado",
        title: `Grabación · ${document.title || window.location.pathname}`,
        link: result.videoUrl,
        meta: `Grabación · ${minutes}:${seconds}`,
      });
    },
    (error: unknown) => {
      signalScreenRecording.value = {
        status: "error",
        message: error instanceof Error ? error.message : "No se pudo guardar la grabación",
      };
    },
  );
};

export type RecordingSource = "esta" | "otra";

// Steps and click zooms only exist for this tab: another tab's DOM events are out of reach.
const requestMicrophone = async () => {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch {
    return null;
  }
};

export const startScreenRecording = async (
  recordingSource: RecordingSource = "esta",
  withMicrophone = false,
) => {
  if (signalScreenRecording.value.status === "recording") return;
  const isThisTab = recordingSource === "esta";
  const displayOptions: LensDisplayMediaOptions = {
    video: { frameRate: 30 },
    audio: false,
    preferCurrentTab: isThisTab,
    selfBrowserSurface: isThisTab ? "include" : "exclude",
  };
  let mediaStream: MediaStream;
  try {
    mediaStream = await navigator.mediaDevices.getDisplayMedia(displayOptions);
  } catch {
    signalScreenRecording.value = { status: "idle" };
    return;
  }
  const microphoneStream = withMicrophone ? await requestMicrophone() : null;
  const recordedStream = new MediaStream([
    ...mediaStream.getVideoTracks(),
    ...(microphoneStream?.getAudioTracks() ?? []),
  ]);
  const mimeType = PREFERRED_MIME_TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate));
  mediaRecorder = new MediaRecorder(recordedStream, mimeType ? { mimeType } : undefined);
  recordedChunks = [];
  recordingSteps = [];
  recordingStartedAt = Date.now();
  mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) recordedChunks.push(event.data);
  });
  mediaRecorder.addEventListener("stop", () => {
    for (const track of [...mediaStream.getTracks(), ...(microphoneStream?.getTracks() ?? [])]) track.stop();
    finishRecording();
  });
  for (const track of mediaStream.getVideoTracks()) {
    track.addEventListener("ended", () => {
      if (mediaRecorder?.state === "recording") mediaRecorder.stop();
    });
  }
  stopTracking = isThisTab ? startTrackingSteps() : null;
  mediaRecorder.start(RECORDING_CHUNK_MS);
  signalScreenRecording.value = { status: "recording", startedAt: recordingStartedAt };
};

export const stopScreenRecording = () => {
  if (mediaRecorder?.state === "recording") mediaRecorder.stop();
};

export const dismissScreenRecording = () => {
  signalScreenRecording.value = { status: "idle" };
};

export const formatRecordingSteps = (steps: Array<RecordingStep>) =>
  steps.map((step) => `${step.seconds.toFixed(1)} s · ${step.text}`).join("\n");
