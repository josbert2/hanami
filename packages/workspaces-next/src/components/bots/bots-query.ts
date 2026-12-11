import { queryOptions, useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { apiRequest } from "@/api/client";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import type { BotDraft } from "./bot-templates";
import { isWinkfoldMascot, winkfoldUrl } from "./winkfold/winkfold-mascot";

// Los bots (~/.config/react-scan-lens/bots.json), para la fila de mascotas, su chat y sus pestañas.

export type BotState = "wait" | "work" | "idle";

export interface Bot {
  createdAt?: string;
  id: string;
  name: string;
  description?: string;
  mascot: string;
  color?: string;
  avatar?: string;
  state?: BotState;
  workspaceId?: string;
  folder?: string;
  active?: boolean;
  staleDays?: number;
  notifications?: BotNotifications;
  automations?: BotAutomation[];
  /** Tus skills de ~/.claude/skills que le diste desde su panel. */
  skills?: string[];
}

export interface BotNotifications {
  permission: boolean;
  done: boolean;
  failed: boolean;
}

export interface BotAutomation {
  id: string;
  kind: "trigger" | "look" | "memory" | "schedule";
  name: string;
  detail: string;
  when: string;
  active: boolean;
  focus?: string;
  lastRunAt?: number;
  // La próxima corrida sola (la calcula el servidor); null si va por evento, a mano o está pausada.
  nextRunAt?: number | null;
}

// Los bots de antes de las automatizaciones muestran las dos de siempre (el servidor las guarda al primer cambio).
export const DEFAULT_AUTOMATIONS: BotAutomation[] = [
  { id: "mirar-alrededor", kind: "look", name: "Mirar alrededor", detail: "Solo lee y te deja hasta 3 sugerencias", when: "Cada mañana, 9:00", active: true },
  { id: "ordenar-memoria", kind: "memory", name: "Ordenar la memoria", detail: "Deja MEMORY.md como índice y pasa detalles a memory/", when: "Domingos, 23:00", active: true },
];
export const DEFAULT_NOTIFICATIONS: BotNotifications = { permission: true, done: true, failed: true };

export type BotPanelView = "inicio" | "conectores" | "chats" | "archivos" | "prompts" | "ajustes" | "aprendizaje" | { file: string };

interface BotPanelState {
  botId: string | null;
  view: BotPanelView;
  setView: (view: BotPanelView) => void;
}

// Qué bot muestra el panel lateral (superficie «bot») y en qué pestaña.
export const useBotPanelStore = create<BotPanelState>((set) => ({ botId: null, view: "inicio", setView: (view) => set({ view }) }));

export const openBotPanel = (botId: string, view: BotPanelView = "inicio") => {
  useBotPanelStore.setState({ botId, view });
  const panel = useSidePanelStore.getState();
  panel.setSurface("bot");
  if (!panel.isOpen) panel.setOpen(true);
};

// Pedir el diálogo «Nuevo bot» desde fuera de la barra de bots (el menú de un workspace); bots-strip lo abre.
export const useBotCreateRequest = create<{ draft: BotDraft | null }>(() => ({ draft: null }));
export const requestBotCreate = (draft: BotDraft) => useBotCreateRequest.setState({ draft });

export const BOT_DEFAULT_COLOR = "#7dd3fc";

export const botsQuery = queryOptions({ queryKey: ["bots"], queryFn: () => apiRequest<{ bots: Bot[] }>("/bots"), refetchInterval: 30_000 });

// Las mascotas «trazo-…» son SVG en /mascotas/trazo; las de Winkfold (wf:…) las dibuja el servidor; las de siempre, webp.
// Una de Winkfold sin cara fija sale del nombre del bot, y la paleta «Color del bot», de su color: por eso van en la URL.
export const mascotSrc = (mascot: string, name = "", color?: string) =>
  isWinkfoldMascot(mascot) ? winkfoldUrl(mascot, name, color) : mascot.startsWith("trazo-") ? `/mascotas/trazo/${mascot.slice(6)}.svg` : `/mascotas/${mascot}.webp`;

export const botImage = (bot: Pick<Bot, "id" | "mascot" | "avatar"> & Partial<Pick<Bot, "name" | "color">>) => (bot.avatar ? `/api/bots/${bot.id}/avatar` : mascotSrc(bot.mascot, bot.name, bot.color));

// El bot de un workspace (workspace.bot), o undefined si no es de un bot o la lista no llegó todavía.
export const useBot = (botId: string | undefined) => {
  const bots = useQuery({ ...botsQuery, enabled: Boolean(botId) });
  return botId ? bots.data?.bots.find((bot) => bot.id === botId) : undefined;
};

// Grupos de bots: comparten una sala (un workspace marcado bot: «grupo:<id>»).
export interface BotGroup {
  id: string;
  name: string;
  members: string[];
  folder?: string;
  workspaceId?: string;
  createdAt?: string;
}

export const GROUP_PREFIX = "grupo:";
export const isGroupRef = (ref: string | undefined) => Boolean(ref?.startsWith(GROUP_PREFIX));

export const botGroupsQuery = queryOptions({
  queryKey: ["bot-grupos"],
  queryFn: ({ signal }) => apiRequest<{ groups: BotGroup[] }>("/bot-grupos", { signal }),
});

// El grupo de una sala (por su ref «grupo:<id>») con sus bots, en el orden en que se eligieron.
export const useBotGroup = (ref: string | undefined) => {
  const isGroup = isGroupRef(ref);
  const groups = useQuery({ ...botGroupsQuery, enabled: isGroup });
  const bots = useQuery({ ...botsQuery, enabled: isGroup });
  const group = isGroup ? groups.data?.groups.find((entry) => entry.id === ref!.slice(GROUP_PREFIX.length)) : undefined;
  return group ? { ...group, bots: group.members.flatMap((id) => bots.data?.bots.filter((bot) => bot.id === id) ?? []) } : undefined;
};
