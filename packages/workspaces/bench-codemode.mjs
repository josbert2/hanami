// Code Mode against the usual tools on the same jobs, BENCH_RUNS times each: «Ordenar la memoria» (few calls, lots
// of reading) and a Mobbin board (many calls, little to keep). Every run gets a fresh copy of the bot in
// /tmp/cm-bench/pristine and of its chats, so runs don't see each other's edits or chats. Prints each run and the means.
import { cpSync, existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { tidyMemoryPrompt } from "./bot-prompts.mjs";
import { codemodeServer } from "./codemode.mjs";

const MODEL = process.env.BENCH_MODEL ?? "claude-opus-5-5";
const RUNS = Number(process.env.BENCH_RUNS) || 3;
const PRISTINE = "/tmp/cm-bench/pristine";
const MOBBIN = { type: "http", url: "http://127.0.0.1:3031/mcp" };
const projectsOf = (folder) => join(homedir(), ".claude", "projects", folder.replace(/[^a-zA-Z0-9]/g, "-"));

const measure = async (label, folder, options, prompt) => {
  const started = Date.now();
  const tools = {};
  let result = null;
  for await (const message of query({ prompt, options: { cwd: folder, model: MODEL, settingSources: ["project", "local"], ...options } })) {
    if (message.type === "assistant") for (const block of message.message.content) if (block.type === "tool_use") tools[block.name] = (tools[block.name] ?? 0) + 1;
    if (message.type === "result") result = message;
  }
  const usage = result?.usage ?? {};
  return {
    label,
    usd: Number(result?.total_cost_usd ?? 0).toFixed(3),
    segundos: Math.round((Date.now() - started) / 1000),
    turnos: result?.num_turns,
    entrada: usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
    salida: usage.output_tokens,
    herramientas: tools,
    final: String(result?.result ?? result?.subtype).slice(0, 200),
  };
};

const bot = (folder) => ({ name: "Dependencias", folder });
const allowAll = async (_name, input) => ({ behavior: "allow", updatedInput: input });
const fresh = (name) => {
  const folder = `/tmp/cm-bench/${name}`;
  rmSync(folder, { recursive: true, force: true });
  rmSync(projectsOf(folder), { recursive: true, force: true });
  cpSync(PRISTINE, folder, { recursive: true, preserveTimestamps: true });
  cpSync(projectsOf(PRISTINE), projectsOf(folder), { recursive: true, preserveTimestamps: true });
  return folder;
};
const codemode = (folder) => ({ tools: [], allowedTools: ["mcp__codemode__ejecutar"], mcpServers: { codemode: codemodeServer({ folder, chatsDirectory: projectsOf(folder) }) } });
const ONLY_CODE = "Trabajas solo con la herramienta ejecutar: junta los pasos en pocos programas y devuelve solo lo que necesitas ver.";
const BOARD = `Arma un tablero de referencias para el onboarding de una app de delivery de comida. Busca en la biblioteca de pantallas al menos 20 pantallas de onboarding de apps de comida o delivery, elige las 5 mejores de 5 apps distintas y escribe referencias/onboarding-comida.md con una tabla: app, pantalla, qué resuelve bien, imagen (URL). Cierra con 3 ideas para nuestro onboarding. Responde con una línea cuando esté escrito.`;

const JOBS = [
  { job: "memoria", side: "Herramientas de siempre", options: () => ({ permissionMode: "acceptEdits", canUseTool: allowAll }), prompt: (folder) => tidyMemoryPrompt(bot(folder)) },
  { job: "memoria", side: "Code Mode", options: codemode, prompt: (folder) => `${tidyMemoryPrompt(bot(folder))}\n\n${ONLY_CODE} Tus chats están en chats.* y tu memoria en memoria.*.` },
  { job: "tablero", side: "Herramientas de siempre", options: () => ({ tools: ["Read", "Write"], mcpServers: { "mobbin-pro": MOBBIN }, canUseTool: allowAll }), prompt: () => BOARD },
  { job: "tablero", side: "Code Mode", options: codemode, prompt: () => `${BOARD}\n\n${ONLY_CODE} La biblioteca está en referencias.* y el archivo se escribe con memoria.escribir.` },
];

const all = [];
for (let run = 1; run <= RUNS; run++) {
  const results = await Promise.all(
    JOBS.map(async ({ job, side, options, prompt }, index) => {
      const folder = fresh(`run-${run}-${index}`);
      const measured = await measure(side, folder, options(folder), prompt(folder));
      return { run, job, ...measured, escribio: job === "tablero" ? existsSync(`${folder}/referencias/onboarding-comida.md`) : undefined };
    }),
  );
  for (const result of results) console.log(JSON.stringify(result));
  all.push(...results);
}
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
for (const job of ["memoria", "tablero"]) {
  for (const side of ["Herramientas de siempre", "Code Mode"]) {
    const rows = all.filter((row) => row.job === job && row.label === side);
    console.log(
      `PROMEDIO ${job} · ${side}: usd ${mean(rows.map((row) => Number(row.usd))).toFixed(3)} · ${Math.round(mean(rows.map((row) => row.segundos)))} s · ${mean(rows.map((row) => row.turnos)).toFixed(1)} turnos · ${Math.round(mean(rows.map((row) => row.entrada)) / 1000)}k entrada · ${Math.round(mean(rows.map((row) => row.salida)) / 1000)}k salida`,
    );
  }
}
