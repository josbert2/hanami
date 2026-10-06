import { PROMPT_ELEMENT_ID } from "@/components/composer/utils/prompt-element";

const FORM_TAGS = /^(INPUT|TEXTAREA|SELECT)$/;

// An empty message box doesn't count: that's where the focus sits while you wait.
export const isTyping = (element: Element | null) => {
  if (!(element instanceof HTMLElement) || element === document.body) return false;
  if (element.id === PROMPT_ELEMENT_ID && element instanceof HTMLTextAreaElement) return element.value !== "";
  return element.isContentEditable || FORM_TAGS.test(element.tagName);
};
