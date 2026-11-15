import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { JSX } from "react";

const ScreenPaths = () => (
  <>
    <path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>
    <path d="M8 21h8M12 16v5"></path>
  </>
);

const DEVICE_ICONS: Record<string, () => JSX.Element> = {
  self: ScreenPaths,
  pc: ScreenPaths,
  router: () => (
    <>
      <rect x="3" y="13" width="18" height="7" rx="2"></rect>
      <path d="M7 16.5h.01M11 16.5h.01M8 9a6 6 0 0 1 8 0M5.5 6.5a10 10 0 0 1 13 0"></path>
    </>
  ),
  device: () => (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3"></rect>
      <circle cx="12" cy="12" r="3"></circle>
    </>
  ),
};

export const DeviceIcon = ({ kind }: { kind: string }) => {
  const Paths = DEVICE_ICONS[kind] ?? DEVICE_ICONS.device;
  return <svg viewBox="0 0 24 24" width="17" height="17">{Paths ? <Paths /> : null}</svg>;
};

export const CloseIcon = ({ sizePx }: { sizePx: number }) => (
  <svg fill="none" viewBox="0 0 14 14" width={sizePx} height={sizePx}>
    {CLOSE_X_PATHS}
  </svg>
);

export const FolderIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>
  </svg>
);

export const PencilIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
  </svg>
);

export const CopyIcon = ({ isCopied }: { isCopied: boolean }) =>
  isCopied ? (
    <svg viewBox="0 0 24 24" width="13" height="13">
      <path d="M20 6 9 17l-5-5"></path>
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="13" height="13">
      <rect x="9" y="9" width="11" height="11" rx="2"></rect>
      <path d="M5 15V5a2 2 0 0 1 2-2h10"></path>
    </svg>
  );

export const UploadIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30">
    <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"></path>
  </svg>
);
