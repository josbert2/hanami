import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { useSidePanelStore } from "./side-panel-store";

// Navegador: the app you run, in an iframe with its URL bar. It follows the first local URL a terminal prints.
export const BrowserPreview = () => {
  const { previewUrl, previewReloads, setPreviewUrl, reloadPreview } = useSidePanelStore(
    useShallow((state) => ({
      previewUrl: state.previewUrl,
      previewReloads: state.previewReloads,
      setPreviewUrl: state.setPreviewUrl,
      reloadPreview: state.reloadPreview,
    })),
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (urlInputRef.current) urlInputRef.current.value = previewUrl.replace(/^https?:\/\//, "");
  }, [previewUrl]);
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    if (previewUrl) iframe.src = previewUrl;
    else iframe.removeAttribute("src");
  }, [previewUrl, previewReloads]);

  return (
    <div className="preview">
      <div className="preview-bar">
        <button
          type="button"
          className="dev-icon"
          id="preview-reload"
          aria-label="Recargar vista previa"
          onClick={() => previewUrl && reloadPreview()}
        >
          <svg viewBox="0 0 24 24" width="14" height="14">
            <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"></path>
          </svg>
        </button>
        <form
          className="preview-url"
          id="preview-form"
          onSubmit={(event) => {
            event.preventDefault();
            const value = urlInputRef.current?.value.trim() ?? "";
            if (value) setPreviewUrl(value);
          }}
        >
          <i className="preview-dot" id="preview-dot" data-live={String(Boolean(previewUrl))}></i>
          <label className="visually-hidden" htmlFor="preview-url">
            Dirección
          </label>
          <input
            id="preview-url"
            ref={urlInputRef}
            placeholder="localhost:5173"
            autoComplete="off"
          />
        </form>
        <button
          type="button"
          className="dev-button"
          id="preview-open"
          onClick={() => previewUrl && window.open(previewUrl, "_blank")}
        >
          Abrir afuera
        </button>
      </div>
      <div className="preview-frame">
        <iframe id="preview-iframe" title="Vista previa" ref={iframeRef}></iframe>
        <div className="preview-empty" id="preview-empty" hidden={Boolean(previewUrl)}>
          Levanta un servidor abajo y la app aparece aquí.
        </div>
      </div>
    </div>
  );
};
