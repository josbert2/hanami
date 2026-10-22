// What the Linux desktop app (packages/workspaces-linux/src/preload.cjs) exposes; absent in the browser.
interface DesktopWindowState {
  isMaximized: boolean;
  isFullScreen: boolean;
  isFocused: boolean;
}

interface DesktopAttention {
  count: number;
  isUrgent: boolean;
  title: string;
  icon: string;
}

interface DesktopUpdateStatus {
  state: "idle" | "checking" | "none" | "available" | "downloading" | "ready" | "error";
  version?: string;
  size?: number;
  releaseDate?: string;
  percent?: number;
  transferred?: number;
  bytesPerSecond?: number;
  message?: string;
  checkedAt?: number;
}

interface DesktopAppInfo {
  version: string;
  isPackaged: boolean;
  canCancelDownload?: boolean;
  update: DesktopUpdateStatus;
}

interface DesktopBridge {
  platform: string;
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  quit: () => void;
  show?: () => void;
  setAttention: (attention: DesktopAttention) => void;
  getState: () => Promise<DesktopWindowState>;
  onState: (listener: (state: DesktopWindowState) => void) => () => void;
  // Since 0.2.1: older installs don't have them.
  getAppInfo?: () => Promise<DesktopAppInfo>;
  checkForUpdates?: () => Promise<DesktopUpdateStatus>;
  downloadUpdate?: () => void;
  cancelDownload?: () => void;
  installUpdate?: () => void;
  onUpdate?: (listener: (status: DesktopUpdateStatus) => void) => () => void;
}

interface Window {
  workspacesDesktop?: DesktopBridge;
}
