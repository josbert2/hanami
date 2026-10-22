const ICON_PATHS: Record<string, string> = {
  back: "M15 18l-6-6 6-6",
  forward: "M9 18l6-6-6-6",
  reload: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  rotate: "M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  touch: "M9 11V5a2 2 0 0 1 4 0v5M13 10a2 2 0 0 1 4 0v1M17 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L4 14a2 2 0 0 1 3.4-2L9 14",
  inspect: "M3 3l7 17 2.5-7.5L20 10zM13 13l6 6",
  ruler: "M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  close: "M6 6l12 12M18 6L6 18",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  trash: "M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3",
  chevron: "M6 9l6 6 6-6",
  "lens-inspect": "M5 3h2M11 3h2M17 3h2M3 5v2M3 11v2M21 5v2M5 21h2M3 17v2M11 11l9 3.5-4 1.5-1.5 4z",
  play: "M7 4l13 8-13 8z",
  annotate: "M4 5h16v11H9l-5 4zM12 8v5M9.5 10.5h5",
  record: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
};

// Iconsax bulk set, inlined as a sprite in index.html.
const SPRITE_ICONS = new Set([
  "mouse-cursor", "touch-finger", "scan", "comment", "copy", "camera", "flash", "more", "refresh", "rotate-left",
  "arrow-left", "arrow-right3", "arrow-right4", "arrow-down", "rotate-2", "record-circle", "cpu", "wifi", "mobile",
  "eye", "maximize-4", "send-2",
]);

export const Icon = ({ name, size = 14 }: { name: string; size?: number }) =>
  SPRITE_ICONS.has(name) ? (
    <svg width={size} height={size} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  ) : (
    <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={ICON_PATHS[name]} />
  </svg>
);
