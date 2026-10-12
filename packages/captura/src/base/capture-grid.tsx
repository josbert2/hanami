import { Search } from "lucide-react";
import { BASE_CARD_MIN_WIDTH_PX } from "@/constants";
import { CaptureThumbnail } from "@/components/capture-thumbnail";
import type { CaptureRecord } from "@/types";
import { cn } from "@/utils/cn";
import { formatCaptureTime } from "@/utils/format-capture-time";

interface CaptureGridProps {
  records: CaptureRecord[];
  selectedIds: Set<string>;
  hoveredId: string | null;
  query: string;
  onHover: (id: string | null) => void;
  onSelect: (id: string, mode: "single" | "toggle" | "range") => void;
  onOpen: (record: CaptureRecord) => void;
  shareViews?: Map<string, number>;
}

export const CaptureGrid = ({ records, selectedIds, hoveredId, query, onHover, onSelect, onOpen, shareViews }: CaptureGridProps) => {
  if (!records.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 pb-10 text-center">
        <Search className="mb-1 size-7 text-[var(--text-subtle)]" />
        <p className="font-semibold">{query ? "Sin resultados" : "Aquí no hay nada"}</p>
        <p className="text-callout text-[var(--text-subtext)]">
          {query ? "Busca por nombre, notas, etiquetas o el texto de la captura" : "Tus capturas y grabaciones aparecerán aquí"}
        </p>
      </div>
    );
  }
  return (
    <div className="grid content-start gap-4 overflow-y-auto p-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${BASE_CARD_MIN_WIDTH_PX}px, 1fr))` }}>
      {records.map((record) => {
        const isSelected = selectedIds.has(record.id);
        return (
          <button
            key={record.id}
            type="button"
            onClick={(event) => onSelect(record.id, event.shiftKey ? "range" : event.ctrlKey || event.metaKey ? "toggle" : "single")}
            onDoubleClick={() => onOpen(record)}
            onMouseEnter={() => onHover(record.id)}
            onMouseLeave={() => onHover(null)}
            className="group flex min-w-0 flex-col gap-2 text-left"
          >
            <div
              className={cn(
                "relative aspect-[16/10] w-full overflow-hidden rounded-xlarge ring-1 transition-shadow",
                isSelected ? "ring-2 ring-sky-500" : "ring-[var(--border-default)] group-hover:ring-[var(--text-subtle)]",
              )}
            >
              <CaptureThumbnail record={record} isPlaying={hoveredId === record.id} />
            </div>
            <div className="min-w-0 px-0.5">
              <p className="truncate text-body font-medium">{record.aiTitle || record.name}</p>
              <p className="truncate text-callout text-[var(--text-subtext)]">
                {formatCaptureTime(record.createdAt)}
                {shareViews && record.shareSlug && ` · ${shareViews.get(record.shareSlug) ?? 0} vistas`}
              </p>
              {(record.tags.length > 0 || record.aiTags.length > 0) && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {[...new Set([...record.tags, ...record.aiTags])].slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded-full bg-[var(--surface-stack)] px-2 py-0.5 text-caption text-[var(--text-subtext)]">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
