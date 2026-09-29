import { Icon } from "~web/components/icon";
import { THREAD_MAX_HEIGHT_PX } from "~web/constants";
import { signalThreadModalAnnotationId } from "~web/state";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import { AnnotationWorkStatus } from "./annotation-work-status";
import { readThreadAgentName, ThreadBubble, useThreadReply } from "./thread-parts";

interface AnnotationThreadProps {
  annotation: AgentationAnnotation;
}

export const AnnotationThread = (props: AnnotationThreadProps) => {
  const { draft, errorMessage, thread, unsyncedMessages, send } = useThreadReply(props.annotation);
  const agentName = readThreadAgentName(props.annotation);

  return (
    <div className="flex flex-col gap-2">
      <AnnotationWorkStatus annotation={props.annotation} isCompact />
      <div className="flex items-center gap-1.5 text-[11px] text-[#999]">
        <Icon name="icon-annotate" size={12} />
        Conversación
        {thread.length > 0 && <span className="text-[#666]">{thread.length}</span>}
        <button
          type="button"
          onClick={() => {
            signalThreadModalAnnotationId.value = props.annotation.id;
          }}
          className="flex items-center gap-1 h-6 px-2 ml-auto rounded text-[#b8a2f0] hover:text-[#cdb8ff] hover:bg-[#1e1e1e]"
        >
          <Icon name="icon-external-link" size={11} />
          Abrir
        </button>
      </div>

      {thread.length || unsyncedMessages.length ? (
        <div
          className="flex flex-col gap-2 overflow-y-auto pr-1"
          style={{ maxHeight: THREAD_MAX_HEIGHT_PX }}
        >
          {thread.map((message) => (
            <ThreadBubble key={message.id} message={message} agentName={agentName} />
          ))}
          {unsyncedMessages.map((pendingMessage) => (
            <ThreadBubble
              key={`pendiente-${pendingMessage.timestamp}`}
              message={{ role: "human", ...pendingMessage }}
              agentName={agentName}
              isSending
            />
          ))}
        </div>
      ) : (
        <div className="text-[11px] leading-4 text-[#666]">
          Todavía no hay mensajes. Si respondes, la sesión que la trabajó lo recibe enseguida.
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <textarea
          value={draft.value}
          onInput={(event) => {
            draft.value = event.currentTarget.value;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder="Responder a Claude… (Ctrl+Enter para enviar)"
          className="box-border w-full p-2 rounded bg-[#141414] text-[12px] leading-5 text-white resize-y outline-none focus:border-[#8e61e3]"
          style={{ border: "1px solid #222" }}
        />
        <button
          type="button"
          disabled={!draft.value.trim()}
          onClick={() => send()}
          className="flex items-center gap-1.5 self-end h-7 px-2.5 rounded bg-[#8e61e3] text-white transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-default"
        >
          <Icon name="icon-send" size={12} />
          Responder
        </button>
        {errorMessage.value && <div className="text-[11px] text-[#f87171]">{errorMessage.value}</div>}
      </div>
    </div>
  );
};
