import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatWhen } from "@/utils/format-when";
import { ChecklistCard, ChecklistUpdate } from "./checklist/checklist";
import type { SessionChecklists } from "./checklist/checklist-model";
import { cachedMarkdownHtml } from "./markdown/markdown-html";
import { animateStreaming, isClockDone } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { finishingClocks } from "./stream/stream-registry";
import { MessageSummary } from "./message-summary";
import { MESSAGE_COPIED_MS, SUMMARY_MIN_CHARS } from "./thread-constants";
import { MessageCopyIcon } from "./thread-icons";
import type { TextItem, TurnTokens } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { useMarkdownPrefix } from "./use-markdown-prefix";

const compact = (value: number) => (value >= 1000 ? `${(value / 1000).toLocaleString("es", { maximumFractionDigits: value >= 100_000 ? 0 : 1 })} k` : String(value));
const exact = (value: number) => value.toLocaleString("es");

// Los tokens de la vuelta: el total a la vista y el desglose al pasar el mouse. Lo leído de la caché cuesta un
// décimo, por eso va aparte.
const TokensUsed = ({ tokens }: { tokens: TurnTokens }) => {
  const total = tokens.input + tokens.cacheRead + tokens.cacheWrite + tokens.output;
  const cachedShare = total ? Math.round((tokens.cacheRead / total) * 100) : 0;
  const detail = [`Entrada nueva: ${exact(tokens.input)}`, `Escrita en caché: ${exact(tokens.cacheWrite)}`, `Leída de la caché: ${exact(tokens.cacheRead)}`, `Salida: ${exact(tokens.output)}`, `${tokens.calls} llamada${tokens.calls === 1 ? "" : "s"} a Claude`].join("\n");
  return (
    <span className="message-tokens" title={detail}>
      {compact(total)} tokens{cachedShare ? ` · ${cachedShare} % caché` : ""}
    </span>
  );
};

interface AssistantMessageProps {
  item: TextItem;
  workspaceColor: string | undefined;
  checklists?: SessionChecklists;
  sessionId?: string | null;
}

export const AssistantMessage = memo(({ item, workspaceColor, checklists, sessionId = null }: AssistantMessageProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(item.id);
  const elementRef = useRef<HTMLDivElement>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const isLong = item.text.length >= SUMMARY_MIN_CHARS && !finishingClocks.has(item.id);
  const html = useMemo(() => cachedMarkdownHtml(item.text), [item.text]);
  useMarkdownPrefix(elementRef, html, (element) => {
    // The words still queued from the live answer keep their turn instead of all appearing at once.
    const clock = finishingClocks.get(item.id);
    if (!clock) return;
    const appearance = streamAppearance();
    if (isClockDone(clock, appearance)) finishingClocks.delete(item.id);
    else animateStreaming(element, clock, appearance, workspaceColor);
  });
  // The markdown leaves a frame per checklist; the interactive one mounts in it (replacing the static copy).
  const [checklistHosts, setChecklistHosts] = useState<HTMLElement[]>([]);
  const roles = checklists?.blocksByMessage[item.id];
  useLayoutEffect(() => {
    const hosts = roles ? [...(elementRef.current?.querySelectorAll<HTMLElement>(":scope > .md-checklist[data-checklist]") ?? [])] : [];
    for (const host of hosts) host.replaceChildren();
    setChecklistHosts(hosts);
  }, [html, Boolean(roles)]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), MESSAGE_COPIED_MS);
    } catch {}
  };
  return (
    <>
    {isLong ? <MessageSummary text={item.text} isCollapsed={isCollapsed} onToggleCollapsed={() => setIsCollapsed((current) => !current)} /> : null}
    <div ref={elementRef} className={`message-assistant${enterClass}${isCollapsed ? " is-collapsed" : ""}`} onAnimationEnd={onAnimationEnd} data-text-id={item.id}>
      <div className="message-meta">
        {item.at ? <time title={new Date(item.at).toLocaleString("es")}>{formatWhen(item.at)}</time> : null}
        {item.tokens ? <TokensUsed tokens={item.tokens} /> : null}
        <button type="button" className={`message-copy${isCopied ? " is-copied" : ""}`} data-copy-message={item.id} aria-label="Copiar respuesta" title="Copiar" onClick={copy}>
          <MessageCopyIcon />
        </button>
      </div>
    </div>
    {checklistHosts.map((host) => {
      const role = roles?.[Number(host.dataset.checklist)];
      const list = role ? checklists?.lists[role.listId] : undefined;
      if (!role) return null;
      return createPortal(role.role === "update" ? <ChecklistUpdate list={list} changes={role.changes} /> : list ? <ChecklistCard list={list} sessionId={sessionId} /> : null, host, `checklist-${host.dataset.checklist}`);
    })}
    </>
  );
});
