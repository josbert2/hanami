export const PROMPT_ELEMENT_ID = "prompt";

export const promptElement = () => {
  const element = document.getElementById(PROMPT_ELEMENT_ID);
  return element instanceof HTMLTextAreaElement ? element : null;
};

export const focusPrompt = () => promptElement()?.focus();
