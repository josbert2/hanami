// "Revisar" in the Cambios panel (Codex's /review, codex-rs/core/src/tasks/review.rs): a read-only reviewer that looks
// at the uncommitted changes and returns findings with priority, confidence and file:line. It never touches files and
// isn't saved as a session.
import { randomUUID } from "node:crypto";
import { query } from "@anthropic-ai/claude-agent-sdk";

const REVIEW_MAX_TURNS = 40;
const REVIEWS_KEPT = 20;
const READ_ONLY_GIT = /^git\s+(diff|log|show|status|merge-base|rev-parse|blame|ls-files)\b[^;&|<>`$\n\r]*$/;
// These make a read-only git command write a file or run a program.
const GIT_WRITING_FLAGS = /\s(--output\b|-o\b|--ext-diff\b|--exec\b)/;

const REVIEW_PROMPT = `Revisa los cambios sin commit de este repo como revisor de código de otra persona.

Empieza con \`git status --short\` y \`git diff HEAD\` (y lee los archivos nuevos sin seguimiento). Lee el código alrededor cuando haga falta para confirmar un problema.

Marca solo problemas que:
- Introduce este cambio (no lo que ya estaba mal antes).
- Afectan de verdad la corrección, la seguridad, el rendimiento o la mantenibilidad.
- Son concretos y accionables, y el autor los arreglaría si los supiera.
- Puedes demostrar con el código: nada de "podría romper algo en otro lado" sin señalar qué se rompe.

No marques estilo, gustos ni cosas intencionales. Si no hay nada que el autor de verdad quisiera arreglar, devuelve la lista vacía.

Para cada hallazgo: un título corto en imperativo, un cuerpo de un párrafo que diga cuándo falla (con qué entrada o escenario), la prioridad (0 = rompe algo seguro o grave de seguridad, 1 = bug real que hay que arreglar antes de subir, 2 = bug menor o caso borde, 3 = detalle), tu confianza de 0 a 1, el archivo relativo al repo y la línea. Escribe en español neutro.`;

const FINDINGS_SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          body: { type: "string" },
          priority: { type: "integer", minimum: 0, maximum: 3 },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          file: { type: "string" },
          line: { type: "integer" },
        },
        required: ["title", "body", "priority", "confidence", "file"],
      },
    },
    verdict: { type: "string", enum: ["correcto", "con problemas"] },
    summary: { type: "string" },
  },
  required: ["findings", "verdict", "summary"],
};

const reviews = new Map();

const allowReadOnly = async (toolName, input) => {
  if (["Read", "Grep", "Glob"].includes(toolName)) return { behavior: "allow", updatedInput: input };
  const command = String(input?.command ?? "").trim();
  if (toolName === "Bash" && READ_ONLY_GIT.test(command) && !GIT_WRITING_FLAGS.test(command)) return { behavior: "allow", updatedInput: input };
  return { behavior: "deny", message: "El revisor solo lee: Read, Grep, Glob y git de solo lectura." };
};

export const startReview = ({ workspace, model, env, onChange }) => {
  const review = { id: randomUUID(), workspaceId: workspace.id, state: "working", startedAt: Date.now(), findings: [], summary: "", verdict: null, error: null };
  reviews.set(review.id, review);
  if (reviews.size > REVIEWS_KEPT) reviews.delete(reviews.keys().next().value);
  (async () => {
    try {
      for await (const message of query({
        prompt: REVIEW_PROMPT,
        options: {
          cwd: workspace.path,
          model,
          maxTurns: REVIEW_MAX_TURNS,
          persistSession: false,
          settingSources: ["project"],
          disallowedTools: ["Write", "Edit", "MultiEdit", "NotebookEdit", "Agent", "Task", "WebFetch", "WebSearch"],
          canUseTool: allowReadOnly,
          outputFormat: { type: "json_schema", schema: FINDINGS_SCHEMA },
          env,
        },
      })) {
        if (message.type !== "result") continue;
        const output = message.structured_output;
        if (message.subtype !== "success" || !output) throw new Error((message.errors ?? []).join(" ") || "El revisor no devolvió hallazgos");
        Object.assign(review, {
          state: "done",
          findings: [...output.findings].sort((first, second) => first.priority - second.priority || second.confidence - first.confidence),
          verdict: output.verdict,
          summary: output.summary,
          costUsd: message.total_cost_usd,
        });
      }
      if (review.state === "working") throw new Error("El revisor terminó sin devolver resultado");
    } catch (error) {
      Object.assign(review, { state: "error", error: error.message });
    }
    review.finishedAt = Date.now();
    onChange?.(review);
  })();
  return review;
};

export const readReview = (id) => reviews.get(id) ?? null;
