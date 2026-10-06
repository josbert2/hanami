export const sentences = (text: string | undefined) =>
  String(text ?? "")
    .split(/(?<=[.!?:])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
