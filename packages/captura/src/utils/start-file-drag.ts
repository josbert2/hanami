import { startDrag } from "@crabnebula/tauri-plugin-drag";
import type { CaptureRecord } from "@/types";
import { recordingDragIcon } from "@/utils/recording-drag-icon";

export const startFileDrag = (record: CaptureRecord) =>
  startDrag({ item: [record.path], icon: record.kind === "recording" ? recordingDragIcon() : record.path }).catch(() => undefined);
