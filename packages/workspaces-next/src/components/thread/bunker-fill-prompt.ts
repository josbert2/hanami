import { composerActions } from "@/components/composer/composer-store";

// Writes a Replica command into the composer and leaves the cursor at its end; nothing is sent.
export const fillPrompt = (text: string) => {
  composerActions().setText(text);
  const prompt = document.getElementById("prompt");
  if (!(prompt instanceof HTMLTextAreaElement)) return;
  prompt.focus();
  requestAnimationFrame(() => prompt.setSelectionRange(text.length, text.length));
};
