import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { onOfficeHydrated, persistOffice } from "./office-sync";
import { gatherUrl } from "@/components/views/office/gather-images";
import {
  TEAM_OFFICE_COUCH_TAG,
  TEAM_OFFICE_DESK_LEFTS_PX,
  TEAM_OFFICE_DESK_TOP_PX,
  TEAM_OFFICE_HEIGHT_PX,
  TEAM_OFFICE_LOUNGE_SEATS,
  TEAM_OFFICE_MAP_HTML,
  TEAM_OFFICE_ME_START,
  TEAM_OFFICE_SOLIDS,
  TEAM_OFFICE_WIDTH_PX,
} from "./team-office-map";
import { TEAM_ROOMS, type TeamRoom } from "./team-rooms";

export interface OfficeTemplate {
  id: string;
  style: string;
  deskType: string;
  desks: number;
  file: string;
  thumb: string;
  mask: string;
  width: number;
  height: number;
  start: { x: number; y: number };
}

interface OfficeMask {
  cell: number;
  columns: number;
  rows: number;
  bits: string;
}

interface MapSpot {
  left: number;
  top: number;
}

// The office "Tú" walks: Lens' own plan (rooms, desks, couch) or a Gather template picked in Plantillas (just its
// picture, a walk mask guessed from it and spots for the agents near the middle).
export interface OfficeLayout {
  id: string;
  width: number;
  height: number;
  mapHtml: string | null;
  imageUrl: string | null;
  rooms: readonly TeamRoom[];
  meStart: { x: number; y: number };
  // Agents working sit here (Lens: at the desks, facing up); free ones wait at the lounge spots.
  deskSpots: readonly MapSpot[];
  hasDesks: boolean;
  deskTop: number;
  loungeSpots: readonly MapSpot[];
  loungeTag: MapSpot;
  isBlocked: (left: number, top: number, width: number, height: number) => boolean;
}

export const LENS_LAYOUT_ID = "lens";
// Gather plans are drawn with 32 px tiles; the office map is at 2× (an avatar is 64 px).
const TEMPLATE_SCALE = 2;
const AGENT_GAP_PX = 72;
const STORAGE_PREFIX = "lens-office-template:";

const overlapsRect = (solids: readonly (readonly [number, number, number, number])[], left: number, top: number, width: number, height: number) =>
  solids.some(([solidLeft, solidTop, solidWidth, solidHeight]) => left < solidLeft + solidWidth && left + width > solidLeft && top < solidTop + solidHeight && top + height > solidTop);

export const LENS_LAYOUT: OfficeLayout = {
  id: LENS_LAYOUT_ID,
  width: TEAM_OFFICE_WIDTH_PX,
  height: TEAM_OFFICE_HEIGHT_PX,
  mapHtml: TEAM_OFFICE_MAP_HTML,
  imageUrl: null,
  rooms: TEAM_ROOMS,
  meStart: TEAM_OFFICE_ME_START,
  deskSpots: TEAM_OFFICE_DESK_LEFTS_PX.map((deskLeft) => ({ left: deskLeft + 32, top: TEAM_OFFICE_DESK_TOP_PX + 36 })),
  hasDesks: true,
  deskTop: TEAM_OFFICE_DESK_TOP_PX,
  loungeSpots: TEAM_OFFICE_LOUNGE_SEATS,
  loungeTag: TEAM_OFFICE_COUCH_TAG,
  isBlocked: (left, top, width, height) => overlapsRect(TEAM_OFFICE_SOLIDS, left, top, width, height),
};

const decodeMask = (mask: OfficeMask) => {
  const binary = atob(mask.bits);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  const cellPx = mask.cell * TEMPLATE_SCALE;
  return (left: number, top: number, width: number, height: number) => {
    const firstColumn = Math.max(0, Math.floor(left / cellPx));
    const lastColumn = Math.min(mask.columns - 1, Math.floor((left + width - 1) / cellPx));
    const firstRow = Math.max(0, Math.floor(top / cellPx));
    const lastRow = Math.min(mask.rows - 1, Math.floor((top + height - 1) / cellPx));
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const bit = row * mask.columns + column;
        if (((bytes[bit >> 3] ?? 0) >> (bit & 7)) & 1) return true;
      }
    }
    return false;
  };
};

const templateLayout = (template: OfficeTemplate, mask: OfficeMask): OfficeLayout => {
  const start = { x: template.start.x * TEMPLATE_SCALE, y: template.start.y * TEMPLATE_SCALE };
  const spotsFrom = (offsetY: number) => Array.from({ length: 4 }, (_unused, index) => ({ left: start.x + AGENT_GAP_PX * (index + 1), top: start.y + offsetY }));
  const loungeSpots = spotsFrom(0);
  return {
    id: template.id,
    width: template.width * TEMPLATE_SCALE,
    height: template.height * TEMPLATE_SCALE,
    mapHtml: null,
    imageUrl: gatherUrl(template.file),
    rooms: [],
    meStart: start,
    deskSpots: spotsFrom(0),
    hasDesks: false,
    deskTop: start.y,
    loungeSpots,
    loungeTag: { left: start.x + AGENT_GAP_PX * 2.5 + 32, top: start.y - 24 },
    isBlocked: decodeMask(mask),
  };
};

export const officeTemplatesQuery = {
  queryKey: ["gather", "office-templates"],
  queryFn: async (): Promise<OfficeTemplate[]> => {
    const response = await fetch("/gather/templates/index.json").catch(() => null);
    const data: unknown = response?.ok ? await response.json() : [];
    return Array.isArray(data) ? data : [];
  },
  staleTime: Number.POSITIVE_INFINITY,
};

interface OfficeTemplateState {
  byWorkspace: Record<string, string>;
  choose: (workspaceId: string, templateId: string) => void;
}

const readChosen = (workspaceId: string) => {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${workspaceId}`) ?? LENS_LAYOUT_ID;
  } catch {
    return LENS_LAYOUT_ID;
  }
};

export const useOfficeTemplateStore = create<OfficeTemplateState>((set) => ({
  byWorkspace: {},
  choose: (workspaceId, templateId) => {
    persistOffice(`${STORAGE_PREFIX}${workspaceId}`, templateId);
    set((state) => ({ byWorkspace: { ...state.byWorkspace, [workspaceId]: templateId } }));
  },
}));

onOfficeHydrated(() => useOfficeTemplateStore.setState({ byWorkspace: {} }));

// The office of a workspace: the chosen Gather template once its mask has loaded, Lens' own plan otherwise.
export const useChosenOfficeTemplateId = (workspaceId: string) => useOfficeTemplateStore((state) => state.byWorkspace[workspaceId]) ?? readChosen(workspaceId);

export const useOfficeLayout = (workspaceId: string): OfficeLayout => {
  const chosenId = useChosenOfficeTemplateId(workspaceId);
  const templates = useQuery({ ...officeTemplatesQuery, enabled: chosenId !== LENS_LAYOUT_ID }).data ?? [];
  const template = templates.find((candidate) => candidate.id === chosenId);
  const layout = useQuery({
    queryKey: ["gather", "office-template-layout", chosenId],
    enabled: Boolean(template),
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      if (!template) return null;
      const mask: OfficeMask = await fetch(gatherUrl(template.mask)).then((response) => response.json());
      return templateLayout(template, mask);
    },
  }).data;
  return layout ?? LENS_LAYOUT;
};
