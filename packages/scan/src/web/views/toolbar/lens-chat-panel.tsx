import { useSignal } from "@preact/signals";
import { createPortal } from "preact/compat";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import { OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { signalIsAnnotating } from "~web/state";
import { readBoardDestination } from "~web/utils/board-delivery";
import { cn } from "~web/utils/helpers";
import {
  addLensChatFiles,
  chooseLensChatSession,
  chooseLensChatWorkspace,
  type LensChatItem,
  loadLensChatPlaces,
  refreshLensChat,
  removeLensChatImage,
  removeLensChatMark,
  sendLensChat,
  setLensChatOpen,
  signalIsLensChatClosing,
  signalIsLensChatOpen,
  signalLensChatError,
  signalLensChatImages,
  signalLensChatPlaces,
  signalLensChatTarget,
  signalLensChatItems,
  signalLensChatMarks,
  signalLensChatRun,
  signalLensChatSending,
  signalLensChatSession,
  startNewLensChat,
} from "~web/utils/lens-chat";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { toggleAnnotating } from "./index";

const PANEL_WIDTH_PX = 380;
const COMPOSER_MAX_HEIGHT_PX = 160;

const CHIP_LEAVE_MS = 140;
const CHIP_STAGGER_MS = 40;

const MarkChip = ({ title, onRemove, index = 0 }: { title: string; onRemove?: () => void; index?: number }) => {
  const isLeaving = useSignal(false);
  return (
  <span
    className={cn("lens-chat-chip inline-flex items-center gap-1.5 max-w-full h-6 pl-2 pr-1 rounded-lg bg-white/[0.07] text-[11.5px] text-[#d6d8dc]", isLeaving.value && "is-leaving")}
    style={{ animationDelay: isLeaving.value ? "0ms" : `${index * CHIP_STAGGER_MS}ms` }}
  >
    <Icon name="icon-frame-select" size={11} className="shrink-0 text-[#d4f36b]" />
    <span className="truncate">{title}</span>
    {onRemove ? (
      <button
        type="button"
        aria-label={`Quitar ${title}`}
        onClick={() => {
          isLeaving.value = true;
          window.setTimeout(onRemove, CHIP_LEAVE_MS);
        }}
        className="grid place-items-center w-4 h-4 rounded text-[#8b8f98] hover:text-white hover:bg-white/10"
      >
        <Icon name="icon-close" size={9} />
      </button>
    ) : (
      <span className="w-1" />
    )}
  </span>
  );
};

const Message = ({ item }: { item: LensChatItem }) => {
  const isMine = item.role === "user";
  return (
    <div className={cn("lens-message-in flex flex-col gap-1.5 min-w-0", isMine ? "items-end self-end max-w-[88%]" : "self-start max-w-full")}>
      {item.marks?.length ? (
        <div className={cn("flex flex-wrap gap-1", isMine && "justify-end")}>
          {item.marks.map((mark, index) => (
            <MarkChip key={mark} title={mark} index={index} />
          ))}
        </div>
      ) : null}
      {item.text ? (
        <div
          className={cn("box-border max-w-full whitespace-pre-wrap break-words text-[13px] leading-[20px]", isMine ? "text-white" : "text-[#e4e4e4]")}
          style={isMine ? { padding: "8px 12px", borderRadius: "14px 4px 14px 14px", background: "rgba(255, 255, 255, 0.09)" } : { padding: "2px 2px" }}
        >
          {item.text}
        </div>
      ) : null}
    </div>
  );
};

const MINUTE_MS = 60_000;
const ago = (time: number) => {
  const minutes = Math.round((Date.now() - time) / MINUTE_MS);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / (60 * 24))} d`;
};

const ToolButton = ({ label, icon, isOn, onClick }: { label: string; icon: string; isOn?: boolean; onClick: () => void }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={isOn}
    onClick={onClick}
    className={cn("lens-chat-press grid place-items-center shrink-0 w-8 h-8 rounded-[10px]", isOn ? "bg-[#8e61e3]/30 text-[#cdb8ff]" : "text-[#8b8f98] hover:text-white hover:bg-white/[0.07]")}
  >
    <Icon name={icon} size={14} />
  </button>
);

// «A dónde va»: the workspace and the session the next message goes to, chosen from a list over the composer.
const PlacePicker = ({ fallbackName }: { fallbackName: string | null }) => {
  const isOpen = useSignal(false);
  const session = signalLensChatSession.value;
  const places = signalLensChatPlaces.value;
  const workspace = session ? { id: session.workspaceId, name: session.workspaceName } : signalLensChatTarget.value ?? places?.workspace ?? null;
  const workspaceName = workspace?.name || fallbackName || "Elige un workspace";
  const sessionTitle = session ? places?.sessions.find((option) => option.sessionId === session.sessionId)?.title ?? "Sesión en curso" : "Conversación nueva";
  const sessions = places?.workspace?.id === workspace?.id ? places?.sessions ?? [] : [];
  return (
    <div className="relative flex-1 min-w-0">
      <button
        type="button"
        aria-expanded={isOpen.value}
        onClick={() => {
          isOpen.value = !isOpen.value;
          if (isOpen.value) void loadLensChatPlaces(workspace?.id);
        }}
        className="lens-chat-press flex items-center gap-1.5 max-w-full h-8 px-2.5 rounded-[10px] text-[12px] text-[#c7c9ce] hover:bg-white/[0.07]"
      >
        <span className="truncate"><b className="font-medium text-white">{workspaceName}</b><span className="text-[#8b8f98]"> · {sessionTitle}</span></span>
        <Icon name="icon-arrow-down" size={10} className="shrink-0 text-[#8b8f98]" />
      </button>
      {isOpen.value ? (
        <>
          <div className="fixed inset-0" onClick={() => (isOpen.value = false)} />
          <div className="lens-chat-fade-up absolute left-0 bottom-full mb-2 w-[300px] max-h-[360px] overflow-y-auto flex flex-col gap-0.5 p-1.5 rounded-2xl" style={{ background: "rgba(28, 29, 35, 0.98)", boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.09), 0 24px 60px -20px rgba(0, 0, 0, 0.7)" }}>
            <span className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#6f737c]">Sesión en {workspaceName}</span>
            <button
              type="button"
              onClick={() => {
                if (workspace) chooseLensChatWorkspace({ id: workspace.id, name: workspace.name, color: null });
                isOpen.value = false;
              }}
              className={cn("flex items-center gap-2 h-8 px-2.5 rounded-lg text-left text-[12.5px] hover:bg-white/[0.07]", !session ? "text-white bg-white/[0.06]" : "text-[#c7c9ce]")}
            >
              <Icon name="icon-plus" size={12} className="shrink-0 text-[#d4f36b]" />
              Conversación nueva
            </button>
            {sessions.map((option) => (
              <button
                key={option.sessionId}
                type="button"
                onClick={() => {
                  if (workspace) chooseLensChatSession({ id: workspace.id, name: workspace.name, color: null }, option.sessionId);
                  isOpen.value = false;
                }}
                className={cn("flex items-center gap-2 h-8 px-2.5 rounded-lg text-left text-[12.5px] hover:bg-white/[0.07]", session?.sessionId === option.sessionId ? "text-white bg-white/[0.06]" : "text-[#c7c9ce]")}
              >
                <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", option.isLive ? "bg-[#8ab4ff]" : "bg-white/20")} />
                <span className="flex-1 min-w-0 truncate">{option.title}</span>
                <span className="shrink-0 text-[11px] text-[#6f737c]">{option.isLive ? "trabajando" : ago(option.lastModified)}</span>
              </button>
            ))}
            {places?.workspaces.length ? (
              <>
                <span className="px-2.5 pt-2.5 pb-1 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#6f737c]">Workspace</span>
                {places.workspaces.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => chooseLensChatWorkspace(option)}
                    className={cn("flex items-center gap-2 h-8 px-2.5 rounded-lg text-left text-[12.5px] hover:bg-white/[0.07]", option.id === workspace?.id ? "text-white" : "text-[#c7c9ce]")}
                  >
                    <span className="w-2 h-2 rounded-[3px] shrink-0" style={{ background: option.color ?? "#6f737c" }} />
                    <span className="flex-1 min-w-0 truncate">{option.name}</span>
                    {option.id === workspace?.id ? <Icon name="icon-check" size={12} className="shrink-0 text-[#d4f36b]" /> : null}
                  </button>
                ))}
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
};

const EmptyThread = ({ destination }: { destination: string | null }) => (
  <div className="lens-chat-fade-up flex flex-col gap-3 px-1 pt-2">
    <span className="text-[13px] text-[#e4e4e4]">Conversa con Claude sobre esta página.</span>
    <span className="text-[12px] leading-[18px] text-[#8b8f98]">
      Marca un elemento con Agentation y entra acá como adjunto. Puedes juntar varios antes de enviar.
    </span>
    {destination ? <span className="text-[12px] text-[#8b8f98]">Va a <b className="text-white font-medium">{destination}</b>.</span> : null}
  </div>
);

const LensChatDialog = () => {
  const draft = useSignal("");
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isDropping = useSignal(false);
  const images = signalLensChatImages.value;
  const session = signalLensChatSession.value;
  const items = signalLensChatItems.value;
  const marks = signalLensChatMarks.value;
  const run = signalLensChatRun.value;
  const isSending = signalLensChatSending.value;
  const destination = readBoardDestination();
  const destinationName = session?.workspaceName || signalLensChatTarget.value?.name || destination.name;

  useEffect(() => {
    void refreshLensChat();
  }, [session?.sessionId]);
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [items.length, Boolean(run)]);
  useEffect(() => {
    if (marks.length) inputRef.current?.focus();
  }, [marks.length]);

  const send = async () => {
    const text = draft.value;
    if (await sendLensChat(text, destination.workspaceId)) draft.value = "";
  };
  const canSend = !isSending && !run && Boolean(draft.value.trim() || marks.length || images.length);

  return (
    <aside
      data-lens-chat
      aria-label="Chat con Claude"
      onDragOver={(event) => {
        if (!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        isDropping.value = true;
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) isDropping.value = false;
      }}
      onDrop={(event) => {
        event.preventDefault();
        isDropping.value = false;
        if (event.dataTransfer?.files.length) void addLensChatFiles(Array.from(event.dataTransfer.files));
      }}
      className={cn("lens-chat-panel fixed top-3 right-3 bottom-3 flex flex-col overflow-hidden rounded-[22px] text-white", signalIsLensChatClosing.value && "is-closing")}
      style={{
        zIndex: OUTPUT_PREVIEW_Z_INDEX,
        width: PANEL_WIDTH_PX,
        background: "rgba(16, 17, 20, 0.94)",
        boxShadow: isDropping.value ? "inset 0 0 0 1.5px rgba(212, 243, 107, 0.6), 0 24px 60px -20px rgba(0, 0, 0, 0.7)" : "inset 0 0 0 1px rgba(255, 255, 255, 0.08), 0 24px 60px -20px rgba(0, 0, 0, 0.7)",
        transition: "box-shadow 200ms ease",
        backdropFilter: "blur(24px) saturate(160%)",
        font: "13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <header className="flex items-center gap-2 h-12 pl-4 pr-2 shrink-0 border-b border-white/[0.06]">
        <span className={cn("lens-chat-dot w-[7px] h-[7px] rounded-full shrink-0", run && "is-working")} style={{ background: run ? "#8ab4ff" : "#d4f36b", transition: "background-color 300ms ease" }} />
        <span className="flex-1 min-w-0 truncate text-[13px] font-medium">{destinationName ?? "Chat"}</span>
        <button type="button" title="Conversación nueva" aria-label="Conversación nueva" onClick={startNewLensChat} className="lens-chat-press grid place-items-center w-8 h-8 rounded-lg text-[#8b8f98] hover:text-white hover:bg-white/[0.07]">
          <Icon name="icon-plus" size={14} />
        </button>
        <button type="button" title="Cerrar" aria-label="Cerrar el chat" onClick={() => setLensChatOpen(false)} className="lens-chat-press grid place-items-center w-8 h-8 rounded-lg text-[#8b8f98] hover:text-white hover:bg-white/[0.07]">
          <Icon name="icon-close" size={13} />
        </button>
      </header>

      <div ref={threadRef} className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4 px-4 py-4">
        {items.length ? items.map((item) => <Message key={item.id} item={item} />) : <EmptyThread destination={destinationName} />}
        {run ? (
          <div className="lens-chat-fade-up flex items-center gap-2 text-[12px] text-[#8b8f98]">
            <DotMatrixLoader size={12} dotSize={2.4} animated />
            <span key={run.activity} className="lens-chat-fade-up truncate">{run.activity || "Trabajando"}</span>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 p-3 pt-0">
        {signalLensChatError.value ? <div className="lens-chat-fade-up mb-2 px-3 py-2 rounded-xl bg-[#FDDCD9]/10 text-[12px] text-[#fca5a5]">{signalLensChatError.value}</div> : null}
        <div className="lens-chat-composer flex flex-col gap-2 p-2 rounded-2xl bg-white/[0.05]" style={{ boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.08)" }}>
          {images.length ? (
            <div className="flex flex-wrap gap-1.5 px-1 pt-1">
              {images.map((image) => (
                <span key={image.id} className="lens-chat-chip relative w-12 h-12 rounded-lg overflow-hidden" style={{ boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.1)" }}>
                  <img src={image.previewUrl} alt={image.name} className="w-full h-full object-cover" />
                  <button type="button" aria-label={`Quitar ${image.name}`} onClick={() => removeLensChatImage(image.id)} className="absolute top-0.5 right-0.5 grid place-items-center w-4 h-4 rounded-full bg-black/70 text-white">
                    <Icon name="icon-close" size={8} />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
          {marks.length ? (
            <div className="flex flex-wrap gap-1 px-1 pt-1">
              {marks.map((mark, index) => (
                <MarkChip key={mark.id} title={mark.title} index={index} onRemove={() => removeLensChatMark(mark.id)} />
              ))}
            </div>
          ) : null}
          <textarea
            ref={inputRef}
            value={draft.value}
            rows={2}
            placeholder={marks.length ? "¿Qué hacemos con esto?" : "Escribe o marca algo en la página…"}
            onInput={(event) => {
              draft.value = event.currentTarget.value;
            }}
            onPaste={(event) => {
              const files = Array.from(event.clipboardData?.files ?? []);
              if (!files.length) return;
              event.preventDefault();
              void addLensChatFiles(files);
            }}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (canSend) void send();
              }
            }}
            className="w-full resize-none bg-transparent border-0 outline-none px-2 py-1 text-[13px] leading-[20px] text-white placeholder:text-[#6f737c]"
            style={{ maxHeight: COMPOSER_MAX_HEIGHT_PX }}
          />
          <div className="flex items-center gap-1">
            <ToolButton label="Adjuntar imagen o archivo" icon="icon-plus" onClick={() => fileRef.current?.click()} />
            <ToolButton label="Marcar en la página (Agentation)" icon="icon-frame-select" isOn={signalIsAnnotating.value} onClick={toggleAnnotating} />
            <input
              ref={fileRef}
              type="file"
              multiple
              hidden
              accept="image/png,image/jpeg,image/gif,image/webp,text/*,.md,.json,.csv,.ts,.tsx,.js,.jsx,.css,.html,.php,.py,.yml,.yaml,.log"
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                if (files.length) void addLensChatFiles(files);
              }}
            />
            <PlacePicker fallbackName={destination.name} />
            <button
              title={run ? "Espera a que termine" : "Enter envía · Shift+Enter, otra línea"}
              type="button"
              disabled={!canSend}
              onClick={() => void send()}
              className={cn("lens-chat-press shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] text-[12.5px] font-semibold", canSend ? "bg-[#d4f36b] text-[#10130a]" : "bg-white/[0.08] text-[#6f737c]")}
            >
              {isSending ? "Enviando…" : "Enviar"}
              <Icon name="icon-send" size={12} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

export const LensChatPanel = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalIsLensChatOpen.value) return null;
  return createPortal(<LensChatDialog />, shadowRoot);
};
