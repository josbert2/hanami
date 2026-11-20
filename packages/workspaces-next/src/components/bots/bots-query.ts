import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

// Los bots (~/.config/react-scan-lens/bots.json), para la fila de mascotas, su chat y sus pestañas.

export type BotState = "wait" | "work" | "idle";

export interface Bot {
  id: string;
  name: string;
  description?: string;
  mascot: string;
  color?: string;
  avatar?: string;
  state?: BotState;
  workspaceId?: string;
}

export const BOT_DEFAULT_COLOR = "#7dd3fc";

export const botsQuery = queryOptions({ queryKey: ["bots"], queryFn: () => apiRequest<{ bots: Bot[] }>("/bots"), refetchInterval: 30_000 });

export const botImage = (bot: Pick<Bot, "id" | "mascot" | "avatar">) => (bot.avatar ? `/api/bots/${bot.id}/avatar` : `/mascotas/${bot.mascot}.webp`);

// El bot de un workspace (workspace.bot), o undefined si no es de un bot o la lista no llegó todavía.
export const useBot = (botId: string | undefined) => {
  const bots = useQuery({ ...botsQuery, enabled: Boolean(botId) });
  return botId ? bots.data?.bots.find((bot) => bot.id === botId) : undefined;
};
