// The width options in the dock, as small device outlines.
export const DeviceIcon = ({ device }: { device: string }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    {device === "mobile" ? <rect x="7" y="3" width="10" height="18" rx="2.5" /> : null}
    {device === "tablet" ? <rect x="5" y="3" width="14" height="18" rx="2.5" /> : null}
    {device === "desktop" ? (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M9 20h6M12 16v4" />
      </>
    ) : null}
    {device === "auto" ? <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" /> : null}
  </svg>
);
