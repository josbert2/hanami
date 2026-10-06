export const splitBlocks = (prompt: string | undefined) =>
  String(prompt ?? "")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
