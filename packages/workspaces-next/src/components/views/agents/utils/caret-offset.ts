export const caretOffset = (element: HTMLElement) => {
  const selection = getSelection();
  if (!selection?.rangeCount) return element.innerText.length;
  const range = selection.getRangeAt(0);
  const before = range.cloneRange();
  before.selectNodeContents(element);
  before.setEnd(range.endContainer, range.endOffset);
  return before.toString().length;
};
