// "t3/settled-compact-workspace-layout" → "t3/settled-compa…ace-layout": both ends of a branch name say the most.
export const truncateMiddle = (text: string, maxChars: number) => {
  if (text.length <= maxChars) return text;
  const head = Math.ceil((maxChars - 1) * 0.55);
  const tail = maxChars - 1 - head;
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`;
};
