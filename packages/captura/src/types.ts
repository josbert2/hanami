export type CaptureMethod = "area" | "display" | "window" | "text";
export type CaptureMode = "screenshot" | "record" | "webpage";
export type WebDevice = "desktop" | "tablet" | "mobile";

export type ToastTone = "success" | "info" | "error";

export interface Settings {
  freezeScreen: boolean;
  captureOnMouseRelease: boolean;
  copyToClipboard: boolean;
  showQuickAccess: boolean;
  pinAfterCapture: boolean;
  sounds: boolean;
  quickAccessDismiss: string;
  historyRetention: string;
  saveFolder: string | null;
  mode: CaptureMode;
  method: CaptureMethod;
  timer: number;
  openInEditor: boolean;
  copyAfterEditing: boolean;
  recordCamera: boolean;
  recordMicrophone: boolean;
  recordSystemAudio: boolean;
  recordingQuality: "high" | "standard";
  recordingFps: number;
  recordingShowsCursor: boolean;
  startRecordingOnMouseRelease: boolean;
  showRecordingQuickAccess: boolean;
  copyRecordingToClipboard: boolean;
  aiEnabled: boolean;
  aiModel: string;
  scrollCapture: boolean;
  scrollAuto: boolean;
  webUrl: string;
  webDevice: WebDevice;
  webDarkMode: boolean;
  webHidesChatWidgets: boolean;
  webHidesCookieBanners: boolean;
  webFullPage: boolean;
}

export interface WebCaptureRequest {
  url: string;
  device: WebDevice;
  isDark: boolean;
  hidesChatWidgets: boolean;
  hidesCookieBanners: boolean;
  isFullPage: boolean;
}

export interface ScrollProgress {
  height: number;
  isAuto: boolean;
}

export interface FrameInfo {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowInfo {
  id: number;
  title: string;
  app: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SessionInfo {
  mode: CaptureMode;
  method: CaptureMethod;
  timer: number;
  isFrozen: boolean;
  frames: FrameInfo[];
  windows: WindowInfo[];
}

export interface Area {
  monitor: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptureRecord {
  id: string;
  path: string;
  kind: string;
  name: string;
  width: number;
  height: number;
  createdAt: number;
  inTray: boolean;
  version: number;
  durationMs: number;
  sourceFolder: string | null;
  folderId: string | null;
  tags: string[];
  notes: string;
  ocrText: string | null;
  aiTitle: string | null;
  aiSummary: string | null;
  aiTags: string[];
  pageUrl: string | null;
  shareSlug: string | null;
  shareUrl: string | null;
  sharedVersion: number | null;
}

export interface AccountStatus {
  server: string;
  email: string | null;
  name: string | null;
}

export interface ShareSummary {
  slug: string;
  url: string;
  title: string;
  kind: string;
  views: number;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
}

export interface ModelStatus {
  id: string;
  name: string;
  description: string;
  sizeBytes: number;
  isDownloaded: boolean;
  isRecommended: boolean;
}

export interface DownloadProgress {
  modelId: string;
  downloadedBytes: number;
  totalBytes: number;
}

export interface IntelligenceStatus {
  models: ModelStatus[];
  download: DownloadProgress | null;
  memoryGb: number;
}

export type BaseView = { kind: "all" | "screenshots" | "recordings" | "shared" | "settings" } | { kind: "folder"; id: string } | { kind: "tag"; tag: string };
export type SettingsTab = "general" | "captures" | "intelligence" | "tray" | "shortcuts" | "account" | "about";

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  elapsedMs: number;
  hasMicrophone: boolean;
}

export type RecordRequest = { kind: "display"; monitor: number } | { kind: "window"; id: number } | { kind: "area"; area: Area };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  detail: string;
}

export type ToolId = "select" | "shape" | "text" | "pixelate" | "spotlight" | "counter" | "draw" | "marker";
export type ShapeKind = "rectangle" | "ellipse" | "line" | "arrow";
export type StrokeWidth = "thin" | "regular" | "thick";
export type FillType = "noFill" | "transparent" | "fill";
export type BorderStyle = "solid" | "dashed";
export type ArrowType = "standard" | "curved" | "doubleEnded";
export type FontStyle = "simple" | "mono" | "rounded" | "scribbled";
export type TextStyle = "standard" | "pill" | "fill" | "border";
export type TextAlign = "left" | "center" | "right";
export type CounterType = "numbers" | "letters";
export type BackgroundKind = "none" | "color" | "gradient" | "wallpaper" | "image";

export interface WallpaperBlob {
  color: string;
  x: number;
  y: number;
  radius: number;
}

export interface WallpaperPreset {
  name: string;
  base: string;
  blobs: WallpaperBlob[];
}
export type BrowserFrame = "none" | "chromeLight" | "chromeDark" | "safariLight" | "safariDark" | "arcLight" | "arcDark";
export type Rotation = 0 | 90 | 180 | 270;
export type InspectorTab = "appearance" | "frame" | "overlays";

export interface Point {
  x: number;
  y: number;
}

export interface ShapeAnnotation {
  id: string;
  type: "shape";
  kind: ShapeKind;
  start: Point;
  end: Point;
  control: Point | null;
  color: string;
  strokeWidth: StrokeWidth;
  fillType: FillType;
  borderStyle: BorderStyle;
  arrowType: ArrowType;
}

export interface TextAnnotation {
  id: string;
  type: "text";
  position: Point;
  text: string;
  color: string;
  fontStyle: FontStyle;
  fontSize: number;
  textStyle: TextStyle;
  align: TextAlign;
}

export interface RegionAnnotation {
  id: string;
  type: "pixelate" | "spotlight";
  start: Point;
  end: Point;
  level: number;
}

export interface CounterAnnotation {
  id: string;
  type: "counter";
  position: Point;
  value: number;
  counterType: CounterType;
  size: number;
  color: string;
}

export interface StrokeAnnotation {
  id: string;
  type: "draw" | "marker";
  points: Point[];
  color: string;
  strokeWidth: StrokeWidth;
}

export interface ImageAnnotation {
  id: string;
  type: "image";
  start: Point;
  end: Point;
  source: string;
}

export type Annotation = ShapeAnnotation | TextAnnotation | RegionAnnotation | CounterAnnotation | StrokeAnnotation | ImageAnnotation;

export interface EditorBackground {
  kind: BackgroundKind;
  color: string;
  gradientIndex: number | null;
  gradientColors: [string, string];
  wallpaperIndex: number;
  image: string | null;
  blur: number;
  noise: number;
}

export interface EditorDocument {
  version: 1;
  rotation: Rotation;
  isFlipped: boolean;
  crop: Rect | null;
  annotations: Annotation[];
  spotlightOpacity: number;
  background: EditorBackground;
  padding: number;
  border: { radius: number; thickness: number; color: string };
  shadow: { opacity: number; blur: number; position: number };
  browser: { frame: BrowserFrame; url: string; title: string; size: number };
  framePresetId: string | null;
  watermark: { image: string | null; size: number; inset: number; position: number };
}

export interface ToolDefaults {
  shapeKind: ShapeKind;
  shapeColor: string;
  shapeStrokeWidth: StrokeWidth;
  shapeFillType: FillType;
  shapeBorderStyle: BorderStyle;
  arrowType: ArrowType;
  textColor: string;
  fontStyle: FontStyle;
  fontSize: number;
  textStyle: TextStyle;
  textAlign: TextAlign;
  pixelationLevel: number;
  counterType: CounterType;
  counterSize: number;
  counterColor: string;
  counterStart: number;
  drawColor: string;
  drawStrokeWidth: StrokeWidth;
  markerColor: string;
  markerStrokeWidth: StrokeWidth;
}

export interface EditorLayout {
  canvasWidth: number;
  canvasHeight: number;
  scale: number;
  unit: number;
  content: Rect;
  browserBar: Rect | null;
  frameBox: Rect;
  radius: number;
  borderWidth: number;
}

export interface FramePreset {
  id: string;
  group: string;
  title: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export interface EditorAssets {
  oriented: HTMLCanvasElement;
  images: Map<string, HTMLImageElement>;
  noise: HTMLCanvasElement;
}

export interface EditorPayload {
  record: CaptureRecord;
  document: EditorDocument | MotionDocument | null;
  cursorEvents: CursorEvent[] | null;
}

export type ZoomMode = "auto" | "manual";
export type MotionExportFormat = "mp4" | "gif";

export interface CursorEvent {
  timeMs: number;
  x: number;
  y: number;
  kind: "move" | "down" | "up";
}

export interface TimelineSegment {
  id: string;
  sourceStartMs: number;
  sourceEndMs: number;
  speed: number;
}

export interface ZoomRegion {
  id: string;
  startMs: number;
  endMs: number;
  scale: number;
  mode: ZoomMode;
  anchor: Point;
}

export interface MotionDocument {
  version: 1;
  kind: "motion";
  segments: TimelineSegment[];
  zooms: ZoomRegion[];
  appearance: EditorDocument;
  isMuted: boolean;
}

export interface MotionExportOptions {
  format: MotionExportFormat;
  frameRate: number;
  resolution: number;
}

export interface ZoomState {
  scale: number;
  center: Point;
}

export interface AudioClip {
  sourceStartMs: number;
  sourceEndMs: number;
  outputStartMs: number;
}

export interface MotionFinishRequest {
  id: string;
  stagedPath: string;
  audioClips: AudioClip[];
  shouldReplace: boolean;
  width: number;
  height: number;
  durationMs: number;
}
