import { AGENTS_PER_QUESTION, KEYWORD_AGENTS_MIN_WORDS, MAX_KEYWORD_AGENTS } from "../composer-constants";
import type { ComposerAttachment, FileAttachment, LibraryAgent, QuoteAttachment } from "../composer-types";
import { referencesNote } from "./references-note";
import { escapeRegExp } from "./escape-reg-exp";
import { foldText } from "./fold-text";

const fileAttachments = (attachments: ComposerAttachment[]) => attachments.filter((attachment): attachment is FileAttachment => attachment.kind === "file");

const mentionPattern = (agentId: string) => new RegExp(`(^|\\s)@${escapeRegExp(agentId)}(?![\\w:-])`);

const quoteText = (attachment: QuoteAttachment) => {
  if (!attachment.source) return attachment.text.split("\n").map((line) => `> ${line}`).join("\n");
  const origin = attachment.source.label.toLowerCase().startsWith("terminal") ? "la terminal" : `el ${attachment.source.label}`;
  return `De ${origin}:\n\`\`\`${attachment.source.fence}\n${attachment.text}\n\`\`\``;
};

const agentCallNote = (typedText: string, agents: LibraryAgent[]) =>
  agents
    .filter((agent) => mentionPattern(agent.id).test(typedText))
    .map((agent) => `Delega lo que pido con @${agent.id} en el subagente "${agent.id}" (${agent.name}): usa la herramienta Agent con subagent_type "${agent.id}".`)
    .join("\n");

// A short message or a question that asks for nothing to be made ("¿cómo va X?", "qué diferencia hay…"), is answered
// directly: a word in it is no reason to ask about agents, and a subagent would read everything again from zero.
const QUESTION_START = /^(que|como|cual|cuales|cuanto|cuanta|cuantos|donde|cuando|quien|por que|para que|hay|sabes)\b/;
const ACTION_WORD = /(^|[^\p{L}])(haz|hazme|hace|crea|creame|arma|armame|disena|dibuja|mockup|mockups|implementa|arregla|corrige|agrega|anade|cambia|pon|quita|saca|mejora|redisena|revisa|prueba|escribe|genera|sube|edita|traduce|anima)([^\p{L}]|$)/u;
const isSmallAsk = (folded: string) => {
  if (ACTION_WORD.test(folded)) return false;
  const words = folded.split(/\s+/).filter(Boolean);
  return words.length < KEYWORD_AGENTS_MIN_WORDS || folded.includes("?") || QUESTION_START.test(folded.replace(/^[¿\s]+/, ""));
};

// Triggers that depend on your message (attached images or PDFs, words in it, "always"); agents called with @ aren't repeated.
const agentTriggerNote = (typedText: string, agents: LibraryAgent[], attachments: ComposerAttachment[]) => {
  const folded = foldText(typedText);
  const files = fileAttachments(attachments);
  const images = files.filter((attachment) => attachment.isImage && attachment.path).map((attachment) => attachment.path);
  const pdfs = files.filter((attachment) => !attachment.isImage && /\.pdf$/i.test(attachment.name) && attachment.path).map((attachment) => attachment.path);
  const lines: string[] = [];
  const byWord: { agent: LibraryAgent; word: string }[] = [];
  for (const agent of agents) {
    if (mentionPattern(agent.id).test(typedText)) continue;
    const triggers = agent.triggers ?? {};
    const call = `pásale esto al subagente "${agent.id}" (${agent.name}) con la herramienta Agent y subagent_type "${agent.id}"`;
    if (triggers.images && images.length) lines.push(`- Imágenes adjuntas (también en disco):\n${images.map((path) => `  - ${path}`).join("\n")}\n  Antes de responder, ${call}, dándole estas rutas, y usa lo que te devuelva.`);
    else if (triggers.pdfs && pdfs.length) lines.push(`- PDFs adjuntos: ${pdfs.join(", ")}. Antes de responder, ${call} con esas rutas.`);
    else if (triggers.always) lines.push(`- Siempre: ${call} para lo que le corresponde.`);
    else if (!isSmallAsk(folded)) {
      const word = (triggers.keywords ?? []).find((keyword) => new RegExp(`(^|[^\\p{L}])${escapeRegExp(foldText(keyword))}([^\\p{L}]|$)`, "u").test(folded));
      if (word) byWord.push({ agent, word });
    }
  }
  // A word is a guess, not an order: Claude asks which matching agent to use. Up to 3 fit one question with "Sin agente";
  // more go in questions of 4 ("Sin agente" only where it fits), and picking none means doing it without an agent.
  const guessed = byWord.slice(0, MAX_KEYWORD_AGENTS);
  if (guessed.length) {
    const option = ({ agent, word }: (typeof guessed)[number]) => `  - label "${agent.name}", description "${(agent.description ?? "").replace(/"/g, "'")} (por «${word}»)"`;
    const noAgent = `  - label "Sin agente", description "Lo haces tú directamente"`;
    const groups: (typeof guessed)[] = [];
    if (guessed.length < AGENTS_PER_QUESTION) groups.push(guessed);
    else for (let index = 0; index < guessed.length; index += AGENTS_PER_QUESTION) groups.push(guessed.slice(index, index + AGENTS_PER_QUESTION));
    const questions = groups
      .map((group, index) => {
        const header = groups.length > 1 ? `Agentes ${index + 1}/${groups.length}` : "Agente";
        const options = [...group.map(option), ...(group.length < AGENTS_PER_QUESTION ? [noAgent] : [])].join("\n");
        return `  Pregunta "${header}" (multiSelect ${guessed.length > 1 ? "true" : "false"}):\n${options}`;
      })
      .join("\n");
    lines.push(
      `- Tu pedido podría ir a ${guessed.length === 1 ? "un agente" : "varios agentes"}. Antes de empezar, pregúntame con la herramienta AskUserQuestion cuál usar, ${groups.length > 1 ? "en una sola llamada con estas preguntas" : "con estas opciones"}:\n${questions}\n  Luego pásale el pedido a cada agente que elija con la herramienta Agent y su subagent_type (${guessed.map(({ agent }) => `"${agent.name}" → "${agent.id}"`).join(", ")}); si elijo "Sin agente" o no marco ninguno, hazlo tú.`,
    );
  }
  return lines.length ? `Agentes para este pedido:\n${lines.join("\n")}` : "";
};

export const composeMessageText = (typedText: string, attachments: ComposerAttachment[], agents: LibraryAgent[]) => {
  const quotes = attachments.filter((attachment): attachment is QuoteAttachment => attachment.kind === "quote").map(quoteText);
  const pasted = attachments.flatMap((attachment) => (attachment.kind === "paste" ? [attachment.text] : []));
  // A workflow's steps already name their agent or skill. The guessed-agent note would ride along in the task, so every
  // step would stop to ask «¿Qué agente uso?».
  const isWorkflowCommand = /^\s*\/workflow:/i.test(typedText);
  const text = [...quotes, typedText.trim(), ...pasted, referencesNote(attachments), agentCallNote(typedText, agents), isWorkflowCommand ? "" : agentTriggerNote(typedText, agents, attachments)].filter(Boolean).join("\n\n");
  const files = fileAttachments(attachments);
  const byPath = files.filter((attachment) => !attachment.isImage && attachment.path);
  const origins = files.filter((attachment) => attachment.source);
  const withFiles = byPath.length ? `${text}\n\nArchivos adjuntos (ábrelos con Read):\n${byPath.map((attachment) => `- ${attachment.path}`).join("\n")}`.trim() : text;
  return origins.length
    ? `${withFiles}\n\nDe dónde vienen los adjuntos:\n${origins.map((attachment) => `- ${attachment.name} ← ${attachment.source}${attachment.path ? ` (copia: ${attachment.path})` : ""}`).join("\n")}`
    : withFiles;
};

export const attachedImages = (attachments: ComposerAttachment[]) =>
  fileAttachments(attachments).flatMap((attachment) => (attachment.isImage && attachment.data ? [{ mediaType: attachment.mediaType, data: attachment.data }] : []));

export const isUploadingAttachments = (attachments: ComposerAttachment[]) => attachments.some((attachment) => attachment.status === "uploading" || attachment.status === "reading");

export const agentAppliesTo = (agent: LibraryAgent, workspaceId: string) => agent.scope !== "workspaces" || (agent.workspaceIds ?? []).includes(workspaceId);
