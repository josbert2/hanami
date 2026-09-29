import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { signalSaveComponentTarget } from "~web/state";
import { playEventSound } from "~web/utils/agentation-sounds";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { captureElement } from "~web/utils/capture-element";
import { buildStandaloneHtml } from "~web/utils/export-element-html";
import { getElementContext } from "~web/utils/format-style-edits";
import { cn } from "~web/utils/helpers";

const COMPONENT_SAVE_PATH = "/__react-scan/componente";
const COMPONENT_GALLERY_PATH = "/__react-scan/componentes";

interface SavedResult {
  galleryUrl: string;
  category: string;
}

const closeModal = () => {
  signalSaveComponentTarget.value = null;
};

const SaveComponentDialog = ({ element }: { element: Element }) => {
  const { selector, componentName } = getElementContext(element);
  const title = useSignal(componentName ?? "");
  const category = useSignal("");
  const notes = useSignal("");
  const categories = useSignal<Array<string>>([]);
  const capture = useSignal<string | null>(null);
  const isCapturing = useSignal(true);
  const isSaving = useSignal(false);
  const errorMessage = useSignal("");
  const savedResult = useSignal<SavedResult | null>(null);

  useEffect(() => {
    captureElement(element)
      .then((captureDataUrl) => {
        capture.value = captureDataUrl;
      })
      .catch(() => {
        capture.value = null;
      })
      .finally(() => {
        isCapturing.value = false;
      });
    fetch(buildLensApiUrl(`${COMPONENT_GALLERY_PATH}/categorias`))
      .then((response) => response.json())
      .then((result: { categorias?: Array<string> }) => {
        categories.value = result.categorias ?? [];
      })
      .catch(() => {
        categories.value = [];
      });
  }, [element]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeModal();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const save = () => {
    if (isSaving.value || !title.value.trim()) return;
    isSaving.value = true;
    errorMessage.value = "";
    const rect = element.getBoundingClientRect();
    fetch(buildLensApiUrl(COMPONENT_SAVE_PATH), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        titulo: title.value,
        categoria: category.value,
        notas: notes.value,
        componente: componentName ?? "",
        selector,
        pagina: window.location.href,
        ancho: rect.width,
        alto: rect.height,
        html: buildStandaloneHtml(element),
        captura: capture.value ?? "",
      }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result?.error ?? `HTTP ${response.status}`);
        playEventSound("sent");
        savedResult.value = {
          galleryUrl: buildLensApiUrl(result.galeria),
          category: result.componente.categoria,
        };
      })
      .catch((error: Error) => {
        errorMessage.value = error.message;
      })
      .finally(() => {
        isSaving.value = false;
      });
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Guardar componente"
        className="box-border flex flex-col gap-3 w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-4 rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ border: "1px solid #262626" }}
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-[13px]">Guardar en la galería</span>
          {componentName && <span className="text-[#888]">&lt;{componentName}&gt;</span>}
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeModal}
            className="ml-auto w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            ✕
          </button>
        </div>

        <div
          className="flex items-center justify-center h-[180px] p-3 rounded-lg overflow-hidden"
          style={{
            border: "1px solid #1c1c1c",
            background: "repeating-conic-gradient(#161616 0 25%, #121212 0 50%) 0 0 / 16px 16px",
          }}
        >
          {isCapturing.value ? (
            <span className="text-[#666] lens-shimmer-text">Capturando…</span>
          ) : capture.value ? (
            <img src={capture.value} alt="" className="max-w-full max-h-full object-contain rounded" />
          ) : (
            <span className="text-[#666]">Sin captura: se guarda igual el HTML</span>
          )}
        </div>

        {savedResult.value ? (
          <div className="flex flex-col gap-3">
            <div className="text-[12.5px] text-[#7ee2b8]">✓ Guardado en «{savedResult.value.category}»</div>
            <div className="flex gap-2">
              <a
                href={savedResult.value.galleryUrl}
                target="_blank"
                rel="noopener"
                className="flex-1 flex items-center justify-center h-8 rounded bg-[#8e61e3] text-white no-underline hover:opacity-90"
              >
                Ver galería
              </a>
              <button
                type="button"
                onClick={closeModal}
                className="h-8 px-3 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
              >
                Listo
              </button>
            </div>
          </div>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] text-[#888]">Título</span>
              <input
                value={title.value}
                onInput={(event) => {
                  title.value = event.currentTarget.value;
                }}
                placeholder="Tarjeta de reunión con estado"
                className="box-border w-full h-8 px-2 rounded bg-[#141414] text-white outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #222" }}
              />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] text-[#888]">Categoría</span>
              <input
                value={category.value}
                onInput={(event) => {
                  category.value = event.currentTarget.value;
                }}
                placeholder="Tarjetas, Botones, Formularios…"
                className="box-border w-full h-8 px-2 rounded bg-[#141414] text-white outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #222" }}
              />
              {categories.value.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {categories.value.map((existingCategory) => (
                    <button
                      key={existingCategory}
                      type="button"
                      onClick={() => {
                        category.value = existingCategory;
                      }}
                      className={cn(
                        "h-6 px-2 rounded-full text-[11px] transition-colors",
                        category.value === existingCategory
                          ? "bg-[#8e61e3]/25 text-[#cdb8ff]"
                          : "bg-[#141414] text-[#999] hover:text-white",
                      )}
                      style={{ border: "1px solid #222" }}
                    >
                      {existingCategory}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] text-[#888]">Notas (opcional)</span>
              <textarea
                value={notes.value}
                onInput={(event) => {
                  notes.value = event.currentTarget.value;
                }}
                rows={2}
                placeholder="Dónde se usa, qué variantes tiene…"
                className="box-border w-full p-2 rounded bg-[#141414] text-white resize-none outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #222" }}
              />
            </label>
            {errorMessage.value && (
              <div className="text-[11px] text-[#f87171]">
                No se pudo guardar ({errorMessage.value}). ¿Está corriendo el playground del lens (:4330)?
              </div>
            )}
            <div className="flex items-center gap-2">
              <a
                href={buildLensApiUrl(COMPONENT_GALLERY_PATH)}
                target="_blank"
                rel="noopener"
                className="text-[11px] text-[#888] hover:text-white"
              >
                Abrir galería
              </a>
              <button
                type="button"
                onClick={closeModal}
                className="ml-auto h-8 px-3 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSaving.value || isCapturing.value || !title.value.trim()}
                onClick={save}
                className="h-8 px-4 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
              >
                {isSaving.value ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const SaveComponentModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const element = signalSaveComponentTarget.value;
  if (!shadowRoot || !element) return null;
  return createPortal(<SaveComponentDialog element={element} />, shadowRoot);
};
