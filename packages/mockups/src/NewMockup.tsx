import { useEffect, useId, useRef, useState } from "react";
import { AgentsPicker } from "./agents-picker";
import { assistMockup, buildDesignSystem, useAgents, useDesignSystem } from "./api";
import { ChoiceGroup } from "./choice-group";
import { AGENT_FOR_MODE, agentsLine, AUTO_SKILLS, DEFAULT_SKILLS, MODE_LABELS, skillsLine } from "./constants";
import { AttachButton, ImageStrip } from "./image-attach";
import { ModelPicker, type ModelChoice } from "./model-picker";
import { ModePicker, RUN_MODES, useRunMode } from "./mode-picker";
import { SkillsPicker } from "./SkillsPicker";
import { paletteLine, superpowerSkills, usePalettes, useSuperpowers, useWorkspaceStyle, type WorkspaceStyle } from "./style-packs";
import { PalettePicker, SuperpowersPicker } from "./style-pickers";
import type { ChoiceOption, ImagePayload, MockupAssist, WorkspaceDesignSystem } from "./types";
import { DesignSystemPicker, NO_SYSTEM, PROJECT_SYSTEM, TemplateGrid, designSystemLine, projectSystemLine, templateOf } from "./templates";
import { useImageAttachments } from "./use-image-attachments";
import { setPref, usePref } from "./prefs-store";
import { SegIndicator } from "./SegIndicator";

type ChoiceId = "mode" | "platform" | "theme" | "density" | "direction" | "tone" | "data" | "reference";
const FAITHFUL = "Fiel al proyecto";

type StepId = "what" | "audience" | "goal" | "format" | "style" | "data" | "tone" | "skills" | "review";

interface NewMockupAnswers extends Record<ChoiceId, string> {
  what: string;
  page: string;
  audience: string;
  goal: string;
  skills: string[];
  template: string;
  designSystem: string;
}

interface ChoiceQuestion {
  id: ChoiceId;
  label: string;
  requestLabel: string;
  options: readonly ChoiceOption[];
  variant?: "cards";
}

interface WizardStep {
  id: StepId;
  title: string;
  question: string;
  help: string;
  isNoAiSlop?: boolean;
}

interface NewMockupProps {
  workspaceId: string;
  workspaceName: string;
  isSending: boolean;
  choice: ModelChoice;
  onCancel: () => void;
  onSubmit: (request: string, images: ImagePayload[]) => void;
  // Mandar a Mockups from Mochi's panel: the idea and the page come written in, and Mochi reads the project right away.
  launch?: { idea: string; page: string; sessionId: string } | null;
}

const AGENT_DECIDES = "Que decida Mochi";
const FLOW_KEY = "newFlow";
const MOBBIN = "Buscar en Mobbin";
const ASSIST_TIMEOUT_MS = 30_000;
const plain = (label: string): ChoiceOption => ({ value: label, label });

const FIRST_STEP: WizardStep = { id: "what", title: "Qué diseñamos", question: "¿Qué diseñamos?", help: "La pantalla o el componente, con lo que tiene que mostrar. Escríbelo como se lo dirías a alguien; puedes sumar capturas." };
const STEPS: WizardStep[] = [
  FIRST_STEP,
  { id: "audience", title: "Para quién y dónde", question: "¿Para quién es y dónde se va a usar?", help: "Quién la abre, desde qué dispositivo y en qué momento. Sin esto el diseño sale genérico.", isNoAiSlop: true },
  { id: "goal", title: "Qué tiene que provocar", question: "¿Qué tiene que pensar, sentir o hacer quien lo vea?", help: "Lo que la pantalla tiene que provocar, no cómo se ve. Con esto Mochi decide qué destaca y qué se calla.", isNoAiSlop: true },
  { id: "format", title: "Formato", question: "¿Qué entrega Mochi y para qué pantalla?", help: "El tipo de mockup y dónde se va a ver." },
  { id: "style", title: "Estilo", question: "¿Cómo se ve?", help: "La dirección visual. «Fiel al proyecto» usa los tokens y componentes que ya tiene." },
  { id: "data", title: "Datos y referencias", question: "¿Con qué datos y referencias?", help: "Con datos reales los problemas aparecen antes. Mobbin trae pantallas de apps que ya existen." },
  { id: "tone", title: "Tono de los textos", question: "¿Cómo suenan los textos?", help: "Botones, vacíos, errores y avisos." },
  { id: "skills", title: "Skills y modelo", question: "¿Con qué skills, agentes y modelo?", help: "Las de tu estilo se cargan siempre. El agente que corresponde al tipo de mockup ya va marcado." },
  { id: "review", title: "Revisar y crear", question: "¿Todo bien?", help: "Un repaso antes de crear. Toca «Cambiar» en cualquier fila." },
];

const QUESTIONS: ChoiceQuestion[] = [
  {
    id: "mode",
    label: "Tipo",
    requestLabel: "Modo",
    variant: "cards",
    options: [
      { value: "variantes", label: "3 variantes", hint: "Tres caminos distintos, lado a lado." },
      { value: "rediseno", label: "Una propuesta", hint: "Una sola dirección, bien resuelta." },
      { value: "estados", label: "Estados", hint: "Vacío, cargando, error y lleno." },
      { value: "tamanos", label: "Tamaños", hint: "Móvil, tablet y escritorio." },
    ],
  },
  { id: "platform", label: "Plataforma", requestLabel: "Plataforma", options: [plain(AGENT_DECIDES), plain("Web de escritorio"), plain("Web responsive"), plain("Móvil"), plain("App de escritorio")] },
  { id: "theme", label: "Tema", requestLabel: "Tema", options: [plain(AGENT_DECIDES), plain("Claro"), plain("Oscuro"), plain("Los dos")] },
  { id: "density", label: "Densidad", requestLabel: "Densidad", options: [plain(AGENT_DECIDES), plain("Aireada"), plain("Normal"), plain("Compacta")] },
  { id: "direction", label: "Dirección visual", requestLabel: "Dirección visual", options: [plain("Fiel al proyecto"), plain("Minimalista"), plain("Editorial"), plain("Atrevida"), { value: "Propón una dirección nueva", label: "Que proponga Mochi" }] },
  { id: "data", label: "Datos", requestLabel: "Datos", options: [plain("Reales del proyecto"), plain("Inventados creíbles")] },
  { id: "reference", label: "Referencias", requestLabel: "Referencias", options: [plain(MOBBIN), plain("Sin referencias")] },
  { id: "tone", label: "Tono", requestLabel: "Tono de los textos", options: [plain(AGENT_DECIDES), plain("Cercano"), plain("Profesional"), plain("Directo y breve"), plain("Los del proyecto")] },
];
const QUESTIONS_BY_STEP: Partial<Record<StepId, ChoiceId[]>> = { format: ["mode", "platform", "theme", "density"], style: ["direction"], data: ["data", "reference"], tone: ["tone"] };

const FALLBACK_IDEAS: Record<"audience" | "goal", string[]> = {
  audience: ["Equipo interno, en escritorio", "Clientes desde el móvil", "Visitantes de una landing pública", "Administradores con poco tiempo"],
  goal: ["Entender el estado de un vistazo", "Confiar y dejar sus datos", "Terminar la tarea sin ayuda", "Decidir rápido entre opciones"],
};

const DEFAULT_ANSWERS: NewMockupAnswers = {
  what: "",
  page: "",
  audience: "",
  goal: "",
  skills: DEFAULT_SKILLS,
  template: "blank",
  designSystem: PROJECT_SYSTEM,
  mode: "variantes",
  platform: AGENT_DECIDES,
  theme: AGENT_DECIDES,
  density: AGENT_DECIDES,
  direction: FAITHFUL,
  tone: AGENT_DECIDES,
  data: "Reales del proyecto",
  reference: MOBBIN,
};

const sentence = (text: string) => text.trim().replace(/[.\s]+$/, "");
const questionOf = (questionId: ChoiceId) => QUESTIONS.find((question) => question.id === questionId);
const labelOf = (questionId: ChoiceId, value: string) => questionOf(questionId)?.options.find((option) => option.value === value)?.label ?? value;
const isChoiceId = (key: string): key is ChoiceId => QUESTIONS.some((question) => question.id === key);

// The /mockup request: the brief, every answer that isn't «que decida Mochi», the skills to load and the frame markers.
const buildNewMockupRequest = (answers: NewMockupAnswers, brief: string, projectSystem: WorkspaceDesignSystem | null) => {
  const lines = [answers.what.trim()];
  if (sentence(answers.page)) lines.push(`Página o pantalla: ${sentence(answers.page)}.`);
  if (sentence(brief)) lines.push(`Cómo lo entendió Mochi: ${sentence(brief)}.`);
  lines.push(`Modo: ${answers.mode}.`);
  if (templateOf(answers.template).ask) lines.push(templateOf(answers.template).ask);
  if (sentence(answers.audience)) lines.push(`Para quién es y dónde se va a usar: ${sentence(answers.audience)}.`);
  if (sentence(answers.goal)) lines.push(`Qué tiene que pensar, sentir o hacer quien lo vea: ${sentence(answers.goal)}.`);
  for (const question of QUESTIONS) {
    if (question.id === "mode" || question.id === "reference") continue;
    const answer = answers[question.id];
    if (question.id === "direction" && answer === FAITHFUL && answers.designSystem !== PROJECT_SYSTEM) continue;
    if (answer && answer !== AGENT_DECIDES) lines.push(`${question.requestLabel}: ${answer}.`);
  }
  lines.push(answers.reference === MOBBIN ? "Referencias: antes de diseñar busca pantallas reales en Mobbin (MCP mobbin-pro)." : "Referencias: ninguna, no busques en Mobbin.");
  if (designSystemLine(answers.designSystem)) lines.push(designSystemLine(answers.designSystem));
  if (answers.designSystem === PROJECT_SYSTEM && projectSystemLine(projectSystem)) lines.push(projectSystemLine(projectSystem));
  if (answers.designSystem === PROJECT_SYSTEM)
    lines.push(
      "Sigue el plan de diseño del proyecto: sus fuentes exactas (las que cargan su layout, CSS o Tailwind), colores, tokens, radios y componentes. No cambies la tipografía ni traigas fuentes o paletas nuevas; una referencia o captura sirve para la estructura y el contenido, no para el estilo.",
    );
  if (skillsLine(answers.skills)) lines.push(skillsLine(answers.skills));
  lines.push('Marca cada variante o estado en su contenedor con data-frame="<su nombre>".');
  return lines.join("\n");
};

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
const NextIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

// Nuevo mockup as a step-by-step modal: nine steps on a rail (done ones with a check and their answer), one big
// question at a time, and Mochi's ideas for this request as chips (it reads the project once you pass step 1).
export const NewMockup = ({ workspaceId, workspaceName, isSending, choice, onCancel, onSubmit, launch }: NewMockupProps) => {
  const baseId = useId();
  const [answers, setAnswers] = useState<NewMockupAnswers>(() => ({ ...DEFAULT_ANSWERS, skills: [...DEFAULT_SKILLS], what: launch?.idea ?? "", page: launch?.page ?? "" }));
  // The workspace's superpowers and palette come already set; changing them here is only for this mockup.
  const projectStyle = useWorkspaceStyle(workspaceId || null);
  const [styleChoice, setStyleChoice] = useState<WorkspaceStyle | null>(null);
  const style = styleChoice ?? projectStyle;
  const powers = useSuperpowers();
  const palettes = usePalettes();
  const [stepIndex, setStepIndex] = useState(0);
  const [visited, setVisited] = useState(0);
  const [touched, setTouched] = useState<ChoiceId[]>([]);
  const [assist, setAssist] = useState<MockupAssist | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [readIdea, setReadIdea] = useState("");
  const [isWhatMissing, setIsWhatMissing] = useState(false);
  const designSystem = useDesignSystem(workspaceId || null);
  const projectSystem = designSystem.data?.system ?? null;
  const [isBuildingSystem, setIsBuildingSystem] = useState(false);
  const [systemError, setSystemError] = useState("");
  // Mochi reads the project's style files (Tailwind, CSS variables, fonts) and saves its system for this workspace.
  const buildSystem = async () => {
    if (!workspaceId) return;
    setIsBuildingSystem(true);
    setSystemError("");
    try {
      await buildDesignSystem(workspaceId);
      await designSystem.reload();
      set("designSystem", PROJECT_SYSTEM);
    } catch (error) {
      setSystemError(error instanceof Error ? error.message : "No se pudo leer el proyecto");
    } finally {
      setIsBuildingSystem(false);
    }
  };
  const [attachNotice, setAttachNotice] = useState("");
  const attachments = useImageAttachments(setAttachNotice);
  const agentList = useAgents().data ?? [];
  const runMode = useRunMode();
  const [chosenAgents, setChosenAgents] = useState<string[] | null>(null);
  const agentIds = chosenAgents ?? [AGENT_FOR_MODE[answers.mode]].filter((agentId): agentId is string => Boolean(agentId && agentList.some((agent) => agent.id === agentId)));
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const flow = usePref<string>(FLOW_KEY, "steps") === "quick" ? "quick" : "steps";
  const headingRef = useRef<HTMLHeadingElement>(null);

  const step = STEPS[stepIndex] ?? FIRST_STEP;
  const isLast = stepIndex === STEPS.length - 1;
  const set = <Key extends keyof NewMockupAnswers>(key: Key, value: NewMockupAnswers[Key]) => setAnswers((current) => ({ ...current, [key]: value }));
  const setChoice = (id: ChoiceId, value: string) => {
    set(id, value);
    setTouched((current) => (current.includes(id) ? current : [...current, id]));
  };

  useEffect(() => {
    if (step.id === "what" || step.id === "audience" || step.id === "goal") fieldRef.current?.focus();
    else headingRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  // Mochi reads the project with the idea, once per idea: its deductions fill what you haven't touched yourself.
  const readProject = async (idea: string) => {
    if (!idea || idea === readIdea || !workspaceId) return;
    setReadIdea(idea);
    setIsReading(true);
    try {
      const result = await Promise.race([assistMockup(workspaceId, idea), new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("tardó demasiado")), ASSIST_TIMEOUT_MS))]);
      setAssist(result);
      setAnswers((current) => {
        const next = { ...current };
        for (const [key, value] of Object.entries(result.known)) if (value && isChoiceId(key) && !touched.includes(key)) next[key] = value;
        if (!current.audience.trim() && result.audience.guess) next.audience = result.audience.guess;
        return next;
      });
    } catch {
      setAssist(null);
    } finally {
      setIsReading(false);
    }
  };

  // Sent from Mochi's panel: Mochi (claude, one turn) reads the idea with that chat and the page and fills every step it
  // can — the request rewritten, for whom, what it should provoke and the format choices. If it judges the request ready
  // it creates the mockup right away; if not, it stays on «Qué diseñamos» with what's missing.
  const [isFilling, setIsFilling] = useState(Boolean(launch));
  const [isAutoSend, setIsAutoSend] = useState(false);
  const [missing, setMissing] = useState("");
  useEffect(() => {
    if (!launch || !workspaceId) return;
    const idea = launch.idea.trim();
    setReadIdea(idea);
    void Promise.race([assistMockup(workspaceId, idea, { sessionId: launch.sessionId || undefined, page: launch.page || undefined }), new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("tardó demasiado")), ASSIST_TIMEOUT_MS))])
      .then((result) => {
        setAssist(result);
        setAnswers((current) => {
          const next = { ...current };
          for (const [key, value] of Object.entries(result.known)) if (value && isChoiceId(key)) next[key] = value;
          // Not ready, the brief is Mochi's own note on what's unclear: your words stay in «Qué diseñamos».
          if (result.brief && result.ready) next.what = result.brief;
          if (result.audience.guess) next.audience = result.audience.guess;
          const goal = result.goal.guess ?? result.goal.options[0];
          if (goal) next.goal = goal;
          return next;
        });
        if (result.ready) {
          setStepIndex(STEPS.length - 1);
          setVisited(STEPS.length - 1);
          setIsAutoSend(true);
        } else setMissing(result.missing ?? "Cuéntale un poco más qué pantalla es y qué tiene que mostrar.");
      })
      .catch(() => setAssist(null))
      .finally(() => setIsFilling(false));
  }, [workspaceId]);

  // Ready: sent once the filled answers are in place (the effect runs after they render).
  useEffect(() => {
    if (!isAutoSend) return;
    setIsAutoSend(false);
    submit();
  }, [isAutoSend]);

  const goTo = (index: number) => {
    if (index > 0 && !answers.what.trim()) {
      setIsWhatMissing(true);
      setStepIndex(0);
      return;
    }
    if (stepIndex === 0 && index > 0) void readProject(answers.what.trim());
    setStepIndex(index);
    setVisited((current) => Math.max(current, index));
  };
  const submit = () => {
    if (isSending) return;
    if (!answers.what.trim()) {
      if (flow === "quick") {
        setIsWhatMissing(true);
        return fieldRef.current?.focus();
      }
      return goTo(0);
    }
    const imageCount = attachments.images.length;
    const handOff = agentsLine(agentIds.map((agentId) => ({ id: agentId, name: agentList.find((agent) => agent.id === agentId)?.name ?? agentId })));
    const imagesLine = imageCount ? `Te adjunto ${imageCount === 1 ? "una imagen" : `${imageCount} imágenes`} como referencia: úsala${imageCount === 1 ? "" : "s"} para entender lo que quiero.` : "";
    const referenceLine = flow === "quick" && answers.page.trim() ? `Esa URL es la referencia: ábrela (WebFetch si es una página o una imagen en la web) y úsala para entender lo que quiero${answers.designSystem !== NO_SYSTEM ? " (estructura y contenido; las fuentes y colores siguen siendo los del proyecto)" : ""}.` : "";
    const withPowers = { ...answers, skills: [...new Set([...answers.skills, ...superpowerSkills(style.superpowers, powers)])] };
    onSubmit([buildNewMockupRequest(withPowers, assist?.brief ?? "", projectSystem), paletteLine(style.palette, palettes), referenceLine, imagesLine, handOff].filter(Boolean).join("\n"), attachments.payload());
  };
  const next = () => (isLast ? submit() : goTo(stepIndex + 1));
  const letMochiDecide = () => {
    if (step.id === "audience" || step.id === "goal") set(step.id, "");
    for (const id of QUESTIONS_BY_STEP[step.id] ?? []) if (questionOf(id)?.options.some((option) => option.value === AGENT_DECIDES)) setChoice(id, AGENT_DECIDES);
    next();
  };

  const ideasFor = (stepId: "audience" | "goal") => {
    const fromMochi = stepId === "audience" ? assist?.audience.options : assist?.goal.options;
    return fromMochi?.length ? fromMochi : FALLBACK_IDEAS[stepId];
  };
  const partsOf = (text: string) => text.split(";").map((part) => part.trim()).filter(Boolean);
  const toggleIdea = (stepId: "audience" | "goal", idea: string) => {
    const parts = partsOf(answers[stepId]);
    set(stepId, (parts.includes(idea) ? parts.filter((part) => part !== idea) : [...parts, idea]).join("; "));
  };

  const summaryOf = (stepId: StepId) => {
    if (stepId === "what") return sentence(answers.what);
    if (stepId === "audience") return sentence(answers.audience) || "Lo decide Mochi";
    if (stepId === "goal") return sentence(answers.goal) || "Lo decide Mochi";
    if (stepId === "skills") return [answers.skills.map((skill) => (skill === AUTO_SKILLS ? "Mochi elige más" : skill)).join(", "), choice.models.find((model) => model.id === choice.model)?.label, RUN_MODES.find((item) => item.id === runMode)?.label].filter(Boolean).join(" · ");
    const ids = QUESTIONS_BY_STEP[stepId] ?? [];
    return (
      ids
        .filter((id) => answers[id] !== AGENT_DECIDES)
        .map((id) => (id === "mode" ? (MODE_LABELS[answers.mode] ?? answers.mode) : labelOf(id, answers[id])))
        .join(" · ") || "Lo decide Mochi"
    );
  };

  const renderChoices = (ids: ChoiceId[]) =>
    ids.map((id) => {
      const question = questionOf(id);
      if (!question) return null;
      const isDeduced = id !== "reference" && Boolean(assist?.known[id]) && !touched.includes(id);
      return (
        <div key={id} className="wiz-field">
          <span className="wiz-label" id={`${baseId}-${id}`}>
            {question.label}
            {isDeduced ? <em className="wiz-deduced">deducido por Mochi</em> : null}
          </span>
          <ChoiceGroup labelId={`${baseId}-${id}`} options={question.options} value={answers[id]} onChange={(value) => setChoice(id, value)} variant={question.variant === "cards" ? "cards" : "pills"} />
        </div>
      );
    });

  const renderBody = () => {
    if (step.id === "what")
      return (
        <>
          <textarea
            ref={fieldRef}
            className="wiz-input"
            rows={3}
            value={answers.what}
            placeholder={`Ej.: la pantalla de canales de ${workspaceName}, con la lista, el detalle y cómo se conecta uno nuevo`}
            aria-label={step.question}
            aria-invalid={(isWhatMissing && !answers.what.trim()) || undefined}
            onPaste={attachments.onPaste}
            onChange={(event) => set("what", event.target.value)}
          />
          {isWhatMissing && !answers.what.trim() ? (
            <p className="wiz-error" role="alert">
              Escribe qué diseñamos para poder seguir.
            </p>
          ) : null}
          <input className="wiz-input wiz-line" value={answers.page} placeholder="Página o URL (opcional): /canales o https://…" aria-label="Página o URL" onChange={(event) => set("page", event.target.value)} />
          <div className="wiz-attach" data-dropping={attachments.isDropping || undefined} {...attachments.dropProps}>
            <AttachButton
              count={attachments.images.length}
              onFiles={(files) => {
                setAttachNotice("");
                void attachments.add(files);
              }}
            />
            <span>{attachments.images.length ? "Capturas de referencia" : "Suma capturas: pégalas, arrástralas o usa el clip"}</span>
          </div>
          <ImageStrip images={attachments.images} onRemove={attachments.remove} />
          {attachNotice ? (
            <p className="wiz-error" role="alert">
              {attachNotice}
            </p>
          ) : null}
          <TemplateGrid value={answers.template} onChange={(templateId) => set("template", templateId)} />
          <DesignSystemPicker value={answers.designSystem} onChange={(systemId) => set("designSystem", systemId)} workspaceName={workspaceName} system={projectSystem} isBuilding={isBuildingSystem} buildError={systemError} onBuild={() => void buildSystem()} />
        </>
      );
    if (step.id === "audience" || step.id === "goal") {
      const stepId = step.id;
      const chosen = partsOf(answers[stepId]);
      return (
        <>
          <textarea ref={fieldRef} className="wiz-input" rows={3} value={answers[stepId]} placeholder="Escríbelo o elige ideas de abajo" aria-label={step.question} onChange={(event) => set(stepId, event.target.value)} />
          <span className="wiz-label">{isReading ? "Mochi está leyendo el proyecto…" : assist ? "Ideas de Mochi para este pedido" : "Ideas"}</span>
          <div className="wiz-ideas" aria-busy={isReading || undefined}>
            {isReading
              ? [0, 1, 2, 3].map((index) => <span key={index} className="wiz-idea is-ghost" />)
              : ideasFor(stepId).map((idea) => (
                  <button key={idea} type="button" className="wiz-idea" aria-pressed={chosen.includes(idea)} onClick={() => toggleIdea(stepId, idea)}>
                    {idea}
                  </button>
                ))}
          </div>
        </>
      );
    }
    if (step.id === "skills")
      return (
        <div className="wiz-stack">
          <div className="wiz-field">
            <span className="wiz-label">Skills</span>
            <SkillsPicker value={answers.skills} onChange={(skills) => set("skills", skills)} />
          </div>
          <div className="wiz-field">
            <span className="wiz-label">Paleta</span>
            <PalettePicker value={style.palette} projectId={projectStyle.palette} onChange={(palette) => setStyleChoice({ ...style, palette })} />
          </div>
          <div className="wiz-field">
            <span className="wiz-label">Superpowers</span>
            <SuperpowersPicker value={style.superpowers} projectIds={projectStyle.superpowers} onChange={(superpowers) => setStyleChoice({ ...style, superpowers })} />
          </div>
          <div className="wiz-field">
            <span className="wiz-label">Agentes de Workspaces</span>
            <AgentsPicker value={agentIds} onChange={setChosenAgents} />
          </div>
          <div className="wiz-field">
            <span className="wiz-label">Modelo, esfuerzo y modo</span>
            <div className="wiz-row">
              <ModelPicker choice={choice} side="bottom" />
              <ModePicker choice={choice} side="bottom" />
            </div>
          </div>
        </div>
      );
    if (step.id === "review")
      return (
        <dl className="wiz-summary">
          {STEPS.slice(0, -1).map((item, index) => (
            <div key={item.id} className="wiz-summary-row">
              <dt className="wiz-label">{item.title}</dt>
              <dd>{summaryOf(item.id) || "—"}</dd>
              <button type="button" className="link" onClick={() => goTo(index)}>
                Cambiar
              </button>
            </div>
          ))}
          {agentIds.length ? (
            <div className="wiz-summary-row">
              <dt className="wiz-label">Agentes</dt>
              <dd>{agentIds.map((agentId) => agentList.find((agent) => agent.id === agentId)?.name ?? agentId).join(", ")}</dd>
              <button type="button" className="link" onClick={() => goTo(STEPS.findIndex((item) => item.id === "skills"))}>
                Cambiar
              </button>
            </div>
          ) : null}
        </dl>
      );
    return <div className="wiz-stack">{renderChoices(QUESTIONS_BY_STEP[step.id] ?? [])}</div>;
  };

  // «Paso a paso» or «Rápido»: the same modal, the choice remembered.
  const flowSwitch = (
    <div className="flow-switch" role="radiogroup" aria-label="Cómo crear">
      <SegIndicator />
      <button type="button" role="radio" aria-checked={flow === "steps"} onClick={() => setPref(FLOW_KEY, "steps")}>
        Paso a paso
      </button>
      <button type="button" role="radio" aria-checked={flow === "quick"} onClick={() => setPref(FLOW_KEY, "quick")}>
        Rápido
      </button>
    </div>
  );

  // Rápido: one screen with what to do, a reference URL or captures, and the setup; Mochi decides the rest.
  if (flow === "quick")
    return (
      <div
        className="wiz is-quick"
        role="dialog"
        aria-modal="true"
        aria-label={`Nuevo mockup rápido en ${workspaceName}`}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
      >
        <div className="wiz-main">
          <div className="wiz-top">
            {flowSwitch}
            <button type="button" className="wiz-close" aria-label="Cerrar" onClick={onCancel}>
              ×
            </button>
          </div>
          <div className="wiz-body">
            <span className="wiz-label">Nuevo mockup rápido en {workspaceName}</span>
            <h3>¿Qué tiene que hacer Mochi?</h3>
            <textarea
              ref={fieldRef}
              className="wiz-input"
              rows={4}
              autoFocus
              value={answers.what}
              placeholder={`Ej.: rediseña la cola de ${workspaceName} como esta referencia, con chips de estado y la nota del equipo arriba`}
              aria-label="Qué tiene que hacer Mochi"
              aria-invalid={(isWhatMissing && !answers.what.trim()) || undefined}
              onPaste={attachments.onPaste}
              onChange={(event) => set("what", event.target.value)}
            />
            {isWhatMissing && !answers.what.trim() ? (
              <p className="wiz-error" role="alert">
                Escribe qué tiene que hacer para poder crearlo.
              </p>
            ) : null}
            <input className="wiz-input wiz-line" value={answers.page} placeholder="URL de una imagen o página de referencia (opcional)" aria-label="URL de referencia" onChange={(event) => set("page", event.target.value)} />
            <div className="wiz-attach" data-dropping={attachments.isDropping || undefined} {...attachments.dropProps}>
              <AttachButton
                count={attachments.images.length}
                onFiles={(files) => {
                  setAttachNotice("");
                  void attachments.add(files);
                }}
              />
              <span>{attachments.images.length ? "Capturas de referencia" : "O suma capturas: pégalas, arrástralas o usa el clip"}</span>
            </div>
            <ImageStrip images={attachments.images} onRemove={attachments.remove} />
            {attachNotice ? (
              <p className="wiz-error" role="alert">
                {attachNotice}
              </p>
            ) : null}
            <TemplateGrid value={answers.template} onChange={(templateId) => set("template", templateId)} />
            <div className="quick-setup">
              <div className="wiz-field">
                <span className="wiz-label">Skills</span>
                <SkillsPicker value={answers.skills} onChange={(skills) => set("skills", skills)} />
              </div>
              <div className="wiz-field">
                <span className="wiz-label">Paleta</span>
                <PalettePicker value={style.palette} projectId={projectStyle.palette} onChange={(palette) => setStyleChoice({ ...style, palette })} />
              </div>
              <div className="wiz-field">
                <span className="wiz-label">Superpowers</span>
                <SuperpowersPicker value={style.superpowers} projectIds={projectStyle.superpowers} onChange={(superpowers) => setStyleChoice({ ...style, superpowers })} />
              </div>
              <div className="wiz-field">
                <span className="wiz-label">Agentes</span>
                <AgentsPicker value={agentIds} onChange={setChosenAgents} />
              </div>
            </div>
            <p className="wiz-help">Lo demás (tono, datos, variantes) lo decide Mochi: 3 variantes con datos reales y referencias de Mobbin.</p>
          </div>
          <div className="wiz-foot">
            <DesignSystemPicker value={answers.designSystem} onChange={(systemId) => set("designSystem", systemId)} workspaceName={workspaceName} system={projectSystem} isBuilding={isBuildingSystem} buildError={systemError} onBuild={() => void buildSystem()} />
            <ModelPicker choice={choice} side="top" />
            <ModePicker choice={choice} side="top" />
            <span className="wiz-gap" />
            <span className="wiz-hint">
              <kbd className="kbd">Ctrl</kbd>
              <kbd className="kbd">Enter</kbd> crea
            </span>
            <button type="button" className="btn primary" disabled={isSending} onClick={submit}>
              {isSending ? "Enviando…" : "Crear mockup"}
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <div
      className="wiz"
      role="dialog"
      aria-modal="true"
      aria-label={`Nuevo mockup en ${workspaceName}`}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.shiftKey) return;
        const target = event.target;
        if (target instanceof HTMLButtonElement) return;
        if (target instanceof HTMLTextAreaElement && !(event.metaKey || event.ctrlKey) && target.value.includes("\n")) return;
        event.preventDefault();
        next();
      }}
    >
      <ol className="wiz-rail" aria-label="Pasos">
        <li className="wiz-rail-title">Nuevo mockup en {workspaceName}</li>
        {STEPS.map((item, index) => {
          const state = index === stepIndex ? "now" : index <= visited ? "done" : "next";
          return (
            <li key={item.id}>
              <button type="button" className="wiz-step" data-state={state} aria-current={index === stepIndex ? "step" : undefined} disabled={index > visited + 1} onClick={() => goTo(index)}>
                <span className="wiz-step-num">{state === "done" ? <CheckIcon /> : index + 1}</span>
                <span className="wiz-step-text">
                  <b>{item.title}</b>
                  {state === "done" && item.id !== "review" ? <small>{summaryOf(item.id)}</small> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="wiz-main">
        <div className="wiz-top">
          {flowSwitch}
          <button type="button" className="wiz-close" aria-label="Cerrar" onClick={onCancel}>
            ×
          </button>
        </div>
        <div className="wiz-body" key={step.id}>
          <div className="wiz-meta">
            <span className="wiz-label">
              Paso {stepIndex + 1} de {STEPS.length}
            </span>
            {step.isNoAiSlop ? <span className="tag">viene de no-ai-slop</span> : null}
            {isFilling ? <span className="tag">Mochi completa el pedido con tu chat y la página…</span> : null}
            {isAutoSend || (launch && isSending) ? <span className="tag">Listo: Mochi está creando el mockup…</span> : null}
            {missing && !isFilling ? <span className="tag">Falta: {missing}</span> : null}
          </div>
          <h3 ref={headingRef} tabIndex={-1}>
            {step.question}
          </h3>
          <p className="wiz-help">{step.help}</p>
          {renderBody()}
        </div>
        <div className="wiz-foot">
          <span className="wiz-bar" aria-hidden="true">
            <i style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
          </span>
          {!isLast && step.id !== "what" && step.id !== "skills" ? (
            <button type="button" className="btn ghost" onClick={letMochiDecide}>
              Que lo decida Mochi
            </button>
          ) : null}
          <span className="wiz-gap" />
          <span className="wiz-hint">
            <kbd className="kbd">Enter</kbd> {isLast ? "crea" : "sigue"}
          </span>
          {stepIndex > 0 ? (
            <button type="button" className="btn line" onClick={() => goTo(stepIndex - 1)}>
              Atrás
            </button>
          ) : null}
          <button type="button" className="btn primary" disabled={isSending} onClick={next}>
            {isLast ? (isSending ? "Enviando…" : "Crear mockup") : "Siguiente"}
            {isLast ? null : <NextIcon />}
          </button>
        </div>
      </div>
    </div>
  );
};
