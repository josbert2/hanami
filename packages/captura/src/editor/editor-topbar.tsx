import { ChevronDown, Crop, Download, FolderOpen, Maximize2, Minus, Redo2, Trash2, Undo2, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { cn } from "@/utils/cn";

interface EditorTopbarProps {
  name: string;
  isDirty: boolean;
  isBusy: boolean;
  status: string | null;
  canUndo: boolean;
  canRedo: boolean;
  isCropping?: boolean;
  isMotion: boolean;
  exportOptions: Array<{ label: string; icon: ReactNode; action: () => void }>;
  onUndo: () => void;
  onRedo: () => void;
  onCrop?: () => void;
  onDelete: () => void;
  onReveal: () => void;
  onDone: () => void;
  onOpenBase: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
}

const TopbarButton = ({ label, icon, onClick, isDisabled, isActive }: { label: string; icon: ReactNode; onClick: () => void; isDisabled?: boolean; isActive?: boolean }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    disabled={isDisabled}
    onClick={onClick}
    className={cn(
      "grid size-8 place-items-center rounded-medium transition-colors disabled:opacity-35 [&>svg]:size-[17px]",
      isActive ? "bg-sky-500/15 text-sky-500" : "text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-[var(--text-default)]",
    )}
  >
    {icon}
  </button>
);

interface LabeledButtonProps {
  label: string;
  title?: string;
  icon: ReactNode;
  trailing?: ReactNode;
  onClick: () => void;
  isActive?: boolean;
}

const LabeledButton = ({ label, title, icon, trailing, onClick, isActive }: LabeledButtonProps) => (
  <button
    type="button"
    title={title ?? label}
    onClick={onClick}
    className={cn(
      "flex h-8 items-center gap-1.5 rounded-medium px-2.5 text-body transition-colors [&>svg]:size-4",
      isActive ? "bg-sky-500/15 text-sky-500" : "text-[var(--text-default)] hover:bg-[var(--surface-stack)]",
    )}
  >
    {icon}
    {label}
    {trailing}
  </button>
);

export const EditorTopbar = (props: EditorTopbarProps) => {
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  return (
    <header data-tauri-drag-region className="relative flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border-default)] bg-[var(--editor-panel)] pr-1 pl-3">
      <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-2">
        <button type="button" onClick={props.onOpenBase} className="shrink-0 text-body text-[var(--text-subtext)] hover:text-[var(--text-default)]">
          Base
        </button>
        <span className="shrink-0 text-body text-[var(--text-subtext)]">/</span>
        <span className="truncate text-body font-medium">{props.name}</span>
        {props.isDirty && <span title="Cambios sin guardar" className="size-1.5 shrink-0 rounded-full bg-sky-500" />}
        {props.status && <span className="animate-pop-in shrink-0 text-callout text-[var(--text-subtext)]">{props.status}</span>}
      </div>

      <SegmentedControl
        className="w-[180px]"
        options={[
          { id: "static", label: "Estática", title: props.isMotion ? "Las grabaciones se editan en Motion" : undefined },
          { id: "motion", label: "Motion", title: props.isMotion ? undefined : "Las capturas se editan en Estática" },
        ]}
        value={props.isMotion ? "motion" : "static"}
        onChange={() => undefined}
      />

      <div data-tauri-drag-region className="flex flex-1 items-center justify-end gap-0.5">
        <TopbarButton label="Deshacer (Ctrl+Z)" icon={<Undo2 />} onClick={props.onUndo} isDisabled={!props.canUndo} />
        <TopbarButton label="Rehacer (Ctrl+Shift+Z)" icon={<Redo2 />} onClick={props.onRedo} isDisabled={!props.canRedo} />
        <span className="mx-1 h-5 w-px bg-[var(--border-default)]" />
        <TopbarButton label="Mostrar en la carpeta" icon={<FolderOpen />} onClick={props.onReveal} />
        <button
          type="button"
          title="Eliminar captura"
          onClick={() => (isConfirmingDelete ? props.onDelete() : setIsConfirmingDelete(true))}
          onMouseLeave={() => setIsConfirmingDelete(false)}
          className={cn(
            "flex h-8 items-center justify-center gap-1 rounded-medium transition-colors [&>svg]:size-[17px]",
            isConfirmingDelete ? "bg-red-500 px-2.5 text-callout font-semibold text-white" : "w-8 text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-red-500",
          )}
        >
          <Trash2 />
          {isConfirmingDelete && "¿Eliminar?"}
        </button>
        <span className="mx-1 h-5 w-px bg-[var(--border-default)]" />
        {props.onCrop && (
          <LabeledButton label="Recortar" title="Recortar y rotar" icon={<Crop />} onClick={props.onCrop} isActive={props.isCropping} />
        )}
        <div className="relative">
          <LabeledButton label="Exportar" icon={<Download />} trailing={<ChevronDown />} onClick={() => setIsExportOpen((isOpen) => !isOpen)} isActive={isExportOpen} />
          {isExportOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setIsExportOpen(false)} />
              <div className="animate-pop-in absolute top-10 right-0 z-20 w-56 rounded-xlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-1 shadow-lg">
                {props.exportOptions.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => {
                      setIsExportOpen(false);
                      option.action();
                    }}
                    className="flex w-full items-center gap-2 rounded-medium px-2.5 py-1.5 text-left text-body hover:bg-[var(--surface-stack)] [&>svg]:size-4"
                  >
                    {option.icon}
                    {option.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          disabled={props.isBusy}
          onClick={props.onDone}
          title="Guardar y cerrar"
          className="ml-1 h-8 rounded-medium bg-primary px-4 text-body font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {props.isBusy ? "Guardando…" : "Listo"}
        </button>
        <span className="mx-1 h-5 w-px bg-[var(--border-default)]" />
        <TopbarButton label="Minimizar" icon={<Minus />} onClick={props.onMinimize} />
        <TopbarButton label="Maximizar" icon={<Maximize2 />} onClick={props.onToggleMaximize} />
        <TopbarButton label="Cerrar" icon={<X />} onClick={props.onClose} />
      </div>
    </header>
  );
};
