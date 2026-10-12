import { Check, CircleAlert, Info, Link2, Pencil, Pin, Play, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/api";
import { CaptureThumbnail } from "@/components/capture-thumbnail";
import { CardAction } from "@/components/card-action";
import {
  QUICK_CARD_GAP_PX,
  QUICK_CARD_HEIGHT_PX,
  QUICK_CARD_WIDTH_PX,
  QUICK_DISMISS_DELAY_MS,
  QUICK_DRAG_START_PX,
  QUICK_MAX_CARDS,
  QUICK_SWIPE_DISMISS_PX,
  QUICK_TOAST_HEIGHT_PX,
  TOAST_DURATION_MS,
} from "@/constants";
import { useSettings } from "@/hooks/use-settings";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { CaptureRecord, Settings, Toast, ToastTone } from "@/types";
import { cn } from "@/utils/cn";
import { playShutterSound } from "@/utils/play-shutter-sound";
import { startFileDrag } from "@/utils/start-file-drag";

interface QuickCardProps {
  record: CaptureRecord;
  dismissDelayMs: number;
  onDismiss: (id: string) => void;
  onToast: (tone: ToastTone, title: string, detail?: string) => void;
}

const QuickCard = ({ record, dismissDelayMs, onDismiss, onToast }: QuickCardProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const pressRef = useRef<{ x: number; y: number } | null>(null);
  const isRecording = record.kind === "recording";

  useEffect(() => {
    if (!dismissDelayMs || isHovered) return;
    const dismissTimer = window.setTimeout(() => onDismiss(record.id), dismissDelayMs);
    return () => window.clearTimeout(dismissTimer);
  }, [dismissDelayMs, isHovered, onDismiss, record.id]);

  const copy = async () => {
    await api.copy(record.id);
    onToast("success", isRecording ? "Grabación copiada" : "Captura copiada", "Ya está en el portapapeles");
    onDismiss(record.id);
  };
  const save = async () => {
    if (await api.saveAs(record.id)) {
      onToast("success", isRecording ? "Grabación guardada" : "Captura guardada");
      onDismiss(record.id);
    }
  };
  const remove = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      return;
    }
    await api.remove(record.id);
    onDismiss(record.id);
  };

  return (
    <div
      className="animate-card-in relative shrink-0 overflow-hidden rounded-xxlarge bg-zinc-900 shadow-[0_8px_24px_rgb(0_0_0/0.35)] ring-1 ring-white/15 transition-[transform,opacity]"
      style={{
        width: QUICK_CARD_WIDTH_PX,
        height: QUICK_CARD_HEIGHT_PX,
        transform: `translateX(${swipeOffset}px)`,
        opacity: 1 - Math.min(Math.abs(swipeOffset) / (QUICK_SWIPE_DISMISS_PX * 2), 0.6),
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsConfirmingDelete(false);
        pressRef.current = null;
      }}
      onWheel={(event) => {
        const nextOffset = Math.min(swipeOffset - event.deltaX, 0);
        if (nextOffset < -QUICK_SWIPE_DISMISS_PX) onDismiss(record.id);
        else setSwipeOffset(nextOffset);
      }}
      onMouseDown={(event) => {
        pressRef.current = { x: event.clientX, y: event.clientY };
      }}
      onMouseMove={(event) => {
        const press = pressRef.current;
        if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) < QUICK_DRAG_START_PX) return;
        pressRef.current = null;
        void startFileDrag(record);
      }}
      onMouseUp={() => {
        if (pressRef.current) void api.openEditor(record.id);
        pressRef.current = null;
      }}
    >
      <CaptureThumbnail record={record} isPlaying={isHovered} />
      <div className={cn("absolute inset-0 bg-zinc-950/55 backdrop-blur-[2px] transition-opacity", isHovered ? "opacity-100" : "opacity-0")}>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          {[
            { label: "Copiar", action: copy },
            { label: "Guardar", action: save },
          ].map((button) => (
            <button
              key={button.label}
              type="button"
              onMouseDown={(event) => event.stopPropagation()}
              onMouseUp={(event) => event.stopPropagation()}
              onClick={() => void button.action()}
              className="h-8 w-[104px] rounded-full bg-white/95 text-body font-semibold text-zinc-900 shadow transition hover:bg-white"
            >
              {button.label}
            </button>
          ))}
        </div>
        <CardAction label="Cerrar" icon={<X />} className="absolute top-2 left-2" onClick={() => onDismiss(record.id)} />
        <CardAction label="Fijar en pantalla" icon={<Pin />} className="absolute top-2 right-2" onClick={() => void api.pin(record.id)} />
        <CardAction
          label="Copiar enlace para compartir"
          icon={<Link2 />}
          className="absolute top-2 right-11"
          onClick={() => void api.createShare(record.id).catch((error: unknown) => onToast("error", "No se pudo compartir", String(error)))}
        />
        <CardAction
          label={isRecording ? "Abrir" : "Editar"}
          icon={isRecording ? <Play /> : <Pencil />}
          className="absolute bottom-2 left-2"
          onClick={() => void api.openEditor(record.id)}
        />
        <button
          type="button"
          title="Eliminar"
          onMouseDown={(event) => event.stopPropagation()}
          onMouseUp={(event) => event.stopPropagation()}
          onClick={() => void remove()}
          className={cn(
            "absolute right-2 bottom-2 flex h-7 items-center justify-center gap-1 rounded-full shadow ring-1 ring-white/15 transition [&>svg]:size-[14px]",
            isConfirmingDelete ? "bg-red-500 px-2.5 text-callout font-semibold text-white" : "w-7 bg-zinc-900/80 text-white hover:bg-red-500",
          )}
        >
          <Trash2 />
          {isConfirmingDelete && "¿Eliminar?"}
        </button>
      </div>
    </div>
  );
};

const TOAST_ICONS: Record<ToastTone, React.ReactNode> = {
  success: <Check className="text-emerald-400" />,
  info: <Info className="text-sky-400" />,
  error: <CircleAlert className="text-red-400" />,
};

let nextToastId = 0;

export const QuickAccess = () => {
  const { settings } = useSettings();
  const [cards, setCards] = useState<CaptureRecord[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const settingsRef = useRef<Settings | null>(null);
  settingsRef.current = settings;

  const stackHeight =
    cards.length * (QUICK_CARD_HEIGHT_PX + QUICK_CARD_GAP_PX) + toasts.length * (QUICK_TOAST_HEIGHT_PX + QUICK_CARD_GAP_PX) - QUICK_CARD_GAP_PX;

  useLayoutEffect(() => {
    void api.quickLayout(Math.max(stackHeight, 0));
  }, [stackHeight]);

  const showToast = (tone: ToastTone, title: string, detail = "") => {
    const toast = { id: nextToastId++, tone, title, detail };
    setToasts((current) => [...current, toast]);
    window.setTimeout(() => setToasts((current) => current.filter((existing) => existing.id !== toast.id)), TOAST_DURATION_MS);
  };
  const dismissCard = useCallback((id: string) => setCards((current) => current.filter((card) => card.id !== id)), []);

  useTauriEvent<[CaptureRecord, boolean]>("captured", ([record, shouldShowCard]) => {
    if (settingsRef.current?.sounds ?? true) playShutterSound();
    if (shouldShowCard) setCards((current) => [...current, record].slice(-QUICK_MAX_CARDS));
  });
  useTauriEvent<[ToastTone, string, string]>("toast", ([tone, title, detail]) => showToast(tone, title, detail));
  useTauriEvent("quick-restore", () => void api.quickLayout(Math.max(stackHeight, 0)));
  useTauriEvent("library", () => {
    void api.listTray().then((trayRecords) => {
      const recordsById = new Map(trayRecords.map((record) => [record.id, record]));
      setCards((current) => current.map((card) => recordsById.get(card.id) ?? card));
    });
  });

  return (
    <div className="flex h-full flex-col justify-end gap-[10px] p-3">
      {cards.map((record) => (
        <QuickCard
          key={record.id}
          record={record}
          dismissDelayMs={QUICK_DISMISS_DELAY_MS[settings?.quickAccessDismiss ?? "none"] ?? 0}
          onDismiss={dismissCard}
          onToast={showToast}
        />
      ))}
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="hud animate-card-in flex shrink-0 items-center gap-3 rounded-xxlarge px-3.5 [&_svg]:size-[18px] [&_svg]:shrink-0"
          style={{ width: QUICK_CARD_WIDTH_PX, height: QUICK_TOAST_HEIGHT_PX }}
        >
          {TOAST_ICONS[toast.tone]}
          <div className="min-w-0">
            <p className="truncate font-semibold">{toast.title}</p>
            {toast.detail && <p className="truncate text-callout text-zinc-400">{toast.detail}</p>}
          </div>
        </div>
      ))}
    </div>
  );
};
