import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import {
  THREAD_STREAM_DURATION_MS,
  THREAD_STREAM_FRESH_MS,
  THREAD_STREAM_TICK_MS,
} from "~web/constants";
import {
  type AgentationAnnotation,
  type AgentationThreadMessage,
  replyInThread,
} from "~web/utils/agentation-server";
import { cn } from "~web/utils/helpers";

interface ThreadBubbleProps {
  message: Pick<AgentationThreadMessage, "role" | "content" | "timestamp"> & { id?: string };
  agentName: string;
  responseSeconds?: number | null;
  isSending?: boolean;
  isLarge?: boolean;
}

interface StreamingTextProps {
  text: string;
  shouldStream: boolean;
}

interface PendingThreadMessage {
  content: string;
  timestamp: number;
}

const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
const streamedMessageIds = new Set<string>();

const formatMessageTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

export const formatDuration = (totalSeconds: number) => {
  if (totalSeconds < SECONDS_PER_MINUTE) return `${Math.max(1, Math.round(totalSeconds))} s`;
  return `${Math.round(totalSeconds / SECONDS_PER_MINUTE)} min`;
};

export const readThreadAgentName = (annotation: AgentationAnnotation) =>
  annotation.attributes?.tomadoPor ?? "Claude";

// Seconds between each agent reply and the latest human message (or the send time) before it.
export const readResponseSeconds = (annotation: AgentationAnnotation) => {
  const responseSecondsById = new Map<string, number>();
  let lastPromptAt = Date.parse(annotation.attributes?.enviadoEn ?? "") || null;
  for (const message of annotation.thread ?? []) {
    if (message.role === "human") {
      lastPromptAt = message.timestamp;
    } else if (lastPromptAt && message.timestamp > lastPromptAt) {
      responseSecondsById.set(
        message.id,
        (message.timestamp - lastPromptAt) / MILLISECONDS_PER_SECOND,
      );
    }
  }
  return responseSecondsById;
};

const shouldStreamMessage = (message: ThreadBubbleProps["message"]) => {
  if (message.role === "human" || !message.id || streamedMessageIds.has(message.id)) return false;
  streamedMessageIds.add(message.id);
  return Date.now() - message.timestamp < THREAD_STREAM_FRESH_MS;
};

const StreamingText = ({ text, shouldStream }: StreamingTextProps) => {
  const visibleLength = useSignal(shouldStream ? 0 : text.length);

  useEffect(() => {
    if (visibleLength.peek() >= text.length) return;
    const charactersPerTick = Math.max(
      1,
      Math.ceil(text.length / (THREAD_STREAM_DURATION_MS / THREAD_STREAM_TICK_MS)),
    );
    const intervalId = window.setInterval(() => {
      visibleLength.value = Math.min(text.length, visibleLength.value + charactersPerTick);
      if (visibleLength.value >= text.length) window.clearInterval(intervalId);
    }, THREAD_STREAM_TICK_MS);
    return () => window.clearInterval(intervalId);
  }, [text]);

  const isStreaming = visibleLength.value < text.length;
  return (
    <>
      {text.slice(0, visibleLength.value)}
      {isStreaming && <span className="lens-stream-caret" aria-hidden="true" />}
    </>
  );
};

export const AgentAvatar = ({ isLarge }: { isLarge?: boolean }) => (
  <span
    aria-hidden="true"
    className={cn(
      "flex items-center justify-center shrink-0 rounded-full text-white font-semibold",
      isLarge ? "w-7 h-7 text-[12px]" : "w-5 h-5 text-[10px]",
    )}
    style={{ background: "linear-gradient(135deg, #a47cf0, #5b3db0)" }}
  >
    ✦
  </span>
);

export const ThreadBubble = ({
  message,
  agentName,
  responseSeconds,
  isSending,
  isLarge,
}: ThreadBubbleProps) => {
  const isHuman = message.role === "human";
  const shouldStream = shouldStreamMessage(message);
  const metaLine = [
    isHuman ? "Tú" : agentName,
    isSending ? "enviando…" : formatMessageTime(message.timestamp),
    !isHuman && responseSeconds ? `tras ${formatDuration(responseSeconds)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={cn(
        "lens-message-in flex gap-2 min-w-0",
        isHuman ? "self-end flex-row-reverse" : "self-start",
        isLarge ? "max-w-[85%]" : "max-w-[92%]",
      )}
    >
      {!isHuman && <AgentAvatar isLarge={isLarge} />}
      <div className={cn("flex flex-col gap-1 min-w-0", isHuman && "items-end")}>
        <span className="text-[10px] text-[#666]">{metaLine}</span>
        <div
          className={cn(
            "box-border max-w-full whitespace-pre-wrap break-words",
            isLarge ? "text-[13px] leading-[21px]" : "text-[12px] leading-5",
            isHuman ? "text-white" : "text-[#e4e4e4]",
            isSending && "opacity-70",
          )}
          style={{
            padding: isLarge ? "10px 14px" : "7px 10px",
            borderRadius: isHuman ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
            background: isHuman ? "#7c55d6" : "#151515",
            border: isHuman ? "1px solid #8e61e3" : "1px solid #242424",
          }}
        >
          <StreamingText text={message.content} shouldStream={shouldStream} />
        </div>
      </div>
    </div>
  );
};

export const useThreadReply = (annotation: AgentationAnnotation) => {
  const draft = useSignal("");
  const pendingMessages = useSignal<Array<PendingThreadMessage>>([]);
  const errorMessage = useSignal<string | null>(null);
  const thread = annotation.thread ?? [];
  const unsyncedMessages = pendingMessages.value.filter(
    (pendingMessage) =>
      !thread.some(
        (message) => message.role === "human" && message.content === pendingMessage.content,
      ),
  );

  const send = (contentOverride?: string) => {
    const content = (contentOverride ?? draft.value).trim();
    if (!content) return;
    if (contentOverride === undefined) draft.value = "";
    errorMessage.value = null;
    pendingMessages.value = [...pendingMessages.value, { content, timestamp: Date.now() }];
    replyInThread(annotation, content).catch(() => {
      errorMessage.value = "No se pudo enviar la respuesta";
      pendingMessages.value = pendingMessages.value.filter(
        (pendingMessage) => pendingMessage.content !== content,
      );
      if (contentOverride === undefined) draft.value = content;
    });
  };

  return { draft, errorMessage, thread, unsyncedMessages, send };
};

export const QuestionOptions = ({
  options,
  onChoose,
}: {
  options: Array<string>;
  onChoose: (option: string) => void;
}) => (
  <div className="flex flex-col gap-1.5 pl-9">
    {options.map((option, optionIndex) => (
      <button
        key={option}
        type="button"
        onClick={() => onChoose(option)}
        className="flex items-center gap-2.5 w-fit max-w-full min-h-8 px-3 py-1.5 rounded-lg bg-[#141414] text-left text-[12px] leading-4 text-[#ddd] hover:text-white hover:bg-[#1a1426] hover:border-[#3a2a5c] transition-colors"
        style={{ border: "1px solid #262626" }}
      >
        <span className="flex items-center justify-center w-5 h-5 shrink-0 rounded bg-[#1e1e1e] text-[10.5px] text-[#cdb8ff]">
          {optionIndex + 1}
        </span>
        {option}
      </button>
    ))}
  </div>
);
