import type { ReactNode } from "react";
import type { PaletteIconName } from "./palette-types";

const ICON_PATHS: Record<PaletteIconName, ReactNode> = {
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  bolt: <path d="M13 3 4 14h7l-1 7 9-11h-7Z" />,
  you: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2Zm0 0A1.5 1.5 0 0 0 5.5 21H19" />
      <path d="M9 7h6" />
    </>
  ),
  claude: <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />,
};

export const PaletteIcon = ({ name }: { name: PaletteIconName }) => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    {ICON_PATHS[name]}
  </svg>
);

export const PaletteSearchIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
