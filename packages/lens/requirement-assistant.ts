import { spawn } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv, type Plugin } from "vite";

type RequirementMode = "pulir" | "detallar" | "tecnico" | "criterios" | "preguntar";

interface RequirementDraft {
  mode?: RequirementMode;
  comment: string;
  detail?: string;
  element?: string;
  elementPath?: string;
  componentContext?: string;
  pageEdits?: string;
}

interface JevReview {
  changeKind: string;
  clarityScore: number;
  gaps: Array<string>;
}

interface RequirementAssistantResponse {
  improvedComment: string | null;
  review: JevReview | null;
  errors: Array<string>;
}

interface JevAnswers {
  change_kind: { choice: string };
  clarity: { score: number };
  is_ambiguous: { noul: number };
  has_expected_result: { noul: number };
  names_target: { noul: number };
}

export const REQUIREMENT_ASSISTANT_PATH = "/__react-scan/requerimiento";

const JEV_URL = "https://api.typesafe.ai/v1/systemone";
const JEV_MODEL = "jev-latest";
const JEV_TIMEOUT_MS = 60_000;
const CLAUDE_TIMEOUT_MS = 120_000;
const CLAUDE_MODEL = "claude-opus-5";
const CONTEXT_MAX_CHARS = 6_000;
const DETAIL_MAX_CHARS = 12_000;
const GAP_THRESHOLD = 0.5;

const CHANGE_KIND_LABELS: Record<string, string> = {
  style: "estilo",
  layout: "layout",
  copy: "texto",
  behavior: "comportamiento",
  bug: "bug",
  other: "otro",
};

const JEV_QUESTIONS = {
  change_kind: {
    type: "choice",
    instructions:
      "What kind of UI change does `comment` ask for on the annotated `element` of a React app?",
    criteria: {
      style: "Visual styling: colors, spacing, typography, borders, shadows",
      layout: "Position, size, alignment or arrangement of elements",
      copy: "Text content or wording",
      behavior: "Interaction, state or logic changes",
      bug: "Something is broken and must be fixed",
      other: "None of the above",
    },
  },
  clarity: {
    type: "score",
    instructions:
      "How actionable is `comment` for a developer who only sees it plus `element`, `element_path` and `component_context`?",
    criteria: [
      "Unusable: impossible to know what to do",
      "Vague: the intent is guessable but details are missing",
      "Partial: clear intent, some details missing",
      "Clear: a developer can implement it with minor assumptions",
      "Precise: exact target, change and expected result",
    ],
  },
  is_ambiguous: {
    type: "noul",
    instructions: "Could `comment` reasonably be read as asking for two or more different changes?",
    criteria: { true: "Ambiguous: several readings", false: "Only one sensible reading" },
  },
  has_expected_result: {
    type: "noul",
    instructions:
      "Does `comment` state the expected end result (how it should look or behave afterwards)?",
    criteria: {
      true: "The end state is described",
      false: "It only says something is wrong or should change",
    },
  },
  names_target: {
    type: "noul",
    instructions:
      "Is it clear which part of the `element` the change applies to (the whole element, a child, a state like hover)?",
    criteria: { true: "The target is clear", false: "It is unclear which part should change" },
  },
};

const CLAUDE_BASE_PROMPT = [
  "Trabajas sobre requerimientos de cambios de interfaz que un desarrollador anotó sobre un elemento de una app React.",
  "Otro agente de código los va a implementar con el detalle de la anotación: selector, ruta DOM, clases, posición, estilos computados, componentes de React y contexto de react-scan.",
  "Conserva la intención original: no inventes cambios que la persona no pidió.",
  "Usa los datos del detalle (componentes, selectores, valores CSS actuales) cuando ayuden a ser preciso.",
  "Escribe en español neutro, sin voseo, en frases cortas. Nada de saludos ni títulos.",
].join("\n");

const CLAUDE_MODE_PROMPTS: Record<RequirementMode, string> = {
  pulir: [
    "Modo Pulir: reescribe el requerimiento con la misma información, más claro y breve.",
    "No agregues datos, valores ni supuestos nuevos. Responde solo con el texto pulido.",
  ].join("\n"),
  detallar: [
    "Modo Detallar: haz explícito qué elemento cambia, qué cambia y cómo debe quedar.",
    "Si falta un dato que no se puede deducir, déjalo al final como una línea que empiece con 'Por confirmar:'.",
    "Responde solo con el requerimiento reescrito, sin markdown decorativo.",
  ].join("\n"),
  tecnico: [
    "Modo Técnico: traduce el pedido a cambios concretos para el código.",
    "Nombra el componente de React y el selector, y escribe las declaraciones CSS exactas a aplicar partiendo de los estilos computados actuales.",
    "Indica qué propiedades deben mantenerse. Lo que no se pueda deducir va al final como 'Por confirmar:'.",
    "Responde solo con el requerimiento técnico; las declaraciones CSS en líneas propias, sin bloques de código.",
  ].join("\n"),
  criterios: [
    "Modo Criterios: convierte el pedido en criterios de aceptación verificables.",
    "Responde solo con una lista de casillas en markdown ('- [ ] ...'), un criterio comprobable por línea, de 3 a 7 criterios.",
    "Incluye un criterio para lo que no debe cambiar. Lo que no se pueda deducir va como último ítem 'Por confirmar: ...'.",
  ].join("\n"),
  preguntar: [
    "Modo Preguntar: no reescribas el requerimiento.",
    "Responde solo con una lista numerada de 2 a 5 preguntas concretas que la persona debe responder para que el pedido se pueda implementar sin adivinar.",
    "No preguntes nada que ya esté en el detalle.",
  ].join("\n"),
};

const DEFAULT_MODE: RequirementMode = "detallar";

const buildSystemPrompt = (mode: RequirementMode) =>
  `${CLAUDE_BASE_PROMPT}\n\n${CLAUDE_MODE_PROMPTS[mode] ?? CLAUDE_MODE_PROMPTS[DEFAULT_MODE]}`;

const truncate = (text: string | undefined, maxChars: number) =>
  text && text.length > maxChars ? `${text.slice(0, maxChars)}\n…` : text;

const buildClaudePrompt = (draft: RequirementDraft) =>
  [
    `Requerimiento original:\n${draft.comment}`,
    draft.detail
      ? `Detalle completo de la anotación:\n${truncate(draft.detail, DETAIL_MAX_CHARS)}`
      : [
          draft.element && `Elemento anotado: ${draft.element}`,
          draft.elementPath && `Ruta del elemento: ${draft.elementPath}`,
        ]
          .filter(Boolean)
          .join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");

const askClaude = (draft: RequirementDraft) =>
  new Promise<string>((resolve, reject) => {
    const claudeProcess = spawn(
      "claude",
      [
        "-p",
        "--model",
        CLAUDE_MODEL,
        "--tools",
        "",
        "--strict-mcp-config",
        "--setting-sources",
        "",
        "--no-session-persistence",
        "--system-prompt",
        buildSystemPrompt(draft.mode ?? DEFAULT_MODE),
      ],
      { stdio: ["pipe", "pipe", "pipe"], timeout: CLAUDE_TIMEOUT_MS },
    );
    let standardOutput = "";
    let standardError = "";
    claudeProcess.stdout.on("data", (chunk) => {
      standardOutput += chunk;
    });
    claudeProcess.stderr.on("data", (chunk) => {
      standardError += chunk;
    });
    claudeProcess.on("error", reject);
    claudeProcess.on("close", (exitCode) => {
      const improvedComment = standardOutput.trim();
      if (exitCode === 0 && improvedComment) return resolve(improvedComment);
      reject(
        new Error(
          standardError.trim().split("\n").at(-1) || `claude terminó con código ${exitCode}`,
        ),
      );
    });
    claudeProcess.stdin.end(buildClaudePrompt(draft));
  });

const buildGaps = (answers: JevAnswers) =>
  [
    answers.is_ambiguous.noul >= GAP_THRESHOLD && "Se puede leer de más de una forma",
    answers.has_expected_result.noul < GAP_THRESHOLD && "No dice cómo debe quedar",
    answers.names_target.noul < GAP_THRESHOLD && "No queda claro qué parte del elemento cambia",
  ].filter((gap): gap is string => Boolean(gap));

const askJev = async (draft: RequirementDraft, apiKey: string): Promise<JevReview> => {
  const response = await fetch(JEV_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: JEV_MODEL,
      state: {
        comment: draft.comment,
        element: draft.element,
        element_path: draft.elementPath,
        page_edits: draft.pageEdits,
        component_context: truncate(draft.componentContext, CONTEXT_MAX_CHARS),
        annotation_detail: truncate(draft.detail, DETAIL_MAX_CHARS),
      },
      questions: JEV_QUESTIONS,
    }),
    signal: AbortSignal.timeout(JEV_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Jev respondió ${response.status}`);
  const { answers } = (await response.json()) as { answers: JevAnswers };
  return {
    changeKind: CHANGE_KIND_LABELS[answers.change_kind.choice] ?? answers.change_kind.choice,
    clarityScore: answers.clarity.score,
    gaps: buildGaps(answers),
  };
};

const readJsonBody = async (request: IncomingMessage) => {
  let rawBody = "";
  for await (const chunk of request) rawBody += chunk;
  return JSON.parse(rawBody) as RequirementDraft;
};

const sendJson = (response: ServerResponse, statusCode: number, payload: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
};

const describeError = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

export const requirementAssistant = (): Plugin => {
  let jevApiKey: string | undefined;
  return {
    name: "react-scan-requirement-assistant",
    apply: "serve",
    configResolved: (config) => {
      jevApiKey = loadEnv(config.mode, import.meta.dirname, "").TYPESAFE_API_KEY;
    },
    configureServer: (server) => {
      server.middlewares.use(REQUIREMENT_ASSISTANT_PATH, async (request, response) => {
        if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
        let draft: RequirementDraft;
        try {
          draft = await readJsonBody(request);
        } catch {
          return sendJson(response, 400, { error: "JSON inválido" });
        }
        if (!draft.comment?.trim())
          return sendJson(response, 400, { error: "Falta el comentario" });

        const [claudeResult, jevResult] = await Promise.allSettled([
          askClaude(draft),
          jevApiKey ? askJev(draft, jevApiKey) : Promise.resolve(null),
        ]);
        const errors = [
          claudeResult.status === "rejected" && `Claude: ${describeError(claudeResult.reason)}`,
          jevResult.status === "rejected" && `Jev: ${describeError(jevResult.reason)}`,
        ].filter((error): error is string => Boolean(error));
        const payload: RequirementAssistantResponse = {
          improvedComment: claudeResult.status === "fulfilled" ? claudeResult.value : null,
          review: jevResult.status === "fulfilled" ? jevResult.value : null,
          errors,
        };
        sendJson(response, 200, payload);
      });
    },
  };
};
