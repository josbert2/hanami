// La memoria protegida, como en Orca: MEMORY.md es una línea por hecho. Si en un turno el bot saca una línea por
// fuera del comando de olvidar (por ejemplo, al reescribir el archivo entero), al terminar el turno vuelve a su lugar.
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FACT_LINE = /^\s*[-*]\s+(.*)$/;
const DATED = /^\d{4}-\d{2}-\d{2}(?:\s*[:–—-]\s*|\s+)/;

// Un hecho se reconoce por sus palabras: sin viñeta, sin fecha, sin mayúsculas ni espacios de más.
export const factKey = (raw) => {
  const body = FACT_LINE.exec(raw)?.[1]?.trim();
  if (!body) return null;
  return body.replace(DATED, "").trim().toLocaleLowerCase().replace(/\s+/g, " ") || null;
};

const lines = (text) => ({ list: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" });

export const memoryPath = (bot) => join(bot.folder, "MEMORY.md");

export const readMemory = (bot) => {
  try {
    return existsSync(memoryPath(bot)) ? readFileSync(memoryPath(bot), "utf8") : "";
  } catch {
    return "";
  }
};

// Los hechos que `before` tenía y `after` no, cada uno con la línea que tenía arriba, para volver a su lugar.
export const removedFacts = (before, after) => {
  const now = new Set(lines(after).list.map(factKey));
  const removed = [];
  let previous = null;
  for (const raw of lines(before).list) {
    const key = factKey(raw);
    if (key !== null && !now.has(key)) removed.push({ line: raw, after: previous });
    previous = raw.trim() === "" ? previous : raw;
  }
  return removed;
};

// `text` con esos hechos de vuelta: debajo de la línea que tenían arriba o, si ya no está, al final.
export const restoreFacts = (text, removed) => {
  const { list, eol } = lines(text);
  const present = new Set(list.map(factKey));
  for (const { line, after } of removed) {
    const key = factKey(line);
    if (key === null || present.has(key)) continue;
    present.add(key);
    const anchor = after === null ? -1 : list.lastIndexOf(after);
    const end = list.findLastIndex((raw) => raw.trim() !== "") + 1;
    list.splice(after === null || anchor !== -1 ? anchor + 1 : end, 0, line);
  }
  return list.join(eol);
};

// Sacar un hecho a propósito: por sus palabras o por la línea entera. Devuelve las claves que se fueron.
export const forgetFact = (bot, fact) => {
  const key = factKey(`- ${String(fact ?? "").trim().replace(/^[-*]\s+/, "")}`);
  if (!key) return { error: "Falta el hecho que quieres sacar." };
  const { list, eol } = lines(readMemory(bot));
  const kept = list.filter((raw) => factKey(raw) !== key);
  if (kept.length === list.length) return { error: "MEMORY.md no tiene esa línea.", keys: [] };
  writeFileSync(memoryPath(bot), kept.join(eol));
  return { keys: [key], dropped: list.length - kept.length };
};

// Los hechos nuevos de `after`: los que `before` no tenía.
export const addedFacts = (before, after) => {
  const was = new Set(lines(before).list.map(factKey));
  return lines(after).list.filter((raw) => {
    const key = factKey(raw);
    return key !== null && !was.has(key);
  });
};

// Historial de aprendizaje: una línea JSON por turno en que el bot sumó, olvidó o tocó su memoria.
const learningPath = (bot) => join(bot.folder, ".aprendizaje.jsonl");

export const memoryFilesSince = (bot, since) => {
  const dir = join(bot.folder, "memory");
  try {
    return readdirSync(dir).filter((name) => name.endsWith(".md") && statSync(join(dir, name)).mtimeMs >= since).map((name) => `memory/${name}`);
  } catch {
    return [];
  }
};

export const logLearning = (bot, entry) => appendFileSync(learningPath(bot), `${JSON.stringify(entry)}\n`);

export const readLearning = (bot, limit = 200) => {
  try {
    if (!existsSync(learningPath(bot))) return [];
    return readFileSync(learningPath(bot), "utf8").split("\n").filter(Boolean).slice(-limit).flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    }).reverse();
  } catch {
    return [];
  }
};
