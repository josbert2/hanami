import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { artefactoFuenteQuery, artefactosQuery, artefactoUrl, despublicarArtefacto, publicarArtefacto, TIPO_EXTENSION, TIPO_LABELS, useArtefactosStore } from "./artefactos-queries";

// Un artefacto abierto: barra con título, versión, Vista/Código y acciones; abajo la vista aislada en un iframe o el
// código. Se usa en la vista Artefactos y en el panel al lado del chat.
export const ArtefactoViewer = ({ onClose, compact = false }: { onClose?: () => void; compact?: boolean }) => {
  const queryClient = useQueryClient();
  const { openId, version, setVersion, open } = useArtefactosStore();
  const artefacto = useQuery(artefactosQuery).data?.find((candidate) => candidate.id === openId);
  const [mode, setMode] = useState<"vista" | "codigo">("vista");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPublishing, setPublishing] = useState(false);
  const shown = artefacto ? (version || artefacto.versiones) : 0;
  const fuente = useQuery({ ...artefactoFuenteQuery(openId ?? "", shown), enabled: Boolean(artefacto) && shown > 0 });
  if (!artefacto) return <div className="artefacto-empty">{openId ? "Ese artefacto ya no está." : "Elige un artefacto."}</div>;

  const copy = async () => {
    await navigator.clipboard.writeText(fuente.data ?? "");
    notify({ kind: "info", title: "Código copiado" });
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([fuente.data ?? ""], { type: "text/plain" }));
    link.download = `${artefacto.id}.${TIPO_EXTENSION[artefacto.tipo]}`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  // Publicar: la última versión queda en sync.josbert.dev/a/<id>; si Claude lo cambia, el servidor la vuelve a subir.
  const publish = async () => {
    setPublishing(true);
    try {
      const updated = await publicarArtefacto(artefacto.id);
      const url = updated.publicado?.url ?? "";
      await navigator.clipboard.writeText(url).catch(() => {});
      notify({ kind: "finished", title: artefacto.publicado ? "Link actualizado y copiado" : "Publicado: link copiado", body: url });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo publicar", body: error instanceof Error ? error.message : String(error) });
    } finally {
      setPublishing(false);
      void queryClient.invalidateQueries({ queryKey: ["artefactos"] });
    }
  };
  const unpublish = async () => {
    await despublicarArtefacto(artefacto.id).catch((error: Error) => notify({ kind: "error", title: "No se pudo despublicar", body: error.message }));
    notify({ kind: "info", title: "El link ya no funciona" });
    void queryClient.invalidateQueries({ queryKey: ["artefactos"] });
  };
  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true);
    await fetch(`/api/artefactos/${encodeURIComponent(artefacto.id)}`, { method: "DELETE" });
    open(null);
    setConfirmDelete(false);
    void queryClient.invalidateQueries({ queryKey: ["artefactos"] });
  };

  return (
    <div className={`artefacto-viewer${compact ? " is-compact" : ""}`}>
      <header className="artefacto-bar">
        {onClose ? (
          <button type="button" className="artefacto-icon-btn" aria-label="Volver" title="Volver" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
        ) : null}
        <div className="artefacto-title">
          <b>{artefacto.titulo}</b>
          <span>{TIPO_LABELS[artefacto.tipo]}</span>
        </div>
        {artefacto.versiones > 1 ? (
          <select className="artefacto-version" aria-label="Versión" value={shown} onChange={(event) => setVersion(Number(event.target.value))}>
            {Array.from({ length: artefacto.versiones }, (_, index) => artefacto.versiones - index).map((n) => (
              <option key={n} value={n}>
                v{n}
                {n === artefacto.versiones ? " · última" : ""}
              </option>
            ))}
          </select>
        ) : null}
        <div className="artefacto-seg" role="radiogroup" aria-label="Mostrar">
          <button type="button" role="radio" aria-checked={mode === "vista"} onClick={() => setMode("vista")}>
            Vista
          </button>
          <button type="button" role="radio" aria-checked={mode === "codigo"} onClick={() => setMode("codigo")}>
            Código
          </button>
        </div>
        <div className="artefacto-actions">
          {artefacto.publicado ? (
            <>
              <a className="artefacto-publicado" href={artefacto.publicado.url} target="_blank" rel="noreferrer" title={`Publicado (v${artefacto.publicado.version}) · abrir`}>
                {artefacto.publicado.url.replace(/^https?:\/\//, "")}
              </a>
              <button type="button" className="artefacto-icon-btn" aria-label="Copiar link público" title="Copiar link público" onClick={() => void navigator.clipboard.writeText(artefacto.publicado?.url ?? "").then(() => notify({ kind: "info", title: "Link copiado" }))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></svg>
              </button>
              <button type="button" className="artefacto-icon-btn" aria-label="Dejar de publicar" title="Dejar de publicar" onClick={() => void unpublish()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M10 14a4 4 0 0 0 5.66 0l1-1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66" /></svg>
              </button>
            </>
          ) : (
            <button type="button" className="artefacto-publish" disabled={isPublishing} onClick={() => void publish()} title="Publicar en sync.josbert.dev: lo ve quien tenga el link">
              {isPublishing ? "Publicando…" : "Publicar"}
            </button>
          )}
          <button type="button" className="artefacto-icon-btn" aria-label="Copiar código" title="Copiar código" onClick={() => void copy()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
          </button>
          <button type="button" className="artefacto-icon-btn" aria-label="Descargar" title="Descargar" onClick={download}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" /></svg>
          </button>
          <a className="artefacto-icon-btn" href={artefactoUrl(artefacto.id, shown)} target="_blank" rel="noreferrer" aria-label="Abrir en una pestaña" title="Abrir en una pestaña">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M11 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" /></svg>
          </a>
          <button type="button" className={`artefacto-icon-btn${confirmDelete ? " is-danger" : ""}`} aria-label={confirmDelete ? "Confirmar borrar" : "Borrar"} title={confirmDelete ? "Clic otra vez para borrar" : "Borrar"} onClick={() => void remove()} onBlur={() => setConfirmDelete(false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
          </button>
        </div>
      </header>
      {mode === "vista" ? (
        <iframe key={`${artefacto.id}-${shown}`} className="artefacto-frame" src={artefactoUrl(artefacto.id, shown)} title={artefacto.titulo} sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads" />
      ) : (
        <pre className="artefacto-code">{fuente.data ?? ""}</pre>
      )}
    </div>
  );
};
