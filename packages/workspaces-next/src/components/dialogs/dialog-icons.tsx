import { CLOSE_X_PATHS } from "@/components/icons/close-x";
export const RuleCheckIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="m5 12.5 4.5 4.5L19 7.5"></path>
  </svg>
);

export const RulePlusIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M12 5v14M5 12h14"></path>
  </svg>
);

export const FolderIcon = () => (
  <svg viewBox="0 0 24 24" className="fb-icon" aria-hidden="true">
    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.4l2 2h7.6A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"></path>
  </svg>
);

export const CloseIcon = () => (
  <svg fill="none" viewBox="0 0 14 14" width="14" height="14">
    {CLOSE_X_PATHS}
  </svg>
);

export const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path>
  </svg>
);

export const EyeIcon = ({ sizePx }: { sizePx?: number }) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
);

export const KeyIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="8" cy="15" r="4"></circle>
    <path d="m11 12 9-9M17 6l3 3M15 8l2 2"></path>
  </svg>
);

export const CopyIcon = () => (
  <svg viewBox="0 0 24 24">
    <rect x="8" y="8" width="12" height="12" rx="3"></rect>
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path>
  </svg>
);

export const DownloadIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14"></path>
  </svg>
);

export const BinIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path>
  </svg>
);
