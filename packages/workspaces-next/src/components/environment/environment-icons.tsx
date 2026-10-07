import type { ReactNode } from "react";

// Lucide strokes (stroke and size come from .env-icon in environment-panel.css).
const Stroke = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg className="env-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    {children}
  </svg>
);

export const ServerIcon = () => (
  <Stroke>
    <rect width="20" height="8" x="2" y="2" rx="2" />
    <rect width="20" height="8" x="2" y="14" rx="2" />
    <path d="M6 6h.01M6 18h.01" />
  </Stroke>
);

export const FolderIcon = () => (
  <Stroke>
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
  </Stroke>
);

export const WrenchIcon = () => (
  <Stroke>
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </Stroke>
);

export const GitBranchIcon = ({ size = 18 }: { size?: number }) => (
  <Stroke size={size}>
    <path d="M6 3v12" />
    <circle cx="18" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <path d="M18 9a9 9 0 0 1-9 9" />
  </Stroke>
);

export const CloudUploadIcon = () => (
  <Stroke>
    <path d="M12 13v8" />
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
    <path d="m8 17 4-4 4 4" />
  </Stroke>
);

export const CloudDownloadIcon = () => (
  <Stroke size={16}>
    <path d="M12 13v8l-4-4" />
    <path d="m12 21 4-4" />
    <path d="M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284" />
  </Stroke>
);

export const FileDiffIcon = () => (
  <Stroke>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
    <path d="M9 10h6M12 13V7M9 17h6" />
  </Stroke>
);

export const ChevronDownIcon = () => (
  <Stroke size={14}>
    <path d="m6 9 6 6 6-6" />
  </Stroke>
);

export const CheckIcon = () => (
  <Stroke size={14}>
    <path d="M20 6 9 17l-5-5" />
  </Stroke>
);

export const TerminalIcon = () => (
  <Stroke size={16}>
    <path d="m4 17 6-6-6-6M12 19h8" />
  </Stroke>
);

export const FolderOpenIcon = () => (
  <Stroke size={16}>
    <path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />
  </Stroke>
);

export const CopyIcon = () => (
  <Stroke size={16}>
    <rect width="14" height="14" x="8" y="8" rx="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </Stroke>
);

export const RefreshIcon = () => (
  <Stroke size={16}>
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v-5" />
  </Stroke>
);

export const PlusIcon = () => (
  <Stroke size={16}>
    <path d="M5 12h14M12 5v14" />
  </Stroke>
);

export const CodeIcon = () => (
  <Stroke size={16}>
    <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />
  </Stroke>
);

// The brand mark keeps its own blue (--env-vscode); every other icon follows the theme.
export const VsCodeIcon = ({ size = 18 }: { size?: number }) => (
  <svg className="env-brand-vscode" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d="M23.15 2.587 18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z" />
  </svg>
);

export const PinIcon = () => (
  <Stroke size={15}>
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
  </Stroke>
);

export const CloseIcon = () => (
  <Stroke size={15}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Stroke>
);
