import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { ChipIconKind } from "./utils/tool-labels";

export const TraceChevron = () => (
  <svg className="trace-chevron" viewBox="0 0 24 24" width="13" height="13">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

export const RowChevron = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" className="chip-chevron">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

export const ChipIcon = ({ kind }: { kind: ChipIconKind }) => {
  if (kind === "write")
    return (
      <svg viewBox="0 0 24 24" width="13" height="13">
        <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />
      </svg>
    );
  if (kind === "run")
    return (
      <svg viewBox="0 0 24 24" width="13" height="13">
        <path d="M4 17l6-5-6-5M12 19h8" />
      </svg>
    );
  if (kind === "read")
    return (
      <svg viewBox="0 0 24 24" width="13" height="13">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
    );
  if (kind === "search")
    return (
      <svg viewBox="0 0 24 24" width="13" height="13">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>
    );
  if (kind === "book")
    return (
      <svg viewBox="0 0 24 24" width="13" height="13">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
        <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" className="chip-icon-think">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  );
};

export const TaskCheckIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

export const TaskXIcon = () => (
  <svg fill="none" viewBox="0 0 14 14" width="12" height="12">
    {CLOSE_X_PATHS}
  </svg>
);

export const TaskChevron = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" className="task-chevron">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

export const ForkIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <circle cx="6" cy="5" r="2" />
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="8" r="2" />
    <path d="M6 7v10" />
    <path d="M18 10c0 4-6 3-11.5 7.5" />
  </svg>
);

export const RewindIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const FoldChevron = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" className="turn-fold-chevron">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const ChipFileIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <path d="M14 3v5h5" />
  </svg>
);

export const ChipReferenceIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </svg>
);

export const ChipTerminalIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="m5 8 4 4-4 4M12 17h7" />
  </svg>
);

export const AnnotationIcon = () => (
  <svg viewBox="0 0 24 24" className="ichip-icon" aria-hidden="true">
    <path d="M4 5h16v11H9l-5 4z" />
    <path d="M12 8v5M9.5 10.5h5" />
  </svg>
);

export const BoardIcon = () => (
  <svg viewBox="0 0 24 24" className="ichip-icon" aria-hidden="true">
    <rect x="3" y="4" width="5" height="16" rx="1.5" />
    <rect x="10" y="4" width="5" height="10" rx="1.5" />
    <rect x="17" y="4" width="4" height="6" rx="1.5" />
  </svg>
);

export const MessageCopyIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </svg>
);

export const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const ResumeIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const FolderIcon = ({ size }: { size: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
  </svg>
);

export const TerminalIcon = () => (
  <svg viewBox="0 0 24 24" className="perm-icon" aria-hidden="true">
    <path d="M9.2 17.19a.74.74 0 0 1-.38-.11.75.75 0 0 1-.26-1.03l5.33-8.89a.75.75 0 0 1 1.29.77l-5.33 8.89a.75.75 0 0 1-.65.37Z" />
    <path d="M16.87 22.75h-10A5.76 5.76 0 0 1 1.12 17V7a5.76 5.76 0 0 1 5.75-5.75h10A5.76 5.76 0 0 1 22.62 7v10a5.76 5.76 0 0 1-5.75 5.75Zm-10-20A4.26 4.26 0 0 0 2.62 7v10a4.26 4.26 0 0 0 4.25 4.25h10A4.26 4.26 0 0 0 21.12 17V7a4.26 4.26 0 0 0-4.25-4.25h-10Z" />
  </svg>
);

export const EyeIcon = () => (
  <svg viewBox="0 0 24 24" className="perm-icon" aria-hidden="true">
    <path d="M12 16.33a4.33 4.33 0 1 1 0-8.66 4.33 4.33 0 0 1 0 8.66Zm0-7.16a2.83 2.83 0 1 0 0 5.66 2.83 2.83 0 0 0 0-5.66Z" />
    <path d="M12 21.02c-3.76 0-7.31-2.2-9.75-6.02-1.06-1.65-1.06-4.34 0-6 2.45-3.82 6-6.02 9.75-6.02s7.3 2.2 9.74 6.02c1.06 1.65 1.06 4.34 0 6-2.44 3.82-5.99 6.02-9.74 6.02Zm0-16.54c-3.23 0-6.32 1.94-8.48 5.33-.75 1.17-.75 3.21 0 4.38 2.16 3.39 5.25 5.33 8.48 5.33s6.32-1.94 8.48-5.33c.75-1.17.75-3.21 0-4.38C18.32 6.42 15.23 4.48 12 4.48Z" />
  </svg>
);

export const CloseIcon = ({ size }: { size: number }) => (
  <svg fill="none" viewBox="0 0 14 14" width={size} height={size}>
    {CLOSE_X_PATHS}
  </svg>
);

export const PermFolderIcon = () => (
  <svg viewBox="0 0 24 24" className="perm-icon" aria-hidden="true">
    <path d="M17 22.75H7c-4.41 0-5.75-1.34-5.75-5.75V7c0-4.41 1.34-5.75 5.75-5.75h1.5c1.75 0 2.3.57 3 1.5l1.5 2c.33.44.38.5 1 .5h3c4.41 0 5.75 1.34 5.75 5.75v6c0 4.41-1.34 5.75-5.75 5.75Zm-10-20c-3.58 0-4.25.68-4.25 4.25v10c0 3.57.67 4.25 4.25 4.25h10c3.58 0 4.25-.68 4.25-4.25v-6c0-3.57-.67-4.25-4.25-4.25h-3c-1.28 0-1.7-.44-2.2-1.1l-1.5-2c-.52-.69-.68-.9-1.8-.9H7Z" />
    <path d="M20 7.13a.75.75 0 0 1-.75-.75V5c0-1.58-.67-2.25-2.25-2.25H8a.75.75 0 0 1 0-1.5h9c2.42 0 3.75 1.33 3.75 3.75v1.38c0 .41-.34.75-.75.75Z" />
  </svg>
);

export const ShieldTickIcon = () => (
  <svg viewBox="0 0 24 24" className="perm-icon" aria-hidden="true">
    <path d="M12 22.76c-1.09 0-2.17-.32-3.02-.95l-4.3-3.21c-1.14-.85-2.03-2.63-2.03-4.04V7.12c0-1.54 1.13-3.18 2.58-3.72l4.99-1.87c.99-.37 2.55-.37 3.54 0l4.99 1.87c1.45.54 2.58 2.18 2.58 3.72v7.43c0 1.42-.89 3.19-2.03 4.04l-4.3 3.21c-.83.64-1.91.96-3 .96Zm-1.25-19.82L5.76 4.81c-.85.32-1.6 1.4-1.6 2.32v7.43c0 .95.67 2.28 1.42 2.84l4.3 3.21c1.15.86 3.09.86 4.25 0l4.3-3.21c.76-.57 1.42-1.89 1.42-2.84V7.12c0-.91-.75-1.99-1.6-2.32l-4.99-1.87c-.68-.24-1.84-.24-2.51.01Z" />
    <path d="M10.66 14.23a.74.74 0 0 1-.53-.22l-1.61-1.61a.754.754 0 0 1 0-1.06c.29-.29.77-.29 1.06 0l1.08 1.08 3.77-3.77c.29-.29.77-.29 1.06 0 .29.29.29.77 0 1.06l-4.3 4.3c-.15.15-.34.22-.53.22Z" />
  </svg>
);
