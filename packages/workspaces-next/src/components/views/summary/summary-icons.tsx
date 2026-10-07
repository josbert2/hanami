import { SUMMARY_ICON_SIZE_PX as ICON_SIZE_PX } from "./summary-constants";

interface SummaryIconProps {
  sizePx?: number;
}

export const DoneIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="m8.5 12.2 2.3 2.3 4.7-4.8"></path>
  </svg>
);

export const PauseIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="M10 9v6M14 9v6"></path>
  </svg>
);

export const BoardIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <rect x="3" y="4" width="5" height="16" rx="1.5"></rect>
    <rect x="10" y="4" width="5" height="11" rx="1.5"></rect>
    <rect x="17" y="4" width="4" height="7" rx="1.5"></rect>
  </svg>
);

export const BranchIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <circle cx="6" cy="5" r="2.5"></circle>
    <circle cx="6" cy="19" r="2.5"></circle>
    <circle cx="18" cy="12" r="2.5"></circle>
    <path d="M6 7.5v9M6 8a5 5 0 0 0 5 4h4.5"></path>
  </svg>
);

export const ShieldIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <path d="M12 3 5 5.8v5.6c0 4.3 2.9 7.6 7 9.6 4.1-2 7-5.3 7-9.6V5.8Z"></path>
    <path d="m9.5 12 1.8 1.8 3.4-3.5"></path>
  </svg>
);

export const ClockIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="M12 7v5l3 2"></path>
  </svg>
);

export const AlertIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="M12 7.5v5.5M12 16.5h.01"></path>
  </svg>
);

export const FileIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path>
    <path d="M14 3v5h5M9 13h6M9 17h4"></path>
  </svg>
);

export const CloudOffIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 17.7 8.6 4.7 4.7 0 0 1 17 18"></path>
    <path d="m10 14 4 4M14 14l-4 4"></path>
  </svg>
);

export const HeartIcon = ({ sizePx = ICON_SIZE_PX }: SummaryIconProps) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx} aria-hidden="true">
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"></path>
  </svg>
);
