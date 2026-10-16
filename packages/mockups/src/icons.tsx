export const CheckIcon = ({ size = 14 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="icon-check">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

export const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" className="chevron">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const PlusIcon = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
