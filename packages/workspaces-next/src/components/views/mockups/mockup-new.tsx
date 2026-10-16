import { useState } from "react";
import { SkillsPicker } from "./skills-picker";

export interface NewMockupAnswers {
  what: string;
  page: string;
  [question: string]: string | string[];
  skills: string[];
}

// The questions asked before a mockup, like Claude Design does. «Que decida Mochi» (the first option) leaves it to
// the agent; every answer goes into the request.
const QUESTIONS = [
  { id: "mode", label: "¿Qué tipo de mockup?", options: ["3 variantes", "Una propuesta", "Estados", "Tamaños"] },
  { id: "platform", label: "¿Para dónde?", options: ["Que decida Mochi", "Web de escritorio", "Web responsive", "Móvil", "App de escritorio"] },
  { id: "direction", label: "Dirección visual", options: ["Fiel al proyecto", "Minimalista", "Editorial", "Atrevida", "Que proponga"] },
  { id: "theme", label: "Tema", options: ["Que decida Mochi", "Oscuro", "Claro", "Los dos"] },
  { id: "density", label: "Densidad", options: ["Que decida Mochi", "Aireada", "Normal", "Compacta"] },
  { id: "data", label: "Datos", options: ["Reales del proyecto", "Inventados creíbles"] },
  { id: "reference", label: "Referencias", options: ["Buscar en Mobbin", "Sin referencias"] },
] as const;

const MODE_IDS: Record<string, string> = { "3 variantes": "variantes", "Una propuesta": "rediseno", Estados: "estados", Tamaños: "tamanos" };

export const DEFAULT_ANSWERS: NewMockupAnswers = { what: "", page: "", skills: [], ...Object.fromEntries(QUESTIONS.map((question) => [question.id, question.options[0]])) };

// The /mockup request with every answer, the skills to load and, if asked, to clear up the rest before starting.
export const buildNewMockupRequest = (answers: NewMockupAnswers, isAsking: boolean) => {
  const lines = [String(answers.what).trim()];
  if (String(answers.page).trim()) lines.push(`Página o pantalla: ${String(answers.page).trim()}`);
  lines.push(`Modo: ${MODE_IDS[String(answers.mode)] ?? "variantes"}.`);
  for (const question of QUESTIONS) {
    const answer = String(answers[question.id] ?? "");
    if (question.id === "mode" || !answer || answer.startsWith("Que ")) continue;
    lines.push(`${question.label.replace(/[¿?]/g, "")}: ${answer}.`);
  }
  if (answers.skills.length) lines.push(`Además de las de mi estilo, carga con la herramienta Skill: ${answers.skills.join(", ")}.`);
  lines.push('Marca cada variante o estado en su contenedor con data-frame="<su nombre>".');
  if (isAsking) lines.push("Antes de diseñar, si algo importante no está claro (contenido, prioridades, a quién va), pregúntamelo con AskUserQuestion: hasta 4 preguntas, con opciones.");
  return lines.join("\n");
};

interface MockupNewProps {
  isSending: boolean;
  onCancel: () => void;
  onSubmit: (request: string) => void;
}

export const MockupNew = ({ isSending, onCancel, onSubmit }: MockupNewProps) => {
  const [answers, setAnswers] = useState<NewMockupAnswers>(DEFAULT_ANSWERS);
  const [isAsking, setIsAsking] = useState(true);
  const set = (id: string, value: string | string[]) => setAnswers((current) => ({ ...current, [id]: value }));

  return (
    <div className="mk-main mk-new">
      <header className="mk-head">
        <div className="mk-title">
          <h1>Nuevo mockup</h1>
          <p>Contesta lo que sepas; lo demás lo decide Mochi o te lo pregunta.</p>
        </div>
        <button type="button" className="mk-secondary" onClick={onCancel}>
          Cancelar
        </button>
      </header>
      <div className="mk-new-body">
        <section className="mk-card">
          <h3>¿Qué diseñamos?</h3>
          <textarea className="mk-change" rows={4} autoFocus value={String(answers.what)} placeholder="Ej: la pantalla de canales de Wasin, con la lista, el detalle y cómo se conecta uno nuevo" onChange={(event) => set("what", event.target.value)} />
          <input className="mk-input" value={String(answers.page)} placeholder="Página o URL (opcional)" onChange={(event) => set("page", event.target.value)} />
        </section>
        <section className="mk-card mk-questions">
          {QUESTIONS.map((question) => (
            <div key={question.id} className="mk-question">
              <h4>{question.label}</h4>
              <div className="mk-quick" role="radiogroup" aria-label={question.label}>
                {question.options.map((option) => (
                  <button key={option} type="button" role="radio" aria-checked={answers[question.id] === option} aria-pressed={answers[question.id] === option} onClick={() => set(question.id, option)}>
                    {option}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
        <section className="mk-card">
          <h3>Skills</h3>
          <p className="mk-hint">Las de tu estilo se cargan siempre; suma las que quieras para este.</p>
          <SkillsPicker value={answers.skills} onChange={(skills) => set("skills", skills)} />
        </section>
        <section className="mk-card mk-card-row mk-new-foot">
          <label className="mk-ask">
            <input type="checkbox" checked={isAsking} onChange={(event) => setIsAsking(event.target.checked)} />
            Que Mochi me pregunte lo que falte antes de empezar
          </label>
          <button type="button" className="mk-apply" disabled={!String(answers.what).trim() || isSending} onClick={() => onSubmit(buildNewMockupRequest(answers, isAsking))}>
            {isSending ? "Enviando…" : "Crear mockup"}
          </button>
        </section>
      </div>
    </div>
  );
};
