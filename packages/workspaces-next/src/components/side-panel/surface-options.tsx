import type { ReactNode } from "react";
import type { SurfaceId } from "./side-panel-types";

export interface SurfaceOption {
  surface: SurfaceId | null;
  label: string;
  hotkey: string;
  icon: ReactNode;
  hasChevron?: boolean;
  isOcio?: boolean;
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16">
    {children}
  </svg>
);

const PR_ICON = (
  <Icon>
    <circle cx="6" cy="6" r="2.5"></circle>
    <circle cx="6" cy="18" r="2.5"></circle>
    <circle cx="18" cy="18" r="2.5"></circle>
    <path d="M6 8.5v7M18 15.5V11a3 3 0 0 0-3-3h-3"></path>
  </Icon>
);

// Same order, icons and keys as the legacy "Abrir una superficie" grid; the two PR entries are still "Pronto".
export const SURFACE_OPTIONS: SurfaceOption[] = [
  {
    surface: "browser",
    label: "Navegador",
    hotkey: "B",
    hasChevron: true,
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path>
      </Icon>
    ),
  },
  {
    surface: "terminal",
    label: "Terminal",
    hotkey: "T",
    icon: (
      <Icon>
        <rect x="3" y="4" width="18" height="16" rx="2"></rect>
        <path d="m7 10 3 2-3 2M12 15h4"></path>
      </Icon>
    ),
  },
  {
    surface: "files",
    label: "Archivos",
    hotkey: "F",
    icon: (
      <Icon>
        <path d="M15 2H8a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V6z"></path>
        <path d="M15 2v4h4M4 7v13a2 2 0 0 0 2 2h9"></path>
      </Icon>
    ),
  },
  {
    surface: "diff",
    label: "Diff",
    hotkey: "D",
    icon: (
      <Icon>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <path d="M14 2v6h6M12 11v6M9 14h6"></path>
      </Icon>
    ),
  },
  { surface: null, label: "Pull request", hotkey: "P", icon: PR_ICON },
  { surface: null, label: "PRs vinculados", hotkey: "L", icon: PR_ICON },
  {
    surface: "mockups",
    label: "Mockups",
    hotkey: "K",
    icon: (
      <Icon>
        <rect x="3" y="4" width="18" height="16" rx="2.5"></rect>
        <path d="M3 9h18M8 13h8M8 16h5"></path>
      </Icon>
    ),
  },
  {
    surface: "references",
    label: "Referencias",
    hotkey: "R",
    icon: (
      <Icon>
        <rect x="3" y="3" width="7" height="9" rx="1.5"></rect>
        <rect x="14" y="3" width="7" height="5" rx="1.5"></rect>
        <rect x="14" y="12" width="7" height="9" rx="1.5"></rect>
        <rect x="3" y="16" width="7" height="5" rx="1.5"></rect>
      </Icon>
    ),
  },
  {
    surface: "history",
    label: "Historial",
    hotkey: "H",
    icon: (
      <Icon>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
        <path d="M3 3v5h5M12 7v5l3 2"></path>
      </Icon>
    ),
  },
  {
    surface: "github",
    label: "GitHub",
    hotkey: "G",
    icon: (
      <Icon>
        <circle cx="6" cy="6" r="2.5"></circle>
        <circle cx="6" cy="18" r="2.5"></circle>
        <circle cx="18" cy="18" r="2.5"></circle>
        <path d="M6 8.5v7M18 15.5V10a3 3 0 0 0-3-3h-4"></path>
        <path d="m13 5-2 2 2 2"></path>
      </Icon>
    ),
  },
  {
    surface: "agents",
    label: "Agentes",
    hotkey: "A",
    icon: (
      <Icon>
        <rect x="4" y="8" width="16" height="12" rx="3"></rect>
        <path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"></path>
      </Icon>
    ),
  },
  {
    surface: "device",
    label: "Dispositivo",
    hotkey: "M",
    icon: (
      <Icon>
        <rect x="7" y="2" width="10" height="20" rx="2.5"></rect>
        <path d="M11 18h2"></path>
      </Icon>
    ),
  },
  {
    surface: "music",
    label: "Música",
    hotkey: "U",
    isOcio: true,
    icon: (
      <Icon>
        <path d="M9 18V5l11-2v13"></path>
        <circle cx="6" cy="18" r="3"></circle>
        <circle cx="17" cy="16" r="3"></circle>
      </Icon>
    ),
  },
  {
    surface: "water",
    label: "Agua",
    hotkey: "W",
    isOcio: true,
    icon: (
      <Icon>
        <path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"></path>
      </Icon>
    ),
  },
  {
    surface: "video",
    label: "Video",
    hotkey: "V",
    isOcio: true,
    icon: (
      <Icon>
        <rect x="3" y="5" width="13" height="14" rx="3"></rect>
        <path d="m16 10 5-3v10l-5-3"></path>
      </Icon>
    ),
  },
];

export const surfaceOptionOf = (surface: SurfaceId) =>
  SURFACE_OPTIONS.find((option) => option.surface === surface);
