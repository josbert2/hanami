import { getCurrentWindow } from "@tauri-apps/api/window";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CameraBubble } from "@/surfaces/camera-bubble";
import { CaptureBar } from "@/surfaces/capture-bar";
import { CaptureOverlay } from "@/surfaces/capture-overlay";
import { CaptureTray } from "@/surfaces/capture-tray";
import { Countdown } from "@/surfaces/countdown";
import { Dashboard } from "@/surfaces/dashboard";
import { Editor } from "@/surfaces/editor";
import { PinnedCapture } from "@/surfaces/pinned-capture";
import { QuickAccess } from "@/surfaces/quick-access";
import { RecordingArea } from "@/surfaces/recording-area";
import { RecordingControls } from "@/surfaces/recording-controls";
import { ScrollPreview } from "@/surfaces/scroll-preview";
import "@/styles.css";

const surfaceForLabel = (label: string) => {
  if (label === "bar") return CaptureBar;
  if (label === "quick") return QuickAccess;
  if (label === "tray") return CaptureTray;
  if (label === "countdown") return Countdown;
  if (label === "recording") return RecordingControls;
  if (label === "recording-area") return RecordingArea;
  if (label === "camera") return CameraBubble;
  if (label === "dashboard") return Dashboard;
  if (label === "scroll-preview") return ScrollPreview;
  if (label.startsWith("overlay-")) return CaptureOverlay;
  if (label.startsWith("pin-")) return PinnedCapture;
  if (label.startsWith("editor-")) return Editor;
  return null;
};

const Surface = surfaceForLabel(getCurrentWindow().label);
const rootElement = document.getElementById("root");

if (Surface && rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <Surface />
    </StrictMode>,
  );
}
