const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (text: unknown) =>
  String(text ?? "").replace(/[&<>"']/g, (character) => HTML_ENTITIES[character] ?? character);
