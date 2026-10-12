import { Copy, FolderOpen, Pencil, Pin, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { api } from "@/api";
import { CaptureThumbnail } from "@/components/capture-thumbnail";
import { ShareSection } from "@/base/share-section";
import { BASE_DETAILS_WIDTH_PX } from "@/constants";
import type { CaptureRecord, Folder } from "@/types";
import { cn } from "@/utils/cn";
import { formatCaptureTime } from "@/utils/format-capture-time";
import { formatDuration } from "@/utils/format-duration";

interface CaptureDetailsProps {
  record: CaptureRecord;
  folders: Folder[];
  isIntelligenceOn: boolean;
  onClose: () => void;
}

const DetailSection = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <section className="flex flex-col gap-2 border-t border-[var(--border-default)] px-4 py-3.5">
    <header className="flex items-center justify-between">
      <h3 className="text-callout font-semibold text-[var(--text-subtext)]">{title}</h3>
      {action}
    </header>
    {children}
  </section>
);

const ActionButton = ({ label, icon, onClick, className }: { label: string; icon: ReactNode; onClick: () => void; className?: string }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={cn("grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-[var(--text-default)] [&>svg]:size-4", className)}
  >
    {icon}
  </button>
);

export const CaptureDetails = ({ record, folders, isIntelligenceOn, onClose }: CaptureDetailsProps) => {
  const [name, setName] = useState(record.name);
  const [notes, setNotes] = useState(record.notes);
  const [newTag, setNewTag] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const isRecording = record.kind === "recording";

  const rename = () => {
    if (name.trim() === record.name) return;
    api.renameCapture(record.id, name).then(
      () => setRenameError(null),
      (error: unknown) => {
        setRenameError(String(error));
        setName(record.name);
      },
    );
  };
  const addTag = () => {
    const tag = newTag.trim().toLowerCase();
    setNewTag("");
    if (tag && !record.tags.includes(tag)) void api.updateCapture(record.id, { tags: [...record.tags, tag] });
  };

  return (
    <aside className="flex shrink-0 flex-col overflow-y-auto border-l border-[var(--border-default)] bg-[var(--surface-menu)]" style={{ width: BASE_DETAILS_WIDTH_PX }}>
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <span className="text-callout text-[var(--text-subtext)]">{isRecording ? "Grabación" : "Captura"}</span>
        <ActionButton label="Cerrar" icon={<X />} onClick={onClose} />
      </div>
      <div className="relative mx-4 aspect-[16/10] overflow-hidden rounded-xlarge ring-1 ring-[var(--border-default)]">
        <CaptureThumbnail record={record} isPlaying />
      </div>
      <div className="px-4 pt-3">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={rename}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="w-full rounded-medium border border-transparent bg-transparent px-1.5 py-1 text-headline font-medium outline-none hover:border-[var(--border-default)] focus:border-sky-500"
        />
        {renameError && <p className="px-1.5 text-callout text-red-500">{renameError}</p>}
        {record.pageUrl && (
          <button
            type="button"
            onClick={() => record.pageUrl && void api.openPage(record.pageUrl)}
            className="block w-full truncate px-1.5 text-left text-callout text-sky-600 hover:underline dark:text-sky-400"
          >
            {record.pageUrl}
          </button>
        )}
        <p className="px-1.5 text-callout text-[var(--text-subtext)]">
          {formatCaptureTime(record.createdAt)} · {isRecording ? formatDuration(record.durationMs) : `${record.width} × ${record.height}`}
        </p>
      </div>
      <div className="flex items-center gap-0.5 px-3.5 py-2">
        <ActionButton label={isRecording ? "Editar en Motion" : "Editar"} icon={<Pencil />} onClick={() => void api.openEditor(record.id)} />
        <ActionButton label="Copiar" icon={<Copy />} onClick={() => void api.copy(record.id)} />
        <ActionButton label="Fijar en pantalla" icon={<Pin />} onClick={() => void api.pin(record.id)} />
        <ActionButton label="Mostrar en la carpeta" icon={<FolderOpen />} onClick={() => void api.reveal(record.id)} />
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => (isConfirmingDelete ? void api.remove(record.id) : setIsConfirmingDelete(true))}
          onMouseLeave={() => setIsConfirmingDelete(false)}
          className={cn(
            "flex h-8 items-center gap-1 rounded-medium transition-colors [&>svg]:size-4",
            isConfirmingDelete ? "bg-red-500 px-2.5 text-callout font-semibold text-white" : "w-8 justify-center text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-red-500",
          )}
        >
          <Trash2 />
          {isConfirmingDelete && "¿Eliminar?"}
        </button>
      </div>

      <DetailSection title="Compartir">
        <ShareSection record={record} />
      </DetailSection>

      <DetailSection title="Carpeta">
        <select
          value={record.folderId ?? ""}
          onChange={(event) => void api.moveCaptures([record.id], event.target.value || null)}
          className="h-8 rounded-medium bg-[var(--surface-stack)] px-2 text-body outline-none"
        >
          <option value="">Sin carpeta</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
      </DetailSection>

      <DetailSection title="Etiquetas">
        <div className="flex flex-wrap gap-1.5">
          {record.tags.map((tag) => (
            <span key={tag} className="flex items-center gap-1 rounded-full bg-sky-500/12 py-0.5 pr-1 pl-2.5 text-callout text-sky-700 dark:text-sky-300">
              {tag}
              <button
                type="button"
                title="Quitar"
                onClick={() => void api.updateCapture(record.id, { tags: record.tags.filter((existing) => existing !== tag) })}
                className="grid size-4 place-items-center rounded-full hover:bg-sky-500/20 [&>svg]:size-3"
              >
                <X />
              </button>
            </span>
          ))}
          <input
            value={newTag}
            placeholder="Agregar…"
            onChange={(event) => setNewTag(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && addTag()}
            onBlur={addTag}
            className="h-6 w-24 rounded-full bg-[var(--surface-stack)] px-2.5 text-callout outline-none"
          />
        </div>
      </DetailSection>

      <DetailSection title="Notas">
        <textarea
          value={notes}
          placeholder="Escribe una nota…"
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => notes !== record.notes && void api.updateCapture(record.id, { notes })}
          rows={3}
          className="resize-none rounded-medium bg-[var(--surface-stack)] p-2 text-body outline-none"
        />
      </DetailSection>

      {!isRecording && (
        <DetailSection
          title="Resumen"
          action={
            isIntelligenceOn && (
              <button
                type="button"
                title="Crear un resumen nuevo"
                onClick={() => void api.regenerateSummary(record.id)}
                className="grid size-6 place-items-center rounded-small text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] [&>svg]:size-3.5"
              >
                <RefreshCw />
              </button>
            )
          }
        >
          {record.aiSummary ? (
            <>
              <p className="flex items-center gap-1.5 text-body font-medium [&>svg]:size-3.5 [&>svg]:text-sky-500">
                <Sparkles />
                {record.aiTitle}
              </p>
              <p className="text-body text-[var(--text-subtext)]">{record.aiSummary}</p>
              <div className="flex flex-wrap gap-1">
                {record.aiTags.map((tag) => (
                  <span key={tag} className="rounded-full bg-[var(--surface-stack)] px-2 py-0.5 text-caption text-[var(--text-subtext)]">
                    {tag}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-callout text-[var(--text-subtle)]">
              {isIntelligenceOn ? "Generando el resumen…" : "Activa Inteligencia en Ajustes para que cada captura tenga título, resumen y etiquetas."}
            </p>
          )}
        </DetailSection>
      )}

      {!isRecording && (
        <DetailSection
          title="Texto en la captura"
          action={
            record.ocrText ? (
              <button
                type="button"
                title="Copiar el texto"
                onClick={() => void navigator.clipboard.writeText(record.ocrText ?? "")}
                className="grid size-6 place-items-center rounded-small text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] [&>svg]:size-3.5"
              >
                <Copy />
              </button>
            ) : null
          }
        >
          <p className="max-h-48 overflow-y-auto text-callout whitespace-pre-wrap text-[var(--text-subtext)] select-text">
            {record.ocrText === null ? "Leyendo el texto…" : record.ocrText || "No se encontró texto."}
          </p>
        </DetailSection>
      )}
    </aside>
  );
};
