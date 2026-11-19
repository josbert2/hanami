import { signal, useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { COMPANION_ATTACHMENT_ENDPOINT, OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { createAnnotation } from "~web/utils/agentation-server";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { captureElement } from "~web/utils/capture-element";
import { buildFeaturePack, type FeaturePack, featurePackMarkdown } from "~web/utils/extract-feature";
import { CAPTURE_OVERLAY_SELECTOR } from "~web/utils/page-capture";
import { readSavedDestination } from "./agentation-send-bar";

// "Extraer feature" in the toolbar: pick a part of any page, like Lens' inspector, and get it as one pack — HTML,
// the CSS that touches it, its React components with their compiled (and, with a source map, original) code — to
// copy, download, or hand to Claude to rebuild in your project.

export const signalFeaturePicker = /* @__PURE__ */ signal(false);
const signalFeatureTarget = /* @__PURE__ */ signal<Element | null>(null);

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
  label: string;
}

const findPageElement = (clientX: number, clientY: number) =>
  document
    .elementsFromPoint(clientX, clientY)
    .find((candidate) => !candidate.closest(CAPTURE_OVERLAY_SELECTOR) && candidate !== document.documentElement && candidate !== document.body) ?? null;

const labelOf = (element: Element) => {
  const classes = Array.from(element.classList).slice(0, 2);
  return `${element.tagName.toLowerCase()}${classes.length ? `.${classes.join(".")}` : ""}`;
};

const FeaturePicker = () => {
  const highlight = useSignal<HighlightBox | null>(null);

  useEffect(() => {
    // Alt+↑ widens the pick to the parent (a whole card instead of its title), Alt+↓ goes back.
    let hovered: Element | null = null;
    const trail: Array<Element> = [];
    const show = (element: Element | null) => {
      const rect = element?.getBoundingClientRect();
      highlight.value = element && rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height, label: labelOf(element) } : null;
    };
    const handlePointerMove = (event: PointerEvent) => {
      const under = findPageElement(event.clientX, event.clientY);
      // Still inside the widened pick: keep it, so a small move doesn't undo Alt+↑.
      if (trail.length && under && hovered?.contains(under)) return;
      hovered = under;
      trail.length = 0;
      show(hovered);
    };
    const handleClick = (event: MouseEvent) => {
      const picked = hovered ?? findPageElement(event.clientX, event.clientY);
      if (!picked) return;
      event.preventDefault();
      event.stopPropagation();
      signalFeaturePicker.value = false;
      signalFeatureTarget.value = picked;
    };
    const blockPointer = (event: PointerEvent) => {
      if (findPageElement(event.clientX, event.clientY)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        signalFeaturePicker.value = false;
      } else if (event.altKey && event.key === "ArrowUp" && hovered?.parentElement && hovered.parentElement !== document.body) {
        event.preventDefault();
        trail.push(hovered);
        hovered = hovered.parentElement;
        show(hovered);
      } else if (event.altKey && event.key === "ArrowDown" && trail.length) {
        event.preventDefault();
        hovered = trail.pop() ?? hovered;
        show(hovered);
      }
    };
    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("pointerdown", blockPointer, true);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerdown", blockPointer, true);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  const box = highlight.value;
  return (
    <>
      <div
        className="fixed left-1/2 top-4 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#0a0a0a] text-[11.5px] font-mono text-white pointer-events-none"
        style={{ border: "1px solid #2a2a2a", zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      >
        Elige la parte a extraer · Alt+↑ toma el contenedor · Esc para cancelar
      </div>
      {box && (
        <>
          <div
            className="fixed pointer-events-none rounded-sm"
            style={{
              left: `${box.left}px`,
              top: `${box.top}px`,
              width: `${box.width}px`,
              height: `${box.height}px`,
              zIndex: OUTPUT_PREVIEW_Z_INDEX - 1,
              border: "2px solid #8e61e3",
              background: "rgba(142, 97, 227, 0.12)",
            }}
          />
          <div
            className="fixed pointer-events-none px-1.5 py-0.5 rounded bg-[#8e61e3] text-white text-[10.5px] font-mono"
            style={{ left: `${box.left}px`, top: `${Math.max(0, box.top - 20)}px`, zIndex: OUTPUT_PREVIEW_Z_INDEX - 1 }}
          >
            {box.label} · {Math.round(box.width)}×{Math.round(box.height)}
          </div>
        </>
      )}
    </>
  );
};

const slugOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "feature";

const uploadToLens = async (name: string, body: Blob) => {
  const response = await fetch(buildLensApiUrl(`${COMPANION_ATTACHMENT_ENDPOINT}?nombre=${encodeURIComponent(name)}`), { method: "POST", body });
  if (!response.ok) throw new Error(`Lens respondió ${response.status}`);
  return ((await response.json()) as { ruta: string }).ruta;
};

// How Claude should take the pack: straight into the project, or through one of the Replica skills (clean-room).
interface EmulateMode {
  id: string;
  label: string;
  hint: string;
  action: string;
  lines: (name: string, url: string) => Array<string>;
}

const CLEAN_ROOM = "No copies textos, marca ni recursos del original: solo cómo funciona.";

const EMULATE_MODES: Array<EmulateMode> = [
  {
    id: "directo",
    action: "Emular con Claude",
    label: "Directo",
    hint: "La recrea ya en este proyecto",
    lines: (name, url) => [
      `Emula en este proyecto la feature «${name}» que extraje de ${url}.`,
      "Lee el paquete completo: trae su HTML, el CSS que la afecta, sus componentes con su código compilado y, si había source map, el original.",
      `Recrea cómo funciona (estructura, estados, interacciones y animaciones) con nuestro stack, nuestros componentes y nuestros tokens. ${CLEAN_ROOM} Verifícalo con una captura al terminar.`,
    ],
  },
  {
    id: "recon",
    action: "Mandar a /replica-recon",
    label: "Recon",
    hint: "/replica-recon: la mapea en replica/",
    lines: (name, url) => [
      `/replica-recon la feature «${name}» de ${url}`,
      "Usa el paquete adjunto como fuente principal (HTML, CSS, componentes, estado y código). Agrégala a replica/recon.md y a replica/features.csv: sus pantallas, estados, interacciones, componentes y el modelo de datos que se infiere de sus props.",
    ],
  },
  {
    id: "diseno",
    action: "Mandar a /replica-design",
    label: "Diseño",
    hint: "/replica-design: tokens y specs",
    lines: (name, url) => [
      `/replica-design de la feature «${name}» de ${url}`,
      `Saca del paquete adjunto los tokens (colores, tipografía, espaciado, radios, sombras, animaciones) y la spec de cada componente con todos sus estados. Súmalo a replica/design. ${CLEAN_ROOM}`,
    ],
  },
  {
    id: "build",
    action: "Mandar a /replica-build",
    label: "Build",
    hint: "/replica-build: la construye en limpio",
    lines: (name, url) => [
      `/replica-build la feature «${name}» de ${url}`,
      `Constrúyela en limpio a partir del paquete adjunto, con todos sus estados e interacciones, usando replica/ si existe. Escribe cada línea de cero. ${CLEAN_ROOM} Márcala en replica/features.csv y verifícala con una captura.`,
    ],
  },
  {
    id: "paridad",
    action: "Mandar a /replica-diff",
    label: "Paridad",
    hint: "/replica-diff: compara tu versión con esta",
    lines: (name, url) => [
      `/replica-diff de la feature «${name}» de ${url}`,
      "Compara nuestra versión con el original del paquete adjunto: estructura, estados, interacciones, animaciones y estilos. Anota las diferencias en replica/parity.md y arregla las que falten.",
    ],
  },
];

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

const closeDialog = () => {
  signalFeatureTarget.value = null;
};

const Stat = ({ value, label }: { value: number | string; label: string }) => (
  <div className="flex flex-col gap-0.5 px-3 py-2 rounded-lg" style={{ border: "1px solid #1c1c1c" }}>
    <span className="text-[15px] text-white tabular-nums">{value}</span>
    <span className="text-[10.5px] text-[#888]">{label}</span>
  </div>
);

const FeatureDialog = ({ element }: { element: Element }) => {
  const progress = useSignal("Preparando");
  const pack = useSignal<FeaturePack | null>(null);
  const capture = useSignal<string | null>(null);
  const status = useSignal("");
  const isSending = useSignal(false);
  const note = useSignal("");
  const mode = useSignal(EMULATE_MODES[0]);

  useEffect(() => {
    let isCancelled = false;
    void captureElement(element).then((dataUrl) => {
      if (!isCancelled) capture.value = dataUrl;
    });
    buildFeaturePack(element, (step) => {
      if (!isCancelled) progress.value = step;
    })
      .then((result) => {
        if (!isCancelled) pack.value = result;
      })
      .catch((error: unknown) => {
        if (!isCancelled) progress.value = `No pude extraerla: ${error instanceof Error ? error.message : String(error)}`;
      });
    return () => {
      isCancelled = true;
    };
  }, [element]);

  const markdown = pack.value ? featurePackMarkdown(pack.value) : "";
  const fileName = pack.value ? `feature-${slugOf(pack.value.name)}.md` : "feature.md";

  const copy = async () => {
    await navigator.clipboard.writeText(markdown);
    status.value = "Copiado al portapapeles";
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
    status.value = `Descargado: ${fileName}`;
  };
  const sendToClaude = async () => {
    if (!pack.value) return;
    isSending.value = true;
    status.value = "Subiendo el paquete…";
    try {
      const packPath = await uploadToLens(fileName, new Blob([markdown], { type: "text/markdown" }));
      const capturePath = capture.value ? await uploadToLens(fileName.replace(/\.md$/, ".webp"), await dataUrlToBlob(capture.value)).catch(() => "") : "";
      const extra = note.value.trim();
      await createAnnotation({
        comment: [
          ...mode.value.lines(pack.value.name, pack.value.url),
          ...(extra ? ["", `Además: ${extra}`] : []),
          "",
          "Archivos adjuntos (léelos desde el disco):",
          `- ${packPath}`,
          ...(capturePath ? [`- ${capturePath} (captura del original)`] : []),
        ].join("\n"),
        element: `Feature extraída (${mode.value.label}): ${pack.value.name}`,
        elementPath: pack.value.selector,
        attributes: { destino: readSavedDestination(), enviadoEn: new Date().toISOString(), modoEnvio: "ahora", tipo: "pedido" },
      });
      status.value = `Enviado a Claude (${mode.value.label}): lo ves en la isla`;
    } catch (error) {
      status.value = `No se pudo enviar: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isSending.value = false;
    }
  };

  const result = pack.value;
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Extraer feature"
        className="box-border flex flex-col gap-3 w-full max-w-[680px] max-h-[90vh] overflow-hidden p-4 rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ border: "1px solid #262626" }}
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-[13px]">Extraer feature</span>
          {result && <span className="text-[#888] truncate">&lt;{result.name}&gt; · {result.size}</span>}
          <button type="button" aria-label="Cerrar" onClick={closeDialog} className="ml-auto w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]">
            ✕
          </button>
        </div>

        {!result ? (
          <div className="flex items-center justify-center h-[200px] rounded-lg text-[#888]" style={{ border: "1px solid #1c1c1c" }}>
            <span className="lens-shimmer-text">{progress.value}…</span>
          </div>
        ) : (
          <>
            <div className="flex gap-3">
              <div
                className="flex items-center justify-center w-[200px] h-[120px] flex-none p-2 rounded-lg overflow-hidden"
                style={{ border: "1px solid #1c1c1c", background: "repeating-conic-gradient(#161616 0 25%, #121212 0 50%) 0 0 / 16px 16px" }}
              >
                {capture.value ? <img src={capture.value} alt="" className="max-w-full max-h-full object-contain rounded" /> : <span className="text-[#666]">Sin captura</span>}
              </div>
              <div className="grid grid-cols-3 gap-2 flex-1 content-start">
                <Stat value={result.components.length} label="componentes" />
                <Stat value={result.components.filter((component) => component.original).length} label="con código original" />
                <Stat value={result.handlers.length} label="manejadores" />
                <Stat value={result.css.split("\n\n").filter(Boolean).length} label="reglas CSS" />
                <Stat value={result.variables.length} label="variables" />
                <Stat value={`${Math.round(markdown.length / 1024)} KB`} label="paquete" />
              </div>
            </div>
            <div className="text-[11px] text-[#888] truncate">
              {result.frameworks.join(" · ") || "Sin frameworks detectados"} · {result.selector}
            </div>
            <pre
              className="flex-1 min-h-[120px] max-h-[280px] m-0 p-3 overflow-auto rounded-lg bg-[#0f0f0f] text-[11px] leading-[1.5] text-[#bbb] whitespace-pre-wrap break-words"
              style={{ border: "1px solid #1c1c1c" }}
            >
              {markdown.slice(0, 12_000)}
              {markdown.length > 12_000 ? "\n…" : ""}
            </pre>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Cómo emularla">
              <span className="mr-1 text-[11px] text-[#888]">Cómo</span>
              {EMULATE_MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={mode.value.id === option.id}
                  title={option.hint}
                  onClick={() => {
                    mode.value = option;
                  }}
                  className={`h-7 px-2.5 rounded-full text-[11px] ${mode.value.id === option.id ? "bg-[#8e61e3] text-white" : "text-[#aaa] hover:text-white hover:bg-[#1e1e1e]"}`}
                  style={mode.value.id === option.id ? undefined : { border: "1px solid #262626" }}
                >
                  {option.label}
                </button>
              ))}
              <span className="ml-auto text-[10.5px] text-[#666] truncate">{mode.value.hint}</span>
            </div>
            <input
              value={note.value}
              onInput={(event) => {
                note.value = event.currentTarget.value;
              }}
              placeholder="Para Claude (opcional): dónde ponerla, qué cambiar…"
              className="box-border w-full h-8 px-2 rounded bg-[#141414] text-white outline-none"
              style={{ border: "1px solid #262626" }}
            />
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#7ee2b8] truncate">{status.value}</span>
              <button type="button" onClick={() => void copy()} className="ml-auto h-8 px-3 rounded text-[#ccc] hover:text-white hover:bg-[#1e1e1e]">
                Copiar
              </button>
              <button type="button" onClick={download} className="h-8 px-3 rounded text-[#ccc] hover:text-white hover:bg-[#1e1e1e]">
                Descargar .md
              </button>
              <button
                type="button"
                disabled={isSending.value}
                onClick={() => void sendToClaude()}
                className="h-8 px-4 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
              >
                {isSending.value ? "Enviando…" : mode.value.action}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const FeatureExtractor = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot) return null;
  const target = signalFeatureTarget.value;
  if (target) return createPortal(<FeatureDialog element={target} />, shadowRoot);
  if (signalFeaturePicker.value) return createPortal(<FeaturePicker />, shadowRoot);
  return null;
};

// Toolbar button: Iconsax "code" (linear), like the other tools' strokes. `isCompact` is the island's round one.
export const FeatureButton = (props: { isCompact?: boolean }) => (
  <div className="h-full flex items-center justify-center">
    <button
      type="button"
      id={props.isCompact ? undefined : "react-scan-extract-feature"}
      title="Extraer feature: su HTML, CSS y código para copiarla o emularla"
      aria-label="Extraer feature"
      onClick={() => {
        signalFeaturePicker.value = !signalFeaturePicker.value;
      }}
      className={
        props.isCompact
          ? "flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10"
          : "button flex items-center justify-center h-full pl-2.5 pr-2.5"
      }
      style={{ color: signalFeaturePicker.value || signalFeatureTarget.value ? "#8e61e3" : props.isCompact ? undefined : "#999" }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9.00002 13C8.34002 13.33 7.79002 13.82 7.38002 14.43C7.15002 14.78 7.15002 15.22 7.38002 15.57C7.79002 16.18 8.34002 16.67 9.00002 17" />
        <path d="M15.21 13C15.87 13.33 16.42 13.82 16.83 14.43C17.06 14.78 17.06 15.22 16.83 15.57C16.42 16.18 15.87 16.67 15.21 17" />
        <path d="M9 22H15C20 22 22 20 22 15V9C22 4 20 2 15 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22Z" />
        <path d="M2.22998 8.01L21.45 8" />
      </svg>
    </button>
  </div>
);
