export const PinIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
  </svg>
);

export const BranchIcon = () => (
  <svg className="sc-branch-icon" viewBox="0 0 24 24" width="11" height="11">
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="8" r="2.5" />
    <path d="M6 8.5v7M18 10.5c0 4-6 3-11 6" />
  </svg>
);

export const PencilIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const SparkleIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z" />
    <path d="M19 15v4M17 17h4" />
  </svg>
);

export const TrashIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
  </svg>
);

export const SnoozeIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 1.5M5 3 2 6M19 3l3 3" />
  </svg>
);

export const ChevronDownIcon = ({ size = 14 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// Iconsax copy, linear.
export const CopyIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M16 12.9v4.2c0 3.5-1.4 4.9-4.9 4.9H6.9C3.4 22 2 20.6 2 17.1v-4.2C2 9.4 3.4 8 6.9 8h4.2c3.5 0 4.9 1.4 4.9 4.9Z" />
    <path d="M22 6.9v4.2c0 3.5-1.4 4.9-4.9 4.9H16v-3.1C16 9.4 14.6 8 11.1 8H8V6.9C8 3.4 9.4 2 12.9 2h4.2C20.6 2 22 3.4 22 6.9Z" />
  </svg>
);
