import { getCurrentWindow } from "@tauri-apps/api/window";
import { FolderOpen, Inbox, Pin, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { CaptureThumbnail } from "@/components/capture-thumbnail";
import { CardAction } from "@/components/card-action";
import { QUICK_DRAG_START_PX, TRAY_UNDO_DURATION_MS } from "@/constants";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { CaptureRecord } from "@/types";
import { cn } from "@/utils/cn";
import { formatCaptureTime } from "@/utils/format-capture-time";
import { formatDuration } from "@/utils/format-duration";
import { startFileDrag } from "@/utils/start-file-drag";

type TrayFilter = "all" | "screenshots" | "recordings";

const FILTERS: Array<{ id: TrayFilter; label: string }> = [
  { id: "all", label: "Todo" },
  { id: "screenshots", label: "Capturas" },
  { id: "recordings", label: "Grabaciones" },
];

const matchesFilter = (record: CaptureRecord, filter: TrayFilter) =>
  filter === "all" || (filter === "screenshots" ? record.kind === "screenshot" : record.kind === "recording");

export const CaptureTray = () => {
  const [records, setRecords] = useState<CaptureRecord[]>([]);
  const [filter, setFilter] = useState<TrayFilter>("all");
  const [query, setQuery] = useState("");
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [removedRecord, setRemovedRecord] = useState<CaptureRecord | null>(null);
  const pressRef = useRef<{ record: CaptureRecord; x: number; y: number } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const refresh = () => void api.listTray().then(setRecords);

  useEffect(() => {
    void api.listTray().then((trayRecords) => {
      setRecords(trayRecords);
      const currentWindow = getCurrentWindow();
      void currentWindow.show().then(() => currentWindow.setFocus());
    });
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && void api.trayClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!removedRecord) return;
    const undoTimer = window.setTimeout(() => setRemovedRecord(null), TRAY_UNDO_DURATION_MS);
    return () => window.clearTimeout(undoTimer);
  }, [removedRecord]);

  useTauriEvent("library", refresh);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleRecords = records.filter((record) => matchesFilter(record, filter) && record.name.toLowerCase().includes(normalizedQuery));

  const removeFromTray = (record: CaptureRecord) => {
    setRemovedRecord(record);
    void api.setInTray(record.id, false);
  };

  return (
    <div className="panel relative flex h-full flex-col overflow-hidden rounded-xxxlarge shadow-[0_16px_48px_rgb(0_0_0/0.3)]">
      <header className="flex shrink-0 items-center gap-3 px-4 pt-3.5 pb-3">
        <h1 className="text-headline font-medium">Bandeja de capturas</h1>
        <div className="flex rounded-medium bg-[var(--surface-stack)] p-0.5">
          {FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilter(option.id)}
              className={cn(
                "rounded-small px-2.5 py-1 text-callout font-medium transition-colors",
                filter === option.id ? "bg-[var(--surface-menu)] shadow-sm" : "text-[var(--text-subtext)]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="ml-auto flex h-8 w-[220px] items-center gap-2 rounded-medium bg-[var(--surface-stack)] px-2.5 text-[var(--text-subtext)] [&>svg]:size-[14px]">
          <Search />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar"
            className="w-full bg-transparent text-body text-[var(--text-default)] outline-none"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            if (!isConfirmingClear) {
              setIsConfirmingClear(true);
              return;
            }
            setIsConfirmingClear(false);
            void api.clearTray();
          }}
          onMouseLeave={() => setIsConfirmingClear(false)}
          title={isConfirmingClear ? "No se puede deshacer" : undefined}
          className={cn(
            "h-8 rounded-medium px-3 text-callout font-medium transition-colors",
            isConfirmingClear ? "bg-red-500 text-white" : "bg-[var(--button-secondary)] hover:bg-[var(--button-secondary-hover)]",
          )}
        >
          {isConfirmingClear ? "¿Borrar historial?" : "Borrar historial"}
        </button>
        <button
          type="button"
          title="Cerrar (Esc)"
          onClick={() => void api.trayClose()}
          className="grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] [&>svg]:size-4"
        >
          <X />
        </button>
      </header>

      {visibleRecords.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 pb-6 text-center">
          <Inbox className="mb-1 size-7 text-[var(--text-subtle)]" />
          <p className="font-semibold">{normalizedQuery ? "Sin resultados" : "Aquí no hay nada"}</p>
          <p className="text-callout text-[var(--text-subtext)]">
            {normalizedQuery ? "Prueba con otro nombre" : "Tus capturas recientes aparecerán aquí"}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 gap-3 overflow-x-auto px-4 pb-4">
          {visibleRecords.map((record) => (
            <div
              key={record.id}
              className="group flex w-[220px] shrink-0 flex-col gap-1.5"
              onMouseEnter={() => setHoveredId(record.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                className="relative flex-1 overflow-hidden rounded-xlarge ring-1 ring-[var(--border-default)]"
                onMouseDown={(event) => {
                  pressRef.current = { record, x: event.clientX, y: event.clientY };
                }}
                onMouseMove={(event) => {
                  const press = pressRef.current;
                  if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) < QUICK_DRAG_START_PX) return;
                  pressRef.current = null;
                  void startFileDrag(press.record);
                }}
                onMouseUp={() => {
                  if (pressRef.current) void api.openEditor(record.id);
                  pressRef.current = null;
                }}
                onMouseLeave={() => {
                  pressRef.current = null;
                }}
              >
                <CaptureThumbnail record={record} isPlaying={hoveredId === record.id} />
                <div className="absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100">
                  <CardAction label="Quitar de la bandeja" icon={<X />} className="absolute top-2 right-2" onClick={() => removeFromTray(record)} />
                  <CardAction label="Fijar en pantalla" icon={<Pin />} className="absolute top-2 right-11" onClick={() => void api.pin(record.id)} />
                  <CardAction label="Mostrar en la carpeta" icon={<FolderOpen />} className="absolute top-2 left-2" onClick={() => void api.reveal(record.id)} />
                </div>
              </div>
              <div className="min-w-0 px-0.5">
                <p className="truncate text-callout font-medium">{record.name}</p>
                <p className="text-caption text-[var(--text-subtext)]">
                  {formatCaptureTime(record.createdAt)} · {record.kind === "recording" ? formatDuration(record.durationMs) : `${record.width} × ${record.height}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {removedRecord && (
        <div className="hud animate-pop-in absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4 text-callout">
          Quitada de la bandeja
          <button
            type="button"
            onClick={() => {
              void api.setInTray(removedRecord.id, true);
              setRemovedRecord(null);
            }}
            className="rounded-full bg-white/10 px-3 py-1 font-semibold hover:bg-white/20"
          >
            Deshacer
          </button>
        </div>
      )}
    </div>
  );
};
