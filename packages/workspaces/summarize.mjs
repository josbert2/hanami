// «Resumir» on a long answer in the thread: Claude (Haiku, no tools) boils it down to one sentence and a few points.
// Summaries are cached by the text's hash, so opening the thread again doesn't ask twice.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { profileEnv } from "./profiles.mjs";

const SUMMARY_MODEL = "haiku";
const SUMMARY_TEXT_MAX_CHARS = 24000;
const SUMMARY_TIMEOUT_MS = 45000;
const SUMMARY_CACHE_MAX = 400;
const SUMMARY_POINTS_MAX = 5;
const CACHE_FILE = join(homedir(), ".config", "react-scan-lens", "summaries.json");

const readCache = () => {
  try {
    return existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, "utf8")) : {};
  } catch {
    return {};
  }
};
const cache = readCache();
const saveCache = () => {
  const keys = Object.keys(cache);
  for (const key of keys.slice(0, Math.max(0, keys.length - SUMMARY_CACHE_MAX))) delete cache[key];
  try {
    writeFileSync(CACHE_FILE, JSON.stringify(cache));
  } catch {}
};

const PROMPT = [
  "Resume esta respuesta de un asistente de programación para alguien que no quiere leerla entera.",
  "Escribe en español neutro (tú, sin voseo), simple y directo, sin jerga innecesaria.",
  'Responde SOLO con JSON: {"tldr": "una frase de máximo 20 palabras con lo más importante", "points": ["3 a 5 puntos cortos, máximo 14 palabras cada uno"], "action": "si la respuesta te pide hacer o decidir algo, en una frase; si no, cadena vacía"}.',
  "No inventes nada que no esté en el texto.",
].join("\n");

export const summarizeText = async (rawText) => {
  const text = String(rawText ?? "").trim();
  if (!text) return { ok: false, reason: "No hay texto que resumir" };
  const key = createHash("sha1").update(text).digest("hex");
  if (cache[key]) return { ok: true, cached: true, ...cache[key] };
  const clipped = text.length > SUMMARY_TEXT_MAX_CHARS ? `${text.slice(0, SUMMARY_TEXT_MAX_CHARS)}\n…(recortado)` : text;
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), SUMMARY_TIMEOUT_MS);
  let answer = "";
  try {
    for await (const message of query({
      prompt: `${PROMPT}\n\nRespuesta:\n${clipped}`,
      options: { model: SUMMARY_MODEL, maxTurns: 1, tools: [], allowedTools: [], settingSources: [], persistSession: false, abortController, maxThinkingTokens: 0, env: { ...process.env, LENS_WORKSPACES: "1", ...profileEnv() } },
    })) {
      if (message.type === "result" && message.subtype === "success") answer = message.result ?? "";
    }
  } catch (error) {
    return { ok: false, reason: abortController.signal.aborted ? "Tardó demasiado en resumir" : error.message };
  } finally {
    clearTimeout(timer);
  }
  try {
    const parsed = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
    const summary = {
      tldr: String(parsed.tldr ?? "").trim(),
      points: (Array.isArray(parsed.points) ? parsed.points : []).map((point) => String(point).trim()).filter(Boolean).slice(0, SUMMARY_POINTS_MAX),
      action: String(parsed.action ?? "").trim(),
    };
    if (!summary.tldr) throw new Error("vacío");
    cache[key] = summary;
    saveCache();
    return { ok: true, ...summary };
  } catch {
    return { ok: false, reason: "Claude no devolvió un resumen válido" };
  }
};
