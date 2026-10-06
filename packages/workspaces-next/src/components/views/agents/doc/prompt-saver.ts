import { agentOf } from "../agents-queries";

interface PendingPrompt {
  agentId: string;
  prompt: string;
  save: (agentId: string, prompt: string) => void;
}

let pending: PendingPrompt | null = null;
let timer = 0;

// The instructions are saved a moment after you stop typing, with the text as it was then: switching agents (or
// leaving the view) sends it right away instead of losing it.
export const flushPendingPrompt = () => {
  window.clearTimeout(timer);
  timer = 0;
  const current = pending;
  pending = null;
  if (!current) return;
  if (current.prompt && current.prompt !== (agentOf(current.agentId)?.prompt ?? ""))
    current.save(current.agentId, current.prompt);
};

export const schedulePromptSave = (next: PendingPrompt, delayMs: number) => {
  pending = next;
  window.clearTimeout(timer);
  timer = window.setTimeout(flushPendingPrompt, delayMs);
};
