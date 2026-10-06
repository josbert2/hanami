import type { CodeToken } from "../thread-types";

const CODE_KEYWORDS = new Set(
  "export import from default function return const let var if else for while do switch case break continue new throw try catch finally class extends await async yield typeof instanceof in of this null undefined true false public private protected static use namespace echo fn def elif pass lambda None True False and or not interface type enum".split(" "),
);
const CODE_TOKEN = /(\/\/.*$|\/\*.*?\*\/|#(?!\w).*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;

const tokenKind = (comment?: string, quoted?: string, number?: string, call?: string, word?: string): CodeToken["kind"] => {
  if (comment) return "c";
  if (quoted) return "s";
  if (number) return "n";
  if (call) return CODE_KEYWORDS.has(call) ? "k" : "f";
  return word && CODE_KEYWORDS.has(word) ? "k" : "";
};

export const highlightCode = (line: string): CodeToken[] => {
  const tokens: CodeToken[] = [];
  let lastIndex = 0;
  for (const match of line.matchAll(CODE_TOKEN)) {
    const [text, comment, quoted, number, call, word] = match;
    const index = match.index ?? 0;
    if (index > lastIndex) tokens.push({ text: line.slice(lastIndex, index), kind: "" });
    tokens.push({ text, kind: tokenKind(comment, quoted, number, call, word) });
    lastIndex = index + text.length;
  }
  if (lastIndex < line.length) tokens.push({ text: line.slice(lastIndex), kind: "" });
  return tokens;
};
