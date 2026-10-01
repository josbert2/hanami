import type { ComponentChildren } from "preact";
import { useSignal } from "@preact/signals";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import { cn } from "~web/utils/helpers";

export type IslandView =
  | "overview"
  | "empty"
  | "question"
  | "finished"
  | "error"
  | "confused"
  | "prompt"
  | "searching"
  | "upload"
  | "uploading"
  | "choose";

export interface IslandAttachment {
  nombre: string;
  ruta: string;
}

interface ActivityLine {
  texto: string;
  en?: string;
}

// The colored wash behind each view, like a mood light: amber asks, green finished, red failed.
const VIEW_WASHES: Record<IslandView, string> = {
  overview: "rgba(142, 97, 227, 0.16)",
  empty: "rgba(255, 255, 255, 0.04)",
  question: "rgba(34, 211, 238, 0.16)",
  finished: "rgba(52, 211, 153, 0.18)",
  error: "rgba(248, 113, 113, 0.18)",
  confused: "rgba(244, 114, 182, 0.18)",
  prompt: "rgba(99, 102, 241, 0.2)",
  searching: "rgba(99, 102, 241, 0.2)",
  upload: "rgba(255, 255, 255, 0.04)",
  uploading: "rgba(52, 211, 153, 0.16)",
  choose: "rgba(255, 255, 255, 0.05)",
};

const ACTIVITY_LINES_SHOWN = 4;

export const readActivityLines = (
  annotation: AgentationAnnotation | undefined,
): Array<ActivityLine> => {
  if (!annotation) return [];
  try {
    const parsed: unknown = JSON.parse(annotation.attributes?.actividadLog || "[]");
    const lines = Array.isArray(parsed)
      ? parsed.filter((line): line is ActivityLine => typeof line?.texto === "string")
      : [];
    if (lines.length) return lines.slice(-ACTIVITY_LINES_SHOWN);
  } catch {
    // An unreadable log falls back to the current activity below.
  }
  const current = annotation.attributes?.actividad;
  return current ? [{ texto: current }] : [];
};

export const readFinalAnswer = (annotation: AgentationAnnotation | undefined) =>
  [...(annotation?.thread ?? [])].reverse().find((message) => message.role === "agent")?.content ??
  "";

const Big = ({ children }: { children: ComponentChildren }) => (
  <div className="text-[13px] leading-[18px] text-white font-semibold [text-wrap:balance]">
    {children}
  </div>
);

const Sub = ({ children, tone }: { children: ComponentChildren; tone?: "red" }) => (
  <div
    className={cn("text-[11.5px] leading-4", tone === "red" ? "text-[#fca5a5]" : "text-[#a3a3a3]")}
  >
    {children}
  </div>
);

export const IslandButton = ({
  children,
  isPrimary,
  isDisabled,
  onClick,
}: {
  children: ComponentChildren;
  isPrimary?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    disabled={isDisabled}
    onClick={(event) => {
      event.stopPropagation();
      onClick();
    }}
    className={cn(
      "h-7 px-3 rounded-full text-[11.5px] whitespace-nowrap transition-colors disabled:opacity-40",
      isPrimary
        ? "bg-white text-black hover:bg-[#e8e8e8]"
        : "bg-white/10 text-white hover:bg-white/20",
    )}
  >
    {children}
  </button>
);

const Who = ({ name, action, dotColor }: { name: string; action: string; dotColor: string }) => (
  <div className="flex items-center gap-2 min-w-0 text-[11.5px]">
    <i className="w-1.5 h-1.5 shrink-0 rounded-full" style={{ background: dotColor }} />
    <b className="shrink-0 font-semibold text-white">{name}</b>
    <span className="min-w-0 truncate text-[#a3a3a3]">{action}</span>
  </div>
);

const Chips = ({ attachments }: { attachments: Array<IslandAttachment> }) =>
  attachments.length ? (
    <div className="flex flex-wrap gap-1">
      {attachments.map((attachment) => (
        <span
          key={attachment.ruta}
          className="px-2 h-5 inline-flex items-center rounded-full bg-white/10 text-[10.5px] text-white"
        >
          <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden="true" className="mr-1">
            <path
              d="M10.5 4.5 5.8 9.2a1.5 1.5 0 0 0 2.1 2.1l5-5a3 3 0 0 0-4.2-4.2l-5 5a4.5 4.5 0 0 0 6.4 6.4l4.2-4.2"
              stroke="currentColor"
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          {attachment.nombre}
        </span>
      ))}
    </div>
  ) : null;

interface PromptBoxProps {
  placeholder: string;
  onSend: (text: string) => void;
}

const PromptBox = ({ placeholder, onSend }: PromptBoxProps) => {
  const text = useSignal("");
  const send = () => {
    const trimmed = text.value.trim();
    if (!trimmed) return;
    text.value = "";
    onSend(trimmed);
  };
  return (
    <div
      className="flex items-center gap-1.5 h-9 pl-3 pr-1 rounded-full bg-black/40"
      style={{ border: "1px solid rgba(255,255,255,0.12)" }}
    >
      <input
        value={text.value}
        placeholder={placeholder}
        autoComplete="off"
        onInput={(event) => {
          text.value = event.currentTarget.value;
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") send();
        }}
        onClick={(event) => event.stopPropagation()}
        className="flex-1 min-w-0 bg-transparent text-[12px] text-white placeholder:text-[#777] outline-none"
      />
      <button
        type="button"
        aria-label="Enviar"
        onClick={(event) => {
          event.stopPropagation();
          send();
        }}
        className="flex items-center justify-center w-7 h-7 rounded-full bg-white text-black hover:bg-[#e8e8e8]"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M8 13V3M3.5 7.5L8 3l4.5 4.5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
};

export interface IslandViewsProps {
  view: IslandView;
  agentName: string;
  annotation: AgentationAnnotation | undefined;
  questionText: string;
  questionOptions: Array<string>;
  queuedCount: number;
  destinationLabel: string;
  attachments: Array<IslandAttachment>;
  upload: { name: string; percent: number } | null;
  onAnswer: (answer: string) => void;
  onSendRequest: (text: string) => void;
  onAskAboutAttachments: () => void;
  onSendAttachmentsAsRequest: () => void;
  onOpenThread: () => void;
  onOpenBoard: () => void;
  onCollapse: () => void;
  onShowPrompt: () => void;
}

export const IslandViews = (props: IslandViewsProps) => {
  const comment = props.annotation?.comment ?? "";
  return (
    <div
      className="flex flex-col justify-center gap-2 min-h-[100px] h-full py-3 pr-4 rounded-[20px]"
      style={{
        paddingLeft: 116,
        background: `linear-gradient(90deg, transparent 0, ${VIEW_WASHES[props.view]} 60%)`,
      }}
    >
      {props.view === "overview" && (
        <>
          <Who
            name={props.agentName}
            action={comment ? `trabajando en “${comment}”` : "trabajando"}
            dotColor="#8e61e3"
          />
          <div className="flex flex-col gap-0.5 font-mono text-[11px]">
            {readActivityLines(props.annotation).map((line, lineIndex, lines) => (
              <div
                key={`${line.en ?? lineIndex}-${line.texto}`}
                className={cn(
                  "truncate",
                  lineIndex === lines.length - 1 ? "text-white" : "text-[#777]",
                )}
              >
                {lineIndex === lines.length - 1 ? "› " : "  "}
                {line.texto}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <IslandButton onClick={props.onOpenBoard}>Ver panel de trabajo</IslandButton>
            {props.queuedCount > 0 && (
              <span className="text-[11px] text-[#a3a3a3]">+{props.queuedCount} en cola</span>
            )}
          </div>
        </>
      )}

      {props.view === "empty" && (
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <Big>No hay nada corriendo.</Big>
            <Sub>Suéltame un archivo o pídele algo a Claude.</Sub>
          </div>
          <IslandButton isPrimary onClick={props.onShowPrompt}>
            Pídele a Claude
          </IslandButton>
        </div>
      )}

      {props.view === "question" && (
        <>
          <Who name={props.agentName} action="te hace una pregunta" dotColor="#22d3ee" />
          <Big>{props.questionText || comment}</Big>
          {props.questionOptions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {props.questionOptions.map((option) => (
                <IslandButton key={option} onClick={() => props.onAnswer(option)}>
                  {option}
                </IslandButton>
              ))}
            </div>
          )}
          <PromptBox placeholder="Escribe tu respuesta…" onSend={props.onAnswer} />
        </>
      )}

      {props.view === "finished" && (
        <>
          <Who name={props.agentName} action="terminó" dotColor="#34d399" />
          <Big>{comment || "Pedido terminado."}</Big>
          {readFinalAnswer(props.annotation) && <Sub>{readFinalAnswer(props.annotation)}</Sub>}
          <div className="flex gap-1.5">
            <IslandButton isPrimary onClick={props.onOpenThread}>
              Ver el hilo
            </IslandButton>
            <IslandButton onClick={props.onCollapse}>OK</IslandButton>
          </div>
        </>
      )}

      {props.view === "error" && (
        <>
          <Big>No me puedo conectar con Agentation.</Big>
          <Sub tone="red">
            Levanta el servidor (npx agentation-mcp server) y vuelvo solo apenas responda.
          </Sub>
        </>
      )}

      {props.view === "confused" && (
        <>
          <Big>Demasiados golpes de una.</Big>
          <Sub>Me recupero y vuelvo al trabajo en tres segundos.</Sub>
        </>
      )}

      {props.view === "prompt" && (
        <>
          <Chips attachments={props.attachments} />
          <PromptBox placeholder="Pídele cualquier cosa a Claude…" onSend={props.onSendRequest} />
          <Sub>Va a {props.destinationLabel}, sobre esta página.</Sub>
        </>
      )}

      {props.view === "searching" && (
        <>
          <Chips attachments={props.attachments} />
          <Big>Le llegó a {props.destinationLabel}.</Big>
          <Sub>En cuanto lo tome te muestro qué está haciendo.</Sub>
        </>
      )}

      {props.view === "upload" && (
        <div
          className="flex flex-col items-center justify-center gap-2 h-[76px] rounded-2xl"
          style={{ border: "1.5px dashed rgba(255,255,255,0.25)" }}
        >
          <Big>Suelta tus archivos acá</Big>
          <div className="flex gap-1">
            {["PDF", "Imágenes", "Código", "Documentos"].map((kind) => (
              <span
                key={kind}
                className="px-2 h-5 inline-flex items-center rounded-full bg-white/10 text-[10.5px] text-[#ddd]"
              >
                {kind}
              </span>
            ))}
          </div>
        </div>
      )}

      {props.view === "uploading" && props.upload && (
        <>
          <div className="flex items-center justify-between text-[11.5px] text-white">
            <span>
              Subiendo <b>{props.upload.name}</b>
            </span>
            <span className="tabular-nums">{props.upload.percent} %</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <i
              className="block h-full rounded-full bg-[#34d399] transition-[width] duration-150"
              style={{ width: `${props.upload.percent}%` }}
            />
          </div>
        </>
      )}

      {props.view === "choose" && (
        <>
          <Big>
            {props.attachments.length === 1
              ? `${props.attachments[0].nombre} está listo.`
              : `${props.attachments.length} archivos listos.`}
          </Big>
          <Sub>¿Qué hacemos?</Sub>
          <div className="flex gap-1.5">
            <IslandButton isPrimary onClick={props.onAskAboutAttachments}>
              Preguntar sobre esto
            </IslandButton>
            <IslandButton onClick={props.onSendAttachmentsAsRequest}>
              Que Claude lo revise
            </IslandButton>
          </div>
        </>
      )}
    </div>
  );
};
