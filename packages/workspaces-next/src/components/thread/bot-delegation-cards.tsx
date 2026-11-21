import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRunsStore } from "@/live/runs-store";
import { type BotDelegation, useBotDelegationsStore } from "./bot-delegations-store";
import { useSessionTabsStore } from "./session-tabs-store";
import { SubagentCards } from "./subagent-cards";
import { sessionItemsQuery } from "./thread-queries";
import type { SubagentCardData } from "./utils/subagent-card";

const NO_DELEGATIONS: BotDelegation[] = [];
const SUMMARY_CHARS = 220;
const TAB_TITLE_CHARS = 60;
// Sin corrida a la vista pasado este rato (se recargó la página), se da por terminada.
const RUN_ARRIVAL_MS = 15_000;

// El bot trabaja en su propio chat: la tarjeta sigue su corrida y, cuando termina, muestra su última respuesta.
const DelegationCard = ({ delegation }: { delegation: BotDelegation }) => {
  const run = useRunsStore((state) => state.runs[delegation.runId] ?? state.finishedRuns[delegation.runId]);
  const isLive = run?.state === "working" || run?.state === "approval";
  const botSessionId = run?.sessionId ?? delegation.botSessionId ?? null;
  useEffect(() => {
    if (!botSessionId || botSessionId === delegation.botSessionId) return;
    useBotDelegationsStore.getState().setBotSession(delegation.key, botSessionId);
    // Cada tarea que le pasas llega como una pestaña nueva del bot, con lo que le pediste de título.
    useSessionTabsStore.getState().rememberTab({ workspaceId: delegation.workspaceId, sessionId: botSessionId, title: delegation.text.slice(0, TAB_TITLE_CHARS) });
  }, [botSessionId, delegation.botSessionId, delegation.key, delegation.workspaceId, delegation.text]);
  const items = useQuery({ ...sessionItemsQuery(delegation.workspaceId, botSessionId ?? ""), enabled: Boolean(botSessionId) && !isLive }).data;
  const answer = [...(items ?? [])].reverse().find((item) => item.kind === "text" && item.role === "assistant");
  const output = answer?.kind === "text" ? answer.text : "";
  const isWaitingRun = !run && !output && Date.now() - delegation.at < RUN_ARRIVAL_MS;
  const status = isLive || isWaitingRun ? "running" : run?.state === "error" ? "failed" : "done";
  const card: SubagentCardData = {
    key: `bot-delegation:${delegation.key}`,
    bot: delegation.botId,
    name: delegation.botId,
    task: delegation.text,
    status,
    stepCount: 0,
    current: run?.state === "approval" ? "Te necesita en su chat" : run?.activity || "Pensando su respuesta",
    summary: output.replace(/\s+/g, " ").slice(0, SUMMARY_CHARS),
    output,
    steps: [],
    foot: "Respondió en su chat",
  };
  return <SubagentCards cards={[card]} />;
};

export const BotDelegationCards = ({ sessionId }: { sessionId: string | null }) => {
  const delegations = useBotDelegationsStore((state) => (sessionId ? (state.bySession[sessionId] ?? NO_DELEGATIONS) : NO_DELEGATIONS));
  return delegations.map((delegation) => <DelegationCard key={delegation.key} delegation={delegation} />);
};
