import { useCallback } from "react";
import { composerActions } from "@/components/composer/composer-store";
import { PROMPT_ELEMENT_ID } from "@/components/composer/utils/prompt-element";
import { useGoToView } from "@/hooks/use-go-to-view";

// "Llamar": back to the conversation with @agent appended to what you were writing.
export const useCallAgent = () => {
  const goToView = useGoToView();
  return useCallback(
    (agentId: string) => {
      const { text, setText } = composerActions();
      setText(`${text.trim() ? `${text.trimEnd()} ` : ""}@${agentId} `);
      void Promise.resolve(goToView("workspaces")).then(() =>
        requestAnimationFrame(() => document.getElementById(PROMPT_ELEMENT_ID)?.focus()),
      );
    },
    [goToView],
  );
};
