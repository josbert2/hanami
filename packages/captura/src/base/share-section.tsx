import { Copy, ExternalLink, Link2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { api } from "@/api";
import type { CaptureRecord } from "@/types";

interface ShareSectionProps {
  record: CaptureRecord;
}

export const ShareSection = ({ record }: ShareSectionProps) => {
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const run = (action: () => Promise<unknown>, doneMessage: string) => {
    setIsBusy(true);
    setMessage(null);
    action().then(
      () => setMessage(doneMessage),
      (error: unknown) => setMessage(String(error)),
    ).finally(() => setIsBusy(false));
  };
  const isOutdated = record.shareUrl !== null && record.sharedVersion !== record.version;

  if (!record.shareUrl) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => run(() => api.createShare(record.id), "Enlace copiado")}
          className="flex h-8 items-center justify-center gap-1.5 rounded-medium bg-primary text-callout font-semibold text-white hover:bg-primary-hover disabled:opacity-60 [&>svg]:size-4"
        >
          <Link2 />
          {isBusy ? "Subiendo…" : "Crear enlace para compartir"}
        </button>
        {message && <p className="text-callout text-[var(--text-subtext)]">{message}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1 rounded-medium bg-[var(--surface-stack)] py-1 pr-1 pl-2.5">
        <span className="min-w-0 flex-1 truncate text-callout">{record.shareUrl}</span>
        <button type="button" title="Copiar el enlace" onClick={() => record.shareUrl && void navigator.clipboard.writeText(record.shareUrl).then(() => setMessage("Enlace copiado"))} className="grid size-7 place-items-center rounded-small hover:bg-[var(--surface-menu)] [&>svg]:size-3.5">
          <Copy />
        </button>
        <button type="button" title="Abrir la página" onClick={() => record.shareUrl && void api.openPage(record.shareUrl)} className="grid size-7 place-items-center rounded-small hover:bg-[var(--surface-menu)] [&>svg]:size-3.5">
          <ExternalLink />
        </button>
      </div>
      {isOutdated && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => run(() => api.updateShare(record.id), "El enlace ya muestra la versión nueva")}
          className="flex h-8 items-center justify-center gap-1.5 rounded-medium bg-[var(--button-secondary)] text-callout font-medium hover:bg-[var(--button-secondary-hover)] disabled:opacity-60 [&>svg]:size-4"
        >
          <RefreshCw />
          Actualizar la versión compartida
        </button>
      )}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => run(() => api.stopShare(record.id), "Se dejó de compartir")}
        className="h-8 rounded-medium text-callout text-red-500 hover:bg-red-500/10 disabled:opacity-60"
      >
        Dejar de compartir
      </button>
      {message && <p className="text-callout text-[var(--text-subtext)]">{message}</p>}
    </div>
  );
};
