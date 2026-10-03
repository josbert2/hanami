import { signal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { REACT_SCAN_ROOT_ID, REQUEST_PREVIEW_Z_INDEX } from "~web/constants";
import { fetchRequestPreview } from "~web/utils/lens-kits";

interface RequestPreview {
  annotationId: string;
  kitId: string | null;
  destination: string;
}

export const signalRequestPreview = /* @__PURE__ */ signal<RequestPreview | null>(null);
const signalPreviewText = /* @__PURE__ */ signal<string | null>(null);

const closePreview = () => {
  signalRequestPreview.value = null;
};

// The prompt a session will get for this annotation, rendered by the presence hook that actually sends it.
export const RequestPreviewModal = () => {
  const preview = signalRequestPreview.value;

  useEffect(() => {
    if (!preview) return;
    signalPreviewText.value = null;
    fetchRequestPreview(preview.annotationId, preview.kitId, preview.destination).then(
      (text) => {
        signalPreviewText.value = text;
      },
      (error: unknown) => {
        signalPreviewText.value =
          error instanceof Error ? error.message : "No se pudo armar la vista previa";
      },
    );
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview]);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!preview || !shadowRoot) return null;
  const text = signalPreviewText.value;
  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/50 pointer-events-auto"
      style={{ zIndex: REQUEST_PREVIEW_Z_INDEX }}
      onPointerDown={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) closePreview();
      }}
    >
      <div
        role="dialog"
        aria-label="Así le llega a la sesión"
        className="flex flex-col w-[min(760px,92vw)] max-h-[80dvh] rounded-[24px] bg-[#141518] text-white"
        style={{
          border: "1px solid rgba(255, 255, 255, 0.08)",
          fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
        }}
      >
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <div className="text-[14px] font-semibold">Así le llega a {preview.destination}</div>
            <div className="text-[12px] text-[#9398A1]">
              El texto exacto que recibe la sesión si envías esta anotación ahora.
            </div>
          </div>
          <button
            type="button"
            disabled={!text}
            onClick={() => void navigator.clipboard?.writeText(text ?? "")}
            className="ml-auto h-8 px-3.5 rounded-full bg-white/[0.09] text-[12.5px] hover:bg-white/[0.16] disabled:opacity-40"
          >
            Copiar
          </button>
          <button
            type="button"
            onClick={closePreview}
            className="h-8 px-3.5 rounded-full bg-white text-black text-[12.5px] font-medium hover:bg-[#e8e8e8]"
          >
            Cerrar
          </button>
        </div>
        <pre
          className="m-0 mx-5 mb-5 min-h-[120px] overflow-auto p-3.5 rounded-2xl bg-black/50 text-[11.5px] leading-[17px] text-[#d6d8dc] whitespace-pre-wrap break-words"
          style={{
            border: "1px solid rgba(255, 255, 255, 0.06)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {text ?? "Armando…"}
        </pre>
      </div>
    </div>,
    shadowRoot,
  );
};
