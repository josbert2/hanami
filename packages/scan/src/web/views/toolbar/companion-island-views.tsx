import type { ComponentChildren, Ref } from "preact";
import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import { COMPANION_STUCK_AFTER_MS, WORKSPACES_UI_URL } from "~web/constants";
import type { WorkspaceTeamAgent } from "~web/utils/workspaces-bridge";
import { cn } from "~web/utils/helpers";
import { readClaudeDesignLink } from "~web/utils/send-to-claude-design";
import { LensSelect } from "./lens-select";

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
  | "choose"
  | "offer"
  | "water"
  | "mockup"
  | "music"
  | "settings"
  | "workspace";

export interface IslandAttachment {
  nombre: string;
  ruta: string;
}

interface ActivityLine {
  texto: string;
  en?: string;
}

// Each view's height and where the character sits in it (center x, center y or null for "middle", body size),
// plus the colored light washing its card: amber asks, green finished, red failed. Same layout as the prototype.
export interface IslandViewLayout {
  height: number;
  character: [centerX: number, centerY: number | null, bodySize: number];
  wash: string;
}

const wash = (color: string) =>
  `radial-gradient(70% 120% at 0% 50%, ${color}, transparent 70%), radial-gradient(60% 90% at 100% 0%, rgba(255, 255, 255, 0.04), transparent 70%)`;

export const ISLAND_VIEW_LAYOUTS: Record<IslandView, IslandViewLayout> = {
  overview: { height: 196, character: [64, null, 70], wash: wash("rgba(142, 97, 227, 0.26)") },
  empty: { height: 150, character: [70, null, 62], wash: wash("rgba(255, 255, 255, 0.06)") },
  question: { height: 210, character: [62, null, 56], wash: wash("rgba(34, 211, 238, 0.24)") },
  finished: { height: 200, character: [62, null, 58], wash: wash("rgba(52, 211, 153, 0.26)") },
  error: { height: 170, character: [62, null, 58], wash: wash("rgba(248, 113, 113, 0.26)") },
  confused: { height: 160, character: [76, null, 66], wash: wash("rgba(244, 114, 182, 0.26)") },
  prompt: { height: 156, character: [52, null, 44], wash: wash("rgba(99, 102, 241, 0.3)") },
  searching: { height: 156, character: [52, null, 44], wash: wash("rgba(99, 102, 241, 0.3)") },
  upload: { height: 176, character: [60, null, 52], wash: wash("rgba(255, 255, 255, 0.06)") },
  uploading: { height: 150, character: [52, null, 40], wash: wash("rgba(52, 211, 153, 0.22)") },
  choose: { height: 170, character: [60, null, 52], wash: wash("rgba(255, 255, 255, 0.07)") },
  offer: { height: 186, character: [62, null, 56], wash: wash("rgba(142, 97, 227, 0.28)") },
  water: { height: 170, character: [66, null, 62], wash: wash("rgba(56, 189, 248, 0.28)") },
  settings: { height: 460, character: [52, 74, 28], wash: wash("rgba(255, 255, 255, 0.05)") },
  music: { height: 186, character: [62, null, 56], wash: wash("rgba(167, 139, 250, 0.24)") },
  mockup: { height: 262, character: [52, null, 44], wash: wash("rgba(52, 211, 153, 0.22)") },
  workspace: { height: 186, character: [62, null, 56], wash: wash("rgba(59, 158, 255, 0.24)") },
};

const ACTIVITY_LINES_SHOWN = 3;
const QUEUE_SHOWN = 3;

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

export const Big = ({ children }: { children: ComponentChildren }) => (
  // Long text is cut to two lines so the view keeps its size and its buttons stay in view.
  <div className="line-clamp-2 text-[15px] leading-[1.3] tracking-[-0.01em] font-semibold text-[#F5F6F8] [text-wrap:balance]">
    {children}
  </div>
);

const Sub = ({ children, tone }: { children: ComponentChildren; tone?: "red" }) => (
  <div
    className={cn(
      "line-clamp-2 text-[13px] leading-[1.35]",
      tone === "red" ? "text-[#fca5a5]" : "text-[#9398A1]",
    )}
  >
    {children}
  </div>
);

const URL_PATTERN = /https?:\/\/\S+/g;
// The links in an answer become buttons; the text keeps only the words.
const readAnswerParts = (answer: string) => ({
  text: answer.replace(URL_PATTERN, "").replace(/\s+/g, " ").trim(),
  link: answer.match(URL_PATTERN)?.[0] ?? null,
});

export const Row = ({ children }: { children: ComponentChildren }) => (
  <div className="flex flex-wrap items-center gap-1.5">{children}</div>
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
      "inline-flex items-center justify-center shrink-0 rounded-full font-medium whitespace-nowrap",
      "transition-[background-color,transform] duration-150 active:scale-95 disabled:opacity-40",
      isPrimary
        ? "bg-white text-black hover:bg-[#e8e8e8]"
        : "bg-white/[0.09] text-[#F1F2F4] hover:bg-white/[0.16]",
    )}
    // Inline so no page or lens rule can squeeze it: the prototype's pill, a touch roomier.
    style={{ minHeight: 32, padding: "8px 16px", fontSize: 13, lineHeight: "16px" }}
  >
    {children}
  </button>
);

export const Who = ({
  name,
  action,
  dotColor,
}: {
  name: string;
  action: string;
  dotColor: string;
}) => (
  <div className="flex items-center gap-2 min-w-0 text-[12.5px]">
    <i className="w-1.5 h-1.5 shrink-0 rounded-full" style={{ background: dotColor }} />
    <b className="shrink-0 font-semibold text-[#F5F6F8]">{name}</b>
    <span className="min-w-0 truncate text-[#9398A1]">{action}</span>
  </div>
);

const EQUALIZER_BAR_DELAYS_MS = [0, 180, 360];

export const MusicEqualizer = () => (
  <span className="flex items-end gap-[2px] h-2.5 shrink-0" aria-hidden="true">
    {EQUALIZER_BAR_DELAYS_MS.map((delayMs) => (
      <span
        key={delayMs}
        className="music-equalizer-bar w-[2px] h-full rounded-[1px] bg-[#8e61e3]"
        style={{ animationDelay: `${delayMs}ms` }}
      />
    ))}
  </span>
);

// Isla compacta (mockup isla-compacta-ws, variante 3): el chip del workspace con su punto de estado, lo que pasa en
// segundo plano y las caritas del equipo a la derecha.
export interface IslandCompactLine {
  text: string;
  tone?: "approval" | "done" | "error";
  detail?: string;
  startedAt?: number;
  isMusic?: boolean;
}

export interface IslandCompactRowProps {
  refRow: Ref<HTMLSpanElement>;
  chip: { name: string; isMuted: boolean; dotColor: string; isPing: boolean } | null;
  line: IslandCompactLine | null;
  team: Array<WorkspaceTeamAgent>;
  maxWidth: number;
}

const TEAM_SHOWN = 3;
const TEAM_AVATAR_PX = 22;
const TEAM_STATE_COLORS = { free: "#3dd68c", working: "#3b9eff" } as const;
const TEAM_STATE_LABELS = { free: "libre", working: "trabajando" } as const;

// La cara del personaje de la Oficina de Workspaces, recortada del sprite (igual que en board-delivery).
const readTeamFace = (agent: WorkspaceTeamAgent) => {
  const who = agent.who ?? agent.number;
  const sheet = TEAM_AVATAR_PX * 2;
  const isGather = typeof who === "string" && who.startsWith("avatars/");
  const classic = typeof who === "number" ? who : agent.number;
  const url = isGather
    ? `${WORKSPACES_UI_URL}/gather/${who.split("/").map(encodeURIComponent).join("/")}`
    : `${WORKSPACES_UI_URL}/team/office/av-a${((classic - 1) % 4) + 1}.png`;
  return {
    backgroundImage: `url('${url}')`,
    backgroundSize: `${sheet * (isGather ? 16 : 1)}px ${sheet}px`,
    backgroundPosition: `-${TEAM_AVATAR_PX / 2}px -${Math.round(TEAM_AVATAR_PX / 9)}px`,
  };
};

const formatElapsed = (startedAt: number) => {
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
};

// Cuenta sola cada segundo: solo este texto se vuelve a pintar.
const ElapsedTime = ({ startedAt }: { startedAt: number }) => {
  const tick = useSignal(0);
  useEffect(() => {
    const tickIntervalId = window.setInterval(() => {
      tick.value += 1;
    }, 1000);
    return () => window.clearInterval(tickIntervalId);
  }, []);
  void tick.value;
  return <span className="lens-isle-num">{formatElapsed(startedAt)}</span>;
};

export const IslandCompactRow = ({ refRow, chip, line, team, maxWidth }: IslandCompactRowProps) => {
  const shownTeam = team.slice(0, TEAM_SHOWN);
  const hiddenCount = team.length - shownTeam.length;
  return (
    <span ref={refRow} className="lens-isle" style={{ maxWidth }}>
      {chip && (
        <span className="lens-isle-chip">
          <span className={cn("lens-isle-dot", chip.isPing && "is-ping")} style={{ background: chip.dotColor }} />
          <b className={cn(chip.isMuted && "is-muted")}>{chip.name}</b>
        </span>
      )}
      {line && (
        <span className="lens-isle-text">
          {line.isMusic && <MusicEqualizer />}
          <span className={cn("lens-isle-main", line.tone && `is-${line.tone}`)}>{line.text}</span>
          {line.detail && <span className="lens-isle-mut">· {line.detail}</span>}
          {line.startedAt ? <ElapsedTime startedAt={line.startedAt} /> : null}
        </span>
      )}
      {shownTeam.length > 0 && (
        <span className="lens-isle-team" aria-label="Equipo">
          {shownTeam.map((agent, index) => (
            <span
              key={agent.number}
              className="lens-isle-av"
              title={`${agent.label} · ${TEAM_STATE_LABELS[agent.state] ?? agent.state}`}
              style={{ ...readTeamFace(agent), zIndex: TEAM_SHOWN + 1 - index }}
            >
              <i style={{ background: TEAM_STATE_COLORS[agent.state] ?? TEAM_STATE_COLORS.free }} />
            </span>
          ))}
          {hiddenCount > 0 && (
            <span
              className="lens-isle-av is-more"
              title={team.slice(TEAM_SHOWN).map((agent) => `${agent.label} · ${TEAM_STATE_LABELS[agent.state] ?? agent.state}`).join("\n")}
            >
              +{hiddenCount}
            </span>
          )}
        </span>
      )}
    </span>
  );
};

const PaperclipIcon = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M10.5 4.5 5.8 9.2a1.5 1.5 0 0 0 2.1 2.1l5-5a3 3 0 0 0-4.2-4.2l-5 5a4.5 4.5 0 0 0 6.4 6.4l4.2-4.2"
      stroke="currentColor"
      strokeWidth="1.4"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const Chips = ({ attachments }: { attachments: Array<IslandAttachment> }) =>
  attachments.length ? (
    <Row>
      {attachments.map((attachment) => (
        <span
          key={attachment.ruta}
          className="inline-flex items-center gap-1 px-2 h-6 rounded-full bg-white/[0.09] text-[11.5px] text-[#F1F2F4]"
        >
          <PaperclipIcon />
          {attachment.nombre}
        </span>
      ))}
    </Row>
  ) : null;

export const PromptBox = ({
  placeholder,
  onSend,
  onPasteFiles,
}: {
  placeholder: string;
  onSend: (text: string) => void;
  // Images (or other files) pasted into the box, e.g. a screenshot copied with Ctrl+C.
  onPasteFiles?: (files: Array<File>) => void;
}) => {
  const text = useSignal("");
  const send = () => {
    const trimmed = text.value.trim();
    if (!trimmed) return;
    text.value = "";
    onSend(trimmed);
  };
  return (
    <div
      className="flex items-center gap-1.5 h-10 pl-4 pr-1.5 rounded-full bg-black/35"
      style={{ border: "1px solid rgba(255, 255, 255, 0.1)" }}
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
        onPaste={(event) => {
          const pastedFiles = Array.from(event.clipboardData?.files ?? []);
          if (!onPasteFiles || !pastedFiles.length) return;
          event.preventDefault();
          onPasteFiles(pastedFiles);
        }}
        className="flex-1 min-w-0 bg-transparent text-[13px] text-[#F5F6F8] placeholder:text-[#6b7079] outline-none"
      />
      <button
        type="button"
        aria-label="Enviar"
        onClick={(event) => {
          event.stopPropagation();
          send();
        }}
        className="flex items-center justify-center w-7 h-7 rounded-full bg-white text-black hover:bg-[#e8e8e8] active:scale-95 transition-transform"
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
  // Requests waiting their turn, in order.
  queuedRequests: Array<string>;
  destinationLabel: string;
  attachments: Array<IslandAttachment>;
  upload: { name: string; percent: number } | null;
  // A freshly made annotation waiting to be sent: its text, where it would go and the sessions to pick from.
  offer: {
    comment: string;
    destination: string;
    destinations: Array<{ value: string; label: string }>;
    // Only when the lens asks which kit to send it with.
    kits: Array<{ value: string; label: string }> | null;
    kitId: string | null;
  } | null;
  onChangeOfferKit: (kitId: string | null) => void;
  onPreviewOffer: () => void;
  onSendOffer: (deliveryMode: "ahora" | "cola") => void;
  onSendOfferToClaudeDesign: () => void;
  // The prompt sends to Claude Design instead of a plain request.
  isForClaudeDesign: boolean;
  onToggleClaudeDesign: () => void;
  onDismissOffer: () => void;
  onChangeOfferDestination: (destination: string) => void;
  onAnswer: (answer: string) => void;
  onSendRequest: (text: string) => void;
  onAskAboutAttachments: () => void;
  onPasteFiles: (files: Array<File>) => void;
  onSendAttachmentsAsRequest: () => void;
  onOpenThread: () => void;
  onOpenBoard: () => void;
  onCollapse: () => void;
  onShowPrompt: () => void;
  onReleaseStuck: () => void;
  // Minutes between water reminders, to say how long it has been.
  waterMinutes: number;
  onDrankWater: () => void;
  onSnoozeWater: () => void;
  onMuteWater: () => void;
}

const readQuietMinutes = (annotation: AgentationAnnotation | undefined) => {
  const lastActivity = Date.parse(
    annotation?.attributes?.actividadEn ?? annotation?.updatedAt ?? "",
  );
  if (!lastActivity || !annotation?.attributes?.tomadoPor) return 0;
  const quietMs = Date.now() - lastActivity;
  return quietMs > COMPANION_STUCK_AFTER_MS ? Math.round(quietMs / 60000) : 0;
};

// The copy of one view; the island lays it out inside its card next to the character.
export const IslandViewContent = (props: IslandViewsProps) => {
  const comment = props.annotation?.comment ?? "";
  const finishedAnswer = readAnswerParts(readFinalAnswer(props.annotation));
  switch (props.view) {
    case "overview":
      return (
        <>
          <Who
            name={props.agentName}
            action={comment ? `trabajando en “${comment}”` : "trabajando"}
            dotColor="#a78bfa"
          />
          <div className="flex flex-col gap-0.5 font-mono text-[11.5px]">
            {readActivityLines(props.annotation).map((line, lineIndex, lines) => (
              <div
                key={`${line.en ?? lineIndex}-${line.texto}`}
                className={cn(
                  "truncate",
                  lineIndex === lines.length - 1 ? "text-[#F5F6F8]" : "text-[#6b7079]",
                )}
              >
                {lineIndex === lines.length - 1 ? "› " : "  "}
                {line.texto}
              </div>
            ))}
          </div>
          {props.queuedRequests.length > 0 && (
            <div className="flex items-center gap-1.5 min-w-0 text-[12px]">
              <span className="shrink-0 text-[#9398A1]">En cola</span>
              {props.queuedRequests.slice(0, QUEUE_SHOWN).map((request, requestIndex) => (
                <span
                  key={`${requestIndex}-${request}`}
                  className="min-w-0 max-w-[150px] truncate px-2 h-6 inline-flex items-center rounded-full bg-white/[0.09] text-[#F1F2F4]"
                  title={request}
                >
                  {requestIndex + 1}. {request}
                </span>
              ))}
              {props.queuedRequests.length > QUEUE_SHOWN && (
                <span className="shrink-0 text-[#9398A1]">
                  +{props.queuedRequests.length - QUEUE_SHOWN}
                </span>
              )}
            </div>
          )}
          {readQuietMinutes(props.annotation) > 0 && (
            <Sub tone="red">
              Sin novedades hace {readQuietMinutes(props.annotation)} min: puede que se haya
              trabado.
            </Sub>
          )}
          <Row>
            {readQuietMinutes(props.annotation) > 0 && (
              <IslandButton isPrimary onClick={props.onReleaseStuck}>
                Soltar el pedido
              </IslandButton>
            )}
            <IslandButton onClick={props.onOpenBoard}>Ver panel de trabajo</IslandButton>
          </Row>
        </>
      );
    case "empty":
      return (
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-[5px]">
            <Big>No hay nada corriendo.</Big>
            <Sub>Suéltame un archivo o pídele algo a Claude.</Sub>
          </div>
          <IslandButton isPrimary onClick={props.onShowPrompt}>
            Pídele a Claude
          </IslandButton>
        </div>
      );
    case "question":
      return (
        <>
          <Who name={props.agentName} action="te hace una pregunta" dotColor="#22d3ee" />
          <Big>{props.questionText || comment}</Big>
          {props.questionOptions.length > 0 && (
            <Row>
              {props.questionOptions.map((option) => (
                <IslandButton key={option} onClick={() => props.onAnswer(option)}>
                  {option}
                </IslandButton>
              ))}
            </Row>
          )}
          <PromptBox placeholder="Escribe tu respuesta…" onSend={props.onAnswer} />
        </>
      );
    case "finished":
      return (
        <>
          <Who name={props.agentName} action="terminó" dotColor="#34d399" />
          <Big>{comment || "Pedido terminado."}</Big>
          {finishedAnswer.text && <Sub>{finishedAnswer.text}</Sub>}
          <Row>
            {finishedAnswer.link && (
              <IslandButton
                isPrimary
                onClick={() => window.open(finishedAnswer.link ?? "", "_blank", "noopener")}
              >
                {readClaudeDesignLink(finishedAnswer.link)
                  ? "Abrir en Claude Design"
                  : "Abrir el mockup"}
              </IslandButton>
            )}
            <IslandButton isPrimary={!finishedAnswer.link} onClick={props.onOpenThread}>
              Ver el hilo
            </IslandButton>
            <IslandButton onClick={props.onCollapse}>OK</IslandButton>
          </Row>
        </>
      );
    case "error":
      return (
        <>
          <Big>No me puedo conectar con Agentation.</Big>
          <Sub tone="red">
            Levanta el servidor (npx agentation-mcp server) y vuelvo solo apenas responda.
          </Sub>
        </>
      );
    case "confused":
      return (
        <>
          <Big>Demasiados golpes de una.</Big>
          <Sub>Me recupero y vuelvo al trabajo en tres segundos.</Sub>
        </>
      );
    case "prompt":
      return (
        <>
          <Chips attachments={props.attachments} />
          <PromptBox
            placeholder="Pídele cualquier cosa a Claude… (puedes pegar una imagen)"
            onSend={props.onSendRequest}
            onPasteFiles={props.onPasteFiles}
          />
          <div className="flex items-center justify-between gap-3">
            <Sub>
              {props.isForClaudeDesign
                ? `Va a ${props.destinationLabel}, que lo arma en Claude Design.`
                : `Va a ${props.destinationLabel}, sobre esta página.`}
            </Sub>
            <button
              type="button"
              role="switch"
              aria-checked={props.isForClaudeDesign}
              onClick={(event) => {
                event.stopPropagation();
                props.onToggleClaudeDesign();
              }}
              className={cn(
                "shrink-0 inline-flex items-center gap-2 h-7 px-3 rounded-full text-[12px] transition-colors",
                props.isForClaudeDesign
                  ? "bg-[#8e61e3]/30 text-[#e4d8ff]"
                  : "bg-white/[0.09] text-[#9398A1] hover:text-white",
              )}
            >
              <i
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  props.isForClaudeDesign ? "bg-[#a78bfa]" : "bg-[#555]",
                )}
              />
              Para Claude Design
            </button>
          </div>
        </>
      );
    case "searching":
      return (
        <>
          <Chips attachments={props.attachments} />
          <Big>Le llegó a {props.destinationLabel}.</Big>
          <Sub>En cuanto lo tome te muestro qué está haciendo.</Sub>
        </>
      );
    case "upload":
      return (
        <div
          className="flex flex-col items-center justify-center gap-2 h-[110px] rounded-2xl"
          style={{ border: "1.5px dashed rgba(255, 255, 255, 0.22)" }}
        >
          <Big>Suelta tus archivos acá</Big>
          <Row>
            {["PDF", "Imágenes", "Código", "Documentos"].map((kind) => (
              <span
                key={kind}
                className="px-2.5 h-6 inline-flex items-center rounded-full bg-white/[0.09] text-[11.5px] text-[#d6d8dc]"
              >
                {kind}
              </span>
            ))}
          </Row>
        </div>
      );
    case "uploading":
      return props.upload ? (
        <>
          <div className="flex items-center justify-between text-[13px] text-[#F5F6F8]">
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
      ) : null;
    case "offer":
      return props.offer ? (
        <>
          <div className="flex items-center gap-2 min-w-0 text-[12.5px]">
            <i className="w-1.5 h-1.5 shrink-0 rounded-full bg-[#a78bfa]" />
            <b className="shrink-0 font-semibold text-[#F5F6F8]">Nueva anotación</b>
            <span className="text-[#9398A1]">para</span>
            <span className="min-w-0 max-w-[200px] flex" onClick={(event) => event.stopPropagation()}>
              <LensSelect
                ariaLabel="Sesión que la recibe"
                value={props.offer.destination}
                onChange={props.onChangeOfferDestination}
                options={props.offer.destinations}
                className="h-6 pl-2.5 pr-1.5 rounded-full bg-white/[0.09] text-[12px] hover:bg-white/[0.14]"
              />
            </span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                props.onPreviewOffer();
              }}
              className="ml-auto shrink-0 h-6 px-2.5 rounded-full bg-white/[0.09] text-[11.5px] text-[#C9CCD1] hover:bg-white/[0.16] hover:text-white"
            >
              Ver el prompt
            </button>
          </div>
          <Big>“{props.offer.comment || "(sin comentario)"}”</Big>
          {props.offer.kits && (
            <div className="flex flex-wrap items-center gap-1 text-[12px]">
              <span className="mr-1 text-[#9398A1]">Kit</span>
              {[{ value: "", label: "Del tipo" }, ...props.offer.kits].map((kitOption) => {
                const isOn = (props.offer?.kitId ?? "") === kitOption.value;
                return (
                  <button
                    key={kitOption.value}
                    type="button"
                    aria-pressed={isOn}
                    onClick={(event) => {
                      event.stopPropagation();
                      props.onChangeOfferKit(kitOption.value || null);
                    }}
                    className={cn(
                      "h-6 px-2.5 rounded-full transition-colors",
                      isOn
                        ? "bg-white text-black"
                        : "bg-white/[0.09] text-[#C9CCD1] hover:bg-white/[0.16]",
                    )}
                  >
                    {kitOption.label}
                  </button>
                );
              })}
            </div>
          )}
          <Row>
            <IslandButton isPrimary onClick={() => props.onSendOffer("ahora")}>
              Enviar
            </IslandButton>
            <IslandButton onClick={() => props.onSendOffer("cola")}>A la cola</IslandButton>
            <IslandButton onClick={props.onSendOfferToClaudeDesign}>Claude Design</IslandButton>
            <IslandButton onClick={props.onDismissOffer}>Después</IslandButton>
          </Row>
        </>
      ) : null;
    case "water":
      return (
        <>
          <Big>¡Hora de tomar agua!</Big>
          <Sub>
            {props.waterMinutes >= 60 ? "Llevas una hora" : `Llevas ${props.waterMinutes} minutos`}{" "}
            frente a la pantalla. Un vaso y seguimos.
          </Sub>
          <Row>
            <IslandButton isPrimary onClick={props.onDrankWater}>
              Listo, tomé
            </IslandButton>
            <IslandButton onClick={props.onSnoozeWater}>En 10 min</IslandButton>
            <IslandButton onClick={props.onMuteWater}>No volver a mostrar</IslandButton>
          </Row>
        </>
      );
    // The island renders these with their own panels (IslandMockupPanel, IslandMusicPanel, IslandSettingsPanel).
    case "mockup":
    case "music":
    case "settings":
      return null;
    case "choose":
      return (
        <>
          <Big>
            {props.attachments.length === 1
              ? `${props.attachments[0].nombre} está listo.`
              : `${props.attachments.length} archivos listos.`}
          </Big>
          <Sub>¿Qué hacemos?</Sub>
          <Row>
            <IslandButton isPrimary onClick={props.onAskAboutAttachments}>
              Preguntar sobre esto
            </IslandButton>
            <IslandButton onClick={props.onSendAttachmentsAsRequest}>
              Que Claude lo revise
            </IslandButton>
          </Row>
        </>
      );
  }
};
