import { useCallback } from "react";
import { MENTOR_ID } from "../agents-constants";
import { agentsActions } from "../agents-store";
import { flushPendingPrompt } from "./prompt-saver";

export const useSelectAgent = (fallbackId?: string) =>
  useCallback(
    (agentId: string) => {
      flushPendingPrompt();
      agentsActions().select(agentId || fallbackId || MENTOR_ID);
    },
    [fallbackId],
  );
