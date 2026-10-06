import { PROMPT_MAX_HEIGHT_PX, PROMPT_MIN_HEIGHT_PX } from "../composer-constants";

export const autosizePrompt = (prompt: HTMLTextAreaElement | null) => {
  if (!prompt) return;
  prompt.style.height = "auto";
  prompt.style.height = `${Math.min(PROMPT_MAX_HEIGHT_PX, Math.max(PROMPT_MIN_HEIGHT_PX, prompt.scrollHeight))}px`;
};
