import { CloseX } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";

type ConsoleScript = { ok: true; code: string; lines: number; bytes: number; updated: number } | { ok: false; reason?: string };

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers or a page without clipboard permission: the textarea trick still works.
    const area = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
};

// «Script de consola»: section-grab as a script you paste in DevTools, for pages the normal copy can't reach (login,
// captcha, an open modal). The script itself comes from the server (/grab/consola).
export const ConsoleScriptDialog = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const { data: script, isFetching } = useQuery({
    queryKey: ["grab", "consola"],
    queryFn: () => apiRequest<ConsoleScript>("/grab/consola").catch((error: unknown): ConsoleScript => ({ ok: false, reason: error instanceof Error ? error.message : String(error) })),
    enabled: open,
    staleTime: 60_000,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setCopied(false);
      dialog.showModal();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  const ready = script?.ok ? script : null;
  const meta = ready ? `${ready.lines} líneas · ${(ready.bytes / 1024).toFixed(0)} KB · actualizado ${new Date(ready.updated).toLocaleDateString()}` : "";
  const codeText = isFetching && !script ? "Cargando…" : ready ? ready.code : (script && !script.ok ? script.reason : undefined) ?? "No encontré el script.";

  const copy = async () => {
    if (!ready) return;
    await copyText(ready.code);
    setCopied(true);
    notify({ kind: "info", title: "Script copiado", body: "Pégalo en la consola (DevTools) de la página que quieres copiar." });
  };
  const download = () => {
    if (!ready) return;
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ready.code], { type: "text/javascript" })), download: "grab-consola.js" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };

  return (
    <dialog
      ref={dialogRef}
      className="cv-dialog"
      aria-label="Script de consola"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <header className="cv-dialog-head">
        <div>
          <strong>Copiar desde la consola</strong>
          <small>{meta}</small>
        </div>
        <button type="button" className="cv-x" aria-label="Cerrar" onClick={onClose}>
          <CloseX />
        </button>
      </header>
      <ol className="cv-steps">
        <li>Abre la página que quieres copiar, con tu sesión iniciada si hace falta (sirve donde el copiado normal no entra: login, captcha, un modal abierto).</li>
        <li>
          Abre DevTools (<kbd>F12</kbd> o <kbd>Ctrl</kbd>
          <kbd>Shift</kbd>
          <kbd>J</kbd>), ve a <b>Console</b>, pega el script y presiona <kbd>Enter</kbd>. Si Chrome lo bloquea, escribe <code>allow pasting</code> primero.
        </li>
        <li>
          Pasa el mouse por la página: <kbd>↑</kbd> <kbd>↓</kbd> sube o baja de bloque, click suma a la selección, <kbd>Enter</kbd> copia. Se baja un ZIP con <code>index.html</code>, el CSS que aplica, los assets y un <code>estilo.md</code>.
        </li>
      </ol>
      <div className="cv-code-wrap">
        <button type="button" className="cv-code-copy" disabled={!ready} onClick={() => void copy()}>
          {copied ? "Copiado" : "Copiar"}
        </button>
        <pre className="cv-code">{codeText}</pre>
      </div>
      <footer className="cv-dialog-actions">
        <span className="cv-hint">{copied ? "Copiado. Pégalo en la consola de la página." : ""}</span>
        <button type="button" className="cv-btn" disabled={!ready} onClick={download}>
          Descargar .js
        </button>
        <button type="button" className="cv-btn is-primary" disabled={!ready} onClick={() => void copy()}>
          Copiar script
        </button>
      </footer>
    </dialog>
  );
};
