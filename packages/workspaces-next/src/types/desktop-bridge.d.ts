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
}

interface Window {
  workspacesDesktop?: DesktopBridge;
}
