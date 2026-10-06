import { SHORT_ASK_FILLER_PASSES, SHORT_ASK_MAX_CHARS } from "../island-constants";

const FILLERS = /^(?:hola|holi|oye|amigo|amiga|bueno|ok|okay|dale|porfa(?:vor)?|por favor|pls|plis|che|mira|ya|y|entonces|ahora)\b[\s,.!:]*/i;

// Your message in a few words: its first sentence, without the greetings and "porfa"s around it.
export const shortAsk = (text: string) => {
  let line = text.split(/\n\s*Agentes para este pedido:/)[0]?.replace(/\s+/g, " ").trim() ?? "";
  for (let pass = 0; pass < SHORT_ASK_FILLER_PASSES && FILLERS.test(line); pass += 1) line = line.replace(FILLERS, "");
  line = line
    .replace(/\b(?:porfa(?:vor)?|por favor|pls|plis|amigo)\b[\s,.!]*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const sentence = (line.split(/(?<=[.?!])\s|\?|\n/)[0] ?? "").replace(/[\s,.:;!?]+$/, "");
  const clipped = sentence.length > SHORT_ASK_MAX_CHARS ? `${sentence.slice(0, SHORT_ASK_MAX_CHARS - 1).replace(/\s+\S*$/, "")}…` : sentence;
  return clipped ? (clipped[0]?.toUpperCase() ?? "") + clipped.slice(1) : "Tu último mensaje";
};
