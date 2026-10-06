export const focusAt = (element: HTMLElement | null | undefined, atEnd: boolean) => {
  if (!element) return;
  element.focus();
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(!atEnd);
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};
