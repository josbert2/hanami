import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { create } from "zustand";
import { sessionsQuery } from "@/api/queries";
import { CloseIcon } from "@/components/bots/bot-icons";
import { type Bot, BOT_DEFAULT_COLOR, botImage, botsQuery } from "@/components/bots/bots-query";
import { ThreadMain } from "@/components/thread/thread-main";
import { PaneScopeContext } from "@/hooks/use-current-workspace";
import "@/styles/split-view.css";

// El chat de cada bot dentro de Equipos, a la derecha y con pestañas: abres a varios y pasas de uno a otro sin salir
// de la vista. Muestra su sesión más reciente (o la de la tarea que abriste); para escribir, abre la sesión completa.

interface ChatTab {
  botId: string;
  // null: la sesión más reciente del bot.
  sessionId: string | null;
}

interface BotChatState {
  tabs: ChatTab[];
  activeBotId: string | null;
  open: (botId: string, sessionId?: string | null) => void;
  close: (botId: string) => void;
}

export const useBotChatStore = create<BotChatState>((set) => ({
  tabs: [],
  activeBotId: null,
  open: (botId, sessionId = null) =>
    set((state) => ({
      activeBotId: botId,
      tabs: state.tabs.some((tab) => tab.botId === botId) ? state.tabs.map((tab) => (tab.botId === botId ? { botId, sessionId: sessionId ?? tab.sessionId } : tab)) : [...state.tabs, { botId, sessionId }],
    })),
  close: (botId) =>
    set((state) => {
      const index = state.tabs.findIndex((tab) => tab.botId === botId);
      const tabs = state.tabs.filter((tab) => tab.botId !== botId);
      const activeBotId = state.activeBotId === botId ? (tabs[Math.min(index, tabs.length - 1)]?.botId ?? null) : state.activeBotId;
      return { tabs, activeBotId };
    }),
}));

const ChatBody = ({ bot, sessionId }: { bot: Bot; sessionId: string | null }) => {
  const navigate = useNavigate();
  const workspaceId = bot.workspaceId ?? "";
  const sessions = useQuery({ ...sessionsQuery(workspaceId), enabled: Boolean(workspaceId) }).data;
  const shown = sessionId ?? [...(sessions ?? [])].sort((a, b) => b.lastModified - a.lastModified)[0]?.sessionId ?? null;
  if (!workspaceId) return <p className="team-chat-empty">Este bot todavía no tiene workspace.</p>;
  if (!shown) return <p className="team-chat-empty">{sessions ? `${bot.name} todavía no tiene chats. Lánzale una tarea o escríbele.` : "Cargando…"}</p>;
  return (
    <PaneScopeContext.Provider value={{ workspaceId, sessionId: shown }}>
      <ThreadMain
        composer={
          <button type="button" className="split-pane-write" onClick={() => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: shown } })}>
            Escribirle a {bot.name}
          </button>
        }
      />
    </PaneScopeContext.Provider>
  );
};

export const BotChatDock = () => {
  const { tabs, activeBotId, open, close } = useBotChatStore();
  const bots = useQuery(botsQuery).data?.bots ?? [];
  const active = tabs.find((tab) => tab.botId === activeBotId);
  const activeBot = bots.find((bot) => bot.id === active?.botId);
  if (!tabs.length) return null;
  return (
    <aside className="team-chat" aria-label="Chats de los bots">
      <div className="team-chat-tabs" role="tablist" aria-label="Bots abiertos">
        {tabs.map((tab) => {
          const bot = bots.find((entry) => entry.id === tab.botId);
          const isActive = tab.botId === activeBotId;
          return (
            <div key={tab.botId} className="team-chat-tab" data-active={isActive || undefined}>
              <button type="button" role="tab" aria-selected={isActive} onClick={() => open(tab.botId)}>
                {bot ? <img src={botImage(bot)} alt="" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }} /> : null}
                <span>{bot?.name ?? tab.botId}</span>
              </button>
              <button type="button" className="team-chat-tab-close" aria-label={`Cerrar el chat de ${bot?.name ?? tab.botId}`} onClick={() => close(tab.botId)}>
                <CloseIcon />
              </button>
            </div>
          );
        })}
      </div>
      <div className="team-chat-body" role="tabpanel">
        {activeBot && active ? <ChatBody key={`${activeBot.id}-${active.sessionId ?? ""}`} bot={activeBot} sessionId={active.sessionId} /> : null}
      </div>
    </aside>
  );
};
