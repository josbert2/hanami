import { useEffect, useRef } from "react";
import { LIB_EDITOR_SAVE_DELAY_MS } from "../agents-constants";
import type { AgentChanges } from "../agents-types";
import { useSaveAgent } from "../use-save-agent";
import { mergeAgent } from "../agents-queries";

// Typing waits a moment before saving; clicks save at once. Pending typed changes ride along with the next send.
export const useEditorSave = (agentId: string) => {
  const saveAgent = useSaveAgent();
  const pending = useRef<AgentChanges>({});
  const timer = useRef(0);

  const send = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    const changes = pending.current;
    pending.current = {};
    if (Object.keys(changes).length) void saveAgent(agentId, changes, { isQuiet: true });
  };

  const sendOnClose = useRef(send);
  sendOnClose.current = send;
  useEffect(
    () => () => {
      if (timer.current) sendOnClose.current();
    },
    [],
  );

  return (changes: AgentChanges, { isNow = false } = {}) => {
    pending.current = { ...pending.current, ...changes };
    mergeAgent(agentId, changes);
    window.clearTimeout(timer.current);
    if (isNow) send();
    else timer.current = window.setTimeout(send, LIB_EDITOR_SAVE_DELAY_MS);
  };
};
